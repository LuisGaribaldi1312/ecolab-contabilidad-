from datetime import date, timedelta
from decimal import Decimal
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base
from app.models import Client, AlertEvent, NotificationLog
from app.services.accounting import (
    register_service_charge,
    top_up_credit_balance,
    record_payment,
    evaluate_overdue_alerts,
    register_expense,
    apply_credit_note,
)
from app.services.sat_cfdi import issue_cfdi_invoice, cancel_cfdi_invoice, issue_rep_complement
from app.services.gl_journal import get_trial_balance, get_income_statement, get_balance_sheet, get_tax_and_cashflow


@pytest.fixture
def db():
    engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()


def _make_client(db, credit_balance=Decimal("10000.00"), threshold=Decimal("5000.00"), credit_days=30):
    c = Client(
        code="CLI-TEST",
        business_name="EMPRESA PRUEBA S.A. DE C.V.",
        commercial_name="Empresa Prueba",
        rfc="EPR010101AAA",
        tax_regime="601",
        cfdi_use="G03",
        postal_code="06600",
        email="test@empresa.mx",
        whatsapp_phone="+525500001111",
        credit_limit=Decimal("50000.00"),
        credit_days=credit_days,
        credit_balance=credit_balance,
        low_balance_threshold=threshold,
        receivable_balance=Decimal("0.00"),
    )
    db.add(c)
    db.commit()
    db.refresh(c)
    return c


def test_auto_deduct_credit_and_low_balance_alert(db):
    client = _make_client(db, credit_balance=Decimal("10000.00"), threshold=Decimal("5000.00"))
    # Subtotal 6000 + 16% IVA (960) = 6960.00
    srv = register_service_charge(
        db,
        client,
        "Fumigación",
        "Servicio mensual",
        Decimal("6000.00"),
    )
    db.refresh(client)

    assert srv.total_amount == Decimal("6960.00")
    assert srv.credit_applied == Decimal("6960.00")
    assert srv.balance_due == Decimal("0.00")
    assert srv.status == "paid"
    # Remaining credit: 10000 - 6960 = 3040.00 (< 5000 threshold!)
    assert client.credit_balance == Decimal("3040.00")
    assert client.receivable_balance == Decimal("0.00")

    alerts = db.query(AlertEvent).filter(AlertEvent.alert_type == "low_credit_balance").all()
    assert len(alerts) == 1
    logs = db.query(NotificationLog).all()
    assert {l.channel for l in logs} == {"email", "whatsapp"}

    # Top up resolves alert
    top_up_credit_balance(db, client, Decimal("3000.00"), "REC-1", "Recarga")
    db.refresh(client)
    assert client.credit_balance == Decimal("6040.00")
    assert db.query(AlertEvent).filter(AlertEvent.status == "resolved").count() == 1


def test_overdue_15_30_45_days_and_payment(db):
    c1 = _make_client(db, credit_balance=Decimal("0.00"), credit_days=15)
    # 65 days ago with 15 days credit => 50 days overdue (>= 45 bucket)
    register_service_charge(
        db,
        c1,
        "Desratización",
        "Nave industrial",
        Decimal("10000.00"),
        service_date=date.today() - timedelta(days=65),
    )
    alerts = evaluate_overdue_alerts(db, auto_notify=True)
    assert len(alerts) == 1
    assert alerts[0].alert_type == "overdue_45"
    assert alerts[0].severity == "critical"

    # Full payment resolves overdue
    record_payment(db, c1, Decimal("11600.00"), "PAG-1", "Pago total")
    db.refresh(c1)
    assert c1.receivable_balance == Decimal("0.00")
    assert db.query(AlertEvent).filter(AlertEvent.status == "resolved").count() == 1


def test_cfdi_40_issue_and_cancel(db):
    client = _make_client(db, credit_balance=Decimal("0.00"))
    srv = register_service_charge(db, client, "Sanitización", "Área médica", Decimal("5000.00"))
    inv = issue_cfdi_invoice(db, client, [srv], "03", "PUE", "G03")
    assert inv.status == "timbrada"
    assert inv.total == Decimal("5800.00")
    assert "cfdi:Comprobante" in inv.xml_content
    assert inv.uuid_sat in inv.xml_content

    cancelled = cancel_cfdi_invoice(db, inv, "02")
    assert cancelled.status == "cancelada"
    db.refresh(srv)
    assert srv.invoiced is False


def test_sap_fi_gl_trial_balance_and_45d_block_and_rep(db):
    client = _make_client(db, credit_balance=Decimal("0.00"), credit_days=15)
    srv = register_service_charge(
        db,
        client,
        "Control Plagas",
        "Servicio vencido",
        Decimal("10000.00"),
        service_date=date.today() - timedelta(days=65),
    )

    # Trial balance must balance (Cargo == Abono) and Income Statement shows 10000.00 revenue
    tb = get_trial_balance(db)
    assert tb["is_balanced"] is True
    assert tb["total_debit"] == tb["total_credit"]
    inc = get_income_statement(db)
    assert inc["revenues"] == 10000.0

    # 45+ days triggers automatic credit block
    evaluate_overdue_alerts(db, auto_notify=False)
    db.refresh(client)
    assert client.credit_blocked is True

    with pytest.raises(ValueError):
        register_service_charge(db, client, "Otro", "Debe bloquearse", Decimal("1000.00"))

    # PPD invoice + REP 2.0 complement
    inv_ppd = issue_cfdi_invoice(db, client, [srv], "99", "PPD", "G03")
    rep = issue_rep_complement(db, inv_ppd, client, Decimal("5000.00"), "03")
    assert rep.installment_number == 1
    assert rep.remaining_balance == Decimal("6600.00")
    assert "pago20:Pagos" in rep.xml_content


def test_balance_sheet_expenses_credit_note_and_iva(db):
    client = _make_client(db, credit_balance=Decimal("0.00"))
    register_service_charge(db, client, "Servicio", "Control integral", Decimal("10000.00"))
    record_payment(db, client, Decimal("11600.00"), "SPEI-1", "Pago total")

    # Register operating expense: 2000 + 320 IVA = 2320 paid from Bancos
    exp = register_expense(db, "Proveedor Químicos", "Costos", "Insumos", Decimal("2000.00"))
    assert exp.total_amount == Decimal("2320.00")

    bs = get_balance_sheet(db)
    assert bs["equation_balanced"] is True
    assert bs["net_income"] == 8000.0

    tax = get_tax_and_cashflow(db)
    assert tax["iva_trasladado_cobrado"] == 1600.0
    assert tax["iva_acreditable"] == 320.0
    assert tax["iva_neto_sat"] == 1280.0
    assert tax["net_cash_balance"] == 9280.0

    # Credit note on new receivable
    register_service_charge(db, client, "Servicio 2", "Extra", Decimal("1000.00"))
    apply_credit_note(db, client, Decimal("580.00"), "Descuento")
    db.refresh(client)
    assert client.receivable_balance == Decimal("580.00")
    assert get_balance_sheet(db)["equation_balanced"] is True
