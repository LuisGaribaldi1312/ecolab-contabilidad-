from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import Base, engine, SessionLocal
from .seed import seed_database
from .routers import dashboard, clients, services, invoices, alerts, settings, accounting_fi


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="Ecolab Contabilidad & Facturación SAT API",
    version="1.0.0",
    description="Plataforma contable exacta, saldos a favor, alarmas 15/30/45 días y facturación CFDI 4.0 SAT.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dashboard.router)
app.include_router(clients.router)
app.include_router(services.router)
app.include_router(invoices.router)
app.include_router(alerts.router)
app.include_router(settings.router)
app.include_router(accounting_fi.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "ecolab-contabilidad"}
