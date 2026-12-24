# SIETCH COMMAND

**AI-Powered Desert Survival & Resource Intelligence System**  
*Predict danger. Optimize resources. Survive Arrakis.*

Built for the **"Arrakis Pulse – The Spice & Sand Protocol"** hackathon track.

---

## 1. Problem Mapping & Features
On Arrakis, survival requires balancing scarce water, extracting spice, avoiding sandworm threats, and catching resource sabotage before reserves collapse:
- **Coordinated Decision Engine**: Connects sandworm risk, A* harvester routing, deposit selection, LP water allocation, and anomaly detection into one traceable decision pipeline with cooldowns and survival-first priorities.
- **Interactive 24x16 Desert Map**: Live SVG grid with sand dunes, rocky terrain, difficult terrain, blocked cliffs, spice deposits, Colony Base, 3 moving harvesters, toggleable worm risk heatmap, and toggleable A* routes.
- **Sandworm Risk Prediction**: `RandomForestRegressor` (scikit-learn) trained deterministically at startup on synthetic Arrakis sensor data (ground vibration, harvester activity, terrain openness, distance from disturbance, worm history) with held-out MAE/R2 evaluation and plain-English factor explanations.
- **Smart A* Routing**: Grid pathfinding minimizing `distance_cost + terrain_penalty + risk_penalty + water_penalty`, blocking critical (>=80) sectors when a safe detour exists and pausing/recalling units when no safe path is feasible.
- **Water Resource Optimization**: `scipy.optimize.linprog` (HiGHS) linear programming allocating water across Colony Survival Reserve, Emergency Reserve, Harvester Operations, and Extraction Operations, with explicit infeasible-state survival fallback.
- **Transaction Anomaly Detection**: `IsolationForest` + deterministic ledger validation flagging unauthorized, negative, stock-exceeding, burst-frequency, or unverified-destination transfers, with commander review actions (`Approve` / `Reject`).
- **Strategy Lab**: Runs identical initial state, random seed, crisis schedule, and duration for Baseline vs Intelligent strategies and charts actual computed outcomes.
- **Operator login**: Protected local commander session with an eight-hour expiry, server-side logout revocation, and bearer-token protection on simulation APIs and WebSockets.
- **Light / dark mode**: A persistent theme toggle is available on the dashboard and sign-in screen.

---

## 2. Architecture

```mermaid
flowchart LR
  UI["React + TypeScript + Vite Dashboard"] -->|REST & WebSocket| API["FastAPI Backend (/api/*, /ws/simulation)"]
  API --> SIM["Deterministic SimulationEngine (24x16 Grid)"]
  SIM --> RISK["RandomForestRegressor (risk.py)"]
  SIM --> ROUTE["A* Pathfinding (routing.py)"]
  SIM --> WATER["SciPy linprog LP Solver (water.py)"]
  SIM --> ASSIGN["Deposit Optimizer (assignment.py)"]
  SIM --> ANOM["IsolationForest + Rules (anomalies.py)"]
```

---

## 3. Installation & Running Locally

### Windows PowerShell
**Backend (Terminal 1):**
```powershell
cd dunesday\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

**Frontend (Terminal 2):**
```powershell
cd dunesday\frontend
npm install
npm run dev
```
Open `http://localhost:5175` in your browser.

### Operator sign-in
The local demo account is `commander` / `Arrakis2049!`. Sign-in accepts a username or email. Users can create additional operator accounts, and Google sign-in is enabled by setting `SIETCH_GOOGLE_CLIENT_ID`. For a Google OAuth Web client, add `http://localhost:5175` and `http://127.0.0.1:5175` as authorized JavaScript origins, then put the client ID in the backend environment. Google ID tokens are validated with Google's tokeninfo endpoint before the verified account email is linked.

Forgot-password codes are six digits, expire in ten minutes, and allow up to five attempts. Real delivery requires SMTP settings (`SIETCH_SMTP_HOST`, `SIETCH_SMTP_PORT`, `SIETCH_SMTP_USER`, `SIETCH_SMTP_PASSWORD`, `SIETCH_SMTP_FROM`, and optionally `SIETCH_SMTP_USE_SSL`). Copy `backend/.env.example` to `backend/.env`, set the values, and restart the backend; never commit SMTP passwords. For Gmail, use an App Password as `SIETCH_SMTP_PASSWORD`. If SMTP is missing, the reset screen reports that delivery is not configured rather than displaying a pretend OTP.

Set `SIETCH_AUTH_USERNAME`, `SIETCH_AUTH_PASSWORD`, and `SIETCH_AUTH_EMAIL` before first startup to change the seeded local commander. Accounts are stored in a local SQLite file; password hashes use PBKDF2. Sessions are held in backend memory and expire after eight hours; restarting the backend invalidates all sessions. This single-operator demo auth is not a production identity service.

### macOS / Linux
**Backend (Terminal 1):**
```bash
cd dunesday/backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

**Frontend (Terminal 2):**
```bash
cd dunesday/frontend
npm install
npm run dev
```

### Running Tests & Training Script
```powershell
cd dunesday\backend
.\.venv\Scripts\pytest.exe -v
python ..\scripts\train_risk_model.py
```

---

## 4. Judging Criteria Alignment
- **Innovation & Creativity (20%)**: Coordinates 4 distinct ML/OR algorithms into one unified, explainable command loop rather than isolated widgets.
- **Technical Implementation (25%)**: Real `A*`, `RandomForestRegressor`, `scipy.optimize.linprog`, `IsolationForest`, FastAPI + WebSocket real-time sync, and typed React + Recharts + SVG map.
- **Problem-Solving & Effectiveness (25%)**: Directly prevents impossible states, handles infeasible water crises gracefully, and proves impact via an equivalent-seed Strategy Lab benchmark.
- **User Experience (15%)**: Clean dark Arrakis command theme (`#0B0E11` / `#D9A441`), 6 dedicated screens, expandable AI decision reasoning, and one-click scenario/demo controls.
- **Presentation & Demonstration (15%)**: Built-in reproducible Guided Demo Mode (`Run Guided Demo`) plus `demo_script.md` and `presentation_outline.md`.

---

## 5. Synthetic Data Disclosure & Limitations
- All terrain, sensor vibrations, worm activity, and resource transactions are **seeded synthetic data** created for simulation and demonstration.
- The `RandomForestRegressor` models synthetic Arrakis sensor rules and **does not predict real-world biological or seismic behavior**.
- Simulation state is stored in memory for fast deterministic resets and WebSocket streaming (no external database or paid APIs required).
- Future scope: Multi-colony federation, SQLite historical replay persistence, and dynamic weather/sandstorm visibility penalties.
