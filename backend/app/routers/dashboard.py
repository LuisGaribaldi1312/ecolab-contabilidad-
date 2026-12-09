from datetime import date
from decimal import Decimal
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Client, ServiceCharge, InvoiceCFDI, AlertEvent, NotificationLog

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("")
def get_dashboard_metrics(db: Session = Depends(get_db)):
    clients = db.query(Client).filter(Client.is_active == True).all()
    services = db.query(ServiceCharge).all()
    invoices = db.query(InvoiceCFDI).all()
    active_alerts = (
        db.query(AlertEvent)
        .filter(AlertEvent.status.in_(["active", "notified"]))
        .all()
    )
    notifications_count = db.query(NotificationLog).count()

    total_receivable = sum((Decimal(c.receivable_balance) for c in clients), Decimal("0.00"))
    total_credit_balance = sum((Decimal(c.credit_balance) for c in clients), Decimal("0.00"))

    today = date.today()
    aging = {
        "vigente": Decimal("0.00"),
        "15_dias": Decimal("0.00"),
        "30_dias": Decimal("0.00"),
        "45_mas_dias": Decimal("0.00"),
    }

    total_billed_services = Decimal("0.00")
    total_collected = Decimal("0.00")

    for srv in services:
        total_billed_services += Decimal(srv.total_amount)
        total_collected += Decimal(srv.credit_applied) + Decimal(srv.amount_paid)
        due = Decimal(srv.balance_due)
        if due <= Decimal("0.00"):
            continue
        days_past = (today - srv.due_date).days
        if days_past >= 45:
            aging["45_mas_dias"] += due
        elif days_past >= 30:
            aging["30_dias"] += due
        elif days_past >= 15:
            aging["15_dias"] += due
        else:
            aging["vigente"] += due

    total_overdue = aging["15_dias"] + aging["30_dias"] + aging["45_mas_dias"]
    timbradas = [inv for inv in invoices if inv.status == "timbrada"]
    total_invoiced_mxn = sum((Decimal(inv.total) for inv in timbradas), Decimal("0.00"))

    collection_rate = (
        float(round((total_collected / total_billed_services) * 100, 1))
        if total_billed_services > 0
        else 100.0
    )

    # Top clients by receivable & credit balance for dashboard table/chart
    client_summary = [
        {
            "id": c.id,
            "code": c.code,
            "commercial_name": c.commercial_name,
            "rfc": c.rfc,
            "receivable_balance": float(round(Decimal(c.receivable_balance), 2)),
            "credit_balance": float(round(Decimal(c.credit_balance), 2)),
            "low_balance_threshold": float(round(Decimal(c.low_balance_threshold), 2)),
            "credit_limit": float(round(Decimal(c.credit_limit), 2)),
            "below_threshold": Decimal(c.credit_balance) < Decimal(c.low_balance_threshold),
        }
        for c in clients
    ]

    return {
        "kpis": {
            "total_receivable": float(round(total_receivable, 2)),
            "total_overdue": float(round(total_overdue, 2)),
            "total_credit_balance": float(round(total_credit_balance, 2)),
            "total_invoiced_mxn": float(round(total_invoiced_mxn, 2)),
            "invoices_count": len(timbradas),
            "active_alerts_count": len(active_alerts),
            "collection_rate": collection_rate,
            "notifications_sent": notifications_count,
            "active_clients": len(clients),
        },
        "aging_chart": [
            {"bucket": "Vigente (0-14d)", "amount": float(round(aging["vigente"], 2)), "color": "#10b981"},
            {"bucket": "15-29 días", "amount": float(round(aging["15_dias"], 2)), "color": "#f59e0b"},
            {"bucket": "30-44 días", "amount": float(round(aging["30_dias"], 2)), "color": "#f97316"},
            {"bucket": "45+ días", "amount": float(round(aging["45_mas_dias"], 2)), "color": "#ef4444"},
        ],
        "client_summary": client_summary,
    }
