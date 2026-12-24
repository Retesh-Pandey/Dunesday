from scipy.optimize import linprog

from app.models.schemas import WaterAllocation


def optimize_water_allocation(
    available_water: float,
    active_harvesters: int,
    extraction_demand_factor: float = 1.0,
) -> WaterAllocation:
    """
    Allocates limited water using scipy.optimize.linprog (HiGHS).
    Decision variables x = [colony_survival, emergency_reserve, harvester_ops, extraction_ops]

    Priorities (negative weights for minimization):
      1. Protect colony survival reserve (min 180 L)
      2. Protect emergency reserve (target 120 L when feasible)
      3. Fund harvester operations (min 25 L per active harvester)
      4. Fund extraction operations
    """
    avail = max(0.0, float(available_water))
    min_colony = 180.0
    target_emergency = 120.0
    min_harvester_ops = max(0.0, float(active_harvesters) * 25.0)
    max_harvester_ops = max(40.0, float(active_harvesters) * 65.0)
    max_extraction_ops = max(40.0, 140.0 * extraction_demand_factor)

    # Objective: maximize weighted utility (minimize negative weighted sum)
    c = [-10.0, -6.0, -4.0, -2.5]

    # Inequality: sum(x) <= avail
    A_ub = [[1.0, 1.0, 1.0, 1.0]]
    b_ub = [avail]

    bounds = [
        (min_colony, min_colony + 40.0),
        (target_emergency, target_emergency + 60.0),
        (min_harvester_ops, max_harvester_ops),
        (0.0, max_extraction_ops),
    ]

    res = linprog(c=c, A_ub=A_ub, b_ub=b_ub, bounds=bounds, method="highs")

    if res.success:
        col_val, emg_val, harv_val, ext_val = [round(float(v), 1) for v in res.x]
        total = round(col_val + emg_val + harv_val + ext_val, 1)
        return WaterAllocation(
            available_water=round(avail, 1),
            colony_survival_reserve=col_val,
            emergency_reserve=emg_val,
            harvester_operations=harv_val,
            extraction_operations=ext_val,
            total_allocated=total,
            feasible=True,
            status_label="Optimal (LP Feasible)",
            tradeoff_explanation=(
                f"LP solver protected {col_val}L survival and {emg_val}L emergency reserves, "
                f"allocating {harv_val}L to harvesters and {ext_val}L to extraction."
            ),
        )

    # Graceful survival-first fallback when full reserves + operations are infeasible
    col_val = round(min(avail, min_colony), 1)
    rem = max(0.0, avail - col_val)
    emg_val = round(min(rem, target_emergency * 0.75), 1)
    rem = max(0.0, rem - emg_val)
    harv_val = round(rem * 0.7, 1)
    ext_val = round(rem - harv_val, 1)
    total = round(col_val + emg_val + harv_val + ext_val, 1)

    return WaterAllocation(
        available_water=round(avail, 1),
        colony_survival_reserve=col_val,
        emergency_reserve=emg_val,
        harvester_operations=harv_val,
        extraction_operations=ext_val,
        total_allocated=total,
        feasible=False,
        status_label="Constrained (Survival Fallback)",
        tradeoff_explanation=(
            f"Water below full-operations threshold ({avail:.1f}L available). "
            f"Reduced extraction ({ext_val}L) and harvester ops ({harv_val}L) to shield colony survival ({col_val}L)."
        ),
    )
