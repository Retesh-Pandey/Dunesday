from typing import Dict, List, Optional, Set, Tuple

from app.algorithms.routing import astar_route
from app.models.schemas import HarvesterState, SectorCell


def assign_optimal_deposit(
    harvester: HarvesterState,
    sectors_grid: List[List[SectorCell]],
    deposits: List[SectorCell],
    claimed_deposit_ids: Set[str],
    risk_weight: float = 0.08,
) -> Optional[Tuple[SectorCell, float, float, float]]:
    """
    Scores feasible spice deposits for a harvester using:
      expected_yield = min(remaining, capacity - cargo)
      risk_adjusted_value = (expected_yield * extraction_rate) - (travel_cost * 1.6) - (avg_risk * 0.5)
    Avoids assigning multiple harvesters to the same deposit unless no unclaimed deposit exists.
    """
    candidates = [d for d in deposits if d.spice_remaining > 5.0]
    if not candidates:
        return None

    unclaimed = [d for d in candidates if d.id not in claimed_deposit_ids]
    pool = unclaimed if unclaimed else candidates

    best: Optional[Tuple[SectorCell, float, float, float]] = None
    best_score = -float("inf")

    capacity_room = max(10.0, harvester.capacity - harvester.spice_cargo)

    for dep in pool:
        route_res = astar_route(
            sectors_grid,
            (harvester.row, harvester.col),
            (dep.row, dep.col),
            risk_weight=risk_weight,
            block_critical=True,
        )
        if route_res is None:
            continue

        path, travel_cost, risk_exposure = route_res
        expected_yield = round(min(dep.spice_remaining, capacity_room), 1)
        avg_risk = risk_exposure / max(1, len(path))
        value = round((expected_yield * (dep.extraction_rate / 10.0)) - (travel_cost * 1.5) - (avg_risk * 0.45), 2)

        if value > best_score:
            best_score = value
            best = (dep, expected_yield, travel_cost, value)

    return best
