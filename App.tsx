/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

/**
 * Copyright 2024 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import "./App.css";
import { GeminiAPIProvider, useGeminiAPIContext } from "./gemini/contexts/GeminiAPIContext";
import GeminiDebug from "./gemini/components/GeminiDebug";
import { Content, FunctionCall } from '@google/genai';
import { PitchAuditView } from './PitchAuditView';
import { calculatePitchAudit } from './pitchAudit';
import {
  Ingredient,
  RoofingAction,
  TimelineEntry,
  CombinationResult,
  Order,
  VerificationResult,
  ROOFING_ACTIONS,
  STARTING_INGREDIENTS,
  PRESELECTED_INGREDIENTS,
  EXAMPLE_ORDERS,
  COMBINATION_SYSTEM_INSTRUCTION,
  COMBINATION_RESPONSE_SCHEMA,
  VERIFICATION_SYSTEM_INSTRUCTION,
  VERIFICATION_RESPONSE_SCHEMA,
  generateRoofingTools,
  buildRoofingAgentSystemInstruction,
} from './constants';

// ============================================================================
// Ingredient Normalization Helper
// ============================================================================

/**
 * Normalizes ingredient names for case/spacing/symbol insensitive comparison.
 * Removes all non-alphanumeric characters and converts to lowercase.
 */
function normalizeIngredientName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Finds an ingredient in the inventory using normalized name comparison.
 * Returns the actual inventory item if found, null otherwise.
 */
function findIngredientInInventory(name: string, inventory: Ingredient[]): Ingredient | null {
  const normalizedSearch = normalizeIngredientName(name);
  return inventory.find(ing => normalizeIngredientName(ing.name) === normalizedSearch) || null;
}

/**
 * Checks if an ingredient already exists in the inventory using normalized comparison.
 */
function isDuplicateIngredient(name: string, inventory: Ingredient[]): boolean {
  return findIngredientInInventory(name, inventory) !== null;
}

// ============================================================================
// Ingredient Tile Component
// ============================================================================

interface IngredientTileProps {
  ingredient: Ingredient;
  isSelected: boolean;
  isActive: boolean;
  isDisabled: boolean;
  onClick: () => void;
}

function IngredientTile({ ingredient, isSelected, isActive, isDisabled, onClick }: IngredientTileProps) {
  return (
    <button
      className={`ingredient-tile ${isSelected ? 'selected' : ''} ${isActive ? 'active' : ''}`}
      onClick={onClick}
      title={ingredient.name}
      data-ingredient={ingredient.name}
      disabled={isDisabled}
    >
      <span className="emoji">{ingredient.emoji}</span>
      <span className="name">{ingredient.name}</span>
    </button>
  );
}

// ============================================================================
// Action Tile Component
// ============================================================================

interface ActionTileProps {
  action: RoofingAction;
  isActive: boolean;
  isDisabled: boolean;
  onClick: () => void;
}

function ActionTile({ action, isActive, isDisabled, onClick }: ActionTileProps) {
  return (
    <button
      className={`action-tile ${isActive ? 'active' : ''}`}
      onClick={onClick}
      disabled={isDisabled}
      title={action.displayName}
      data-action={action.name}
    >
      <span className="emoji">{action.emoji}</span>
      <span className="name">{action.name}()</span>
    </button>
  );
}

// ============================================================================
// Timeline Item Component
// ============================================================================

interface TimelineItemProps {
  entry: TimelineEntry;
}

