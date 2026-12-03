/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
*/

/**
 * Roofing IQ / Nimbus Roofing Agent System - Constants and Types
 */

import { Type } from '@google/genai';

// ============================================================================
// Types
// ============================================================================

export interface Ingredient {
  name: string;
  emoji: string;
}

export interface RoofingAction {
  name: string;           // Function name (alphanumeric + underscores)
  displayName: string;    // Human-readable name
  emoji: string;
}

export interface CombinationResult {
  result_name: string;
  emoji: string;
}

export interface TimelineEntry {
  id: string;
  timestamp: Date;
  // Text from model response (shown above/below action)
  text?: string;
  // Action from function call
  action?: string;
  ingredients?: string[];
  result?: Ingredient | null;  // null when loading
}

export type OrderDifficulty = 'easy' | 'intermediate' | 'difficult';

export interface Order {
  id: string;
  name: string;
  emoji: string;
  difficulty: OrderDifficulty;
  status: 'not_started' | 'in_progress' | 'completed' | 'failed';
  finalOutcome?: string;  // What was actually finalized (for failed requests)
}

export interface VerificationResult {
  matches: boolean;
  confidence: number;
  explanation: string;
}

export const EXAMPLE_ORDERS: Order[] = [
  { id: 'order-enitan', name: 'Pitch Audit: 7712 Weatherford (Enitan Claim)', emoji: '📐', difficulty: 'difficult', status: 'not_started' },
  { id: 'order-1', name: 'Full Roof Quote', emoji: '🏠', difficulty: 'easy', status: 'not_started' },
  { id: 'order-2', name: 'Storm Damage Assessment', emoji: '⛈️', difficulty: 'intermediate', status: 'not_started' },
  { id: 'order-3', name: 'Commercial Flat Roof Proposal', emoji: '🏢', difficulty: 'difficult', status: 'not_started' },
];

// ============================================================================
// Helper Functions
// ============================================================================

/** Sanitize action name for function declarations: "deep fry" → "deep_fry" */
export function sanitizeName(name: string): string {
  return name.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_]/g, '');
}

/** Create RoofingAction from simple tool definition */
function createAction(name: string, emoji: string): RoofingAction {
  return {
    name: sanitizeName(name),
    displayName: name,
    emoji,
  };
}

// ============================================================================
// Roofing Business Actions (Tools)
// ============================================================================

export const ROOFING_ACTIONS: RoofingAction[] = [
  // Measurement & Pitch Audit (AgentRole.MEASUREMENT)
  createAction('audit_carrier_geometry', '⚖️'),
  createAction('measure_property', '🛰️'),
  createAction('order_certified_report', '📑'),

  // Data Retrieval
  createAction('get_customer_profile', '👤'),
  createAction('fetch_property_images', '📸'),
  createAction('check_weather_history', '🌪️'),
  createAction('lookup_material_inventory', '📦'),
  
  // Analysis
  createAction('calculate_roof_pitch', '📐'),
  createAction('estimate_square_footage', '📏'),
  createAction('detect_storm_damage', '🔍'),
  createAction('analyze_shingle_wear', '🏚️'),
  
  // Financials
  createAction('calculate_labor_costs', '👷'),
  createAction('generate_material_list', '📝'),
  createAction('apply_insurance_deductible', '💰'),
  createAction('create_quote_draft', '📄'),
  
  // Logistics
  createAction('schedule_drone_flight', '🛸'),
  createAction('book_on_site_inspection', '📅'),
  createAction('verify_permit_requirements', '📜'),
  
  // Communication
  createAction('send_proposal_email', '📧'),
  createAction('notify_sales_rep', '📱'),
  createAction('finalize_contract', '✍️'),
  
  // System
  createAction('pass', '🏳️'),
];

// ============================================================================
// Starting Data Points (Materials/Context)
// ============================================================================

export const STARTING_INGREDIENTS: Ingredient[] = [
  // Customer Info
  { name: 'Customer Name', emoji: '👤' },
  { name: 'Property Address', emoji: '📍' },
  { name: 'Zip Code', emoji: '📮' },
  
  // Materials
  { name: 'Asphalt Shingles', emoji: '⬛' },
  { name: 'Metal Roofing', emoji: '💿' },
  { name: 'Clay Tiles', emoji: '🧱' },
  { name: 'Underlayment', emoji: '📜' },
  { name: 'Flashing', emoji: '🥈' },
  
  // Data Sources
  { name: 'Satellite Imagery', emoji: '🛰️' },
  { name: 'LIDAR Data', emoji: '📡' },
  { name: 'Historical Storm Data', emoji: '⛈️' },
  { name: 'Local Building Codes', emoji: '🏛️' },
];

export const PRESELECTED_INGREDIENTS = ['Customer Name', 'Property Address', 'Zip Code'];

// ============================================================================
// Combination Agent Configuration
// ============================================================================

export const COMBINATION_SYSTEM_INSTRUCTION = `You are a Roofing IQ logic engine. Given a business action and input data, 
determine what specific output or document results from this process.

Return a JSON object with:
- result_name: The name of the resulting data point or document (1-3 words)
- emoji: A single emoji that represents the result

Example: Action 'estimate_square_footage' + 'Satellite Imagery' -> '3200 sq ft Area', '📏'`;

export const COMBINATION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    result_name: { type: Type.STRING },
    emoji: { type: Type.STRING }
  },
  required: ['result_name', 'emoji']
};

// ============================================================================
// Verification Agent Configuration
// ============================================================================

