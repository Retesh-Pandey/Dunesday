# Sietch Command — 3-Minute Live Demo Script

1. **Scene 1: Normal Colony Operations (0:00 - 0:35)**
   - Open `Command Overview` (`http://localhost:5175`).
   - Point out the 5 KPI cards, 24x16 desert map, 3 harvesters (`H-01`, `H-02`, `H-03`), and A* routes.
   - Click **Start** (or **Run Guided Demo**) to show live WebSocket tick updates.

2. **Scene 2: Worm Surge & Coordinated Rerouting (0:35 - 1:15)**
   - Click **Worm Surge** in Scenario Injection.
   - Highlight the red critical risk heatmap zone expanding on the map.
   - Show the **AI Decision Feed**: `REROUTE` event for the affected harvester with updated A* route (amber solid line) and expandable reasoning.

3. **Scene 3: Water Crisis & LP Reallocation (1:15 - 1:50)**
   - Click **Water Crisis**.
   - Switch briefly to **Resource Management** to show the `scipy.optimize.linprog` water allocation chart protecting Colony Survival Reserve while reducing lower-priority extraction.

4. **Scene 4: Suspicious Transfer & Human Review (1:50 - 2:25)**
   - Click **Suspicious Transfer** on Command Overview.
   - Open **Transaction Monitor**, click the flagged `SMUGGLER-CACHE` transfer, inspect the Isolation Forest anomaly score and rule reasons, and click **Reject** to block sabotage.

5. **Scene 5: Strategy Lab Benchmark (2:25 - 3:00)**
   - Open **Strategy Lab** and click **Run Comparison**.
   - Show actual computed results comparing Baseline vs Intelligent under identical seed and crisis schedule.
