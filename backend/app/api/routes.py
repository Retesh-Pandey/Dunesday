import asyncio
from typing import List, Set
from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from app.auth import verify_websocket_token

from app.models.schemas import (
    ComparisonRequest,
    ComparisonResult,
    HarvesterState,
    ResetRequest,
    SectorCell,
    SimulationState,
    SpeedRequest,
    TransactionReviewRequest,
)
from app.services.comparison import run_strategy_comparison
from app.simulation.engine import SimulationEngine

router = APIRouter()

# Single authoritative simulation instance
sim_engine = SimulationEngine(seed=42, intelligent_mode=True)
connected_clients: Set[WebSocket] = set()


async def broadcast_state() -> None:
    if not connected_clients:
        return
    payload = sim_engine.get_state().model_dump()
    dead: List[WebSocket] = []
    for ws in list(connected_clients):
        try:
            await ws.send_json(payload)
        except Exception:
            dead.append(ws)
    for ws in dead:
        connected_clients.discard(ws)


async def simulation_loop() -> None:
    demo_schedule = {
        3: "worm_surge",
        7: "water_crisis",
        11: "suspicious_transfer",
    }
    while True:
        await asyncio.sleep(max(0.25, 1.1 / max(1, sim_engine.speed)))
        if sim_engine.running:
            sim_engine.step()
            if sim_engine.demo_active:
                sim_engine.demo_step += 1
                if sim_engine.tick in demo_schedule:
                    sim_engine.inject_scenario(demo_schedule[sim_engine.tick])
            await broadcast_state()


@router.get("/api/health")
def health_check():
    return {"status": "ok", "colony": sim_engine.get_state().colony_id, "tick": sim_engine.tick}


@router.get("/api/simulation/state", response_model=SimulationState)
def get_simulation_state():
    return sim_engine.get_state()


@router.post("/api/simulation/start", response_model=SimulationState)
async def start_simulation():
    sim_engine.running = True
    await broadcast_state()
    return sim_engine.get_state()


@router.post("/api/simulation/pause", response_model=SimulationState)
async def pause_simulation():
    sim_engine.running = False
    await broadcast_state()
    return sim_engine.get_state()


@router.post("/api/simulation/step", response_model=SimulationState)
async def step_simulation():
    sim_engine.step()
    await broadcast_state()
    return sim_engine.get_state()


@router.post("/api/simulation/reset", response_model=SimulationState)
async def reset_simulation(body: ResetRequest = ResetRequest()):
    state = sim_engine.reset(seed=body.seed)
    await broadcast_state()
    return state


@router.post("/api/simulation/speed", response_model=SimulationState)
async def set_simulation_speed(body: SpeedRequest):
    sim_engine.speed = body.speed
    await broadcast_state()
    return sim_engine.get_state()


@router.post("/api/demo/start", response_model=SimulationState)
async def start_demo_mode():
    sim_engine.reset(seed=42)
    sim_engine.demo_active = True
    sim_engine.demo_step = 1
    sim_engine.running = True
    sim_engine.speed = 2
    await broadcast_state()
    return sim_engine.get_state()


@router.post("/api/demo/stop", response_model=SimulationState)
async def stop_demo_mode():
    sim_engine.demo_active = False
    sim_engine.running = False
    sim_engine.speed = 1
    await broadcast_state()
    return sim_engine.get_state()


@router.post("/api/scenarios/{scenario}", response_model=SimulationState)
async def trigger_scenario(scenario: str):
    valid = {"worm_surge", "water_crisis", "spice_discovery", "suspicious_transfer", "compound_crisis"}
    if scenario not in valid:
        raise HTTPException(status_code=400, detail=f"Unknown scenario '{scenario}'. Valid: {sorted(valid)}")
    state = sim_engine.inject_scenario(scenario)
    await broadcast_state()
    return state


@router.get("/api/harvesters/{harvester_id}", response_model=HarvesterState)
def get_harvester(harvester_id: str):
    for h in sim_engine.harvesters:
        if h.id == harvester_id:
            return h
    raise HTTPException(status_code=404, detail="Harvester not found")


@router.get("/api/sectors/{sector_id}", response_model=SectorCell)
def get_sector(sector_id: str):
    cell = sim_engine._find_sector(sector_id.upper())
    if cell is None:
        raise HTTPException(status_code=404, detail="Sector not found")
    return cell


@router.get("/api/decisions")
def get_decisions():
    return sim_engine.decisions


@router.get("/api/transactions")
def get_transactions():
    return sim_engine.transactions


@router.post("/api/transactions/{tx_id}/review")
async def review_transaction(tx_id: str, body: TransactionReviewRequest):
    updated = sim_engine.review_transaction(tx_id, body.decision)
    if updated is None:
        raise HTTPException(status_code=404, detail="Transaction not found")
    await broadcast_state()
    return updated


@router.get("/api/resources")
def get_resources():
    return {
        "water_reserves": sim_engine.water_reserves,
        "spice_collected": sim_engine.spice_collected,
        "water_allocation": sim_engine.water_allocation,
        "deposits": sim_engine._deposits(),
    }


@router.post("/api/comparison/run", response_model=ComparisonResult)
def run_comparison(body: ComparisonRequest = ComparisonRequest()):
    return run_strategy_comparison(seed=body.seed, duration_ticks=body.duration_ticks)


@router.websocket("/ws/simulation")
async def websocket_simulation(websocket: WebSocket):
    if not verify_websocket_token(websocket.query_params.get("token", "")):
        await websocket.close(code=4401, reason="Authentication required")
        return
    await websocket.accept()
    connected_clients.add(websocket)
    try:
        await websocket.send_json(sim_engine.get_state().model_dump())
        while True:
            await websocket.receive_text()
    except WebSocketDisconnect:
        connected_clients.discard(websocket)
    except Exception:
        connected_clients.discard(websocket)
