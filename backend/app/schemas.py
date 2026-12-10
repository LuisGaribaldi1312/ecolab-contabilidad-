from datetime import datetime, date
from decimal import Decimal
from typing import Annotated, Optional, List, Dict, Any
from pydantic import BaseModel, Field, PlainSerializer, ConfigDict

Money = Annotated[Decimal, PlainSerializer(lambda v: float(round(v, 2)), return_type=float)]


class ClientBase(BaseModel):
    code: str = Field(..., min_length=2, max_length=32)
    business_name: str = Field(..., min_length=2, max_length=200)
    commercial_name: str = Field(..., min_length=2, max_length=200)
    rfc: str = Field(..., min_length=12, max_length=13)
    tax_regime: str = Field(default="601", max_length=10)
    cfdi_use: str = Field(default="G03", max_length=10)
    postal_code: str = Field(default="06600", min_length=5, max_length=10)
    email: str
    whatsapp_phone: str
    credit_limit: Decimal = Field(default=Decimal("50000.00"), ge=0)
    credit_days: int = Field(default=30, ge=1, le=180)
    low_balance_threshold: Decimal = Field(default=Decimal("5000.00"), ge=0)


class ClientCreate(ClientBase):
    initial_credit_balance: Decimal = Field(default=Decimal("0.00"), ge=0)


class ClientUpdate(BaseModel):
    business_name: Optional[str] = None
    commercial_name: Optional[str] = None
    rfc: Optional[str] = None
    tax_regime: Optional[str] = None
    cfdi_use: Optional[str] = None
    postal_code: Optional[str] = None
    email: Optional[str] = None
    whatsapp_phone: Optional[str] = None
    credit_limit: Optional[Decimal] = Field(default=None, ge=0)
    credit_days: Optional[int] = Field(default=None, ge=1, le=180)
    low_balance_threshold: Optional[Decimal] = Field(default=None, ge=0)
    is_active: Optional[bool] = None
    credit_blocked: Optional[bool] = None
    credit_block_reason: Optional[str] = None


class ClientOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    business_name: str
    commercial_name: str
    rfc: str
    tax_regime: str
    cfdi_use: str
    postal_code: str
    email: str
    whatsapp_phone: str
    credit_limit: Money
    credit_days: int
    credit_balance: Money
    low_balance_threshold: Money
    receivable_balance: Money
    credit_blocked: bool
    credit_block_reason: Optional[str]
    is_active: bool
    created_at: datetime


class CreditTopUpRequest(BaseModel):
    amount: Decimal = Field(..., gt=0)
    reference: str = Field(default="ANTICIPO-TRANSF")
    description: str = Field(default="Depósito de saldo a favor / anticipo de cliente")


class PaymentRequest(BaseModel):
    amount: Decimal = Field(..., gt=0)
    service_id: Optional[int] = None
    reference: str = Field(default="PAGO-TRANSF")
    description: str = Field(default="Abono a saldo por cobrar")


class ServiceChargeCreate(BaseModel):
    client_id: int
    service_type: str = Field(..., min_length=2, max_length=120)
    description: str = Field(..., min_length=2)
    service_date: Optional[date] = None
    subtotal: Decimal = Field(..., gt=0)
    tax_rate: Decimal = Field(default=Decimal("0.16"), ge=0, le=1)
    auto_apply_credit: bool = True


class ServiceChargeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    folio: str
    client_id: int
    service_type: str
    description: str
    service_date: date
    due_date: date
    subtotal: Money
    tax_amount: Money
    total_amount: Money
    credit_applied: Money
    amount_paid: Money
    balance_due: Money
    status: str
    invoiced: bool
    invoice_id: Optional[int]
    created_at: datetime


class LedgerEntryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int
    entry_type: str
    reference: str
    description: str
    debit: Money
    credit: Money
    credit_balance_delta: Money
    running_receivable: Money
    running_credit_balance: Money
    created_at: datetime


class InvoiceCreateRequest(BaseModel):
    client_id: int
    service_ids: List[int] = Field(..., min_length=1)
    payment_form: str = Field(default="03")
    payment_method: str = Field(default="PUE")
    cfdi_use: Optional[str] = None
    serie: str = Field(default="ECO")


