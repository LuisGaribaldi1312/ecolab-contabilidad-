from datetime import date, datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP
from typing import Optional, List
from sqlalchemy.orm import Session
from ..models import Client, ServiceCharge, LedgerEntry, AlertEvent, ExpenseRecord
from .notifications import notify_low_credit_balance, notify_overdue_balance
from .gl_journal import post_journal_entry


def _q(val: Decimal) -> Decimal:
    return Decimal(val).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _check_and_trigger_low_balance_alert(db: Session, client: Client) -> Optional[AlertEvent]:
    credit_bal = _q(client.credit_balance)
    threshold = _q(client.low_balance_threshold)

    if threshold <= Decimal("0.00"):
        return None

    if credit_bal < threshold:
        existing = (
            db.query(AlertEvent)
            .filter(
                AlertEvent.client_id == client.id,
                AlertEvent.alert_type == "low_credit_balance",
                AlertEvent.status.in_(["active", "notified"]),
            )
            .first()
        )
        if not existing:
            alert = AlertEvent(
                client_id=client.id,
                alert_type="low_credit_balance",
                severity="warning",
                title=f"Saldo a favor bajo límite: {client.commercial_name}",
                message=(
                    f"El saldo a favor bajó a ${credit_bal:,.2f} MXN "
                    f"(límite configurado: ${threshold:,.2f} MXN)."
                ),
                amount_involved=credit_bal,
                days_overdue=0,
                status="notified",
                notified_email=True,
                notified_whatsapp=True,
            )
            db.add(alert)
            notify_low_credit_balance(db, client)
            return alert
        else:
            existing.amount_involved = credit_bal
            existing.message = (
                f"El saldo a favor bajó a ${credit_bal:,.2f} MXN "
                f"(límite configurado: ${threshold:,.2f} MXN)."
            )
            return existing
    return None


def register_service_charge(
    db: Session,
    client: Client,
    service_type: str,
    description: str,
    subtotal: Decimal,
    tax_rate: Decimal = Decimal("0.16"),
    service_date: Optional[date] = None,
    auto_apply_credit: bool = True,
) -> ServiceCharge:
    srv_date = service_date or date.today()
    due_date = srv_date + timedelta(days=client.credit_days)

    sub = _q(subtotal)
    tax = _q(sub * Decimal(tax_rate))
    total = _q(sub + tax)

    available_credit = _q(client.credit_balance)
    credit_applied = Decimal("0.00")

    if auto_apply_credit and available_credit > Decimal("0.00"):
        credit_applied = min(available_credit, total)

    balance_due = _q(total - credit_applied)
    if client.credit_blocked and balance_due > Decimal("0.00"):
        raise ValueError(
            f"Crédito bloqueado para {client.commercial_name} ({client.credit_block_reason or 'saldo vencido 45+ días'}). "
            f"Liquide su adeudo o cubra el total con saldo a favor."
        )
    if balance_due == Decimal("0.00"):
        status = "paid"
    elif credit_applied > Decimal("0.00"):
        status = "partial"
    else:
        status = "pending"

    if srv_date < date.today() and balance_due > Decimal("0.00") and due_date < date.today():
        status = "overdue"

    count = (db.query(ServiceCharge).count() or 0) + 1
    folio = f"SRV-{srv_date.year}-{count:04d}"

    service = ServiceCharge(
        folio=folio,
        client_id=client.id,
        service_type=service_type,
        description=description,
        service_date=srv_date,
        due_date=due_date,
        subtotal=sub,
        tax_amount=tax,
        total_amount=total,
        credit_applied=credit_applied,
        amount_paid=Decimal("0.00"),
        balance_due=balance_due,
        status=status,
    )
    db.add(service)
    db.flush()

    # Update client balances exactly
    client.credit_balance = _q(Decimal(client.credit_balance) - credit_applied)
    client.receivable_balance = _q(Decimal(client.receivable_balance) + balance_due)

    # Ledger entry 1: Service charge
    db.add(
        LedgerEntry(
            client_id=client.id,
            entry_type="service_charge",
            reference=folio,
            description=f"Cargo por servicio: {service_type}",
            debit=total,
            credit=Decimal("0.00"),
            credit_balance_delta=Decimal("0.00"),
            running_receivable=_q(Decimal(client.receivable_balance) + credit_applied),
            running_credit_balance=_q(Decimal(client.credit_balance) + credit_applied),
        )
    )

    # Ledger entry 2: Auto-deduction of credit balance if applied
    if credit_applied > Decimal("0.00"):
        db.add(
            LedgerEntry(
                client_id=client.id,
                entry_type="credit_auto_deduct",
                reference=folio,
                description=f"Descuento automático de saldo a favor aplicado a {folio}",
                debit=Decimal("0.00"),
                credit=credit_applied,
                credit_balance_delta=-credit_applied,
                running_receivable=client.receivable_balance,
                running_credit_balance=client.credit_balance,
            )
        )

    # Check low credit balance threshold
    if credit_applied > Decimal("0.00"):
        _check_and_trigger_low_balance_alert(db, client)

    # Double-entry GL posting (Universal Journal)
    gl_lines = [
        ("1050", total, Decimal("0.00"), client.id, f"Cargo cliente {folio}"),
        ("4010", Decimal("0.00"), sub, client.id, f"Ingreso servicio {folio}"),
        ("2080", Decimal("0.00"), tax, client.id, f"IVA trasladado {folio}"),
    ]
    if credit_applied > Decimal("0.00"):
        iva_collected = _q(credit_applied * (tax / total)) if total > Decimal("0.00") else Decimal("0.00")
        gl_lines.extend([
            ("2050", credit_applied, Decimal("0.00"), client.id, f"Compensación saldo a favor {folio}"),
            ("1050", Decimal("0.00"), credit_applied, client.id, f"Aplicación anticipo {folio}"),
        ])
        if iva_collected > Decimal("0.00"):
            gl_lines.extend([
                ("2080", iva_collected, Decimal("0.00"), client.id, f"Reclasificación IVA cobrado {folio}"),
                ("2081", Decimal("0.00"), iva_collected, client.id, f"IVA trasladado efectivamente cobrado {folio}"),
            ])
    post_journal_entry(
        db,
        reference=folio,
        description=f"Registro de servicio {service_type} ({client.commercial_name})",
        lines=gl_lines,
        source_module="FI-AR",
        entry_date=srv_date,
    )

    db.commit()
    db.refresh(service)
    return service


