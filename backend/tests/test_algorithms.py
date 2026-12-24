from app.algorithms.anomalies import TransactionAnomalyDetector
from app.algorithms.routing import astar_route
from app.algorithms.water import optimize_water_allocation
from app.services.comparison import run_strategy_comparison
from app.simulation.engine import SimulationEngine


def test_astar_finds_valid_path_and_avoids_blocked():
    sim = SimulationEngine(seed=42)
    res = astar_route(sim.grid, (8, 2), (2, 14), risk_weight=0.08, block_critical=True)
    assert res is not None
    path, cost, _ = res
    assert path[0].row == 8 and path[0].col == 2
    assert path[-1].row == 2 and path[-1].col == 14
    assert cost > 0
    for pt in path:
        assert sim.grid[pt.row][pt.col].terrain != "blocked"


def test_risk_penalties_influence_route_selection():
    sim = SimulationEngine(seed=42)
    low_risk_route = astar_route(sim.grid, (6, 4), (6, 14), risk_weight=0.1, block_critical=False)
    assert low_risk_route is not None

    # Spike risk along row 6 middle cells
    for c in range(7, 12):
        sim.grid[6][c].risk_score = 92.0
    high_risk_route = astar_route(sim.grid, (6, 4), (6, 14), risk_weight=0.1, block_critical=True)
    assert high_risk_route is not None
    assert high_risk_route[0] != low_risk_route[0]


def test_astar_returns_none_when_unreachable():
    sim = SimulationEngine(seed=42)
    # Surround (1, 1) with blocked terrain
    for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        sim.grid[1 + dr][1 + dc].terrain = "blocked"
    res = astar_route(sim.grid, (8, 2), (1, 1))
    assert res is None


def test_water_allocation_never_exceeds_supply_and_handles_infeasible():
    ok = optimize_water_allocation(available_water=520.0, active_harvesters=3)
    assert ok.feasible is True
    assert ok.total_allocated <= 520.0

    low = optimize_water_allocation(available_water=110.0, active_harvesters=3)
    assert low.feasible is False
    assert low.total_allocated <= 110.0 + 0.1
    assert low.colony_survival_reserve <= 110.0


def test_spice_and_water_never_negative_and_reset_restores_seed():
    sim = SimulationEngine(seed=99)
    for _ in range(30):
        sim.step()
    assert sim.water_reserves >= 0.0
    for row in sim.grid:
        for cell in row:
            assert cell.spice_remaining >= 0.0

    initial = sim.reset(seed=99)
    assert initial.tick == 0
    assert initial.seed == 99
    assert initial.water_reserves == 520.0


def test_anomalous_transactions_flagged():
    detector = TransactionAnomalyDetector(seed=42)
    score_norm, flag_norm, _ = detector.evaluate("spice", 45.0, "G3", "C9", True, 2, 300.0)
    assert flag_norm is False

    score_bad, flag_bad, reasons = detector.evaluate("spice", 480.0, "COLONY-VAULT", "SMUGGLER-CACHE", False, 7, 200.0)
    assert flag_bad is True
    assert score_bad > score_norm
    assert len(reasons) >= 2


def test_comparison_runs_equivalent_scenarios():
    comp = run_strategy_comparison(seed=42, duration_ticks=35)
    assert comp.seed == 42
    assert comp.duration_ticks == 35
    assert comp.baseline.high_risk_ticks >= 0
    assert comp.intelligent.high_risk_ticks >= 0
    assert len(comp.series) > 0
