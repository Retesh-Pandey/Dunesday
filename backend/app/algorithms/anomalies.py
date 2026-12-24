from typing import List, Tuple
import numpy as np
from sklearn.ensemble import IsolationForest

from app.models.schemas import TransactionRecord


class TransactionAnomalyDetector:
    """
    Combines sklearn IsolationForest with deterministic rule checks
    to flag suspicious resource transfers while distinguishing anomaly
    detection from confirmed sabotage.
    """

    def __init__(self, seed: int = 42) -> None:
        self.model = IsolationForest(contamination=0.1, random_state=seed)
        self._fit_baseline(seed)

    def _fit_baseline(self, seed: int) -> None:
        rng = np.random.default_rng(seed)
        # Normal baseline transactions: quantity 20-95, freq 1-3, authorized=1, standard sector=1
        qty = rng.uniform(20.0, 95.0, 240)
        freq = rng.integers(1, 4, 240).astype(float)
        auth = np.ones(240)
        dest_known = np.ones(240)
        X = np.column_stack([qty, freq, auth, dest_known])
        self.model.fit(X)

    def evaluate(
        self,
        resource_type: str,
        quantity: float,
        source_sector: str,
        destination_sector: str,
        authorized: bool,
        frequency_recent: int,
        available_stock: float,
    ) -> Tuple[float, bool, List[str]]:
        reasons: List[str] = []

        if not authorized:
            reasons.append("Unauthorized transfer signature")
        if quantity <= 0:
            reasons.append("Non-positive quantity violates ledger integrity")
        if quantity > available_stock:
            reasons.append(f"Transfer ({quantity:.1f}) exceeds available {resource_type} stock ({available_stock:.1f})")
        if destination_sector.startswith("OUTPOST-X") or destination_sector == "SMUGGLER-CACHE":
            reasons.append(f"Unusual unverified destination sector ({destination_sector})")
        if frequency_recent >= 5:
            reasons.append(f"Elevated transfer burst frequency ({frequency_recent} recent transfers)")

        is_known_dest = 0.0 if (destination_sector.startswith("OUTPOST-X") or destination_sector == "SMUGGLER-CACHE") else 1.0
        features = np.array([[float(quantity), float(frequency_recent), 1.0 if authorized else 0.0, is_known_dest]])
        raw_score = float(self.model.decision_function(features)[0])
        pred = int(self.model.predict(features)[0])

        # Normalize to 0.0 - 1.0 anomaly score (higher = more anomalous)
        anomaly_score = round(float(np.clip(0.5 - raw_score * 1.4, 0.0, 1.0)), 3)

        if pred == -1 and not reasons:
            reasons.append("Isolation Forest statistical outlier relative to colony baseline")

        flagged = bool(pred == -1 or len(reasons) > 0)
        return anomaly_score, flagged, reasons
