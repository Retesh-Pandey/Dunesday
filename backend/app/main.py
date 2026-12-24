import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.auth_routes import router as auth_router
from app.api.routes import router, simulation_loop
from app.auth import session_user


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(simulation_loop())
    try:
        yield
    finally:
        task.cancel()


app = FastAPI(
    title="Sietch Command API",
    description="AI-Powered Desert Survival & Resource Intelligence System",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
app.include_router(auth_router)


@app.middleware("http")
async def require_local_operator(request: Request, call_next):
    public_paths = {
        "/api/health", "/api/auth/config", "/api/auth/login", "/api/auth/register",
        "/api/auth/google", "/api/auth/forgot-password", "/api/auth/reset-password",
    }
    if request.url.path.startswith("/api/") and request.url.path not in public_paths:
        header = request.headers.get("authorization", "")
        scheme, _, token = header.partition(" ")
        if scheme.lower() != "bearer" or not token or not session_user(token):
            return JSONResponse({"detail": "Sign in to access Sietch Command"}, status_code=401, headers={"WWW-Authenticate": "Bearer"})
    return await call_next(request)
