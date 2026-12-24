from typing import List

from app.models.schemas import ComparisonResult, ComparisonSeriesPoint, StrategyMetrics
from app.simulation.engine import SimulationEngine


def run_strategy_comparison(seed: int = 42, duration_ticks: int = 60) -> ComparisonResult:
    """
    Runs two equivalent simulations side by side using:
      - Identical initial state & seed
      - Identical crisis schedule (Worm Surge at tick 12, Water Crisis at tick 25, Suspicious Transfer at tick 35)
      - Identical duration
    """
    base_sim = SimulationEngine(seed=seed, intelligent_mode=False)
    intel_sim = SimulationEngine(seed=seed, intelligent_mode=True)

    series: List[ComparisonSeriesPoint] = []
    crisis_schedule = {
        12: "worm_surge",
        25: "water_crisis",
        35: "suspicious_transfer",
    }

    for t in range(1, duration_ticks + 1):
        if t in crisis_schedule:
            sc = crisis_schedule[t]
            base_sim.inject_scenario(sc)
            intel_sim.inject_scenario(sc)

        base_sim.step()
        intel_sim.step()

        if t % 5 == 0 or t == duration_ticks:
            series.append(
                ComparisonSeriesPoint(
                    tick=t,
                    baseline_spice=round(base_sim.spice_collected, 1),
                    intelligent_spice=round(intel_sim.spice_collected, 1),
                    baseline_risk_ticks=base_sim.high_risk_ticks_total,
                    intelligent_risk_ticks=intel_sim.high_risk_ticks_total,
                )
            )

    baseline_metrics = StrategyMetrics(
        strategy="baseline",
        spice_collected=round(base_sim.spice_collected, 1),
        water_consumed=round(base_sim.water_consumed_total, 1),
        high_risk_ticks=base_sim.high_risk_ticks_total,
        operational_disruptions=base_sim.disruptions_total,
        survival_reserve_end=round(base_sim.water_reserves, 1),
        suspicious_transfers_detected=base_sim.suspicious_detected_total,
    )

    intelligent_metrics = StrategyMetrics(
        strategy="intelligent",
        spice_collected=round(intel_sim.spice_collected, 1),
        water_consumed=round(intel_sim.water_consumed_total, 1),
        high_risk_ticks=intel_sim.high_risk_ticks_total,
        operational_disruptions=intel_sim.disruptions_total,
        survival_reserve_end=round(intel_sim.water_reserves, 1),
        suspicious_transfers_detected=intel_sim.suspicious_detected_total,
    )

    risk_diff = baseline_metrics.high_risk_ticks - intelligent_metrics.high_risk_ticks
    water_diff = round(intelligent_metrics.survival_reserve_end - baseline_metrics.survival_reserve_end, 1)
    summary = (
        f"Over {duration_ticks} ticks (seed={seed}) with identical crises, "
        f"Intelligent reduced high-risk zone exposure by {risk_diff} harvester-ticks "
        f"and ended with {water_diff:+.1f}L water reserve difference vs Baseline "
        f"(Spice: {intelligent_metrics.spice_collected}t vs {baseline_metrics.spice_collected}t)."
    )

    return ComparisonResult(
        seed=seed,
        duration_ticks=duration_ticks,
        baseline=baseline_metrics,
        intelligent=intelligent_metrics,
        series=series,
        summary=summary,
    )