def top_up_credit_balance(
    db: Session,
    client: Client,
    amount: Decimal,
    reference: str,
    description: str,
) -> Client:
    amt = _q(amount)
    client.credit_balance = _q(Decimal(client.credit_balance) + amt)

    db.add(
        LedgerEntry(
            client_id=client.id,
            entry_type="credit_topup",
            reference=reference,
            description=description,
            debit=Decimal("0.00"),
            credit=amt,
            credit_balance_delta=amt,
            running_receivable=client.receivable_balance,
            running_credit_balance=client.credit_balance,
        )
    )

    # Resolve active low_credit_balance alerts if above threshold now
    if Decimal(client.credit_balance) >= Decimal(client.low_balance_threshold):
        active_alerts = (
            db.query(AlertEvent)
            .filter(
                AlertEvent.client_id == client.id,
                AlertEvent.alert_type == "low_credit_balance",
                AlertEvent.status.in_(["active", "notified"]),
            )
            .all()
        )
        for a in active_alerts:
            a.status = "resolved"
            a.resolved_at = datetime.utcnow()

    post_journal_entry(
        db,
        reference=reference,
        description=f"Anticipo / saldo a favor ({client.commercial_name})",
        lines=[
            ("1020", amt, Decimal("0.00"), client.id, f"Depósito bancario {reference}"),
            ("2050", Decimal("0.00"), amt, client.id, f"Anticipo de cliente {reference}"),
        ],
        source_module="FI-AR",
    )

    db.commit()
    db.refresh(client)
    return client


