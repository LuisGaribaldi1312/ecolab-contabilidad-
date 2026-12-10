from datetime import datetime, date
from decimal import Decimal
from sqlalchemy import (
    Column,
    Integer,
    String,
    Numeric,
    Boolean,
    DateTime,
    Date,
    ForeignKey,
    Text,
)
from sqlalchemy.orm import relationship
from .database import Base


class Client(Base):
    __tablename__ = "clients"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(32), unique=True, nullable=False, index=True)
    business_name = Column(String(200), nullable=False)
    commercial_name = Column(String(200), nullable=False)
    rfc = Column(String(13), nullable=False, index=True)
    tax_regime = Column(String(10), nullable=False, default="601")
    cfdi_use = Column(String(10), nullable=False, default="G03")
    postal_code = Column(String(10), nullable=False, default="06600")
    email = Column(String(160), nullable=False)
    whatsapp_phone = Column(String(30), nullable=False)

    credit_limit = Column(Numeric(14, 2), nullable=False, default=Decimal("50000.00"))
    credit_days = Column(Integer, nullable=False, default=30)
    credit_balance = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))  # Saldo a favor
    low_balance_threshold = Column(Numeric(14, 2), nullable=False, default=Decimal("5000.00"))
    receivable_balance = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))  # Saldo por cobrar
    credit_blocked = Column(Boolean, nullable=False, default=False)
    credit_block_reason = Column(String(250), nullable=True)

    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    services = relationship("ServiceCharge", back_populates="client", cascade="all, delete-orphan")
    ledger_entries = relationship("LedgerEntry", back_populates="client", cascade="all, delete-orphan")
    invoices = relationship("InvoiceCFDI", back_populates="client", cascade="all, delete-orphan")
    alerts = relationship("AlertEvent", back_populates="client", cascade="all, delete-orphan")
    notifications = relationship("NotificationLog", back_populates="client", cascade="all, delete-orphan")


class ServiceCharge(Base):
    __tablename__ = "service_charges"

    id = Column(Integer, primary_key=True, index=True)
    folio = Column(String(40), unique=True, nullable=False, index=True)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False, index=True)
    service_type = Column(String(120), nullable=False)
    description = Column(Text, nullable=False)
    service_date = Column(Date, nullable=False, default=date.today)
    due_date = Column(Date, nullable=False)

    subtotal = Column(Numeric(14, 2), nullable=False)
    tax_amount = Column(Numeric(14, 2), nullable=False)
    total_amount = Column(Numeric(14, 2), nullable=False)

    credit_applied = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    amount_paid = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    balance_due = Column(Numeric(14, 2), nullable=False)

    status = Column(String(20), nullable=False, default="pending")  # paid, partial, pending, overdue
    invoiced = Column(Boolean, nullable=False, default=False)
    invoice_id = Column(Integer, ForeignKey("invoices_cfdi.id"), nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    client = relationship("Client", back_populates="services")
    invoice = relationship("InvoiceCFDI", back_populates="services")


class LedgerEntry(Base):
    __tablename__ = "ledger_entries"

    id = Column(Integer, primary_key=True, index=True)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False, index=True)
    entry_type = Column(String(40), nullable=False)
    reference = Column(String(80), nullable=False)
    description = Column(String(300), nullable=False)

    debit = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    credit = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    credit_balance_delta = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))

    running_receivable = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    running_credit_balance = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    client = relationship("Client", back_populates="ledger_entries")


class InvoiceCFDI(Base):
    __tablename__ = "invoices_cfdi"

    id = Column(Integer, primary_key=True, index=True)
    serie = Column(String(10), nullable=False, default="ECO")
    folio = Column(String(20), nullable=False)
    uuid_sat = Column(String(64), unique=True, nullable=False, index=True)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False, index=True)

    status = Column(String(20), nullable=False, default="timbrada")  # timbrada, cancelada
    payment_form = Column(String(10), nullable=False, default="03")  # 01 Efectivo, 03 Transferencia, 99 Por definir
    payment_method = Column(String(10), nullable=False, default="PUE")  # PUE, PPD
    cfdi_use = Column(String(10), nullable=False, default="G03")
    currency = Column(String(5), nullable=False, default="MXN")

    subtotal = Column(Numeric(14, 2), nullable=False)
    tax_amount = Column(Numeric(14, 2), nullable=False)
    total = Column(Numeric(14, 2), nullable=False)

    xml_content = Column(Text, nullable=False)
    pac_provider = Column(String(40), nullable=False, default="sandbox")
    cancel_reason = Column(String(10), nullable=True)
    issued_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    cancelled_at = Column(DateTime, nullable=True)

    client = relationship("Client", back_populates="invoices")
    services = relationship("ServiceCharge", back_populates="invoice")


