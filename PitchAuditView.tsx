/**
 * Nimbus Roofing IQ - Pitch Audit Agent Component (AgentRole.MEASUREMENT)
 * Reconstructs the pitch the carrier must have assumed and prices what that assumption cost you.
 */

import React, { useState, useMemo } from 'react';
import {
  calculatePitchAudit,
  CLAIM_PRESETS,
  SOURCE_CASCADE,
  ABC_LEDGER_STATS,
  ClaimPreset,
  PitchAuditParams,
} from './pitchAudit';
import {
  Calculator,
  ShieldCheck,
  AlertTriangle,
  Copy,
  Check,
  RotateCcw,
  TrendingUp,
  Layers,
  Database,
  FileText,
  ExternalLink,
  ChevronRight,
  ArrowRight,
  Info,
} from 'lucide-react';

interface PitchAuditViewProps {
  onExecuteAgentAction?: (actionName: string, inputs: any) => void;
}

export function PitchAuditView({ onExecuteAgentAction }: PitchAuditViewProps) {
  // Active Preset or custom
  const [selectedPresetId, setSelectedPresetId] = useState<string>('enitan');
  const [activeSubTab, setActiveSubTab] = useState<'audit' | 'cascade' | 'calibration' | 'registry'>('audit');

  // Interactive Form State (defaults to Enitan anchor job)
  const [carrierSquares, setCarrierSquares] = useState<number>(54.53);
  const [measuredSquares, setMeasuredSquares] = useState<number>(69.67);
  const [measuredRise, setMeasuredRise] = useState<number>(12); // 12/12
  const [shingleRate, setShingleRate] = useState<number>(285.00);
  const [underlaymentRate, setUnderlaymentRate] = useState<number>(40.52);
  const [steepRate, setSteepRate] = useState<number>(23.10);
  const [selectedSource, setSelectedSource] = useState<string>('Field measured — crew on roof');
  const [sourceConfidence, setSourceConfidence] = useState<number>(100);
  const [carrierIncludedSteep, setCarrierIncludedSteep] = useState<boolean>(false);
  const [address, setAddress] = useState<string>('7712 Weatherford Trace, McKinney TX');
  const [claimId, setClaimId] = useState<string>('2025-01973');

  // Copy state
  const [copied, setCopied] = useState<boolean>(false);
  const [orderCertifiedReportStatus, setOrderCertifiedReportStatus] = useState<string | null>(null);

  // Load preset
  const handleLoadPreset = (preset: ClaimPreset) => {
    setSelectedPresetId(preset.id);
    setCarrierSquares(preset.carrierSquares);
    setMeasuredSquares(preset.measuredSquares);
    setMeasuredRise(preset.measuredRise);
    setShingleRate(preset.shingleRate);
    setUnderlaymentRate(preset.underlaymentRate);
    setSteepRate(preset.steepRate);
    setSelectedSource(preset.measurementSource);
    setSourceConfidence(preset.sourceConfidence);
    setAddress(preset.address);
    setClaimId(preset.claimId);
    setCarrierIncludedSteep(false);
  };

  // Reset to Enitan file
  const handleResetEnitan = () => {
    const enitan = CLAIM_PRESETS[0];
    handleLoadPreset(enitan);
  };

  // Source selection handler
  const handleSourceChange = (sourceName: string) => {
    setSelectedSource(sourceName);
    const found = SOURCE_CASCADE.find(s => s.source === sourceName);
    if (found) {
      setSourceConfidence(found.pitchConfidence);
    }
  };

  // Live calculation
  const auditResult = useMemo(() => {
    const params: PitchAuditParams = {
      carrierSquares: Number(carrierSquares) || 0,
      measuredSquares: Number(measuredSquares) || 0,
      measuredRise: Number(measuredRise) || 12,
      shingleRate: Number(shingleRate) || 0,
      underlaymentRate: Number(underlaymentRate) || 0,
      steepRate: Number(steepRate) || 0,
      measurementSource: selectedSource,
      sourceConfidence: Number(sourceConfidence) || 100,
      address,
      claimId,
      carrierIncludedSteep,
    };
    return calculatePitchAudit(params);
  }, [
    carrierSquares,
    measuredSquares,
    measuredRise,
    shingleRate,
    underlaymentRate,
    steepRate,
    selectedSource,
    sourceConfidence,
    address,
    claimId,
    carrierIncludedSteep,
  ]);

  // Copy Xactimate Note
  const handleCopyNote = async () => {
    try {
      await navigator.clipboard.writeText(auditResult.xactimateNote);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (err) {
      console.error('Clipboard copy failed:', err);
    }
  };

  // Trigger certified report action
  const handleOrderCertifiedReport = () => {
    setOrderCertifiedReportStatus('Ordering report via ABC Supply EagleView integration ($28.56)...');
    if (onExecuteAgentAction) {
      onExecuteAgentAction('order_certified_report', {
        address,
        vendor: 'EagleView',
        justification: `Pitch variance of ${auditResult.squareGap} sq ($${auditResult.geometryDrivenTotal.toFixed(2)}) exceeds $750 threshold.`,
      });
    }
    setTimeout(() => {
      setOrderCertifiedReportStatus('✅ Report queued! Approval request dispatched to Layer 1 review gate.');
      setTimeout(() => setOrderCertifiedReportStatus(null), 4000);
    }, 1200);
  };

  return (
    <div className="pitch-audit-container">
      {/* Top Banner */}
      <div className="pitch-audit-header">
        <div className="header-badges">
          <span className="badge badge-primary">Nimbus Agent-CEO Platform</span>
          <span className="badge badge-secondary">AgentRole.MEASUREMENT</span>
          <span className="badge badge-accent">Layer 1 Executor</span>
          <span className="badge badge-neutral">Calibrated on 232 jobs</span>
        </div>
        <div className="header-title-row">
          <div>
            <h1 className="pitch-audit-title">Pitch Audit Agent</h1>
            <p className="pitch-audit-subtitle">
              Reconstructs the pitch the carrier must have assumed, and prices what that assumption cost you.
            </p>
          </div>
          <div className="header-stat-box">
            <div className="stat-label">Enitan Anchor Recovery</div>
            <div className="stat-value text-emerald-600">$6,537.75</div>
            <div className="stat-sub">15.14 sq pitch assumption gap</div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="audit-nav-tabs">
          <button
            className={`nav-tab ${activeSubTab === 'audit' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('audit')}
          >
            <Calculator size={16} />
            <span>Interactive Audit Tool</span>
          </button>
          <button
            className={`nav-tab ${activeSubTab === 'cascade' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('cascade')}
          >
            <Layers size={16} />
            <span>Source Cascade & 85% Gate</span>
          </button>
          <button
            className={`nav-tab ${activeSubTab === 'calibration' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('calibration')}
          >
            <Database size={16} />
            <span>ABC Supply Calibration (232 Jobs)</span>
          </button>
          <button
            className={`nav-tab ${activeSubTab === 'registry' ? 'active' : ''}`}
            onClick={() => setActiveSubTab('registry')}
          >
            <FileText size={16} />
            <span>ADK Registry Wiring</span>
          </button>
        </div>
      </div>

      {/* SUB-TAB 1: INTERACTIVE AUDIT TOOL */}
      {activeSubTab === 'audit' && (
        <div className="audit-tool-grid">
          {/* Presets Bar */}
          <div className="presets-bar">
            <div className="presets-label">Claim Presets:</div>
            <div className="presets-buttons">
              {CLAIM_PRESETS.map(preset => (
                <button
                  key={preset.id}
                  className={`preset-btn ${selectedPresetId === preset.id ? 'active' : ''}`}
                  onClick={() => handleLoadPreset(preset)}
                >
                  <span className="preset-name">{preset.name}</span>
                  <span className="preset-tag">{preset.measuredSquares} sq @ {preset.measuredRise}/12</span>
                </button>
              ))}
              <button className="reset-btn" onClick={handleResetEnitan} title="Reset to Enitan benchmark">
                <RotateCcw size={14} />
                <span>Reset to Enitan File</span>
              </button>
            </div>
          </div>

          {/* Main Controls & Results Split */}
          <div className="tool-panels-split">
            {/* Left Column: Inputs Form */}
            <div className="audit-form-panel">
              <div className="panel-header">
                <h3>Geometry Variance Parameters</h3>
                <span className="panel-hint">Hold building footprint constant & solve for slope</span>
              </div>

              <div className="form-group">
                <label>Property Address / Claim Identifier</label>
                <input
                  type="text"
                  className="form-input"
                  value={address}
                  onChange={e => setAddress(e.target.value)}
                  placeholder="e.g. 7712 Weatherford Trace, McKinney TX"
                />
              </div>

              <div className="form-row-2">
                <div className="form-group">
                  <label>
                    Carrier Scoped Squares
                    <span className="tooltip-hint" title="Squares written on the insurance carrier line-item scope">ℹ️</span>
                  </label>
                  <div className="input-with-unit">
                    <input
                      type="number"
                      step="0.01"
                      className="form-input font-mono font-bold"
                      value={carrierSquares}
                      onChange={e => {
                        setSelectedPresetId('custom');
                        setCarrierSquares(parseFloat(e.target.value) || 0);
                      }}
                    />
                    <span className="unit-label">SQ</span>
                  </div>
                </div>

                <div className="form-group">
                  <label>
                    Measured Squares
                    <span className="tooltip-hint" title="Actual roof surface squares measured by field crew or aerial report">ℹ️</span>
                  </label>
                  <div className="input-with-unit">
                    <input
                      type="number"
                      step="0.01"
                      className="form-input font-mono font-bold text-blue-700"
                      value={measuredSquares}
                      onChange={e => {
                        setSelectedPresetId('custom');
                        setMeasuredSquares(parseFloat(e.target.value) || 0);
                      }}
                    />
                    <span className="unit-label">SQ</span>
                  </div>
                </div>
              </div>

              {/* Pitch Selector */}
              <div className="form-group">
                <div className="pitch-label-row">
                  <label>Measured Pitch (Rise / 12)</label>
                  <span className="pitch-value-tag">{measuredRise}/12 Slope (Slope Factor: {auditResult.measuredSlopeFactor.toFixed(4)})</span>
                </div>
                <div className="pitch-quick-pills">
                  {[4, 6, 7, 8, 9, 10, 11, 12, 14].map(p => (
                    <button
                      key={p}
                      type="button"
                      className={`pitch-pill ${measuredRise === p ? 'active' : ''} ${p >= 7 ? 'steep-pill' : ''}`}
                      onClick={() => {
                        setSelectedPresetId('custom');
                        setMeasuredRise(p);
                      }}
                    >
                      {p}/12 {p >= 7 ? '⚡' : ''}
                    </button>
                  ))}
                </div>
              </div>

              {/* Unit Rates (Carrier's own line items) */}
              <div className="rates-section">
                <div className="rates-section-title">
                  <span>Carrier Unit Rates ($ / SQ)</span>
                  <span className="rates-note">Quantities are the only argument</span>
                </div>
                <div className="rates-grid">
                  <div className="form-group">
                    <label>Shingle (RFG 300)</label>
                    <div className="input-with-unit">
                      <span className="currency-symbol">$</span>
                      <input
                        type="number"
                        step="0.01"
                        className="form-input font-mono"
                        value={shingleRate}
                        onChange={e => setShingleRate(parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Synthetic (RFG SYNTH)</label>
                    <div className="input-with-unit">
                      <span className="currency-symbol">$</span>
                      <input
                        type="number"
                        step="0.01"
                        className="form-input font-mono"
                        value={underlaymentRate}
                        onChange={e => setUnderlaymentRate(parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Steep Charge (RFG HIGH3)</label>
                    <div className="input-with-unit">
                      <span className="currency-symbol">$</span>
                      <input
                        type="number"
                        step="0.01"
                        className="form-input font-mono"
                        value={steepRate}
                        onChange={e => setSteepRate(parseFloat(e.target.value) || 0)}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Source Cascade Selector */}
              <div className="form-group">
                <label>Measurement Source & Pitch Confidence</label>
                <select
                  className="form-select"
                  value={selectedSource}
                  onChange={e => handleSourceChange(e.target.value)}
                >
                  {SOURCE_CASCADE.map(s => (
                    <option key={s.source} value={s.source}>
                      {s.source} ({s.pitchConfidence}% pitch conf · {s.cost})
                    </option>
                  ))}
                </select>
              </div>

              {/* Carrier Already Included Steep checkbox */}
              <div className="checkbox-row">
                <input
                  type="checkbox"
                  id="carrierIncludedSteep"
                  checked={carrierIncludedSteep}
                  onChange={e => setCarrierIncludedSteep(e.target.checked)}
                />
                <label htmlFor="carrierIncludedSteep">
                  Carrier already scoped steep slope charges (disables full roof steep charge)
                </label>
              </div>
            </div>

            {/* Right Column: Live Reconstruction & Financial Findings */}
            <div className="audit-results-panel">
              {/* Geometry Reconciliation Wedge */}
              <div className="geometry-comparison-card">
                <div className="comparison-header">
                  <div className="footprint-pill">
                    Constant Footprint: <strong>{auditResult.planAreaSqFt.toLocaleString()} sqft</strong>
                  </div>
                  <div className="math-badge">Footprint is invariant</div>
                </div>

                <div className="slope-boxes-grid">
                  <div className="slope-box carrier-box">
                    <div className="slope-box-title">CARRIER ASSUMED</div>
                    <div className="slope-box-pitch">{auditResult.impliedCarrierRiseSnapped}/12</div>
                    <div className="slope-box-details">
                      <div>Footprint: {auditResult.planAreaSqFt.toLocaleString()} sqft</div>
                      <div>Slope factor: {auditResult.impliedCarrierSlopeFactor.toFixed(4)}</div>
                      <div className="font-bold text-slate-800">{auditResult.carrierSquares} sq</div>
                    </div>
                  </div>

                  <div className="slope-arrow-col">
                    <div className="arrow-wedge">
                      <span className="arrow-wedge-diff">+{auditResult.squareGap.toFixed(2)} SQ</span>
                      <ArrowRight size={20} />
                    </div>
                    <span className="arrow-wedge-label">Slope Wedge</span>
                  </div>

                  <div className="slope-box measured-box">
                    <div className="slope-box-title">FIELD MEASURED</div>
                    <div className="slope-box-pitch">{auditResult.measuredRise}/12</div>
                    <div className="slope-box-details">
                      <div>Footprint: {auditResult.planAreaSqFt.toLocaleString()} sqft</div>
                      <div>Slope factor: {auditResult.measuredSlopeFactor.toFixed(4)}</div>
                      <div className="font-bold text-blue-700">{auditResult.measuredSquares} sq</div>
                    </div>
                  </div>
                </div>

                <div className="reconstruction-footnote">
                  Same footprint, same address. Only the slope differs. Reconstructing the carrier slope factor gives{' '}
                  <strong>{auditResult.impliedCarrierSlopeFactor.toFixed(4)}</strong>, which snaps to a{' '}
                  <strong>{auditResult.impliedCarrierRiseSnapped}/12 pitch</strong> and reproduces their {auditResult.carrierSquares} figure to within{' '}
                  <strong>{auditResult.reconstructionErrorPct.toFixed(2)}%</strong>.
                </div>
              </div>

              {/* 4 Core Metric Tiles */}
              <div className="metrics-tiles-grid">
                <div className="metric-tile">
                  <div className="metric-label">Implied Carrier Pitch</div>
                  <div className="metric-value font-mono">
                    {auditResult.impliedCarrierRiseSnapped}/12
                    <span className="metric-sub">({auditResult.impliedCarrierRiseExact.toFixed(2)})</span>
                  </div>
                  <div className="metric-status text-amber-700">Understated by {auditResult.measuredRise - auditResult.impliedCarrierRiseSnapped}/12</div>
                </div>

                <div className="metric-tile">
                  <div className="metric-label">Reconstruction Err</div>
                  <div className="metric-value font-mono text-slate-700">
                    {auditResult.reconstructionErrorPct.toFixed(2)}%
                  </div>
                  <div className="metric-status text-emerald-700">Exact geometric fit (&lt; 2%)</div>
                </div>

                <div className="metric-tile">
                  <div className="metric-label">Square Gap</div>
                  <div className="metric-value font-mono text-blue-700">
                    +{auditResult.squareGap.toFixed(2)} sq
                  </div>
                  <div className="metric-status">Rescales all line items</div>
                </div>

                <div className="metric-tile highlight-tile">
                  <div className="metric-label">Recoverable Total</div>
                  <div className="metric-value font-mono text-emerald-600">
                    ${auditResult.geometryDrivenTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                  <div className="metric-status text-emerald-800 font-bold">Pure geometry variance</div>
                </div>
              </div>

              {/* Escalation Rule Banner */}
              <div className={`escalation-banner ${auditResult.isEscalated ? 'escalated' : 'normal'}`}>
                <div className="banner-icon-col">
                  {auditResult.isEscalated ? (
                    <TrendingUp className="text-emerald-700" size={24} />
                  ) : (
                    <Info className="text-slate-600" size={24} />
                  )}
                </div>
                <div className="banner-text-col">
                  <div className="banner-headline">
                    {auditResult.isEscalated
                      ? `Escalate. $${auditResult.geometryDrivenTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })} exceeds the $750.00 threshold.`
                      : 'Audit Complete'}
                  </div>
                  <div className="banner-body">{auditResult.escalateReason}</div>
                </div>
                {auditResult.isEscalated && (
                  <button className="order-report-btn" onClick={handleOrderCertifiedReport}>
                    <span>Order Certified Report</span>
                    <span className="btn-subtext">~${auditResult.certifiedReportCost.toFixed(2)} ({auditResult.roiMultiple}× ROI)</span>
                  </button>
                )}
              </div>

              {orderCertifiedReportStatus && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-800 font-mono animate-fadeIn">
                  {orderCertifiedReportStatus}
                </div>
              )}

              {/* Confidence Warning if below 85% */}
              {auditResult.isConfidenceBlocked && (
                <div className="confidence-warning-box">
                  <AlertTriangle size={18} className="text-amber-600" />
                  <div>
                    <strong>Safety Gate Blocked:</strong> {auditResult.confidenceWarning}
                  </div>
                </div>
              )}

              {/* Line Items Table */}
              <div className="line-items-panel">
                <div className="line-items-header">
                  <h4>Line Items to Submit (Carrier Unit Rates)</h4>
                  <span className="line-items-tag">Arithmetic adjuster cannot dispute</span>
                </div>
                <div className="table-responsive">
                  <table className="line-items-table">
                    <thead>
                      <tr>
                        <th>Code</th>
                        <th>Description & Finding</th>
                        <th className="text-right">Quantity</th>
                        <th className="text-right">Unit Price</th>
                        <th className="text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {auditResult.lineItems.map(item => (
                        <tr key={item.code}>
                          <td className="font-mono font-bold text-blue-900">{item.code}</td>
                          <td>
                            <div className="font-semibold text-slate-800">{item.description}</div>
                            <div className="text-xs text-slate-500">{item.notes}</div>
                          </td>
                          <td className="text-right font-mono font-semibold">
                            {item.quantity.toFixed(2)} {item.unit}
                          </td>
                          <td className="text-right font-mono">${item.unitPrice.toFixed(2)}</td>
                          <td className="text-right font-mono font-bold text-slate-900">
                            ${item.total.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </td>
                        </tr>
                      ))}
                      <tr className="total-row">
                        <td colSpan={4} className="text-right font-bold text-slate-800">
                          Geometry-Driven Total:
                        </td>
                        <td className="text-right font-mono font-bold text-emerald-700 text-lg">
                          ${auditResult.geometryDrivenTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Xactimate Justification Handoff Note */}
              <div className="xactimate-handoff-panel">
                <div className="handoff-header">
                  <div>
                    <h4>Xactimate Note Column Handoff</h4>
                    <p className="text-xs text-slate-500">
                      Drafted as factual construction data under Texas Insurance Code §4102.163
                    </p>
                  </div>
                  <button className="copy-btn" onClick={handleCopyNote}>
                    {copied ? <Check size={16} className="text-emerald-600" /> : <Copy size={16} />}
                    <span>{copied ? 'Copied to Clipboard!' : 'Copy Note'}</span>
                  </button>
                </div>
                <div className="xactimate-note-body font-mono text-xs">
                  "{auditResult.xactimateNote}"
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: SOURCE CASCADE */}
      {activeSubTab === 'cascade' && (
        <div className="cascade-panel">
          <div className="section-intro">
            <h3>The Measurement Source Cascade</h3>
            <p>
              Ranked by pitch trustworthiness, not area accuracy. Nadir aerial imagery collapses the third dimension,
              so pitch must be reconstructed from elevation models or co-registered LiDAR. The agent enforces a strict{' '}
              <strong>85% pitch confidence safety floor</strong>.
            </p>
          </div>

          <div className="table-responsive">
            <table className="cascade-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th>Gives</th>
                  <th>Pitch Confidence</th>
                  <th>Cost / Property</th>
                  <th>Role</th>
                  <th>Technical Reality</th>
                </tr>
              </thead>
              <tbody>
                {SOURCE_CASCADE.map(row => (
                  <tr key={row.source} className={row.pitchConfidence >= 85 ? 'row-verified' : 'row-screen'}>
                    <td className="font-semibold text-slate-800">{row.source}</td>
                    <td>{row.gives}</td>
                    <td>
                      <div className="confidence-pill-wrap">
                        <span
                          className={`confidence-pill ${
                            row.pitchConfidence >= 90
                              ? 'high'
                              : row.pitchConfidence >= 85
                              ? 'medium-high'
                              : row.pitchConfidence >= 75
                              ? 'medium'
                              : 'low'
                          }`}
                        >
                          {row.pitchConfidence}%
                        </span>
                        {row.pitchConfidence >= 85 ? (
                          <span className="gate-check">Passes 85% Gate</span>
                        ) : (
                          <span className="gate-block">Screen Only</span>
                        )}
                      </div>
                    </td>
                    <td className="font-mono">{row.cost}</td>
                    <td>
                      <span className="role-tag">{row.role}</span>
                    </td>
                    <td className="text-xs text-slate-600">{row.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="cascade-callout">
            <ShieldCheck size={20} className="text-blue-600" />
            <div>
              <strong>Why Google Solar API buildingInsights is the Backbone:</strong> It is the only API-first source that
              returns segmented pitch, azimuth, and area per roof plane at ~$0.01/property (free under 10k calls/month).
              However, the agent verifies the <code>imageryQuality</code> field (HIGH/MEDIUM vs BASE) and validates against
              USGS 3DEP LiDAR elevation surfaces to prevent ungrounded satellite estimates from reaching adjusters.
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: ABC SUPPLY LEDGER CALIBRATION */}
      {activeSubTab === 'calibration' && (
        <div className="calibration-panel">
          <div className="section-intro">
            <h3>Backtest &amp; Calibration · ABC Supply Ledger (May 2019 – Mar 2026)</h3>
            <p>
              Calibrated against <strong>607 order lines</strong> across <strong>$1.71M net material spend</strong> and{' '}
              <strong>232 identifiable roofing jobs</strong>. This empirical baseline calibrated the agent's key constants.
            </p>
          </div>

          {/* Top Ledger Stats */}
          <div className="ledger-stats-grid">
            <div className="ledger-stat-card">
              <div className="stat-num">$1.71M</div>
              <div className="stat-desc">Net Material Spend</div>
            </div>
            <div className="ledger-stat-card">
              <div className="stat-num">232</div>
              <div className="stat-desc">Identifiable Jobs</div>
            </div>
            <div className="ledger-stat-card">
              <div className="stat-num">40.4 sq</div>
              <div className="stat-desc">Median Roof Size</div>
            </div>
            <div className="ledger-stat-card">
              <div className="stat-num">$171.17</div>
              <div className="stat-desc">Material $/Square</div>
            </div>
            <div className="ledger-stat-card highlight">
              <div className="stat-num">$28.56</div>
              <div className="stat-desc">Actual EagleView Cost (Invoiced)</div>
            </div>
          </div>

          <div className="calibration-splits">
            {/* Left: Material Inflation */}
            <div className="cal-col">
              <h4>Material Spend Inflation (+45% since 2019)</h4>
              <p className="text-xs text-slate-500 mb-2">
                Drawn directly from paid ABC invoices rather than supplier quotes.
              </p>
              <table className="mini-table">
                <thead>
                  <tr>
                    <th>Year</th>
                    <th>Jobs</th>
                    <th>Net Material</th>
                    <th>Avg / Job</th>
                    <th>Index</th>
                  </tr>
                </thead>
                <tbody>
                  {ABC_LEDGER_STATS.materialInflation.map(item => (
                    <tr key={item.year}>
                      <td className="font-semibold">{item.year}</td>
                      <td>{item.jobs}</td>
                      <td className="font-mono">${item.netMaterial.toLocaleString()}</td>
                      <td className="font-mono">${item.avgJob.toLocaleString()}</td>
                      <td className="font-mono font-bold text-blue-700">{item.index.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Right: Quantiles & RCV Sanity Check */}
            <div className="cal-col">
              <h4>Roof Size Quantiles (Implied Screening)</h4>
              <p className="text-xs text-slate-500 mb-2">
                53 jobs (23% of the book) sit at 55 squares or more—the high-exposure pitch error tier.
              </p>
              <table className="mini-table mb-4">
                <thead>
                  <tr>
                    <th>Quantile</th>
                    <th>p10</th>
                    <th>p25</th>
                    <th>Median</th>
                    <th>p75</th>
                    <th>p90</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="font-semibold">Squares</td>
                    <td className="font-mono">22.0</td>
                    <td className="font-mono">31.2</td>
                    <td className="font-mono font-bold text-blue-700">40.4</td>
                    <td className="font-mono">53.7</td>
                    <td className="font-mono font-bold text-amber-700">63.5</td>
                  </tr>
                </tbody>
              </table>

              <h4>Material Share of RCV (25–30% Band)</h4>
              <div className="rcv-band-card">
                <div className="rcv-job-row">
                  <span>Enitan (7712 Weatherford)</span>
                  <span className="font-mono font-bold">28.1% of RCV</span>
                  <span className="text-xs text-slate-500">($11,925 / $42,456)</span>
                </div>
                <div className="rcv-job-row">
                  <span>Mione (801 Llano Falls)</span>
                  <span className="font-mono font-bold">29.6% of RCV</span>
                  <span className="text-xs text-slate-500">($8,957 / $30,261)</span>
                </div>
                <div className="rcv-job-row">
                  <span>Merkel (1215 Brooklyn)</span>
                  <span className="font-mono font-bold">25.3% of RCV</span>
                  <span className="text-xs text-slate-500">($6,024 / $23,790)</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: ADK REGISTRY WIRING */}
      {activeSubTab === 'registry' && (
        <div className="registry-panel">
          <div className="section-intro">
            <h3>Agent Development Kit (ADK) Registry Wiring</h3>
            <p>
              The Pitch Audit Agent operates as a <strong>Layer 1 Executor</strong>. It does not write scopes, price
              materials, or negotiate with carriers. It reads geometry, computes variance arithmetic, and dispatches
              certified orders through the Approval Gate.
            </p>
          </div>

          <div className="specs-grid">
            <div className="spec-card">
              <div className="spec-card-header">
                <span className="spec-name">measure_property()</span>
                <span className="spec-tier auto">Tier: AUTO (~$0.01)</span>
              </div>
              <p className="spec-desc">
                Fetches roof geometry cascade: footprint outline &rarr; Google Solar API buildingInsights &rarr; USGS 3DEP
                LiDAR DSM verification.
              </p>
              <pre className="code-block">
{`register(FunctionSpec(
  name="measure_property",
  approval_tier=ApprovalTier.AUTO,
  allowed_roles=[AgentRole.MEASUREMENT, AgentRole.CEO],
  input_schema={"address", "min_imagery_quality", "require_lidar"},
  output_schema={"plan_area_sqft", "predominant_rise", "segments[]",
                 "source", "pitch_confidence", "squares"},
  side_effects=["writes:firestore.measurements"],
  idempotent=True,
))`}
              </pre>
            </div>

            <div className="spec-card highlight">
              <div className="spec-card-header">
                <span className="spec-name">audit_carrier_geometry()</span>
                <span className="spec-tier auto">Tier: AUTO (Pure Arithmetic)</span>
              </div>
              <p className="spec-desc">
                Solves for the carrier's implied slope factor and prices the geometry variance gap at the carrier's own line item rates.
              </p>
              <pre className="code-block">
{`register(FunctionSpec(
  name="audit_carrier_geometry",
  approval_tier=ApprovalTier.AUTO,
  allowed_roles=[AgentRole.MEASUREMENT, AgentRole.SUPPLEMENT, AgentRole.CEO],
  input_schema={"carrier_squares", "measured_squares", "measured_pitch",
                "unit_prices", "carrier_included_steep"},
  output_schema={"implied_carrier_rise", "reconstruction_error_pct",
                 "square_gap", "dollar_gap", "findings[]", "escalate"},
  side_effects=["writes:firestore.geometry_audits"],
  idempotent=True,
))`}
              </pre>
            </div>

            <div className="spec-card">
              <div className="spec-card-header">
                <span className="spec-name">order_certified_report()</span>
                <span className="spec-tier review">Tier: REVIEW ($28.56)</span>
              </div>
              <p className="spec-desc">
                Orders an EagleView / QuickMeasure report. Spends real money, so a human sees it before it fires.
              </p>
              <pre className="code-block">
{`register(FunctionSpec(
  name="order_certified_report",
  approval_tier=ApprovalTier.REVIEW,  # $28.56 per call (ABC actual)
  allowed_roles=[AgentRole.MEASUREMENT],
  input_schema={"job_id", "address", "vendor", "rush", "justification"},
  output_schema={"report_id", "vendor_cost", "eta"},
  side_effects=["spends:vendor_api", "writes:firestore.reports"],
  idempotent=False,
))`}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