def record_payment(
    db: Session,
    client: Client,
    amount: Decimal,
    reference: str,
    description: str,
    service_id: Optional[int] = None,
) -> Client:
    amt = _q(amount)
    remaining = amt

    if service_id:
        services = (
            db.query(ServiceCharge)
            .filter(ServiceCharge.id == service_id, ServiceCharge.client_id == client.id)
            .all()
        )
    else:
        services = (
            db.query(ServiceCharge)
            .filter(ServiceCharge.client_id == client.id, ServiceCharge.balance_due > 0)
            .order_by(ServiceCharge.due_date.asc(), ServiceCharge.id.asc())
            .all()
        )

    for srv in services:
        if remaining <= Decimal("0.00"):
            break
        due = _q(srv.balance_due)
        if due <= Decimal("0.00"):
            continue
        applied = min(remaining, due)
        srv.amount_paid = _q(Decimal(srv.amount_paid) + applied)
        srv.balance_due = _q(due - applied)
        srv.status = "paid" if srv.balance_due == Decimal("0.00") else "partial"
        remaining = _q(remaining - applied)

    applied_to_receivable = _q(amt - remaining)
    client.receivable_balance = _q(max(Decimal("0.00"), Decimal(client.receivable_balance) - applied_to_receivable))

    # If payment exceeds receivable balance, excess goes to credit_balance (saldo a favor)
    excess_to_credit = remaining
    if excess_to_credit > Decimal("0.00"):
        client.credit_balance = _q(Decimal(client.credit_balance) + excess_to_credit)

    db.add(
        LedgerEntry(
            client_id=client.id,
            entry_type="payment",
            reference=reference,
            description=description
            + (f" (Excedente ${excess_to_credit:,.2f} a saldo a favor)" if excess_to_credit > 0 else ""),
            debit=Decimal("0.00"),
            credit=amt,
            credit_balance_delta=excess_to_credit,
            running_receivable=client.receivable_balance,
            running_credit_balance=client.credit_balance,
        )
    )

    if client.receivable_balance == Decimal("0.00"):
        client.credit_blocked = False
        client.credit_block_reason = None
        overdue_alerts = (
            db.query(AlertEvent)
            .filter(
                AlertEvent.client_id == client.id,
                AlertEvent.alert_type.in_(["overdue_15", "overdue_30", "overdue_45"]),
                AlertEvent.status.in_(["active", "notified"]),
            )
            .all()
        )
        for a in overdue_alerts:
            a.status = "resolved"
            a.resolved_at = datetime.utcnow()

    gl_pay_lines = [("1020", amt, Decimal("0.00"), client.id, f"Cobro recibido {reference}")]
    if applied_to_receivable > Decimal("0.00"):
        gl_pay_lines.append(("1050", Decimal("0.00"), applied_to_receivable, client.id, f"Liquidación CxC {reference}"))
        iva_paid = _q(applied_to_receivable - (applied_to_receivable / Decimal("1.16")))
        if iva_paid > Decimal("0.00"):
            gl_pay_lines.extend([
                ("2080", iva_paid, Decimal("0.00"), client.id, f"Reclasificación IVA cobrado {reference}"),
                ("2081", Decimal("0.00"), iva_paid, client.id, f"IVA trasladado cobrado {reference}"),
            ])
    if excess_to_credit > Decimal("0.00"):
        gl_pay_lines.append(("2050", Decimal("0.00"), excess_to_credit, client.id, f"Excedente a saldo a favor {reference}"))
    post_journal_entry(
        db,
        reference=reference,
        description=f"Pago de cliente ({client.commercial_name})",
        lines=gl_pay_lines,
        source_module="FI-AR",
    )

    db.commit()
    db.refresh(client)
    return client


def evaluate_overdue_alerts(db: Session, auto_notify: bool = False) -> List[AlertEvent]:
    today = date.today()
    unpaid_services = (
        db.query(ServiceCharge)
        .filter(ServiceCharge.balance_due > 0)
        .all()
    )

    # Group max days overdue and total overdue per client
    client_overdue: dict[int, dict] = {}
    for srv in unpaid_services:
        days_past = (today - srv.due_date).days
        if days_past > 0:
            srv.status = "overdue"
            entry = client_overdue.setdefault(
                srv.client_id,
                {"max_days": 0, "amount": Decimal("0.00")},
            )
            entry["max_days"] = max(entry["max_days"], days_past)
            entry["amount"] = _q(entry["amount"] + Decimal(srv.balance_due))

    created_or_updated: List[AlertEvent] = []
    for client_id, info in client_overdue.items():
        max_days = info["max_days"]
        amount = info["amount"]
        if max_days >= 45:
            bucket, severity = 45, "critical"
        elif max_days >= 30:
            bucket, severity = 30, "high"
        elif max_days >= 15:
            bucket, severity = 15, "warning"
        else:
            continue

        alert_type = f"overdue_{bucket}"
        client = db.query(Client).filter(Client.id == client_id).first()
        if not client:
            continue

        if bucket == 45:
            client.credit_blocked = True
            client.credit_block_reason = f"Bloqueo automático Dunning: {max_days} días vencidos"

        existing = (
            db.query(AlertEvent)
            .filter(
                AlertEvent.client_id == client_id,
                AlertEvent.alert_type == alert_type,
                AlertEvent.status.in_(["active", "notified"]),
            )
            .first()
        )

        if not existing:
            alert = AlertEvent(
                client_id=client_id,
                alert_type=alert_type,
                severity=severity,
                title=f"Saldo vencido {bucket}+ días: {client.commercial_name}",
                message=(
                    f"El cliente presenta un saldo vencido de ${amount:,.2f} MXN "
                    f"con {max_days} días de mora."
                ),
                amount_involved=amount,
                days_overdue=max_days,
                status="notified" if auto_notify else "active",
                notified_email=auto_notify,
                notified_whatsapp=auto_notify,
            )
            db.add(alert)
            if auto_notify:
                notify_overdue_balance(db, client, bucket, amount)
            created_or_updated.append(alert)
        else:
            existing.amount_involved = amount
            existing.days_overdue = max_days
            created_or_updated.append(existing)

    db.commit()
    return created_or_updated