class AlertEvent(Base):
    __tablename__ = "alert_events"

    id = Column(Integer, primary_key=True, index=True)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False, index=True)
    alert_type = Column(String(40), nullable=False, index=True)  # overdue_15, overdue_30, overdue_45, low_credit_balance
    severity = Column(String(20), nullable=False)  # warning, high, critical
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    amount_involved = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    days_overdue = Column(Integer, nullable=False, default=0)
    status = Column(String(20), nullable=False, default="active")  # active, notified, resolved
    notified_email = Column(Boolean, nullable=False, default=False)
    notified_whatsapp = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    resolved_at = Column(DateTime, nullable=True)

    client = relationship("Client", back_populates="alerts")


class NotificationLog(Base):
    __tablename__ = "notification_logs"

    id = Column(Integer, primary_key=True, index=True)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False, index=True)
    channel = Column(String(20), nullable=False)  # email, whatsapp
    notification_type = Column(String(40), nullable=False)  # low_balance, overdue_15, overdue_30, overdue_45, weekly_statement, invoice_cfdi
    recipient = Column(String(180), nullable=False)
    subject = Column(String(200), nullable=True)
    body = Column(Text, nullable=False)
    status = Column(String(30), nullable=False, default="sent_sandbox")
    provider_response = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    client = relationship("Client", back_populates="notifications")


class IntegrationConfig(Base):
    __tablename__ = "integration_configs"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(60), unique=True, nullable=False, index=True)
    category = Column(String(30), nullable=False)  # sat, whatsapp, email, schedule
    config_json = Column(Text, nullable=False)
    is_sandbox = Column(Boolean, nullable=False, default=True)
    is_enabled = Column(Boolean, nullable=False, default=True)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow)


class GLAccount(Base):
    __tablename__ = "gl_accounts"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(20), unique=True, nullable=False, index=True)
    name = Column(String(160), nullable=False)
    account_type = Column(String(30), nullable=False)  # Activo, Pasivo, Capital, Ingresos, Costos, Gastos
    normal_balance = Column(String(10), nullable=False)  # debit, credit
    sat_grouping_code = Column(String(20), nullable=True)
    is_active = Column(Boolean, nullable=False, default=True)


class JournalEntry(Base):
    __tablename__ = "journal_entries"

    id = Column(Integer, primary_key=True, index=True)
    entry_number = Column(String(40), unique=True, nullable=False, index=True)
    entry_date = Column(Date, nullable=False, default=date.today)
    reference = Column(String(80), nullable=False)
    description = Column(String(300), nullable=False)
    source_module = Column(String(30), nullable=False, default="FI-AR")  # FI-AR, FI-GL, SAT
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    lines = relationship("JournalLine", back_populates="entry", cascade="all, delete-orphan")


class JournalLine(Base):
    __tablename__ = "journal_lines"

    id = Column(Integer, primary_key=True, index=True)
    entry_id = Column(Integer, ForeignKey("journal_entries.id"), nullable=False, index=True)
    account_id = Column(Integer, ForeignKey("gl_accounts.id"), nullable=False, index=True)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=True)
    debit = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    credit = Column(Numeric(14, 2), nullable=False, default=Decimal("0.00"))
    memo = Column(String(200), nullable=True)

    entry = relationship("JournalEntry", back_populates="lines")
    account = relationship("GLAccount")


class PaymentComplementREP(Base):
    __tablename__ = "payment_complements_rep"

    id = Column(Integer, primary_key=True, index=True)
    serie = Column(String(10), nullable=False, default="REP")
    folio = Column(String(20), nullable=False)
    uuid_sat = Column(String(64), unique=True, nullable=False, index=True)
    invoice_id = Column(Integer, ForeignKey("invoices_cfdi.id"), nullable=False, index=True)
    client_id = Column(Integer, ForeignKey("clients.id"), nullable=False, index=True)

    payment_form = Column(String(10), nullable=False, default="03")
    installment_number = Column(Integer, nullable=False, default=1)
    previous_balance = Column(Numeric(14, 2), nullable=False)
    amount_paid = Column(Numeric(14, 2), nullable=False)
    remaining_balance = Column(Numeric(14, 2), nullable=False)

    xml_content = Column(Text, nullable=False)
    issued_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    invoice = relationship("InvoiceCFDI")
    client = relationship("Client")


class ExpenseRecord(Base):
    __tablename__ = "expense_records"

    id = Column(Integer, primary_key=True, index=True)
    folio = Column(String(40), unique=True, nullable=False, index=True)
    supplier_name = Column(String(200), nullable=False)
    supplier_rfc = Column(String(13), nullable=True)
    category = Column(String(30), nullable=False, default="Gastos")  # Costos (5010) | Gastos (6010)
    account_code = Column(String(20), nullable=False, default="6010")
    description = Column(String(300), nullable=False)
    expense_date = Column(Date, nullable=False, default=date.today)

    subtotal = Column(Numeric(14, 2), nullable=False)
    tax_amount = Column(Numeric(14, 2), nullable=False)
    total_amount = Column(Numeric(14, 2), nullable=False)
    payment_status = Column(String(20), nullable=False, default="paid")  # paid (1020 Bancos) | credit (2010 Proveedores)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