export const VERIFICATION_SYSTEM_INSTRUCTION = `You are a Roofing Compliance Assistant. 
Given a target goal (e.g., "Full Roof Quote") and a final output (e.g., "Final Proposal PDF"), 
determine if the goal has been successfully met.

Return a JSON object with:
- matches: true if the goal is met, false otherwise
- confidence: a number from 0 to 1
- explanation: a brief explanation of your reasoning`;

export const VERIFICATION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    matches: { type: Type.BOOLEAN },
    confidence: { type: Type.NUMBER },
    explanation: { type: Type.STRING }
  },
  required: ['matches', 'confidence', 'explanation']
};

// ============================================================================
// Roofing Agent Configuration
// ============================================================================

export function generateRoofingTools() {
  const functionDeclarations = ROOFING_ACTIONS.map(action => {
    // Special case for 'finalize_contract' - similar to a 'serve' action in other contexts
    if (action.name === 'finalize_contract') {
      return {
        name: 'finalize_contract',
        description: `${action.emoji} Finalize and send the contract for the specified proposal.`,
        parameters: {
          type: Type.OBJECT,
          properties: {
            proposal: {
              type: Type.STRING,
              description: 'Name of the proposal document to finalize'
            }
          },
          required: ['proposal']
        }
      };
    }

    if (action.name === 'audit_carrier_geometry') {
      return {
        name: 'audit_carrier_geometry',
        description: `⚖️ Solve for the carrier's implied slope factor, reconstruct pitch, and price the geometry variance gap at the carrier's own line item rates.`,
        parameters: {
          type: Type.OBJECT,
          properties: {
            carrier_squares: {
              type: Type.NUMBER,
              description: 'Carrier scoped squares (e.g. 54.53)'
            },
            measured_squares: {
              type: Type.NUMBER,
              description: 'Field or aerial measured squares (e.g. 69.67)'
            },
            measured_pitch: {
              type: Type.NUMBER,
              description: 'Measured roof pitch rise over 12 (e.g. 12 for 12/12)'
            },
            shingle_rate: {
              type: Type.NUMBER,
              description: 'Shingle unit price per square in dollars (e.g. 285.00)'
            },
            underlayment_rate: {
              type: Type.NUMBER,
              description: 'Synthetic underlayment unit price per square in dollars (e.g. 40.52)'
            },
            steep_rate: {
              type: Type.NUMBER,
              description: 'Steep charge rate per square in dollars (e.g. 23.10)'
            }
          },
          required: ['carrier_squares', 'measured_squares', 'measured_pitch']
        }
      };
    }

    if (action.name === 'measure_property') {
      return {
        name: 'measure_property',
        description: `🛰️ Fetch roof geometry for an address across the source cascade: Microsoft footprints -> Google Solar API buildingInsights -> USGS 3DEP LiDAR DSM verification.`,
        parameters: {
          type: Type.OBJECT,
          properties: {
            address: {
              type: Type.STRING,
              description: 'Property address to measure (e.g. 7712 Weatherford Trace, McKinney TX)'
            },
            min_imagery_quality: {
              type: Type.STRING,
              description: 'Minimum acceptable Google Solar API imagery quality (HIGH, MEDIUM, BASE)'
            },
            require_lidar: {
              type: Type.BOOLEAN,
              description: 'Require 3DEP or NCTCOG LiDAR elevation surface verification'
            }
          },
          required: ['address']
        }
      };
    }

    if (action.name === 'order_certified_report') {
      return {
        name: 'order_certified_report',
        description: `📑 Order an EagleView / GAF QuickMeasure certified report ($28.56 actual invoiced ABC Supply rate) to eliminate measurement disputes with adjusters.`,
        parameters: {
          type: Type.OBJECT,
          properties: {
            address: {
              type: Type.STRING,
              description: 'Property address for the certified measurement report'
            },
            vendor: {
              type: Type.STRING,
              description: 'Vendor name (EagleView or GAF QuickMeasure)'
            },
            justification: {
              type: Type.STRING,
              description: 'Business justification (e.g. disputed gap exceeds $750 threshold)'
            }
          },
          required: ['address']
        }
      };
    }

    if (action.name === 'pass') {
      return {
        name: 'pass',
        description: `${action.emoji} Escalate to a human agent. Use this if the automated tools cannot resolve the customer request.`,
        parameters: {
          type: Type.OBJECT,
          properties: {},
          required: []
        }
      };
    }

    // Standard business action
    return {
      name: action.name,
      description: `${action.emoji} Execute the '${action.displayName}' process.`,
      parameters: {
        type: Type.OBJECT,
        properties: {
          inputs: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Data points or materials used as input (must exist in current context)'
          }
        },
        required: ['inputs']
      }
    };
  });

  return [{ functionDeclarations }] as any;
}

export function buildRoofingAgentSystemInstruction(inventory: Ingredient[]): string {
  const actionList = ROOFING_ACTIONS.map(a => `${a.emoji} ${a.name}()`).join(', ');
  const inventoryList = inventory.map(i => `${i.emoji} ${i.name}`).join(', ');

  return `You are the Nimbus Roofing CEO Agent (Agent-CEO). You orchestrate complex roofing workflows using specialized tools.

**Available Business Actions:**
${actionList}

**Your Task:**
When a customer request comes in, plan and execute the necessary steps.
Explain your strategic reasoning in one short sentence, then call a function.

**CRITICAL: ONE FUNCTION CALL PER TURN**
You MUST call exactly ONE function per response. Wait for the result before proceeding.

**Rules:**
- Only use data points or materials available in the current context.
- Each action produces a new data point or document added to the context.
- Call finalize_contract() when the proposal is ready to be sent to the customer.
- Call pass() to escalate to a human if the automation is blocked.

**Current Context (Data/Materials):**
${inventoryList}

Be professional, efficient, and accurate.`;
}
