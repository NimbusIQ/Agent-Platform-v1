/**
 * Nimbus Roofing IQ - Pitch Audit Engine & Mathematical Model
 * AgentRole.MEASUREMENT · Layer 1 Executor
 */

export interface PitchAuditParams {
  carrierSquares: number;
  measuredSquares: number;
  measuredRise: number; // e.g. 12 for 12/12
  shingleRate: number;
  underlaymentRate: number;
  steepRate: number;
  measurementSource: string;
  sourceConfidence: number; // 0 to 100
  address?: string;
  claimId?: string;
  customerName?: string;
  carrierIncludedSteep?: boolean;
}

export interface LineItem {
  code: string;
  description: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  total: number;
  notes: string;
}

export interface PitchAuditResult {
  planAreaSqFt: number;
  measuredSlopeFactor: number;
  carrierSquares: number;
  measuredSquares: number;
  measuredRise: number;
  impliedCarrierSlopeFactor: number;
  impliedCarrierRiseExact: number;
  impliedCarrierRiseSnapped: number;
  reconstructedSquares: number;
  reconstructionErrorPct: number;
  squareGap: number;
  hasSteepOmission: boolean;
  lineItems: LineItem[];
  geometryDrivenTotal: number;
  isEscalated: boolean;
  escalateReason: string;
  certifiedReportCost: number;
  roiMultiple: number;
  isConfidenceBlocked: boolean;
  confidenceWarning: string;
  xactimateNote: string;
}

export interface ClaimPreset {
  id: string;
  name: string;
  address: string;
  claimId: string;
  carrierSquares: number;
  measuredSquares: number;
  measuredRise: number;
  shingleRate: number;
  underlaymentRate: number;
  steepRate: number;
  measurementSource: string;
  sourceConfidence: number;
  netMaterialSpend: number;
  revisedRcv: number;
  materialSharePct: number;
}

export const CLAIM_PRESETS: ClaimPreset[] = [
  {
    id: 'enitan',
    name: 'Femi Edowu Enitan (Anchor Job)',
    address: '7712 Weatherford Trace, McKinney TX',
    claimId: '2025-01973',
    carrierSquares: 54.53,
    measuredSquares: 69.67,
    measuredRise: 12,
    shingleRate: 285.00,
    underlaymentRate: 40.52,
    steepRate: 23.10,
    measurementSource: 'Field measured — crew on roof',
    sourceConfidence: 100,
    netMaterialSpend: 11925.42,
    revisedRcv: 42456.00,
    materialSharePct: 28.1,
  },
  {
    id: 'mione',
    name: 'Mione Property Claim',
    address: '801 Llano Falls Dr, Frisco TX',
    claimId: '2024-08812',
    carrierSquares: 42.10,
    measuredSquares: 52.30,
    measuredRise: 9,
    shingleRate: 275.00,
    underlaymentRate: 38.50,
    steepRate: 20.50,
    measurementSource: 'USGS 3DEP LiDAR + Solar API',
    sourceConfidence: 88,
    netMaterialSpend: 8957.00,
    revisedRcv: 30261.00,
    materialSharePct: 29.6,
  },
  {
    id: 'merkel',
    name: 'Merkel Property Claim',
    address: '1215 Brooklyn Dr, Anna TX 75409',
    claimId: '2024-04190',
    carrierSquares: 28.50,
    measuredSquares: 35.20,
    measuredRise: 8,
    shingleRate: 290.00,
    underlaymentRate: 42.00,
    steepRate: 21.00,
    measurementSource: 'NCTCOG regional LiDAR (QL1)',
    sourceConfidence: 93,
    netMaterialSpend: 6024.00,
    revisedRcv: 23790.00,
    materialSharePct: 25.3,
  },
];

