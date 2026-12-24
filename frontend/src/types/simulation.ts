export type TerrainType = 'sand' | 'rock' | 'difficult' | 'spice' | 'base' | 'blocked';
export type RiskCategory = 'Low' | 'Moderate' | 'High' | 'Critical';
export type HarvesterStatus = 'extracting' | 'en_route' | 'rerouted' | 'returning' | 'paused';
export type ReviewStatus = 'normal' | 'pending_review' | 'approved' | 'rejected';
export type Severity = 'info' | 'warning' | 'critical';

export interface GridCoord {
  row: number;
  col: number;
}

export interface SectorCell {
  id: string;
  row: number;
  col: number;
  terrain: TerrainType;
  vibration: number;
  recent_harvester_activity: number;
  recent_worm_activity: number;
  risk_score: number;
  risk_category: RiskCategory;
  risk_factors: string[];
  spice_remaining: number;
  extraction_rate: number;
}

export interface HarvesterState {
  id: string;
  name: string;
  row: number;
  col: number;
  status: HarvesterStatus;
  destination_sector: string | null;
  target_deposit_id: string | null;
  current_route: GridCoord[];
  proposed_safe_route: GridCoord[];
  route_cost: number;
  eta_ticks: number;
  water_usage_per_tick: number;
  spice_cargo: number;
  capacity: number;
  recommended_deposit: string | null;
  expected_yield: number;
  risk_adjusted_value: number;
}

export interface WaterAllocation {
  available_water: number;
  colony_survival_reserve: number;
  emergency_reserve: number;
  harvester_operations: number;
  extraction_operations: number;
  total_allocated: number;
  feasible: boolean;
  status_label: string;
  tradeoff_explanation: string;
}

export interface TransactionRecord {
  id: string;
  timestamp: string;
  tick: number;
  resource_type: 'spice' | 'water' | 'fuel';
  quantity: number;
  source_sector: string;
  destination_sector: string;
  authorized: boolean;
  frequency_recent: number;
  anomaly_score: number;
  flagged: boolean;
  reasons: string[];
  review_status: ReviewStatus;
}

export interface DecisionEvent {
  id: string;
  timestamp: string;
  tick: number;
  type: string;
  severity: Severity;
  entity: string;
  reason: string;
  action: string;
  expectedImpact: Record<string, string>;
  reasoning: string;
}

export interface TrendPoint {
  tick: number;
  water_reserves: number;
  spice_collected: number;
  avg_threat: number;
}

export interface RiskModelMetrics {
  model_type: string;
  held_out_mae: number;
  held_out_r2: number;
  training_samples: number;
  limitation_note: string;
}

export interface SimulationState {
  colony_id: string;
  seed: number;
  tick: number;
  running: boolean;
  speed: number;
  grid_cols: number;
  grid_rows: number;
  base_coord: GridCoord;
  water_reserves: number;
  spice_collected: number;
  threat_level: number;
  threat_category: RiskCategory;
  sectors: SectorCell[];
  harvesters: HarvesterState[];
  water_allocation: WaterAllocation;
  transactions: TransactionRecord[];
  decisions: DecisionEvent[];
  history: TrendPoint[];
  risk_model_metrics: RiskModelMetrics;
  demo_active: boolean;
  demo_step: number;
}

export interface StrategyMetrics {
  strategy: 'baseline' | 'intelligent';
  spice_collected: number;
  water_consumed: number;
  high_risk_ticks: number;
  operational_disruptions: number;
  survival_reserve_end: number;
  suspicious_transfers_detected: number;
}

export interface ComparisonSeriesPoint {
  tick: number;
  baseline_spice: number;
  intelligent_spice: number;
  baseline_risk_ticks: number;
  intelligent_risk_ticks: number;
}

export interface ComparisonResult {
  seed: number;
  duration_ticks: number;
  baseline: StrategyMetrics;
  intelligent: StrategyMetrics;
  series: ComparisonSeriesPoint[];
  summary: string;
}
