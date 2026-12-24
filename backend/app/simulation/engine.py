from datetime import datetime, timezone
from typing import Dict, List, Optional, Set, Tuple
import numpy as np

from app.algorithms.anomalies import TransactionAnomalyDetector
from app.algorithms.assignment import assign_optimal_deposit
from app.algorithms.risk import SandwormRiskModel, classify_risk
from app.algorithms.routing import astar_route, find_safe_route_with_fallback
from app.algorithms.water import optimize_water_allocation
from app.models.schemas import (
    DecisionEvent,
    GridCoord,
    HarvesterState,
    SectorCell,
    SimulationState,
    TerrainType,
    TransactionRecord,
    TrendPoint,
)


def sector_id(row: int, col: int) -> str:
    col_letter = chr(ord("A") + col)
    return f"{col_letter}{row + 1}"


def utc_now_str() -> str:
    return datetime.now(timezone.utc).strftime("%H:%M:%S")


class SimulationEngine:
    def __init__(self, seed: int = 42, intelligent_mode: bool = True) -> None:
        self.seed = seed
        self.intelligent_mode = intelligent_mode
        self.risk_model = SandwormRiskModel(seed=seed)
        self.anomaly_detector = TransactionAnomalyDetector(seed=seed)
        self.grid_rows = 16
        self.grid_cols = 24
        self.base_coord = GridCoord(row=8, col=2)
        self.decision_cooldowns: Dict[str, int] = {}
        self.high_risk_ticks_total = 0
        self.disruptions_total = 0
        self.water_consumed_total = 0.0
        self.suspicious_detected_total = 0
        self.reset(seed=seed)

    def reset(self, seed: Optional[int] = None) -> SimulationState:
        if seed is not None:
            self.seed = seed
        self.rng = np.random.default_rng(self.seed)
        self.tick = 0
        self.running = False
        self.speed = 1
        self.water_reserves = 520.0
        self.spice_collected = 0.0
        self.high_risk_ticks_total = 0
        self.disruptions_total = 0
        self.water_consumed_total = 0.0
        self.suspicious_detected_total = 0
        self.decision_cooldowns = {}
        self.demo_active = False
        self.demo_step = 0

        self.grid: List[List[SectorCell]] = self._build_initial_grid()
        self.harvesters: List[HarvesterState] = self._build_initial_harvesters()
        self.transactions: List[TransactionRecord] = []
        self.decisions: List[DecisionEvent] = []
        self.history: List[TrendPoint] = []

        self._refresh_risks()
        self._assign_all_harvesters(initial=True)
        self.water_allocation = optimize_water_allocation(
            self.water_reserves,
            active_harvesters=len([h for h in self.harvesters if h.status != "paused"]),
        )
        self._seed_initial_transactions()
        self._record_decision(
            d_type="SYSTEM_INIT",
            severity="info",
            entity="COLONY-01",
            reason=f"Initialized deterministic desert grid (seed={self.seed})",
            action="Computed initial A* routes and LP water reserves",
            expected_impact={"riskExposure": "Nominal", "survivalReserve": f"{self.water_allocation.colony_survival_reserve}L"},
            reasoning="RandomForest risk model trained on synthetic Arrakis sensor data; initial deposits assigned.",
        )
        self._record_history()
        return self.get_state()

    def _build_initial_grid(self) -> List[List[SectorCell]]:
        grid: List[List[SectorCell]] = []
        # Deterministic terrain layout with rocky ridges, difficult dunes, blocked impassable cliffs, and rich spice fields
        blocked_coords = {(3, 9), (4, 9), (5, 9), (11, 14), (12, 14), (13, 14), (7, 17), (8, 17)}
        spice_spots = {
            (2, 14): (220.0, 14.0),
            (5, 19): (260.0, 16.0),
            (11, 8): (190.0, 12.0),
            (13, 18): (290.0, 18.0),
            (4, 6): (160.0, 11.0),
        }

        for r in range(self.grid_rows):
            row_cells: List[SectorCell] = []
            for c in range(self.grid_cols):
                terrain: TerrainType = "sand"
                spice_rem = 0.0
                ext_rate = 0.0
                if (r, c) == (self.base_coord.row, self.base_coord.col):
                    terrain = "base"
                elif (r, c) in blocked_coords:
                    terrain = "blocked"
                elif (r, c) in spice_spots:
                    terrain = "spice"
                    spice_rem, ext_rate = spice_spots[(r, c)]
                elif (r + c) % 7 == 0 or (c <= 4 and abs(r - self.base_coord.row) <= 2):
                    terrain = "rock"
                elif (r * 3 + c * 5) % 11 == 0:
                    terrain = "difficult"

                vib = float(round(self.rng.uniform(0.08, 0.32), 2))
                worm_hist = float(round(self.rng.uniform(0.05, 0.25), 2))
                if c >= 14 and terrain in ("sand", "spice"):
                    vib = float(round(min(0.95, vib + 0.22), 2))
                    worm_hist = float(round(min(0.95, worm_hist + 0.18), 2))

                row_cells.append(
                    SectorCell(
                        id=sector_id(r, c),
                        row=r,
                        col=c,
                        terrain=terrain,
                        vibration=vib,
                        recent_harvester_activity=0,
                        recent_worm_activity=worm_hist,
                        risk_score=0.0,
                        risk_category="Low",
                        risk_factors=[],
                        spice_remaining=spice_rem,
                        extraction_rate=ext_rate,
                    )
                )
            grid.append(row_cells)
        return grid

    def _build_initial_harvesters(self) -> List[HarvesterState]:
        return [
            HarvesterState(id="H-01", name="Harvester Alpha", row=7, col=3, status="en_route", water_usage_per_tick=1.6),
            HarvesterState(id="H-02", name="Harvester Beta", row=9, col=3, status="en_route", water_usage_per_tick=1.8),
            HarvesterState(id="H-03", name="Harvester Gamma", row=8, col=4, status="en_route", water_usage_per_tick=1.7),
        ]

    def _seed_initial_transactions(self) -> None:
        samples = [
            ("spice", 42.0, "G3", "C9", True, 2),
            ("water", 65.0, "C9", "O3", True, 1),
            ("fuel", 35.0, "C9", "T6", True, 2),
        ]
        for res_type, qty, src, dst, auth, freq in samples:
            self._create_transaction(res_type, qty, src, dst, auth, freq)

    def _create_transaction(
        self,
        resource_type: str,
        quantity: float,
        source_sector: str,
        destination_sector: str,
        authorized: bool,
        frequency_recent: int,
    ) -> TransactionRecord:
        stock_map = {
            "water": max(50.0, self.water_reserves),
            "spice": max(100.0, self.spice_collected + 120.0),
            "fuel": 250.0,
        }
        score, flagged, reasons = self.anomaly_detector.evaluate(
            resource_type=resource_type,
            quantity=quantity,
            source_sector=source_sector,
            destination_sector=destination_sector,
            authorized=authorized,
            frequency_recent=frequency_recent,
            available_stock=stock_map.get(resource_type, 200.0),
        )
        tx = TransactionRecord(
            id=f"TX-{len(self.transactions) + 101}",
            timestamp=utc_now_str(),
            tick=self.tick,
            resource_type=resource_type,  # type: ignore[arg-type]
            quantity=round(quantity, 1),
            source_sector=source_sector,
            destination_sector=destination_sector,
            authorized=authorized,
            frequency_recent=frequency_recent,
            anomaly_score=score,
            flagged=flagged,
            reasons=reasons,
            review_status="pending_review" if flagged else "normal",
        )
        self.transactions.insert(0, tx)
        self.transactions = self.transactions[:40]
        if flagged:
            self.suspicious_detected_total += 1
            self._record_decision(
                d_type="ANOMALY_FLAG",
                severity="critical" if not authorized or quantity <= 0 else "warning",
                entity=tx.id,
                reason="; ".join(reasons),
                action="Hold transfer pending commander review",
                expected_impact={"stockProtection": "Preserved", "sabotageConfirmed": "Pending review"},
                reasoning="Isolation Forest anomaly score and deterministic ledger rules flagged unusual transfer.",
            )
        return tx

    def _refresh_risks(self) -> None:
        # Decay activity gently each tick, boost near harvesters
        for r in range(self.grid_rows):
            for c in range(self.grid_cols):
                cell = self.grid[r][c]
                cell.vibration = float(round(max(0.05, cell.vibration * 0.985), 3))
                cell.recent_worm_activity = float(round(max(0.02, cell.recent_worm_activity * 0.985), 3))
                cell.recent_harvester_activity = 0

        for h in self.harvesters:
            for dr in range(-2, 3):
                for dc in range(-2, 3):
                    nr, nc = h.row + dr, h.col + dc
                    if 0 <= nr < self.grid_rows and 0 <= nc < self.grid_cols:
                        if abs(dr) + abs(dc) <= 2:
                            self.grid[nr][nc].recent_harvester_activity += 1

        disturbance_coords = [
            (r, c)
            for r in range(self.grid_rows)
            for c in range(self.grid_cols)
            if self.grid[r][c].recent_worm_activity >= 0.65 or self.grid[r][c].vibration >= 0.68
        ]

        batch_inputs = []
        flat_cells: List[SectorCell] = []
        for r in range(self.grid_rows):
            for c in range(self.grid_cols):
                cell = self.grid[r][c]
                min_dist = 18.0
                for dr, dc in disturbance_coords:
                    d = float(abs(r - dr) + abs(c - dc))
                    if d < min_dist:
                        min_dist = d
                flat_cells.append(cell)
                batch_inputs.append(
                    (
                        cell.vibration,
                        cell.recent_harvester_activity,
                        cell.terrain,
                        min_dist,
                        cell.recent_worm_activity,
                    )
                )

        batch_results = self.risk_model.predict_batch(batch_inputs)
        for cell, (score, cat, factors) in zip(flat_cells, batch_results):
            cell.risk_score = score
            cell.risk_category = cat
            cell.risk_factors = factors

    def _deposits(self) -> List[SectorCell]:
        return [
            self.grid[r][c]
            for r in range(self.grid_rows)
            for c in range(self.grid_cols)
            if self.grid[r][c].terrain == "spice" and self.grid[r][c].spice_remaining > 0.0
        ]

    def _can_emit(self, key: str, cooldown: int = 4) -> bool:
        last_tick = self.decision_cooldowns.get(key, -999)
        if self.tick - last_tick >= cooldown:
            self.decision_cooldowns[key] = self.tick
            return True
        return False

    def _record_decision(
        self,
        d_type: str,
        severity: str,
        entity: str,
        reason: str,
        action: str,
        expected_impact: Dict[str, str],
        reasoning: str,
    ) -> None:
        ev = DecisionEvent(
            id=f"DEC-{len(self.decisions) + 1:04d}",
            timestamp=utc_now_str(),
            tick=self.tick,
            type=d_type,
            severity=severity,  # type: ignore[arg-type]
            entity=entity,
            reason=reason,
            action=action,
            expectedImpact=expected_impact,
            reasoning=reasoning,
        )
        self.decisions.insert(0, ev)
        self.decisions = self.decisions[:60]

    def _assign_all_harvesters(self, initial: bool = False) -> None:
        deposits = self._deposits()
        claimed: Set[str] = set()
        risk_weight = 0.09 if self.intelligent_mode else 0.0

        for h in self.harvesters:
            if h.status == "paused" or h.status == "returning":
                continue

            if self.intelligent_mode:
                rec = assign_optimal_deposit(h, self.grid, deposits, claimed, risk_weight=risk_weight)
                if rec is not None:
                    dep, expected_yield, travel_cost, val = rec
                    claimed.add(dep.id)
                    h.target_deposit_id = dep.id
                    h.destination_sector = dep.id
                    h.recommended_deposit = dep.id
                    h.expected_yield = expected_yield
                    h.risk_adjusted_value = val
                    route_res = find_safe_route_with_fallback(self.grid, (h.row, h.col), (dep.row, dep.col), risk_weight=risk_weight)
                    if route_res is not None:
                        path, cost, _, _ = route_res
                        h.current_route = path
                        h.proposed_safe_route = path
                        h.route_cost = cost
                        h.eta_ticks = max(0, len(path) - 1)
                        if not initial and self._can_emit(f"assign-{h.id}", 6):
                            self._record_decision(
                                d_type="SPICE_ASSIGNMENT",
                                severity="info",
                                entity=h.id,
                                reason=f"Deposit {dep.id} offers highest risk-adjusted value ({val})",
                                action=f"Assign {h.id} to {dep.id}",
                                expected_impact={"expectedYield": f"{expected_yield}t", "routeCost": f"{cost}"},
                                reasoning=f"Evaluated {len(deposits)} deposits balancing yield, A* cost, and worm threat.",
                            )
            else:
                # Baseline strategy: nearest remaining deposit without risk weighting
                best_dep = None
                best_dist = 9999
                for dep in deposits:
                    d = abs(dep.row - h.row) + abs(dep.col - h.col)
                    if d < best_dist:
                        best_dist = d
                        best_dep = dep
                if best_dep is not None:
                    h.target_deposit_id = best_dep.id
                    h.destination_sector = best_dep.id
                    route_res = astar_route(self.grid, (h.row, h.col), (best_dep.row, best_dep.col), risk_weight=0.0, block_critical=False)
                    if route_res is not None:
                        h.current_route = route_res[0]
                        h.proposed_safe_route = route_res[0]
                        h.route_cost = route_res[1]
                        h.eta_ticks = max(0, len(route_res[0]) - 1)

    def _coordinate_harvester_safety(self) -> None:
        if not self.intelligent_mode:
            return

        for h in self.harvesters:
            if h.status == "paused" or not h.current_route:
                continue

            # Check upcoming 4 cells on current route for High/Critical worm risk
            lookahead = h.current_route[:5]
            max_ahead_risk = max((self.grid[p.row][p.col].risk_score for p in lookahead), default=0.0)

            if max_ahead_risk >= 65.0 and h.destination_sector:
                goal_cell = self._find_sector(h.destination_sector)
                if goal_cell is None:
                    continue
                alt = find_safe_route_with_fallback(
                    self.grid,
                    (h.row, h.col),
                    (goal_cell.row, goal_cell.col),
                    risk_weight=0.14,
                )
                if alt is None:
                    h.status = "paused"
                    self.disruptions_total += 1
                    if self._can_emit(f"pause-{h.id}", 3):
                        self._record_decision(
                            d_type="SURVIVAL_HOLD",
                            severity="critical",
                            entity=h.id,
                            reason=f"No safe route exists to {h.destination_sector} (risk {max_ahead_risk:.0f})",
                            action="Pause harvester and await safer conditions",
                            expected_impact={"riskExposure": "Eliminated", "travelTime": "Paused"},
                            reasoning="A* found no feasible path avoiding critical sandworm threat.",
                        )
                    continue

                new_path, new_cost, _, used_fallback = alt
                if used_fallback:
                    # Unsafe even with fallback -> return to base
                    base_res = astar_route(
                        self.grid,
                        (h.row, h.col),
                        (self.base_coord.row, self.base_coord.col),
                        risk_weight=0.12,
                        block_critical=False,
                    )
                    h.status = "returning"
                    h.destination_sector = sector_id(self.base_coord.row, self.base_coord.col)
                    if base_res:
                        h.current_route = base_res[0]
                        h.proposed_safe_route = base_res[0]
                        h.route_cost = base_res[1]
                        h.eta_ticks = max(0, len(base_res[0]) - 1)
                    self.disruptions_total += 1
                    if self._can_emit(f"ret-{h.id}", 4):
                        self._record_decision(
                            d_type="REROUTE",
                            severity="critical",
                            entity=h.id,
                            reason=f"Critical worm threat ({max_ahead_risk:.0f}) blocks safe path",
                            action="Recall harvester to Colony Base",
                            expected_impact={"riskExposure": "Reduced", "travelTime": f"+{h.eta_ticks} ticks"},
                            reasoning="No low-risk corridor available; prioritized unit survival.",
                        )
                elif len(new_path) != len(h.current_route) or new_path != h.current_route:
                    old_steps = max(1, len(h.current_route) - 1)
                    new_steps = max(1, len(new_path) - 1)
                    h.proposed_safe_route = new_path
                    h.current_route = new_path
                    h.route_cost = new_cost
                    h.eta_ticks = new_steps
                    h.status = "rerouted"
                    if self._can_emit(f"reroute-{h.id}", 3):
                        self._record_decision(
                            d_type="REROUTE",
                            severity="warning",
                            entity=h.id,
                            reason=f"Worm risk ahead reached {max_ahead_risk:.0f}/100",
                            action="Recalculate A* route avoiding high-risk cells",
                            expected_impact={
                                "riskExposure": "Reduced",
                                "travelTime": f"{new_steps - old_steps:+d} ticks",
                                "waterCost": f"+{round(max(0, new_steps - old_steps) * h.water_usage_per_tick, 1)}L",
                            },
                            reasoning="Coordinated engine detected elevated threat along active route and shifted path via A*.",
                        )

    def step(self) -> SimulationState:
        self.tick += 1

        # 1. Natural subtle desert vibration drift
        for r in range(self.grid_rows):
            for c in range(self.grid_cols):
                if self.grid[r][c].terrain not in ("base", "blocked"):
                    delta = float(self.rng.normal(0.0, 0.02))
                    self.grid[r][c].vibration = float(np.clip(self.grid[r][c].vibration + delta, 0.04, 0.96))

        self._refresh_risks()

        # 2. Coordinate water allocation (Priority 1 & 3)
        active_count = len([h for h in self.harvesters if h.status != "paused"])
        if self.intelligent_mode:
            prev_feasible = self.water_allocation.feasible
            self.water_allocation = optimize_water_allocation(self.water_reserves, active_harvesters=active_count)
            if not self.water_allocation.feasible and prev_feasible and self._can_emit("water-low", 3):
                self._record_decision(
                    d_type="WATER_REALLOCATION",
                    severity="critical",
                    entity="COLONY-01",
                    reason=f"Water reserves fell to {self.water_reserves:.1f}L",
                    action="Reduce lower-priority extraction operations to protect survival reserve",
                    expected_impact={"survivalReserve": f"{self.water_allocation.colony_survival_reserve}L"},
                    reasoning=self.water_allocation.tradeoff_explanation,
                )
        else:
            # Fixed naive policy
            self.water_allocation.available_water = round(self.water_reserves, 1)

        # Pause third harvester if water is critically scarce (< 220L) in intelligent mode
        if self.intelligent_mode and self.water_reserves < 220.0:
            for h in self.harvesters[2:]:
                if h.status != "paused":
                    h.status = "paused"
                    self.disruptions_total += 1
                    if self._can_emit(f"water-pause-{h.id}", 5):
                        self._record_decision(
                            d_type="WATER_REALLOCATION",
                            severity="warning",
                            entity=h.id,
                            reason="Colony water below 220L emergency threshold",
                            action=f"Suspend {h.id} operations",
                            expected_impact={"waterSaved": f"{h.water_usage_per_tick}L/tick"},
                            reasoning="Protecting colony survival reserve takes priority over marginal spice extraction.",
                        )

        # 3. Safety rerouting check
        self._coordinate_harvester_safety()

        # 4. Move harvesters step-by-step (no teleporting, no blocked cells)
        for h in self.harvesters:
            if h.status == "paused":
                continue

            # Track risk exposure
            cell_here = self.grid[h.row][h.col]
            if cell_here.risk_score >= 60.0:
                self.high_risk_ticks_total += 1

            # Consume water safely (never negative)
            used = min(self.water_reserves, h.water_usage_per_tick)
            self.water_reserves = round(max(0.0, self.water_reserves - used), 2)
            self.water_consumed_total = round(self.water_consumed_total + used, 2)

            if len(h.current_route) > 1:
                next_pt = h.current_route[1]
                if self.grid[next_pt.row][next_pt.col].terrain != "blocked":
                    h.row = next_pt.row
                    h.col = next_pt.col
                    h.current_route = h.current_route[1:]
                    h.eta_ticks = max(0, len(h.current_route) - 1)
                    if h.status == "rerouted" and h.eta_ticks == 0:
                        h.status = "extracting"
                continue

            # Arrived at destination
            here = self.grid[h.row][h.col]
            if (h.row, h.col) == (self.base_coord.row, self.base_coord.col):
                if h.spice_cargo > 0:
                    self.spice_collected = round(self.spice_collected + h.spice_cargo, 1)
                    self._create_transaction(
                        "spice",
                        h.spice_cargo,
                        sector_id(h.row, h.col),
                        "COLONY-VAULT",
                        True,
                        1,
                    )
                    h.spice_cargo = 0.0
                h.status = "en_route"
                self._assign_all_harvesters()
            elif here.terrain == "spice" and here.spice_remaining > 0.0 and h.spice_cargo < h.capacity:
                h.status = "extracting"
                pull = min(here.extraction_rate, here.spice_remaining, h.capacity - h.spice_cargo)
                here.spice_remaining = round(max(0.0, here.spice_remaining - pull), 1)
                h.spice_cargo = round(h.spice_cargo + pull, 1)
                here.vibration = float(min(0.95, here.vibration + 0.04))
                if here.spice_remaining <= 0.0 or h.spice_cargo >= h.capacity:
                    h.status = "returning"
                    h.destination_sector = sector_id(self.base_coord.row, self.base_coord.col)
                    ret_route = find_safe_route_with_fallback(
                        self.grid,
                        (h.row, h.col),
                        (self.base_coord.row, self.base_coord.col),
                        risk_weight=0.09 if self.intelligent_mode else 0.0,
                    )
                    if ret_route:
                        h.current_route = ret_route[0]
                        h.proposed_safe_route = ret_route[0]
                        h.route_cost = ret_route[1]
                        h.eta_ticks = max(0, len(ret_route[0]) - 1)
            else:
                h.status = "en_route"
                self._assign_all_harvesters()

        # 5. Periodic normal transaction + slight base water condensation recovery
        self.water_reserves = round(min(900.0, self.water_reserves + 1.4), 2)
        if self.tick % 6 == 0:
            self._create_transaction(
                "water",
                float(round(self.rng.uniform(25.0, 55.0), 1)),
                sector_id(self.base_coord.row, self.base_coord.col),
                self.harvesters[0].destination_sector or "H-01",
                True,
                2,
            )

        self._record_history()
        return self.get_state()

    def inject_scenario(self, scenario: str) -> SimulationState:
        if scenario == "worm_surge":
            # Raise vibration & worm activity near Harvester H-02's active path or sector N8
            target_r, target_c = 6, 12
            if self.harvesters[1].current_route:
                mid = self.harvesters[1].current_route[min(2, len(self.harvesters[1].current_route) - 1)]
                target_r, target_c = mid.row, mid.col

            for dr in range(-2, 3):
                for dc in range(-2, 3):
                    nr, nc = target_r + dr, target_c + dc
                    if 0 <= nr < self.grid_rows and 0 <= nc < self.grid_cols:
                        self.grid[nr][nc].vibration = 0.94
                        self.grid[nr][nc].recent_worm_activity = 0.92
            self._refresh_risks()
            self._record_decision(
                d_type="SCENARIO",
                severity="critical",
                entity=sector_id(target_r, target_c),
                reason=f"Seismic surge detected around Sector {sector_id(target_r, target_c)}",
                action="Evaluate nearby harvester routes and trigger A* evasion",
                expected_impact={"threatZone": "Critical (80-100)"},
                reasoning="Scenario injection spiked vibration (0.94) and worm activity (0.92) across a 5x5 sector zone.",
            )
            self._coordinate_harvester_safety()

        elif scenario == "water_crisis":
            self.water_reserves = round(max(195.0, self.water_reserves - 260.0), 1)
            active_count = len([h for h in self.harvesters if h.status != "paused"])
            self.water_allocation = optimize_water_allocation(self.water_reserves, active_harvesters=active_count)
            self._record_decision(
                d_type="WATER_REALLOCATION",
                severity="critical",
                entity="COLONY-01",
                reason=f"Moisture condenser failure reduced reserves to {self.water_reserves}L",
                action="Re-solved LP water allocation to protect survival reserve",
                expected_impact={
                    "survivalReserve": f"{self.water_allocation.colony_survival_reserve}L",
                    "feasible": str(self.water_allocation.feasible),
                },
                reasoning=self.water_allocation.tradeoff_explanation,
            )

        elif scenario == "spice_discovery":
            r, c = 3, 17
            self.grid[r][c].terrain = "spice"
            self.grid[r][c].spice_remaining = 310.0
            self.grid[r][c].extraction_rate = 20.0
            self._refresh_risks()
            self._record_decision(
                d_type="SPICE_ASSIGNMENT",
                severity="info",
                entity=sector_id(r, c),
                reason=f"High-yield spice blow discovered in Sector {sector_id(r, c)} (310t)",
                action="Re-score deposits for optimal harvester assignment",
                expected_impact={"newYield": "310t", "extractionRate": "20t/tick"},
                reasoning="Orbital scan confirmed dense spice vein; deposit optimizer updated.",
            )
            self._assign_all_harvesters()

        elif scenario == "suspicious_transfer":
            self._create_transaction(
                resource_type="spice",
                quantity=480.0,
                source_sector="COLONY-VAULT",
                destination_sector="SMUGGLER-CACHE",
                authorized=False,
                frequency_recent=7,
            )

        elif scenario == "compound_crisis":
            self.inject_scenario("worm_surge")
            self.inject_scenario("water_crisis")

        self._record_history()
        return self.get_state()

    def review_transaction(self, tx_id: str, decision: str) -> Optional[TransactionRecord]:
        for tx in self.transactions:
            if tx.id == tx_id:
                if decision == "approved":
                    tx.review_status = "approved"
                    tx.flagged = False
                elif decision == "rejected":
                    tx.review_status = "rejected"
                    tx.flagged = True
                else:
                    tx.review_status = "approved" if not tx.flagged else "pending_review"
                self._record_decision(
                    d_type="TX_REVIEW",
                    severity="info",
                    entity=tx.id,
                    reason=f"Commander marked transfer as {decision}",
                    action="Updated audit ledger status",
                    expected_impact={"reviewStatus": tx.review_status},
                    reasoning="Human-in-the-loop verification distinguishes statistical anomalies from confirmed sabotage.",
                )
                return tx
        return None

    def _find_sector(self, sec_id: str) -> Optional[SectorCell]:
        for r in range(self.grid_rows):
            for c in range(self.grid_cols):
                if self.grid[r][c].id == sec_id:
                    return self.grid[r][c]
        return None

    def _record_history(self) -> None:
        all_risks = [
            self.grid[r][c].risk_score
            for r in range(self.grid_rows)
            for c in range(self.grid_cols)
            if self.grid[r][c].terrain not in ("base", "blocked")
        ]
        avg_threat = round(float(sum(all_risks) / max(1, len(all_risks))), 1)
        self.history.append(
            TrendPoint(
                tick=self.tick,
                water_reserves=round(self.water_reserves, 1),
                spice_collected=round(self.spice_collected, 1),
                avg_threat=avg_threat,
            )
        )
        self.history = self.history[-50:]

    def get_state(self) -> SimulationState:
        flat_sectors = [self.grid[r][c] for r in range(self.grid_rows) for c in range(self.grid_cols)]
        max_threat = max((s.risk_score for s in flat_sectors), default=0.0)
        return SimulationState(
            seed=self.seed,
            tick=self.tick,
            running=self.running,
            speed=self.speed,
            base_coord=self.base_coord,
            water_reserves=round(self.water_reserves, 1),
            spice_collected=round(self.spice_collected, 1),
            threat_level=round(max_threat, 1),
            threat_category=classify_risk(max_threat),
            sectors=flat_sectors,
            harvesters=self.harvesters,
            water_allocation=self.water_allocation,
            transactions=self.transactions,
            decisions=self.decisions,
            history=self.history,
            risk_model_metrics=self.risk_model.metrics,
            demo_active=self.demo_active,
            demo_step=self.demo_step,
        )
