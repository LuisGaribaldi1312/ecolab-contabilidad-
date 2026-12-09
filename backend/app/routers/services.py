from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Client, ServiceCharge
from ..schemas import ServiceChargeCreate, ServiceChargeOut
from ..services.accounting import register_service_charge

router = APIRouter(prefix="/api/services", tags=["Servicios y Cargos"])


@router.get("", response_model=List[ServiceChargeOut])
def list_services(
    client_id: Optional[int] = Query(default=None),
    uninvoiced_only: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    q = db.query(ServiceCharge)
    if client_id is not None:
        q = q.filter(ServiceCharge.client_id == client_id)
    if uninvoiced_only:
        q = q.filter(ServiceCharge.invoiced == False)
    return q.order_by(ServiceCharge.id.desc()).all()


@router.post("", response_model=ServiceChargeOut, status_code=201)
def create_service(payload: ServiceChargeCreate, db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == payload.client_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")

    try:
        return register_service_charge(
            db=db,
            client=client,
            service_type=payload.service_type,
            description=payload.description,
            subtotal=payload.subtotal,
            tax_rate=payload.tax_rate,
            service_date=payload.service_date,
            auto_apply_credit=payload.auto_apply_credit,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