class InvoiceCancelRequest(BaseModel):
    reason: str = Field(default="02", pattern="^(01|02|03|04)$")


class InvoiceCFDIOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    serie: str
    folio: str
    uuid_sat: str
    client_id: int
    status: str
    payment_form: str
    payment_method: str
    cfdi_use: str
    currency: str
    subtotal: Money
    tax_amount: Money
    total: Money
    pac_provider: str
    cancel_reason: Optional[str]
    issued_at: datetime
    cancelled_at: Optional[datetime]


class AlertEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int
    alert_type: str
    severity: str
    title: str
    message: str
    amount_involved: Money
    days_overdue: int
    status: str
    notified_email: bool
    notified_whatsapp: bool
    created_at: datetime
    resolved_at: Optional[datetime]


class NotificationLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int
    channel: str
    notification_type: str
    recipient: str
    subject: Optional[str]
    body: str
    status: str
    provider_response: Optional[str]
    created_at: datetime


class IntegrationConfigUpdate(BaseModel):
    config: Dict[str, Any]
    is_sandbox: bool = True
    is_enabled: bool = True


class IntegrationConfigOut(BaseModel):
    key: str
    category: str
    config: Dict[str, Any]
    is_sandbox: bool
    is_enabled: bool
    updated_at: datetime


class GLAccountCreate(BaseModel):
    code: str = Field(..., min_length=2, max_length=20)
    name: str = Field(..., min_length=2, max_length=160)
    account_type: str = Field(..., pattern="^(Activo|Pasivo|Capital|Ingresos|Costos|Gastos)$")
    normal_balance: str = Field(..., pattern="^(debit|credit)$")
    sat_grouping_code: Optional[str] = None


class GLAccountOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    name: str
    account_type: str
    normal_balance: str
    sat_grouping_code: Optional[str]
    is_active: bool


class JournalLineOut(BaseModel):
    account_code: str
    account_name: str
    debit: Money
    credit: Money
    memo: Optional[str]


class JournalEntryOut(BaseModel):
    id: int
    entry_number: str
    entry_date: date
    reference: str
    description: str
    source_module: str
    created_at: datetime
    lines: List[JournalLineOut]


class PaymentComplementCreate(BaseModel):
    amount_paid: Decimal = Field(..., gt=0)
    payment_form: str = Field(default="03")


class PaymentComplementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    serie: str
    folio: str
    uuid_sat: str
    invoice_id: int
    client_id: int
    payment_form: str
    installment_number: int
    previous_balance: Money
    amount_paid: Money
    remaining_balance: Money
    issued_at: datetime


class ExpenseCreate(BaseModel):
    supplier_name: str = Field(..., min_length=2, max_length=200)
    supplier_rfc: Optional[str] = Field(default=None, max_length=13)
    category: str = Field(default="Gastos", pattern="^(Costos|Gastos)$")
    description: str = Field(..., min_length=2, max_length=300)
    expense_date: Optional[date] = None
    subtotal: Decimal = Field(..., gt=0)
    tax_rate: Decimal = Field(default=Decimal("0.16"), ge=0, le=1)
    payment_status: str = Field(default="paid", pattern="^(paid|credit)$")


class ExpenseOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    folio: str
    supplier_name: str
    supplier_rfc: Optional[str]
    category: str
    account_code: str
    description: str
    expense_date: date
    subtotal: Money
    tax_amount: Money
    total_amount: Money
    payment_status: str
    created_at: datetime


class ManualJournalLineIn(BaseModel):
    account_code: str
    debit: Decimal = Field(default=Decimal("0.00"), ge=0)
    credit: Decimal = Field(default=Decimal("0.00"), ge=0)
    memo: Optional[str] = None


class ManualJournalCreate(BaseModel):
    reference: str = Field(..., min_length=1, max_length=80)
    description: str = Field(..., min_length=2, max_length=300)
    entry_date: Optional[date] = None
    lines: List[ManualJournalLineIn] = Field(..., min_length=2)


class CreditNoteCreate(BaseModel):
    amount: Decimal = Field(..., gt=0)
    reason: str = Field(default="Bonificación o descuento comercial")
