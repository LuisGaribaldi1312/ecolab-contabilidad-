import json
from datetime import datetime
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import IntegrationConfig
from ..schemas import IntegrationConfigOut, IntegrationConfigUpdate

router = APIRouter(prefix="/api/settings", tags=["Configuración de Conectores"])


@router.get("/integrations", response_model=List[IntegrationConfigOut])
def list_integrations(db: Session = Depends(get_db)):
    rows = db.query(IntegrationConfig).order_by(IntegrationConfig.id.asc()).all()
    return [
        IntegrationConfigOut(
            key=r.key,
            category=r.category,
            config=json.loads(r.config_json),
            is_sandbox=r.is_sandbox,
            is_enabled=r.is_enabled,
            updated_at=r.updated_at,
        )
        for r in rows
    ]


@router.put("/integrations/{key}", response_model=IntegrationConfigOut)
def update_integration(key: str, payload: IntegrationConfigUpdate, db: Session = Depends(get_db)):
    row = db.query(IntegrationConfig).filter(IntegrationConfig.key == key).first()
    if not row:
        raise HTTPException(status_code=404, detail="Configuración no encontrada.")

    row.config_json = json.dumps(payload.config)
    row.is_sandbox = payload.is_sandbox
    row.is_enabled = payload.is_enabled
    row.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(row)

    return IntegrationConfigOut(
        key=row.key,
        category=row.category,
        config=json.loads(row.config_json),
        is_sandbox=row.is_sandbox,
        is_enabled=row.is_enabled,
        updated_at=row.updated_at,
    )