export const SOURCE_CASCADE = [
  {
    source: 'Microsoft / Overture footprints',
    gives: 'Building outline, plan area',
    pitchConfidence: 10,
    cost: '$0.00',
    role: 'Footprint',
    description: 'Nadir outline only; structurally cannot resolve slope.',
  },
  {
    source: 'Google Solar API — buildingInsights',
    gives: 'Per-segment pitch, azimuth, area',
    pitchConfidence: 78,
    cost: '$0.01',
    role: 'Backbone',
    description: 'High/Medium aerial tier in DFW. Free under 10k calls/month.',
  },
  {
    source: 'Google Solar API — dataLayers',
    gives: 'DSM + RGB + mask GeoTIFFs',
    pitchConfidence: 78,
    cost: '$0.075',
    role: 'Fallback',
    description: 'Raw elevation raster when segmented insights fail.',
  },
  {
    source: 'USGS 3DEP LiDAR (QL2)',
    gives: 'True elevation surface',
    pitchConfidence: 88,
    cost: '$0.00',
    role: 'Verifier',
    description: 'Public AWS S3 bucket. Verifies Solar API planes against point cloud.',
  },
  {
    source: 'NCTCOG regional LiDAR (QL1)',
    gives: '0.35 m, 2025+ vintage surface',
    pitchConfidence: 93,
    cost: 'Licensed',
    role: 'Verifier',
    description: 'Sub-meter Texas municipal elevation grid.',
  },
  {
    source: 'EagleView / GAF QuickMeasure',
    gives: 'Certified report, adjuster-accepted',
    pitchConfidence: 97,
    cost: '$28.56',
    role: 'Escalation',
    description: 'Actual invoiced ABC Supply rate. Ordered automatically when gap > $750.',
  },
  {
    source: 'Field measured',
    gives: 'Ground truth (crew on roof)',
    pitchConfidence: 100,
    cost: '$0.00',
    role: 'Truth',
    description: 'Direct pitch gauge and physical tape measurement.',
  },
];

export const ABC_LEDGER_STATS = {
  orderLines: 607,
  netSpend: 1712498.83,
  identifiableJobs: 232,
  medianRoofSquares: 40.4,
  avgMaterialPerSquare: 171.17,
  certifiedReportActualCost: 28.56,
  materialInflation: [
    { year: 2019, jobs: 30, netMaterial: 177868, avgJob: 5929, index: 100.0 },
    { year: 2020, jobs: 40, netMaterial: 197963, avgJob: 4949, index: 83.5 },
    { year: 2021, jobs: 34, netMaterial: 228908, avgJob: 6733, index: 113.6 },
    { year: 2022, jobs: 38, netMaterial: 305062, avgJob: 8028, index: 135.4 },
    { year: 2023, jobs: 53, netMaterial: 468398, avgJob: 8838, index: 149.1 },
    { year: 2024, jobs: 22, netMaterial: 182609, avgJob: 8300, index: 140.0 },
    { year: 2025, jobs: 14, netMaterial: 120384, avgJob: 8599, index: 145.0 },
  ],
  quantiles: [
    { percentile: 'p10', squares: 22.0 },
    { percentile: 'p25', squares: 31.2 },
    { percentile: 'median', squares: 40.4 },
    { percentile: 'p75', squares: 53.7 },
    { percentile: 'p90', squares: 63.5 },
  ],
};

/**
 * Executes the pure geometric pitch reconstruction algorithm
 */
