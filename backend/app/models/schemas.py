from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

TerrainType = Literal["sand", "rock", "difficult", "spice", "base", "blocked"]
RiskCategory = Literal["Low", "Moderate", "High", "Critical"]
HarvesterStatus = Literal["extracting", "en_route", "rerouted", "returning", "paused"]
ReviewStatus = Literal["normal", "pending_review", "approved", "rejected"]
Severity = Literal["info", "warning", "critical"]


class GridCoord(BaseModel):
    row: int
    col: int


class SectorCell(BaseModel):
    id: str
    row: int
    col: int
    terrain: TerrainType
    vibration: float
    recent_harvester_activity: int
    recent_worm_activity: float
    risk_score: float
    risk_category: RiskCategory
    risk_factors: List[str]
    spice_remaining: float
    extraction_rate: float


class HarvesterState(BaseModel):
    id: str
    name: str
    row: int
    col: int
    status: HarvesterStatus
    destination_sector: Optional[str] = None
    target_deposit_id: Optional[str] = None
    current_route: List[GridCoord] = Field(default_factory=list)
    proposed_safe_route: List[GridCoord] = Field(default_factory=list)
    route_cost: float = 0.0
    eta_ticks: int = 0
    water_usage_per_tick: float = 1.8
    spice_cargo: float = 0.0
    capacity: float = 120.0
    recommended_deposit: Optional[str] = None
    expected_yield: float = 0.0
    risk_adjusted_value: float = 0.0


class WaterAllocation(BaseModel):
    available_water: float
    colony_survival_reserve: float
    emergency_reserve: float
    harvester_operations: float
    extraction_operations: float
    total_allocated: float
    feasible: bool
    status_label: str
    tradeoff_explanation: str


class TransactionRecord(BaseModel):
    id: str
    timestamp: str
    tick: int
    resource_type: Literal["spice", "water", "fuel"]
    quantity: float
    source_sector: str
    destination_sector: str
    authorized: bool
    frequency_recent: int
    anomaly_score: float
    flagged: bool
    reasons: List[str]
    review_status: ReviewStatus


class DecisionEvent(BaseModel):
    id: str
    timestamp: str
    tick: int
    type: str
    severity: Severity
    entity: str
    reason: str
    action: str
    expectedImpact: Dict[str, str]
    reasoning: str


class TrendPoint(BaseModel):
    tick: int
    water_reserves: float
    spice_collected: float
    avg_threat: float


class RiskModelMetrics(BaseModel):
    model_type: str
    held_out_mae: float
    held_out_r2: float
    training_samples: int
    limitation_note: str


class SimulationState(BaseModel):
    colony_id: str = "ARRAKIS / COLONY 01"
    seed: int
    tick: int
    running: bool
    speed: int
    grid_cols: int = 24
    grid_rows: int = 16
    base_coord: GridCoord
    water_reserves: float
    spice_collected: float
    threat_level: float
    threat_category: RiskCategory
    sectors: List[SectorCell]
    harvesters: List[HarvesterState]
    water_allocation: WaterAllocation
    transactions: List[TransactionRecord]
    decisions: List[DecisionEvent]
    history: List[TrendPoint]
    risk_model_metrics: RiskModelMetrics
    demo_active: bool = False
    demo_step: int = 0


class SpeedRequest(BaseModel):
    speed: int = Field(..., ge=1, le=5)


class ResetRequest(BaseModel):
    seed: Optional[int] = 42


class TransactionReviewRequest(BaseModel):
    decision: Literal["approved", "rejected", "reviewed"]
    note: Optional[str] = None


class StrategyMetrics(BaseModel):
    strategy: Literal["baseline", "intelligent"]
    spice_collected: float
    water_consumed: float
    high_risk_ticks: int
    operational_disruptions: int
    survival_reserve_end: float
    suspicious_transfers_detected: int


class ComparisonSeriesPoint(BaseModel):
    tick: int
    baseline_spice: float
    intelligent_spice: float
    baseline_risk_ticks: int
    intelligent_risk_ticks: int


class ComparisonResult(BaseModel):
    seed: int
    duration_ticks: int
    baseline: StrategyMetrics
    intelligent: StrategyMetrics
    series: List[ComparisonSeriesPoint]
    summary: str


class ComparisonRequest(BaseModel):
    seed: int = 42
    duration_ticks: int = Field(default=60, ge=20, le=200)
