from typing import Dict, List, Tuple
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split

from app.models.schemas import RiskCategory, RiskModelMetrics, TerrainType

TERRAIN_RISK_ENCODING: Dict[TerrainType, float] = {
    "sand": 1.0,
    "spice": 0.9,
    "difficult": 0.45,
    "rock": 0.12,
    "base": 0.0,
    "blocked": 0.0,
}


def classify_risk(score: float) -> RiskCategory:
    if score >= 80:
        return "Critical"
    if score >= 60:
        return "High"
    if score >= 30:
        return "Moderate"
    return "Low"


class SandwormRiskModel:
    """
    RandomForestRegressor trained on documented synthetic Arrakis sensor data.
    Features:
      0: ground_vibration (0.0 - 1.0)
      1: recent_harvester_activity (0 - 5)
      2: terrain_openness (0.0 - 1.0)
      3: distance_from_disturbance (0.0 - 20.0, smaller = closer)
      4: recent_worm_activity (0.0 - 1.0)
    """

    def __init__(self, seed: int = 42) -> None:
        self.seed = seed
        self.model = RandomForestRegressor(
            n_estimators=40,
            max_depth=8,
            random_state=seed,
        )
        self.metrics = self._train_synthetic_model(seed)

    def _train_synthetic_model(self, seed: int) -> RiskModelMetrics:
        rng = np.random.default_rng(seed)
        n_samples = 900

        vibration = rng.uniform(0.0, 1.0, n_samples)
        harvester_act = rng.integers(0, 5, n_samples).astype(float)
        terrain_open = rng.choice([0.0, 0.12, 0.45, 0.9, 1.0], size=n_samples)
        dist_disturbance = rng.uniform(0.5, 20.0, n_samples)
        worm_hist = rng.uniform(0.0, 1.0, n_samples)

        X = np.column_stack(
            [vibration, harvester_act, terrain_open, dist_disturbance, worm_hist]
        )

        proximity_term = np.clip(1.0 - (dist_disturbance / 14.0), 0.0, 1.0)
        raw_score = (
            34.0 * vibration
            + 7.5 * harvester_act
            + 18.0 * terrain_open
            + 20.0 * proximity_term
            + 24.0 * worm_hist
            + rng.normal(0.0, 3.0, n_samples)
        )
        y = np.clip(raw_score, 0.0, 100.0)

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=seed
        )
        self.model.fit(X_train, y_train)
        preds = self.model.predict(X_test)
        mae = float(round(mean_absolute_error(y_test, preds), 2))
        r2 = float(round(r2_score(y_test, preds), 3))

        return RiskModelMetrics(
            model_type="RandomForestRegressor (40 trees, synthetic training)",
            held_out_mae=mae,
            held_out_r2=r2,
            training_samples=len(X_train),
            limitation_note=(
                "Trained on synthetic Arrakis sensor rules; does not predict real-world "
                "biological or seismic phenomena."
            ),
        )

    def predict_sector(
        self,
        vibration: float,
        recent_harvester_activity: int,
        terrain: TerrainType,
        distance_from_disturbance: float,
        recent_worm_activity: float,
    ) -> Tuple[float, RiskCategory, List[str]]:
        if terrain in ("base", "blocked"):
            return 0.0, "Low", ["Protected bedrock / impassable ridge"]

        terrain_open = TERRAIN_RISK_ENCODING.get(terrain, 0.5)
        features = np.array(
            [
                [
                    float(np.clip(vibration, 0.0, 1.0)),
                    float(max(0, recent_harvester_activity)),
                    terrain_open,
                    float(max(0.5, distance_from_disturbance)),
                    float(np.clip(recent_worm_activity, 0.0, 1.0)),
                ]
            ]
        )
        score = float(np.clip(self.model.predict(features)[0], 0.0, 100.0))
        score = round(score, 1)
        category = classify_risk(score)

        factors: List[str] = []
        if vibration >= 0.55:
            factors.append("ground vibration is elevated")
        if terrain in ("sand", "spice"):
            factors.append("sector contains open sand")
        elif terrain == "rock":
            factors.append("rocky terrain dampens vibration")
        if recent_harvester_activity >= 2:
            factors.append(f"{recent_harvester_activity} harvesters recently operated nearby")
        if distance_from_disturbance <= 5.5:
            factors.append("close to recent seismic disturbance")
        if recent_worm_activity >= 0.5:
            factors.append("recent worm activity detected")
        if not factors:
            factors.append("ambient desert vibration within normal bounds")

        return score, category, factors

    def predict_batch(
        self,
        rows: List[Tuple[float, int, TerrainType, float, float]],
    ) -> List[Tuple[float, RiskCategory, List[str]]]:
        if not rows:
            return []
        X = np.array(
            [
                [
                    float(np.clip(vib, 0.0, 1.0)),
                    float(max(0, h_act)),
                    TERRAIN_RISK_ENCODING.get(terr, 0.5),
                    float(max(0.5, dist)),
                    float(np.clip(w_act, 0.0, 1.0)),
                ]
                for vib, h_act, terr, dist, w_act in rows
            ]
        )
        preds = np.clip(self.model.predict(X), 0.0, 100.0)
        results: List[Tuple[float, RiskCategory, List[str]]] = []
        for idx, (vib, h_act, terr, dist, w_act) in enumerate(rows):
            if terr in ("base", "blocked"):
                results.append((0.0, "Low", ["Protected bedrock / impassable ridge"]))
                continue
            score = round(float(preds[idx]), 1)
            cat = classify_risk(score)
            factors: List[str] = []
            if vib >= 0.55:
                factors.append("ground vibration is elevated")
            if terr in ("sand", "spice"):
                factors.append("sector contains open sand")
            elif terr == "rock":
                factors.append("rocky terrain dampens vibration")
            if h_act >= 2:
                factors.append(f"{h_act} harvesters recently operated nearby")
            if dist <= 5.5:
                factors.append("close to recent seismic disturbance")
            if w_act >= 0.5:
                factors.append("recent worm activity detected")
            if not factors:
                factors.append("ambient desert vibration within normal bounds")
            results.append((score, cat, factors))
        return results