export function calculatePitchAudit(params: PitchAuditParams): PitchAuditResult {
  const {
    carrierSquares,
    measuredSquares,
    measuredRise,
    shingleRate,
    underlaymentRate,
    steepRate,
    sourceConfidence,
    address = '7712 Weatherford Trace, McKinney TX',
    carrierIncludedSteep = false,
  } = params;

  // 1. Measured slope factor: sqrt(1 + (rise / 12)^2)
  const measuredSlopeFactor = Math.sqrt(1 + Math.pow(measuredRise / 12, 2));

  // 2. Footprint area in sq ft (squares * 100 / slope factor)
  // Measured squares represents total surface area; footprint is invariant
  const planAreaSqFt = (measuredSquares * 100) / measuredSlopeFactor;

  // 3. Implied carrier slope factor: (carrierSquares * 100) / planAreaSqFt
  const impliedCarrierSlopeFactor = (carrierSquares * 100) / planAreaSqFt;

  // 4. Exact implied rise: 12 * sqrt(max(0, slopeFactor^2 - 1))
  const impliedCarrierRiseExact =
    impliedCarrierSlopeFactor >= 1
      ? 12 * Math.sqrt(Math.max(0, Math.pow(impliedCarrierSlopeFactor, 2) - 1))
      : 0;

  // 5. Snapped carrier rise to nearest pitch unit (standard construction pitch)
  const impliedCarrierRiseSnapped = Math.max(0, Math.round(impliedCarrierRiseExact));
  const carrierSlopeFactorSnapped = Math.sqrt(1 + Math.pow(impliedCarrierRiseSnapped / 12, 2));

  // 6. Reconstructed squares based on snapped pitch
  const reconstructedSquares = Number(((planAreaSqFt * carrierSlopeFactorSnapped) / 100).toFixed(2));

  // 7. Reconstruction error percentage
  const reconstructionErrorPct = carrierSquares > 0
    ? (Math.abs(reconstructedSquares - carrierSquares) / carrierSquares) * 100
    : 0;

  // 8. Square gap
  const squareGap = Number((measuredSquares - carrierSquares).toFixed(2));

  // 9. Steep charge condition:
  // In Xactimate, steep slope charge (RFG HIGH / HIGH3) begins at 7/12.
  // If measured pitch is >= 7/12, and carrier assumed < 7/12, carrier completely omitted steep charge.
  const isMeasuredSteep = measuredRise >= 7;
  const isCarrierSteep = impliedCarrierRiseSnapped >= 7 || carrierIncludedSteep;
  const hasSteepOmission = isMeasuredSteep && !isCarrierSteep;

  // 10. Generate line items
  const lineItems: LineItem[] = [];

  // RFG 300 - Shingle quantity correction
  const shingleTotal = squareGap > 0 ? Number((squareGap * shingleRate).toFixed(2)) : 0;
  lineItems.push({
    code: 'RFG 300',
    description: 'Laminated - comp. shingle rfg. - w/out felt',
    quantity: squareGap,
    unit: 'SQ',
    unitPrice: shingleRate,
    total: shingleTotal,
    notes: `Quantity understated — pitch assumption (${impliedCarrierRiseSnapped}/12 vs ${measuredRise}/12)`,
  });

  // RFG SYNTH - Synthetic underlayment
  const underlaymentTotal = squareGap > 0 ? Number((squareGap * underlaymentRate).toFixed(2)) : 0;
  lineItems.push({
    code: 'RFG SYNTH',
    description: 'Roofing felt - synthetic underlayment',
    quantity: squareGap,
    unit: 'SQ',
    unitPrice: underlaymentRate,
    total: underlaymentTotal,
    notes: 'Quantity understated — same footprint correction',
  });

  // RFG HIGH3 - Steep slope modifier
  let steepTotal = 0;
  if (hasSteepOmission) {
    // Applied to the FULL roof area (all measured squares) because it was omitted entirely!
    steepTotal = Number((measuredSquares * steepRate).toFixed(2));
    lineItems.push({
      code: 'RFG HIGH3',
      description: 'Steep roof charges - 10/12 to 12/12 slope (omitted)',
      quantity: measuredSquares,
      unit: 'SQ',
      unitPrice: steepRate,
      total: steepTotal,
      notes: `Full roof — ${measuredSquares} sq × $${steepRate.toFixed(2)}/sq — steep charge begins at 7/12 and is absent from scope written at ${impliedCarrierRiseSnapped}/12`,
    });
  } else if (isMeasuredSteep && isCarrierSteep && squareGap > 0) {
    // Carrier had steep slope, but on fewer squares
    steepTotal = Number((squareGap * steepRate).toFixed(2));
    lineItems.push({
      code: 'RFG HIGH3',
      description: 'Steep roof charges - quantity delta',
      quantity: squareGap,
      unit: 'SQ',
      unitPrice: steepRate,
      total: steepTotal,
      notes: `Quantity delta steep charge on ${squareGap} sq`,
    });
  }

  const geometryDrivenTotal = Number((shingleTotal + underlaymentTotal + steepTotal).toFixed(2));

  // 11. Escalation logic
  const ESCALATE_IF_GAP_OVER = 750.0;
  const certifiedReportCost = 28.56; // Actual ABC EagleView invoice cost
  const isEscalated = geometryDrivenTotal > ESCALATE_IF_GAP_OVER;
  const roiMultiple = Number((geometryDrivenTotal / certifiedReportCost).toFixed(0));

  const escalateReason = isEscalated
    ? `Escalate. $${geometryDrivenTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })} disputed exceeds the $${ESCALATE_IF_GAP_OVER.toFixed(2)} threshold. Order a certified report (~$${certifiedReportCost.toFixed(2)}) first — roughly ${roiMultiple}× return, and it removes "that's your measurement" as an objection. Carrier scope reconstructs to ${impliedCarrierRiseSnapped}/12 against a measured ${measuredRise}/12 — pitch understated by ${measuredRise - impliedCarrierRiseSnapped}/12.${hasSteepOmission ? ` Steep-slope modifier RFG HIGH3 applies at ${measuredRise}/12 and is absent from a scope written at ${impliedCarrierRiseSnapped}/12.` : ''}`
    : `Disputed gap ($${geometryDrivenTotal.toFixed(2)}) is below the $${ESCALATE_IF_GAP_OVER.toFixed(2)} certified report escalation threshold.`;

  // 12. Confidence Gate (85% rule)
  const MIN_PITCH_CONFIDENCE = 85;
  const isConfidenceBlocked = sourceConfidence < MIN_PITCH_CONFIDENCE;
  const confidenceWarning = isConfidenceBlocked
    ? `Pitch confidence ${sourceConfidence}% is below the 85% safety threshold. Pitch drives the whole claim; do not submit on satellite-only guesses. Order a certified report to unblock.`
    : `Pitch confidence ${sourceConfidence}% meets the >= 85% safety threshold for submission.`;

  // 13. Xactimate Note Formulation (Factual construction data under Texas Insurance Code §4102.163)
  const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  const xactimateNote = `Carrier scope of ${carrierSquares.toFixed(2)} squares reconstructs to a ${impliedCarrierRiseSnapped}/12 slope factor (${impliedCarrierSlopeFactor.toFixed(4)}) applied to a ${Math.round(planAreaSqFt).toLocaleString()} sqft footprint. Measured slope is ${measuredRise}/12 (slope factor ${measuredSlopeFactor.toFixed(4)}), confirmed by ${params.measurementSource} dated ${dateStr} for ${address}. Applying the measured slope factor to the same footprint yields ${measuredSquares.toFixed(2)} squares. Quantity correction of ${squareGap.toFixed(2)} squares requested at the carrier's own unit rates.${hasSteepOmission ? ` Steep-slope modifier RFG HIGH3 applies at ${measuredRise}/12 and is absent from the original scope.` : ''}`;

  return {
    planAreaSqFt: Math.round(planAreaSqFt),
    measuredSlopeFactor: Number(measuredSlopeFactor.toFixed(4)),
    carrierSquares,
    measuredSquares,
    measuredRise,
    impliedCarrierSlopeFactor: Number(impliedCarrierSlopeFactor.toFixed(4)),
    impliedCarrierRiseExact: Number(impliedCarrierRiseExact.toFixed(2)),
    impliedCarrierRiseSnapped,
    reconstructedSquares,
    reconstructionErrorPct: Number(reconstructionErrorPct.toFixed(2)),
    squareGap,
    hasSteepOmission,
    lineItems,
    geometryDrivenTotal,
    isEscalated,
    escalateReason,
    certifiedReportCost,
    roiMultiple,
    isConfidenceBlocked,
    confidenceWarning,
    xactimateNote,
  };
}