def register_expense(
    db: Session,
    supplier_name: str,
    category: str,
    description: str,
    subtotal: Decimal,
    tax_rate: Decimal = Decimal("0.16"),
    payment_status: str = "paid",
    supplier_rfc: Optional[str] = None,
    expense_date: Optional[date] = None,
) -> ExpenseRecord:
    exp_date = expense_date or date.today()
    sub = _q(subtotal)
    tax = _q(sub * Decimal(tax_rate))
    total = _q(sub + tax)
    account_code = "5010" if category == "Costos" else "6010"
    credit_acc = "1020" if payment_status == "paid" else "2010"

    count = (db.query(ExpenseRecord).count() or 0) + 1
    folio = f"GAS-{exp_date.year}-{count:04d}"

    exp = ExpenseRecord(
        folio=folio,
        supplier_name=supplier_name,
        supplier_rfc=supplier_rfc.upper() if supplier_rfc else None,
        category=category,
        account_code=account_code,
        description=description,
        expense_date=exp_date,
        subtotal=sub,
        tax_amount=tax,
        total_amount=total,
        payment_status=payment_status,
    )
    db.add(exp)
    db.flush()

    lines = [
        (account_code, sub, Decimal("0.00"), None, f"{category} {folio} - {supplier_name}"),
    ]
    if tax > Decimal("0.00"):
        lines.append(("1180", tax, Decimal("0.00"), None, f"IVA acreditable {folio}"))
    lines.append((credit_acc, Decimal("0.00"), total, None, f"Pago/CxP {folio} - {supplier_name}"))

    post_journal_entry(
        db,
        reference=folio,
        description=f"Registro de {category.lower()}: {description} ({supplier_name})",
        lines=lines,
        source_module="FI-AP",
        entry_date=exp_date,
    )

    db.commit()
    db.refresh(exp)
    return exp


def apply_credit_note(
    db: Session,
    client: Client,
    amount: Decimal,
    reason: str,
) -> Client:
    amt = _q(amount)
    if Decimal(client.receivable_balance) <= Decimal("0.00"):
        raise ValueError("El cliente no tiene saldo por cobrar para aplicar nota de crédito.")
    applied = min(amt, _q(client.receivable_balance))

    # Reduce unpaid services FIFO
    remaining = applied
    services = (
        db.query(ServiceCharge)
        .filter(ServiceCharge.client_id == client.id, ServiceCharge.balance_due > 0)
        .order_by(ServiceCharge.due_date.asc(), ServiceCharge.id.asc())
        .all()
    )
    for srv in services:
        if remaining <= Decimal("0.00"):
            break
        due = _q(srv.balance_due)
        deduct = min(remaining, due)
        srv.amount_paid = _q(Decimal(srv.amount_paid) + deduct)
        srv.balance_due = _q(due - deduct)
        srv.status = "paid" if srv.balance_due == Decimal("0.00") else "partial"
        remaining = _q(remaining - deduct)

    client.receivable_balance = _q(Decimal(client.receivable_balance) - applied)
    if client.receivable_balance == Decimal("0.00"):
        client.credit_blocked = False
        client.credit_block_reason = None

    ref = f"NC-{date.today().year}-{(db.query(LedgerEntry).count() or 0) + 1:04d}"
    db.add(
        LedgerEntry(
            client_id=client.id,
            entry_type="credit_note",
            reference=ref,
            description=f"Nota de crédito: {reason}",
            debit=Decimal("0.00"),
            credit=applied,
            credit_balance_delta=Decimal("0.00"),
            running_receivable=client.receivable_balance,
            running_credit_balance=client.credit_balance,
        )
    )

    sub = _q(applied / Decimal("1.16"))
    tax = _q(applied - sub)
    post_journal_entry(
        db,
        reference=ref,
        description=f"Nota de crédito a cliente ({client.commercial_name}): {reason}",
        lines=[
            ("4020", sub, Decimal("0.00"), client.id, f"Descuento/Bonificación {ref}"),
            ("2080", tax, Decimal("0.00"), client.id, f"Cancelación IVA por cobrar {ref}"),
            ("1050", Decimal("0.00"), applied, client.id, f"Disminución CxC {ref}"),
        ],
        source_module="FI-AR",
    )

    db.commit()
    db.refresh(client)
    return client
