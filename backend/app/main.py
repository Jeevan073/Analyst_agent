
from contextlib import asynccontextmanager

from fastapi import FastAPI
from app.api.agent import router as agent_router
# API routers
from app.api.upload import router as upload_router
from app.api.profile import router as profile_router
from app.api.domain import router as domain_router
from app.api.cleaning import router as cleaning_router
from app.api.analytics import router as analytics_router
from app.api.exports import router as exports_router
from app.api.sessions import router as sessions_router

# Database initialization
from app.storage.dataset_registry import initialize_database


# Application startup and shutdown
@asynccontextmanager
async def lifespan(app: FastAPI):
    initialize_database()
    print("Database initialized successfully!")
    yield
    print("AI Data Analyst Agent Backend shutting down...")


# FastAPI application
app = FastAPI(
    title="AI Data Analyst Agent",
    description="Multi-Domain AI Data Analysis Backend",
    version="1.0.0",
    lifespan=lifespan
)


# Register API routers
app.include_router(upload_router)
app.include_router(profile_router)
app.include_router(domain_router)
app.include_router(cleaning_router)
app.include_router(analytics_router)
app.include_router(exports_router)
app.include_router(sessions_router)
app.include_router(agent_router)

# Homepage API
@app.get("/")
def home():
    return {
        "message": "AI Data Analyst Agent Backend",
        "status": "Running successfully"
    }


# Health check API
@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "backend"
    }
