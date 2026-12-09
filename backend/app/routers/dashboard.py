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
    notifications = db.query(NotificationLog).all()
    notifications_count = len(notifications)
    email_count = sum(1 for n in notifications if n.channel == "email")
    whatsapp_count = sum(1 for n in notifications if n.channel == "whatsapp")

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
    total_credit_applied = Decimal("0.00")
    total_direct_paid = Decimal("0.00")
    per_client_perf: dict[int, dict] = {}
    weighted_overdue_days = Decimal("0.00")
    overdue_balance_sum = Decimal("0.00")

    for srv in services:
        s_total = Decimal(srv.total_amount)
        s_credit = Decimal(srv.credit_applied)
        s_paid = Decimal(srv.amount_paid)
        s_due = Decimal(srv.balance_due)

        total_billed_services += s_total
        total_credit_applied += s_credit
        total_direct_paid += s_paid

        p = per_client_perf.setdefault(
            srv.client_id,
            {"billed": Decimal("0.00"), "collected": Decimal("0.00"), "credit_applied": Decimal("0.00")},
        )
        p["billed"] += s_total
        p["collected"] += s_credit + s_paid
        p["credit_applied"] += s_credit

        if s_due <= Decimal("0.00"):
            continue
        days_past = (today - srv.due_date).days
        if days_past > 0:
            weighted_overdue_days += Decimal(days_past) * s_due
            overdue_balance_sum += s_due
        if days_past >= 45:
            aging["45_mas_dias"] += s_due
        elif days_past >= 30:
            aging["30_dias"] += s_due
        elif days_past >= 15:
            aging["15_dias"] += s_due
        else:
            aging["vigente"] += s_due

    total_collected = total_credit_applied + total_direct_paid
    total_overdue = aging["15_dias"] + aging["30_dias"] + aging["45_mas_dias"]
    timbradas = [inv for inv in invoices if inv.status == "timbrada"]
    total_invoiced_mxn = sum((Decimal(inv.total) for inv in timbradas), Decimal("0.00"))

    collection_rate = (
        float(round((total_collected / total_billed_services) * 100, 1))
        if total_billed_services > 0
        else 100.0
    )
    dso_days = (
        float(round((total_receivable / total_billed_services) * Decimal("30"), 1))
        if total_billed_services > 0
        else 0.0
    )
    dbt_days = (
        float(round(weighted_overdue_days / overdue_balance_sum, 1))
        if overdue_balance_sum > 0
        else 0.0
    )

    client_summary = []
    for c in clients:
        perf = per_client_perf.get(
            c.id,
            {"billed": Decimal("0.00"), "collected": Decimal("0.00"), "credit_applied": Decimal("0.00")},
        )
        c_limit = Decimal(c.credit_limit)
        c_rec = Decimal(c.receivable_balance)
        utilization_pct = float(round((c_rec / c_limit) * 100, 1)) if c_limit > 0 else 0.0
        coll_pct = float(round((perf["collected"] / perf["billed"]) * 100, 1)) if perf["billed"] > 0 else 100.0

        client_summary.append(
            {
                "id": c.id,
                "code": c.code,
                "commercial_name": c.commercial_name,
                "rfc": c.rfc,
                "receivable_balance": float(round(c_rec, 2)),
                "credit_balance": float(round(Decimal(c.credit_balance), 2)),
                "low_balance_threshold": float(round(Decimal(c.low_balance_threshold), 2)),
                "credit_limit": float(round(c_limit, 2)),
                "below_threshold": Decimal(c.credit_balance) < Decimal(c.low_balance_threshold),
                "total_billed": float(round(perf["billed"], 2)),
                "total_collected": float(round(perf["collected"], 2)),
                "credit_applied": float(round(perf["credit_applied"], 2)),
                "credit_utilization_pct": utilization_pct,
                "collection_pct": coll_pct,
            }
        )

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
            "total_billed_services": float(round(total_billed_services, 2)),
            "total_credit_applied": float(round(total_credit_applied, 2)),
            "total_direct_paid": float(round(total_direct_paid, 2)),
            "email_notifications": email_count,
            "whatsapp_notifications": whatsapp_count,
            "dso_days": dso_days,
            "dbt_days": dbt_days,
        },
        "aging_chart": [
            {"bucket": "Vigente (0-14d)", "amount": float(round(aging["vigente"], 2)), "color": "#10b981"},
            {"bucket": "15-29 días", "amount": float(round(aging["15_dias"], 2)), "color": "#f59e0b"},
            {"bucket": "30-44 días", "amount": float(round(aging["30_dias"], 2)), "color": "#f97316"},
            {"bucket": "45+ días", "amount": float(round(aging["45_mas_dias"], 2)), "color": "#ef4444"},
        ],
        "client_summary": client_summary,
    }
