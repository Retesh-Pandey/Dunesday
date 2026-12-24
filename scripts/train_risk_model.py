"""
Standalone training & evaluation script for the Sietch Command Sandworm Risk Model.
Usage:
  python scripts/train_risk_model.py
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from app.algorithms.risk import SandwormRiskModel


def main() -> None:
    model = SandwormRiskModel(seed=42)
    print("Trained:", model.metrics.model_type)
    print("Samples:", model.metrics.training_samples)
    print("Held-out MAE:", model.metrics.held_out_mae)
    print("Held-out R2:", model.metrics.held_out_r2)
    print("Limitation:", model.metrics.limitation_note)

    sample = model.predict_sector(
        vibration=0.88,
        recent_harvester_activity=2,
        terrain="sand",
        distance_from_disturbance=2.0,
        recent_worm_activity=0.75,
    )
    print("Sample High-Risk Prediction:", sample)


if __name__ == "__main__":
    main()