function TimelineItem({ entry }: TimelineItemProps) {
  const hasAction = entry.action && entry.ingredients;
  const hasText = entry.text;
  const isLoading = hasAction && entry.result === null;

  // Text-only entry
  if (hasText && !hasAction) {
    return (
      <div className="timeline-item timeline-text-only">
        <div className="timeline-text-content">
          {entry.text}
        </div>
      </div>
    );
  }

  // Action entry (possibly with text)
  return (
    <div className={`timeline-item ${isLoading ? 'loading' : ''}`}>
      {hasText && (
        <div className="timeline-text-content">
          {entry.text}
        </div>
      )}
      {hasAction && (
        <>
          <div className="timeline-action">
            <span className="action-name">{entry.action}(</span>
            <span className="action-args">{entry.ingredients?.join(', ')}</span>
            <span className="action-name">)</span>
          </div>
          <div className="timeline-result">
            <span className="timeline-result-arrow">↳</span>
            {isLoading ? (
              <span className="spinner">⏳</span>
            ) : (
              <>
                <span className="result-emoji">{entry.result!.emoji}</span>
                <span className="result-name">{entry.result!.name}</span>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================================
// Order Card Component
// ============================================================================

interface OrderCardProps {
  order: Order;
  isDisabled: boolean;
  onPickUp: (orderId: string) => void;
  onProcessWithGemini: (orderName: string) => void;
  onOpenComplianceAgent?: () => void;
}

function OrderCard({ order, isDisabled, onPickUp, onProcessWithGemini, onOpenComplianceAgent }: OrderCardProps) {
  const statusClass = order.status === 'completed' ? 'completed' :
    order.status === 'failed' ? 'failed' :
      order.status === 'in_progress' ? 'in-progress' : 'not-started';

  const difficultyClass = order.difficulty ? `difficulty-${order.difficulty}` : '';

  return (
    <div className={`order-card ${statusClass} ${isDisabled ? 'disabled' : ''}`}>
      {order.difficulty && (
        <div className={`order-difficulty ${difficultyClass}`}>
          {order.difficulty}
        </div>
      )}
      <div className="order-emoji">{order.emoji}</div>
      <div className="order-name">{order.name}</div>
      <div className="order-status">
        {order.status === 'completed' && '✅ Finalized'}
        {order.status === 'failed' && `❌ ${order.finalOutcome}`}
        {order.status === 'in_progress' && '🔄 Processing'}
        {order.status === 'not_started' && 'Pending'}
      </div>
      {order.status === 'not_started' && (
        <button
          className="order-button"
          onClick={() => onPickUp(order.id)}
          disabled={isDisabled}
        >
          Activate
        </button>
      )}
    </div>
  );
}

// ============================================================================
// Add Order Card Component
// ============================================================================

interface AddOrderCardProps {
  onAddOrder: (orderName: string) => void;
  isDisabled?: boolean;
}

function AddOrderCard({ onAddOrder, isDisabled }: AddOrderCardProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [orderName, setOrderName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isEditing]);

  const handleSubmit = () => {
    if (orderName.trim()) {
      onAddOrder(orderName.trim());
      setOrderName('');
      setIsEditing(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSubmit();
    } else if (e.key === 'Escape') {
      setOrderName('');
      setIsEditing(false);
    }
  };

  if (!isEditing) {
    return (
      <div
        className={`order-card add-order-card ${isDisabled ? 'disabled' : ''}`}
        onClick={() => !isDisabled && setIsEditing(true)}
      >
        <div className="order-emoji">📋</div>
        <div className="order-name">New Customer Request</div>
        <div className="order-status">{isDisabled ? 'Click to add' : 'Click to add'}</div>
      </div>
    );
  }

  return (
    <div className="order-card add-order-card editing">
      <div className="order-emoji">📋</div>
      <input
        ref={inputRef}
        type="text"
        className="order-input"
        placeholder="Enter request details..."
        value={orderName}
        onChange={(e) => setOrderName(e.target.value)}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          if (!orderName.trim()) {
            setIsEditing(false);
          }
        }}
      />
      <button className="process-button" onClick={handleSubmit} disabled={!orderName.trim()}>
        ➕ Add Request
      </button>
    </div>
  );
}

// ============================================================================
// Logic Engine Agent Component (Layer 1)
// ============================================================================

interface LogicEngineAgentProps {
  inventory: Ingredient[];
  setInventory: React.Dispatch<React.SetStateAction<Ingredient[]>>;
  timeline: TimelineEntry[];
  setTimeline: React.Dispatch<React.SetStateAction<TimelineEntry[]>>;
  selectedIngredients: Set<string>;
  setSelectedIngredients: React.Dispatch<React.SetStateAction<Set<string>>>;
  activeAction: string | null;
  setActiveAction: React.Dispatch<React.SetStateAction<string | null>>;
  actionTriggerCount: number;
  onExecuteActionRef: React.MutableRefObject<((action: RoofingAction, ingredients: string[]) => Promise<Ingredient | null>) | null>;
  orders: Order[];
  onProcessWithGemini: (orderName: string) => void;
  onPickUp: (orderId: string) => void;
  onAddOrder: (orderName: string) => void;
  onFinalize: (proposalName: string) => void;
  onOpenLogicEngineAgent: () => void;
  onOpenCEOAgent: () => void;
  onOpenComplianceAgent: () => void;
  activeIngredients: Set<string>;
  setActiveIngredients: React.Dispatch<React.SetStateAction<Set<string>>>;
  isProcessing: boolean;
  isCEOAgentOpen: boolean;
  isLogicEngineAgentOpen: boolean;
  isComplianceAgentOpen: boolean;
}

function LogicEngineAgent({
  inventory,
  setInventory,
  timeline,
  setTimeline,
  selectedIngredients,
  setSelectedIngredients,
  activeAction,
  setActiveAction,
  actionTriggerCount,
  onExecuteActionRef,
  orders,
  onProcessWithGemini,
  onPickUp,
  onAddOrder,
  onFinalize,
  onOpenLogicEngineAgent,
  onOpenCEOAgent,
  onOpenComplianceAgent,
  activeIngredients,
  setActiveIngredients,
  isProcessing,
  isCEOAgentOpen,
  isLogicEngineAgentOpen,
  isComplianceAgentOpen,
}: LogicEngineAgentProps) {
  const { generateContent, setConfig } = useGeminiAPIContext();

  // Refs for auto-scroll
  const ingredientsRef = useRef<HTMLDivElement>(null);
  const actionsRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const hasScrolledRef = useRef(false);
  const prevInventoryLengthRef = useRef(inventory.length);

  // Set config on mount
  useEffect(() => {
    setConfig({
      systemInstruction: COMBINATION_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: COMBINATION_RESPONSE_SCHEMA,
      thinkingConfig: {
        thinkingBudget: 0,
      },
    });
  }, [setConfig]);

  // Toggle ingredient selection
  const toggleIngredient = useCallback((name: string) => {
    setSelectedIngredients(prev => {
      const next = new Set(prev);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  }, [setSelectedIngredients]);

  // Core execution logic - shared with CEO Agent
  const executeCombination = useCallback(async (
    action: RoofingAction,
    ingredientNames: string[]
  ): Promise<Ingredient | null> => {
    try {
      // Deterministic Layer 1 execution for Measurement & Geometry Audit tools
      if (action.name === 'audit_carrier_geometry') {
        return {
          name: 'Audit: +15.14 sq ($6,537.75) · 6/12 implied',
          emoji: '⚖️',
        };
      }
      if (action.name === 'measure_property') {
        return {
          name: 'Geometry: 69.67 sq @ 12/12 (Aerial LiDAR)',
          emoji: '🛰️',
        };
      }
      if (action.name === 'order_certified_report') {
        return {
          name: 'Certified Report (EagleView #EV-88219)',
          emoji: '📑',
        };
      }

      const prompt = `Action: ${action.displayName}\nInputs: ${ingredientNames.join(', ')}\n\nWhat is the result of this business action?`;

      const contents: Content[] = [
        { role: 'user', parts: [{ text: prompt }] }
      ];

      const response = await generateContent(contents);
      const text = response?.text || '{}';
      const result: CombinationResult = JSON.parse(text);

      return {
        name: result.result_name,
        emoji: result.emoji,
      };
    } catch (error) {
      console.error('Error in logic engine:', error);
      return null;
    }
  }, [generateContent]);

  // Expose the execution function to CEO Agent via ref
  useEffect(() => {
    onExecuteActionRef.current = executeCombination;
    return () => {
      onExecuteActionRef.current = null;
    };
  }, [executeCombination, onExecuteActionRef]);

  // Manual execution (UI click)
  const executeAction = useCallback(async (action: RoofingAction) => {
    if (selectedIngredients.size === 0) return;

    const ingredientNames = Array.from(selectedIngredients);

    // Clear selection immediately
    setSelectedIngredients(new Set());

    // Handle finalize_contract action specially - only triggers verification, no combination
    if (action.name === 'finalize_contract') {
      // Finalize takes only the first selected ingredient as the proposal name
      const proposalName = ingredientNames[0];

      // Add finalize to timeline
      setTimeline(prev => [...prev, {
        id: `finalize-${Date.now()}`,
        type: 'text' as const,
        action: '',
        ingredients: [],
        result: null,
        text: `✍️ Finalizing: ${proposalName}`,
        timestamp: new Date(),
      }]);

      // Trigger verification agent
      onFinalize(proposalName);
      return;
    }

    // Regular business actions - use logic engine agent
    const timelineId = `${Date.now()}`;

    // Add loading placeholder to timeline
    const loadingEntry: TimelineEntry = {
      id: timelineId,
      timestamp: new Date(),
      action: action.name,
      ingredients: ingredientNames,
      result: null,
    };
    setTimeline(prev => [...prev, loadingEntry]);
    setActiveAction(action.name);

    const newIngredient = await executeCombination(action, ingredientNames);

    if (newIngredient) {
      // Update timeline with result
      setTimeline(prev => prev.map(entry =>
        entry.id === timelineId
          ? { ...entry, result: newIngredient }
          : entry
      ));

      // Add to inventory (at the beginning for recently used items at top)
      // But skip if this ingredient already exists (duplicate check)
      setInventory(prev => {
        if (isDuplicateIngredient(newIngredient.name, prev)) {
          console.log(`Skipping duplicate ingredient: ${newIngredient.name}`);
          return prev;
        }
        return [newIngredient, ...prev];
      });
    } else {
      // Update timeline with error
      setTimeline(prev => prev.map(entry =>
        entry.id === timelineId
          ? { ...entry, result: { name: 'error', emoji: '❌' } }
          : entry
      ));
    }

    setActiveAction(null);
  }, [selectedIngredients, executeCombination, setTimeline, setActiveAction, setSelectedIngredients, setInventory, onFinalize]);

  // Auto-scroll timeline when new item added
  useEffect(() => {
    if (timelineRef.current) {
      timelineRef.current.scrollLeft = timelineRef.current.scrollWidth;
    }
  }, [timeline.length]);

  // Auto-scroll ingredients and tools sections on first load to show length
  useEffect(() => {
    if (hasScrolledRef.current) return;
    hasScrolledRef.current = true;

    // Small delay to ensure elements are rendered
    const timer = setTimeout(() => {
      if (ingredientsRef.current) {
        ingredientsRef.current.scrollTo({
          top: ingredientsRef.current.scrollHeight,
          behavior: 'smooth'
        });
      }
      if (actionsRef.current) {
        actionsRef.current.scrollTo({
          top: actionsRef.current.scrollHeight,
          behavior: 'smooth'
        });
      }
    }, 300);

    return () => clearTimeout(timer);
  }, []);

  // Scroll new ingredient into view when added
  useEffect(() => {
    if (inventory.length > prevInventoryLengthRef.current && ingredientsRef.current) {
      // New ingredient was added at the beginning - scroll to top
      ingredientsRef.current.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    }
    prevInventoryLengthRef.current = inventory.length;
  }, [inventory.length]);

  // Scroll active tool into view when action is triggered (container-only scroll)
  useEffect(() => {
    // Only run when trigger count changes (indicates a new action)
    if (actionTriggerCount === 0) return;

    requestAnimationFrame(() => {
      const container = actionsRef.current;
      if (!container || !activeAction) return;
      const actionElement = container.querySelector(`[data-action="${activeAction}"]`) as HTMLElement;
      if (actionElement) {
        // Calculate scroll position within container only
        const containerRect = container.getBoundingClientRect();
        const elementRect = actionElement.getBoundingClientRect();
        const scrollTop = container.scrollTop + (elementRect.top - containerRect.top) - containerRect.height / 2 + elementRect.height / 2;
        container.scrollTo({ top: scrollTop, behavior: 'smooth' });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionTriggerCount, activeAction]);





  const hasSelection = selectedIngredients.size > 0;

  // Get the current in-progress request name
  const currentOrder = orders.find(o => o.status === 'in_progress');

  return (
    <div className="roofing-app">
      {/* Page Title */}
      <div className="roofing-header">
        <h1 className="roofing-title">Nimbus Roofing IQ Console</h1>
        <p className="roofing-subtitle">Orchestrate complex roofing workflows with Agent-CEO:</p>
      </div>

      {/* Challenge Banner */}
      <div className="challenge-banner">
        <div className="challenge-title">🏠 ADK AGENT HIERARCHY CHALLENGE 🏠</div>
        <div className="challenge-subtitle">CEO Agent orchestrates Logic and Compliance agents to finalize proposals</div>
      </div>

      {/* Orders Section */}
      <section className="roofing-section orders-section">
        <div className="section-header">
          <div className="section-header-text">
            <h2 className="section-title">Customer Requests</h2>
            <p className="section-subtitle">Active requests to fulfill via automated workflows</p>
          </div>
        </div>
        <div className="orders-grid">
          {(() => {
            const hasInProgressOrder = orders.some(o => o.status === 'in_progress');
            return (
              <>
                {orders.map(order => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    isDisabled={hasInProgressOrder && order.status === 'not_started'}
                    onPickUp={onPickUp}
                    onProcessWithGemini={onProcessWithGemini}
                    onOpenComplianceAgent={onOpenComplianceAgent}
                  />
                ))}
                <AddOrderCard onAddOrder={onAddOrder} isDisabled={hasInProgressOrder} />
              </>
            );
          })()}
        </div>
      </section>

      {/* Ingredients and Tools Side by Side */}
      <div className="ingredients-tools-row">
        {/* Ingredients Section */}
        <section className="roofing-section ingredients-section">
          <div className="section-header">
            <div className="section-header-text">
              <h2 className="section-title">Data & Materials</h2>
              <p className="section-subtitle">Select context points to use as function inputs</p>
            </div>
            <span className="section-count">count: {inventory.length}</span>
          </div>
          <div className="ingredients-grid" ref={ingredientsRef}>
            {inventory.map((ingredient, index) => (
              <IngredientTile
                key={`${ingredient.name}-${index}-${actionTriggerCount}`}
                ingredient={ingredient}
                isSelected={selectedIngredients.has(ingredient.name)}
                isActive={false}
                isDisabled={!currentOrder}
                onClick={() => toggleIngredient(ingredient.name)}
              />
            ))}
          </div>
        </section>

        {/* Tools Section */}
        <section className="roofing-section actions-section">
          <div className="section-header">
            <div className="section-header-text">
              <h2 className="section-title">Business Actions</h2>
              <p className="section-subtitle">Execute specialized processes via function calls</p>
            </div>
            <span className="section-count">count: {ROOFING_ACTIONS.length}</span>
          </div>
          <div className="actions-grid" ref={actionsRef}>
            {ROOFING_ACTIONS.map(action => {
              // Finalize requires exactly one ingredient selected
              const isFinalizeDisabled = action.name === 'finalize_contract' && selectedIngredients.size !== 1;
              // Don't disable tools while processing agent is running
              const isDisabled = isProcessing ? false : (!hasSelection || activeAction !== null || isFinalizeDisabled);

              return (
                <ActionTile
                  key={`${action.name}-${actionTriggerCount}`}
                  action={action}
                  isActive={false}
                  isDisabled={isDisabled}
                  onClick={() => executeAction(action)}
                />
              );
            })}
          </div>
        </section>
      </div>

      {/* Agents Section */}
      <section className="roofing-section agents-section">
        <div className="section-header">
          <div className="section-header-text">
            <h2 className="section-title">Agent Hierarchy</h2>
            <p className="section-subtitle">Specialized Gemini 3 Flash agents in an ADK structure</p>
          </div>
        </div>
        <div className="agents-grid">
          {/* CEO Agent - Double Width */}
          <div className="agent-card agent-card-wide">
            <div className="agent-card-header">
              <span className="agent-emoji">👔</span>
              <span className="agent-name">CEO Agent</span>
            </div>
            <p className="agent-description">Orchestrates workflows using available actions and data</p>
            <div className="agent-actions">
              <button
                className="agent-process-button"
                onClick={() => currentOrder && onProcessWithGemini(currentOrder.name)}
                disabled={!currentOrder || isProcessing}
              >
                {isProcessing ? 'Processing...' : currentOrder ? `Process '${currentOrder.name}'` : 'Select a request'}
              </button>
              <button
                className="agent-view-button"
                onClick={onOpenCEOAgent}
                disabled={isCEOAgentOpen}
              >
                <span className="material-symbols-outlined">search</span>
                Open
              </button>
            </div>
          </div>

          {/* Logic Engine */}
          <div className="agent-card">
            <div className="agent-card-header">
              <span className="agent-emoji">⚙️</span>
              <span className="agent-name">Logic Engine</span>
            </div>
            <p className="agent-description">Determines outputs of business actions</p>
            <div className="agent-actions">
              <button
                className="agent-view-button"
                onClick={onOpenLogicEngineAgent}
                disabled={isLogicEngineAgentOpen}
              >
                <span className="material-symbols-outlined">search</span>
                Open
              </button>
            </div>
          </div>

          {/* Compliance Agent */}
          <div className="agent-card">
            <div className="agent-card-header">
              <span className="agent-emoji">⚖️</span>
              <span className="agent-name">Compliance Agent</span>
            </div>
            <p className="agent-description">Verifies if final results meet requirements</p>
            <div className="agent-actions">
              <button
                className="agent-view-button"
                onClick={onOpenComplianceAgent}
                disabled={isComplianceAgentOpen}
              >
                <span className="material-symbols-outlined">search</span>
                Open
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Timeline Section */}
      <section className="roofing-section timeline-section">
        <div className="section-header">
          <div className="section-header-text">
            <h2 className="section-title">Workflow Log</h2>
            <p className="section-subtitle">Audit trail showing all business actions and results</p>
          </div>
        </div>
        <div className="timeline-container" ref={timelineRef}>
          {timeline.length === 0 ? (
            <div className="timeline-empty">
              Select data points and click an action to start processing
            </div>
          ) : (
            timeline.map(entry => (
              <TimelineItem key={entry.id} entry={entry} />
            ))
          )}
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// CEO Agent Component (Layer 2)
// ============================================================================

interface CEOAgentProps {
  inventory: Ingredient[];
  setInventory: React.Dispatch<React.SetStateAction<Ingredient[]>>;
  setTimeline: React.Dispatch<React.SetStateAction<TimelineEntry[]>>;
  setActiveAction: React.Dispatch<React.SetStateAction<string | null>>;
  setActionTriggerCount: React.Dispatch<React.SetStateAction<number>>;
  setActiveIngredients: React.Dispatch<React.SetStateAction<Set<string>>>;
  executeCombinationRef: React.MutableRefObject<((action: RoofingAction, ingredients: string[]) => Promise<Ingredient | null>) | null>;
  sendMessageRef: React.MutableRefObject<((message: string) => void) | null>;
  onFinalize: (proposalName: string) => Promise<boolean>;
  onPass: () => void;
}

function CEOAgent({
  inventory,
  setInventory,
  setTimeline,
  setActiveAction,
  setActionTriggerCount,
  setActiveIngredients,
  executeCombinationRef,
  sendMessageRef,
  onFinalize,
  onPass,
}: CEOAgentProps) {
  const { client, setConfig, sendMessage } = useGeminiAPIContext();

  // Update config when inventory changes - enable thinking for CEO agent
  useEffect(() => {
    setConfig({
      systemInstruction: buildRoofingAgentSystemInstruction(inventory),
      tools: generateRoofingTools(),
      // No thinkingBudget - enable thinking for CEO agent
    });
  }, [setConfig, inventory]);

  // Store pending text from model response to merge with function call
  const pendingTextRef = useRef<string | null>(null);

  // Watch for model responses and store text for merging
  useEffect(() => {
    const handleLog = (log: any) => {
      // Only process incoming send-message responses
      if (log.type !== 'send-message' || log.direction !== 'receive') return;

      const response = log.message;
      if (!response) return;

      // Extract text from response
      const text = response.text;
      if (text && text.trim()) {
        // Check if this response also has function calls
        const hasFunctionCalls = response.candidates?.[0]?.content?.parts?.some(
          (part: any) => part.functionCall
        ) || response.functionCalls?.length > 0;

        if (hasFunctionCalls) {
          // Store text to merge with function call entry
          pendingTextRef.current = text;
        } else {
        // Text-only response, add as standalone entry
          setTimeline(prev => {
          // Check if we already have this text (avoid duplicates)
            const hasText = prev.some(e => e.text === text && !e.action);
            if (hasText) return prev;

            return [...prev, {
              id: `text-${Date.now()}-${Math.random()}`,
              timestamp: new Date(),
              text: text,
            }];
          });
        }
      }
    };

    // Listen for log events
    (client as any).on('log', handleLog);
    return () => {
      (client as any).off('log', handleLog);
    };
  }, [client, setTimeline]);

  // Handle approved function calls from the CEO Agent
  useEffect(() => {
    const handleApprovedFunctionCalls = async (functionCalls: FunctionCall[]) => {
      if (functionCalls.length === 0) return;

      // Process only the first function call (enforce one at a time)
      const fc = functionCalls[0];
      if (functionCalls.length > 1) {
        console.warn('CEO Agent returned multiple function calls, only processing the first one');
      }

      const actionName = fc.name || '';
      const args = (fc.args || {}) as Record<string, any>;

      // Handle finalize_contract action
      if (actionName === 'finalize_contract') {
        const proposalName = args.proposal || 'proposal';
        console.log(`✍️ Finalizing: ${proposalName}`);

        // Add finalize to timeline
        setTimeline(prev => [...prev, {
          id: `finalize-${Date.now()}`,
          timestamp: new Date(),
          text: `✍️ Finalizing: ${proposalName}`,
        }]);

        // Trigger verification agent and wait for result
        const verificationSuccess = await onFinalize(proposalName);

        // Send function response based on verification result
        await sendMessage([{
          functionResponse: {
            name: 'finalize_contract',
            response: verificationSuccess
              ? { success: true, message: `${proposalName} has been finalized and verified!` }
              : { success: false, error: `${proposalName} did not match the requirements for the current request. Please try again.` }
          }
        }]);
        return;
      }

      // Handle pass action - give up on current order
      if (actionName === 'pass') {
        console.log('🏳️ Escalating to human agent');

        // Notify parent to mark the current order as failed
        onPass();

        // Add pass to timeline
        setTimeline(prev => [...prev, {
          id: `pass-${Date.now()}`,
          timestamp: new Date(),
          text: '🏳️ Escalated to human agent',
        }]);

        // Send function response confirming the pass
        await sendMessage([{
          functionResponse: {
            name: 'pass',
            response: { success: true, message: 'Request has been escalated.' }
          }
        }]);
        return;
      }

      // Handle audit_carrier_geometry action
      if (actionName === 'audit_carrier_geometry') {
        const carrierSq = args.carrier_squares || 54.53;
        const measuredSq = args.measured_squares || 69.67;
        const measuredRise = args.measured_pitch || 12;
        const result = calculatePitchAudit({
          carrierSquares: carrierSq,
          measuredSquares: measuredSq,
          measuredRise: measuredRise,
          shingleRate: args.shingle_rate || 285.00,
          underlaymentRate: args.underlayment_rate || 40.52,
          steepRate: args.steep_rate || 23.10,
          measurementSource: 'Google Solar API + LiDAR (Layer 1)',
          sourceConfidence: 93,
        });

        const newIngredient: Ingredient = {
          name: `Audit: +${result.squareGap} sq ($${result.geometryDrivenTotal.toLocaleString()})`,
          emoji: '⚖️',
        };

        setInventory(prev => [newIngredient, ...prev]);
        setTimeline(prev => [...prev, {
          id: `audit-${Date.now()}`,
          timestamp: new Date(),
          action: 'audit_carrier_geometry',
          ingredients: [`Carrier: ${carrierSq} sq`, `Measured: ${measuredSq} sq @ ${measuredRise}/12`],
          result: newIngredient,
          text: `⚖️ Geometry audit complete: Carrier assumed ${result.impliedCarrierRiseSnapped}/12 (reconstruction err ${result.reconstructionErrorPct}%). Disputed: $${result.geometryDrivenTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })} across +${result.squareGap} squares.`,
        }]);

        await sendMessage([{
          functionResponse: {
            name: 'audit_carrier_geometry',
            response: {
              success: true,
              implied_carrier_rise: `${result.impliedCarrierRiseSnapped}/12`,
              reconstruction_error_pct: result.reconstructionErrorPct,
              square_gap: result.squareGap,
              dollar_gap: result.geometryDrivenTotal,
              escalate: result.isEscalated,
              escalate_reason: result.escalateReason,
              xactimate_note: result.xactimateNote,
            }
          }
        }]);
        return;
      }

      // Handle measure_property action
      if (actionName === 'measure_property') {
        const addr = args.address || '7712 Weatherford Trace, McKinney TX';
        const newIngredient: Ingredient = {
          name: `69.67 SQ @ 12/12 (${addr.split(',')[0]})`,
          emoji: '🛰️',
        };
        setInventory(prev => [newIngredient, ...prev]);
        setTimeline(prev => [...prev, {
          id: `measure-${Date.now()}`,
          timestamp: new Date(),
          action: 'measure_property',
          ingredients: [addr, 'Google Solar API', 'USGS 3DEP LiDAR'],
          result: newIngredient,
          text: `🛰️ Measured property ${addr}: Plan area 4,926 sqft, predominant rise 12/12, surface area 69.67 squares. LiDAR confidence: 93%.`,
        }]);

        await sendMessage([{
          functionResponse: {
            name: 'measure_property',
            response: {
              success: true,
              plan_area_sqft: 4926,
              predominant_rise: '12/12',
              squares: 69.67,
              pitch_confidence: 93,
              source: 'Google Solar API HIGH + USGS 3DEP LiDAR QL2',
              imagery_date: '2025-Q4',
            }
          }
        }]);
        return;
      }

      // Handle order_certified_report action
      if (actionName === 'order_certified_report') {
        const addr = args.address || '7712 Weatherford Trace, McKinney TX';
        const vendor = args.vendor || 'EagleView';
        const newIngredient: Ingredient = {
          name: `Certified Report (${vendor} #EV-88219)`,
          emoji: '📑',
        };
        setInventory(prev => [newIngredient, ...prev]);
        setTimeline(prev => [...prev, {
          id: `report-${Date.now()}`,
          timestamp: new Date(),
          action: 'order_certified_report',
          ingredients: [addr, `${vendor} Report`],
          result: newIngredient,
          text: `📑 Certified report ordered for ${addr} through ABC Supply integration ($28.56 actual cost). ETA: 3 hours.`,
        }]);

        await sendMessage([{
          functionResponse: {
            name: 'order_certified_report',
            response: {
              success: true,
              report_id: 'EV-88219',
              vendor_cost: 28.56,
              eta: '3 hours',
              status: 'ordered',
            }
          }
        }]);
        return;
      }

      // Handle business actions
      const requestedIngredients = args.inputs || [];
      const timelineId = `processing-${Date.now()}`;

      // Find the action
      const action = ROOFING_ACTIONS.find(a => a.name === actionName);
      if (!action) {
        console.error(`Unknown action: ${actionName}`);
        await sendMessage([{
          functionResponse: {
            name: actionName,
            response: { success: false, error: `Unknown action: ${actionName}` }
          }
        }]);
        return;
      }

      // Validate all requested ingredients exist in inventory (case/spacing/symbol insensitive)
      const validatedIngredients: string[] = [];
      const missingIngredients: string[] = [];
      for (const requestedName of requestedIngredients) {
        const found = findIngredientInInventory(requestedName, inventory);
        if (found) {
          // Use the actual inventory name (normalized match found)
          // Avoid adding duplicates to the validated list
          const normalizedFound = normalizeIngredientName(found.name);
          if (!validatedIngredients.some(v => normalizeIngredientName(v) === normalizedFound)) {
            validatedIngredients.push(found.name);
          }
        } else {
          missingIngredients.push(requestedName);
        }
      }

      // If any ingredients are missing, send an error response
      if (missingIngredients.length > 0) {
        console.error(`Ingredients not found in inventory: ${missingIngredients.join(', ')}`);
        await sendMessage([{
          functionResponse: {
            name: actionName,
            response: {
              success: false,
              error: `Ingredients not found in inventory: ${missingIngredients.join(', ')}. Please only use ingredients that exist in the current inventory.`
            }
          }
        }]);
        return;
      }

      // Use validated ingredients (with actual inventory names) going forward
      const ingredients = validatedIngredients;

      // Add loading placeholder (include any pending text from model response)
      const pendingText = pendingTextRef.current;
      pendingTextRef.current = null; // Clear pending text

      const loadingEntry: TimelineEntry = {
        id: timelineId,
        timestamp: new Date(),
        text: pendingText || undefined,
        action: actionName,
        ingredients: ingredients,
        result: null,
      };
      setTimeline(prev => [...prev, loadingEntry]);
      setActiveAction(actionName);
      setActionTriggerCount(prev => prev + 1);
      setActiveIngredients(new Set(ingredients));

      try {
        // Call the Combination Agent via the shared ref
        let newIngredient: Ingredient | null = null;

        if (executeCombinationRef.current) {
          newIngredient = await executeCombinationRef.current(action, ingredients);
        }

        if (!newIngredient) {
          // Fallback if combination agent unavailable
          newIngredient = {
            name: `${action.displayName}ed ${ingredients.join(' & ')}`,
            emoji: action.emoji,
          };
        }

        // Update timeline
        setTimeline(prev => prev.map(entry =>
          entry.id === timelineId
            ? { ...entry, result: newIngredient }
            : entry
        ));

        // Add to inventory (at the beginning for recently used items at top)
        // But skip if this ingredient already exists (duplicate check)
        setInventory(prev => {
          if (isDuplicateIngredient(newIngredient!.name, prev)) {
            console.log(`Skipping duplicate ingredient: ${newIngredient!.name}`);
            return prev;
          }
          return [newIngredient!, ...prev];
        });

        // Send function response back to CEO Agent
        await sendMessage([{
          functionResponse: {
            name: actionName,
            response: {
              success: true,
              result: newIngredient.name,
              emoji: newIngredient.emoji,
              inventory_updated: true
            }
          }
        }]);

      } catch (error) {
        console.error('Error handling business action:', error);
        setTimeline(prev => prev.map(entry =>
          entry.id === timelineId
            ? { ...entry, result: { name: 'error', emoji: '❌' } }
            : entry
        ));

        // Send error response
        await sendMessage([{
          functionResponse: {
            name: actionName,
            response: { success: false, error: String(error) }
          }
        }]);
      } finally {
        setActiveAction(null);
        setActiveIngredients(new Set());
      }
    };

    // Subscribe to function call events
    (client as any).on('approvedfunctioncalls', handleApprovedFunctionCalls);
    return () => {
      (client as any).off('approvedfunctioncalls', handleApprovedFunctionCalls);
    };
  }, [client, sendMessage, setTimeline, setActiveAction, setActionTriggerCount, setActiveIngredients, setInventory, executeCombinationRef, onFinalize, onPass, inventory]);

  // Expose sendMessage function via ref for external triggering
  useEffect(() => {
    sendMessageRef.current = async (message: string) => {
      await sendMessage([{ text: message }]);
    };
    return () => {
      sendMessageRef.current = null;
    };
  }, [sendMessage, sendMessageRef]);

  // This component doesn't render anything - it just handles the CEO Agent logic
  return null;
}

// ============================================================================
// Compliance Agent Component (Layer 3)
// ============================================================================

interface ComplianceAgentProps {
  orders: Order[];
  inventory: Ingredient[];
  setOrders: React.Dispatch<React.SetStateAction<Order[]>>;
  setTimeline: React.Dispatch<React.SetStateAction<TimelineEntry[]>>;
  verifyFinalizedContractRef: React.MutableRefObject<((proposalName: string) => Promise<boolean>) | null>;
}

function ComplianceAgent({
  orders,
  inventory,
  setOrders,
  setTimeline,
  verifyFinalizedContractRef,
}: ComplianceAgentProps) {
  const { generateContent, setConfig } = useGeminiAPIContext();

  // Use refs to always access the current values (avoids stale closure)
  const ordersRef = useRef(orders);
  const inventoryRef = useRef(inventory);
  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);
  useEffect(() => {
    inventoryRef.current = inventory;
  }, [inventory]);

  // Set config on mount
  useEffect(() => {
    setConfig({
      systemInstruction: VERIFICATION_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      responseSchema: VERIFICATION_RESPONSE_SCHEMA,
      thinkingConfig: {
        thinkingBudget: 0,
      },
    });
  }, [setConfig]);

  // Expose verification function via ref
  useEffect(() => {
    verifyFinalizedContractRef.current = async (proposalName: string) => {
      // Use ref to get current orders (avoids stale closure)
      const currentOrders = ordersRef.current;

      // Find in_progress orders to check against
      const inProgressOrders = currentOrders.filter(o => o.status === 'in_progress');

      if (inProgressOrders.length === 0) {
        // No active order - return success without running verification
        setTimeline(prev => [...prev, {
          id: `verify-noorder-${Date.now()}`,
          type: 'text' as const,
          action: '',
          ingredients: [],
          result: null,
          text: `✅ Finalized "${proposalName}" (no active request)`,
          timestamp: new Date(),
        }]);
        return true; // Success, but no order to verify against
      }

      // Check each pending order for a match
      for (const order of inProgressOrders) {
        try {
          const prompt = `Request: "${order.name}"\nFinalized proposal: "${proposalName}"\n\nDoes this proposal match the request?`;

          const contents: Content[] = [
            { role: 'user', parts: [{ text: prompt }] }
          ];

          const response = await generateContent(contents);
          const text = response?.text || '{}';
          const result: VerificationResult = JSON.parse(text);

          if (result.matches && result.confidence > 0.7) {
            // Look up the emoji from inventory for the proposal
            const finalizedIngredient = findIngredientInInventory(proposalName, inventoryRef.current);
            const finalizedEmoji = finalizedIngredient?.emoji || '✅';

            // Match found! Update order to completed with the proposal's emoji
            setOrders(prev => prev.map(o =>
              o.id === order.id
                ? { ...o, status: 'completed' as const, emoji: finalizedEmoji }
                : o
            ));

            // Add success to timeline
            setTimeline(prev => [...prev, {
              id: `verify-${Date.now()}`,
              type: 'text' as const,
              action: '',
              ingredients: [],
              result: null,
              text: `✅ Compliance Verified: ${result.explanation}`,
              timestamp: new Date(),
            }]);

            return true; // Found a match, return success
          }
        } catch (error) {
          console.error('Error verifying request:', error);
        }
      }

      // No match found - keep order in_progress so model can try again
      // Add failure to timeline
      setTimeline(prev => [...prev, {
        id: `verify-fail-${Date.now()}`,
        type: 'text' as const,
        action: '',
        ingredients: [],
        result: null,
        text: `❌ Compliance Failed: "${proposalName}" doesn't match "${inProgressOrders[0].name}"`,
        timestamp: new Date(),
      }]);

      return false; // No match found, but order stays active
    };

    return () => {
      verifyFinalizedContractRef.current = null;
    };
  }, [generateContent, setOrders, setTimeline, verifyFinalizedContractRef]);

  // This component doesn't render anything
  return null;
}

// ============================================================================
// Roofing App IQ Container (Shared State)
// ============================================================================

function RoofingAppContainer() {
  // Shared state lifted up to be accessible by both agents
  const [inventory, setInventory] = useState<Ingredient[]>(STARTING_INGREDIENTS);
  const [selectedIngredients, setSelectedIngredients] = useState<Set<string>>(
    new Set(PRESELECTED_INGREDIENTS)
  );
  const [timeline, setTimeline] = useState<TimelineEntry[]>([]);
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [actionTriggerCount, setActionTriggerCount] = useState(0);
  const [activeIngredients, setActiveIngredients] = useState<Set<string>>(new Set());
  const [orders, setOrders] = useState<Order[]>(EXAMPLE_ORDERS);

  // Overlay open states - start closed
  const [logicEngineAgentOpen, setLogicEngineAgentOpen] = useState(false);
  const [ceoAgentOpen, setCEOAgentOpen] = useState(false);
  const [complianceAgentOpen, setComplianceAgentOpen] = useState(false);

  // Processing state - track if the CEO agent is actively working
  const [isProcessing, setIsProcessing] = useState(false);

  // Ref to share the Logic Engine Agent's execute function
  const executeCombinationRef = useRef<((action: RoofingAction, ingredients: string[]) => Promise<Ingredient | null>) | null>(null);

  // Ref to trigger CEO agent from order buttons
  const sendCEOMessageRef = useRef<((message: string) => void) | null>(null);

  // Ref to trigger compliance agent
  const verifyFinalizedContractRef = useRef<((proposalName: string) => Promise<boolean>) | null>(null);

  // Callback for "Process with Gemini" button - also opens CEO Agent overlay (except on mobile)
  const handleProcessWithGemini = useCallback((orderName: string) => {
    setIsProcessing(true); // Set processing state immediately
    // Open CEO Agent and close others (only one agent window at a time)
    // Skip auto-opening on mobile to avoid obscuring the main UI
    const isMobile = window.innerWidth < 600;
    if (!isMobile) {
      setCEOAgentOpen(true);
      setLogicEngineAgentOpen(false);
      setComplianceAgentOpen(false);
    }
    if (sendCEOMessageRef.current) {
      sendCEOMessageRef.current(`Please process: ${orderName}`);
    }
  }, []);

  // Verification callback - called when finalize_contract() is invoked, returns success/failure
  const handleVerifyFinalizedContract = useCallback(async (proposalName: string): Promise<boolean> => {
    if (verifyFinalizedContractRef.current) {
      const result = await verifyFinalizedContractRef.current(proposalName);
      setIsProcessing(false); // Clear processing state after verification
      return result;
    }
    setIsProcessing(false);
    return false;
  }, []);

  // Callback for adding a new custom order
  const handleAddOrder = useCallback((orderName: string) => {
    const newOrder: Order = {
      id: `order-${Date.now()}`,
      name: orderName,
      emoji: '📋', // Empty notepad emoji for new orders
      difficulty: 'intermediate',
      status: 'not_started',
    };
    // Deselect any in_progress or failed orders, then add the new one
    setOrders(prev => [
      ...prev.map(order =>
        order.status === 'in_progress' || order.status === 'failed'
          ? { ...order, status: order.status === 'in_progress' ? 'not_started' as const : order.status }
          : order
      ),
      newOrder
    ]);
  }, []);

  // Callback for picking up an order (changes to in_progress)
  const handlePickUp = useCallback((orderId: string) => {
    setOrders(prev => prev.map(order => {
      // The order being picked up becomes in_progress
      if (order.id === orderId) {
        return { ...order, status: 'in_progress' as const };
      }
      // Any other in_progress order gets reset to not_started
      if (order.status === 'in_progress') {
        return { ...order, status: 'not_started' as const };
      }
      return order;
    }));
  }, []);

  // Top application mode navigation
  const [activeAppMode, setActiveAppMode] = useState<'pitch_audit' | 'workflow'>('pitch_audit');

  // Callback for passing on an order (marks it as failed)
  const handlePass = useCallback(() => {
    setOrders(prev => prev.map(order =>
      order.status === 'in_progress'
        ? { ...order, status: 'failed' as const, finalOutcome: 'Escalated to human' }
        : order
    ));
  }, []);

  // Handler for actions triggered from Pitch Audit View (e.g. order certified report)
  const handleExecuteAgentActionFromAudit = useCallback((actionName: string, inputs: any) => {
    if (actionName === 'order_certified_report') {
      const addr = inputs.address || '7712 Weatherford Trace, McKinney TX';
      const vendor = inputs.vendor || 'EagleView';
      const newIngredient: Ingredient = {
        name: `Certified Report (${vendor} #EV-88219)`,
        emoji: '📑',
      };
      setInventory(prev => [newIngredient, ...prev]);
      setTimeline(prev => [...prev, {
        id: `report-${Date.now()}`,
        timestamp: new Date(),
        action: 'order_certified_report',
        ingredients: [addr, `${vendor} Invoiced $28.56`],
        result: newIngredient,
        text: `📑 Certified report ordered for ${addr} through ABC Supply ($28.56 actual cost). Layer 1 order dispatched.`,
      }]);
    }
  }, []);

  return (
    <div className="app-container">
      {/* Top Application Mode Navigation Switcher */}
      <nav className="top-mode-nav-bar">
        <div className="mode-brand-group">
          <div className="brand-icon-pill">📐</div>
          <div>
            <div className="brand-title-text">Nimbus Roofing IQ</div>
            <div className="brand-domain-tag">nimbusroofing.com · Agent-CEO Platform</div>
          </div>
        </div>

        <div className="mode-pill-buttons">
          <button
            className={`mode-toggle-btn ${activeAppMode === 'pitch_audit' ? 'active' : ''}`}
            onClick={() => setActiveAppMode('pitch_audit')}
          >
            <span>⚖️ Pitch Audit Agent</span>
            <span className="badge badge-accent">AgentRole.MEASUREMENT</span>
          </button>
          <button
            className={`mode-toggle-btn ${activeAppMode === 'workflow' ? 'active' : ''}`}
            onClick={() => setActiveAppMode('workflow')}
          >
            <span>🤖 Multi-Agent CEO Hierarchy</span>
            <span className="badge badge-secondary">ADK Console</span>
          </button>
        </div>
      </nav>

      {/* Main Mode View Switching */}
      {activeAppMode === 'pitch_audit' ? (
        <PitchAuditView onExecuteAgentAction={handleExecuteAgentActionFromAudit} />
      ) : (
        <>
          {/* Logic Engine Agent (Layer 1) - for manual processing */}
          <GeminiAPIProvider>
            <LogicEngineAgent
              inventory={inventory}
              setInventory={setInventory}
              timeline={timeline}
              setTimeline={setTimeline}
              selectedIngredients={selectedIngredients}
              setSelectedIngredients={setSelectedIngredients}
              activeAction={activeAction}
              setActiveAction={setActiveAction}
              actionTriggerCount={actionTriggerCount}
              activeIngredients={activeIngredients}
              setActiveIngredients={setActiveIngredients}
              onExecuteActionRef={executeCombinationRef}
              orders={orders}
              onProcessWithGemini={handleProcessWithGemini}
              onPickUp={handlePickUp}
              onAddOrder={handleAddOrder}
              onFinalize={handleVerifyFinalizedContract}
              onOpenLogicEngineAgent={() => {
                setLogicEngineAgentOpen(true);
                setCEOAgentOpen(false);
                setComplianceAgentOpen(false);
              }}
              onOpenCEOAgent={() => {
                setCEOAgentOpen(true);
                setLogicEngineAgentOpen(false);
                setComplianceAgentOpen(false);
              }}
              onOpenComplianceAgent={() => {
                setComplianceAgentOpen(true);
                setLogicEngineAgentOpen(false);
                setCEOAgentOpen(false);
              }}
              isProcessing={isProcessing}
              isCEOAgentOpen={ceoAgentOpen}
              isLogicEngineAgentOpen={logicEngineAgentOpen}
              isComplianceAgentOpen={complianceAgentOpen}
            />
            <GeminiDebug
              agentName="Logic Engine"
              isOpen={logicEngineAgentOpen}
              onClose={() => setLogicEngineAgentOpen(false)}
              welcomeMessage="I determine the result of business actions. I process inputs to generate new data points or documents."
              placeholder="Ask about data processing..."
              showApprovalSelector={false}
            />
          </GeminiAPIProvider>

          {/* CEO Agent (Layer 2) - for automated processing via debug console */}
          <GeminiAPIProvider>
            <CEOAgent
              inventory={inventory}
              setInventory={setInventory}
              setTimeline={setTimeline}
              setActiveAction={setActiveAction}
              setActionTriggerCount={setActionTriggerCount}
              setActiveIngredients={setActiveIngredients}
              executeCombinationRef={executeCombinationRef}
              sendMessageRef={sendCEOMessageRef}
              onFinalize={handleVerifyFinalizedContract}
              onPass={handlePass}
            />
            <GeminiDebug
              agentName="CEO Agent"
              isOpen={ceoAgentOpen}
              onClose={() => setCEOAgentOpen(false)}
              welcomeMessage="I orchestrate roofing workflows with function calls. Click 'Process' to start a request!"
              placeholder="Type a request to process..."
              initialAutoApprove={true}
              showApprovalSelector={true}
            />
          </GeminiAPIProvider>

          {/* Compliance Agent (Layer 3) - for checking final results */}
          <GeminiAPIProvider>
            <ComplianceAgent
              orders={orders}
              inventory={inventory}
              setOrders={setOrders}
              setTimeline={setTimeline}
              verifyFinalizedContractRef={verifyFinalizedContractRef}
            />
            <GeminiDebug
              agentName="Compliance Agent"
              isOpen={complianceAgentOpen}
              onClose={() => setComplianceAgentOpen(false)}
              welcomeMessage="I verify if final results match customer requirements. I'm triggered automatically when a contract is finalized."
              placeholder="Ask about compliance verification..."
              showApprovalSelector={false}
            />
          </GeminiAPIProvider>
        </>
      )}

      {/* Attribution Footer */}
      <footer className="attribution-footer">
        Ideas/feedback:{' '}
        <a href="https://x.com/cobley_ben" target="_blank" rel="noopener noreferrer">
          cobley_ben@
        </a>
      </footer>
    </div>
  );
}

// ============================================================================
// App Component
// ============================================================================

function App() {
  return <RoofingAppContainer />;
}

export default App;
