from datetime import datetime
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import AlertEvent, NotificationLog, Client
from ..schemas import AlertEventOut, NotificationLogOut
from ..services.accounting import evaluate_overdue_alerts
from ..services.notifications import (
    notify_low_credit_balance,
    notify_overdue_balance,
    run_weekly_statements,
    verify_and_test_channels,
)


class ChannelTestRequest(BaseModel):
    test_email: Optional[str] = None
    test_whatsapp: Optional[str] = None

router = APIRouter(prefix="/api/alerts", tags=["Alarmas y Notificaciones"])


@router.get("", response_model=List[AlertEventOut])
def list_alerts(db: Session = Depends(get_db)):
    return db.query(AlertEvent).order_by(AlertEvent.id.desc()).all()


@router.post("/evaluate")
def run_alert_evaluation(auto_notify: bool = False, db: Session = Depends(get_db)):
    alerts = evaluate_overdue_alerts(db, auto_notify=auto_notify)
    return {"evaluated": len(alerts), "auto_notified": auto_notify}


@router.post("/{alert_id}/notify", response_model=AlertEventOut)
def dispatch_alert_notification(alert_id: int, db: Session = Depends(get_db)):
    alert = db.query(AlertEvent).filter(AlertEvent.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alerta no encontrada.")

    client = db.query(Client).filter(Client.id == alert.client_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")

    if alert.alert_type == "low_credit_balance":
        notify_low_credit_balance(db, client)
    elif alert.alert_type.startswith("overdue_"):
        bucket = int(alert.alert_type.split("_")[1])
        notify_overdue_balance(db, client, bucket, Decimal(alert.amount_involved))

    alert.notified_email = True
    alert.notified_whatsapp = True
    alert.status = "notified"
    db.commit()
    db.refresh(alert)
    return alert


@router.post("/{alert_id}/resolve", response_model=AlertEventOut)
def resolve_alert(alert_id: int, db: Session = Depends(get_db)):
    alert = db.query(AlertEvent).filter(AlertEvent.id == alert_id).first()
    if not alert:
        raise HTTPException(status_code=404, detail="Alerta no encontrada.")
    alert.status = "resolved"
    alert.resolved_at = datetime.utcnow()
    db.commit()
    db.refresh(alert)
    return alert


@router.get("/notifications", response_model=List[NotificationLogOut])
def list_notification_logs(db: Session = Depends(get_db)):
    return db.query(NotificationLog).order_by(NotificationLog.id.desc()).limit(100).all()


@router.post("/weekly-statements/run")
def trigger_weekly_statements(db: Session = Depends(get_db)):
    return run_weekly_statements(db)


@router.post("/test-channels")
def test_notification_channels(payload: ChannelTestRequest, db: Session = Depends(get_db)):
    return verify_and_test_channels(
        db,
        test_email=payload.test_email,
        test_whatsapp=payload.test_whatsapp,
    )
