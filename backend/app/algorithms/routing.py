import heapq
from typing import Dict, List, Optional, Tuple

from app.models.schemas import GridCoord, SectorCell, TerrainType

TERRAIN_PENALTY: Dict[TerrainType, float] = {
    "base": 0.0,
    "rock": 0.4,
    "sand": 1.0,
    "spice": 1.1,
    "difficult": 2.4,
    "blocked": 9999.0,
}

WATER_PENALTY_BY_TERRAIN: Dict[TerrainType, float] = {
    "base": 0.1,
    "rock": 0.3,
    "sand": 0.6,
    "spice": 0.7,
    "difficult": 1.3,
    "blocked": 9999.0,
}


def astar_route(
    sectors_grid: List[List[SectorCell]],
    start: Tuple[int, int],
    goal: Tuple[int, int],
    risk_weight: float = 0.08,
    block_critical: bool = True,
) -> Optional[Tuple[List[GridCoord], float, float]]:
    """
    A* pathfinding on a 2D grid (4-directional movement).
    cost = distance_cost + terrain_penalty + risk_penalty + water_penalty

    Returns:
      (path, total_cost, cumulative_risk_exposure) or None if unreachable.
    """
    rows = len(sectors_grid)
    cols = len(sectors_grid[0]) if rows > 0 else 0
    sr, sc = start
    gr, gc = goal

    if not (0 <= sr < rows and 0 <= sc < cols and 0 <= gr < rows and 0 <= gc < cols):
        return None
    if sectors_grid[sr][sc].terrain == "blocked" or sectors_grid[gr][gc].terrain == "blocked":
        return None

    def heuristic(r: int, c: int) -> float:
        return abs(r - gr) + abs(c - gc)

    open_heap: List[Tuple[float, float, Tuple[int, int]]] = []
    heapq.heappush(open_heap, (heuristic(sr, sc), 0.0, (sr, sc)))

    came_from: Dict[Tuple[int, int], Tuple[int, int]] = {}
    g_score: Dict[Tuple[int, int], float] = {(sr, sc): 0.0}
    risk_accum: Dict[Tuple[int, int], float] = {(sr, sc): 0.0}

    while open_heap:
        _, current_g, (r, c) = heapq.heappop(open_heap)
        if (r, c) == (gr, gc):
            path_coords: List[GridCoord] = []
            curr: Optional[Tuple[int, int]] = (gr, gc)
            while curr is not None:
                path_coords.append(GridCoord(row=curr[0], col=curr[1]))
                curr = came_from.get(curr)
            path_coords.reverse()
            return path_coords, round(current_g, 2), round(risk_accum[(gr, gc)], 2)

        if current_g > g_score.get((r, c), float("inf")):
            continue

        for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            nr, nc = r + dr, c + dc
            if not (0 <= nr < rows and 0 <= nc < cols):
                continue

            cell = sectors_grid[nr][nc]
            if cell.terrain == "blocked":
                continue
            if block_critical and cell.risk_score >= 80.0 and (nr, nc) != (gr, gc):
                continue

            distance_cost = 1.0
            terrain_pen = TERRAIN_PENALTY[cell.terrain]
            water_pen = WATER_PENALTY_BY_TERRAIN[cell.terrain]
            risk_pen = cell.risk_score * risk_weight
            if cell.risk_score >= 60.0:
                risk_pen *= 1.8

            step_cost = distance_cost + terrain_pen + water_pen + risk_pen
            tentative_g = current_g + step_cost

            if tentative_g < g_score.get((nr, nc), float("inf")):
                came_from[(nr, nc)] = (r, c)
                g_score[(nr, nc)] = tentative_g
                risk_accum[(nr, nc)] = risk_accum[(r, c)] + cell.risk_score
                f_score = tentative_g + heuristic(nr, nc)
                heapq.heappush(open_heap, (f_score, tentative_g, (nr, nc)))

    return None


def find_safe_route_with_fallback(
    sectors_grid: List[List[SectorCell]],
    start: Tuple[int, int],
    goal: Tuple[int, int],
    risk_weight: float = 0.08,
) -> Optional[Tuple[List[GridCoord], float, float, bool]]:
    """
    First tries A* avoiding Critical (>=80) sectors.
    If no route exists, retries allowing critical sectors with heavy penalty
    and returns used_fallback=True so the decision engine can pause/return if unsafe.
    """
    strict = astar_route(sectors_grid, start, goal, risk_weight=risk_weight, block_critical=True)
    if strict is not None:
        return strict[0], strict[1], strict[2], False

    relaxed = astar_route(sectors_grid, start, goal, risk_weight=risk_weight * 2.0, block_critical=False)
    if relaxed is not None:
        return relaxed[0], relaxed[1], relaxed[2], True

    return None
