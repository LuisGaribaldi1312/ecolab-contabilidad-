from decimal import Decimal
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import Client, LedgerEntry
from ..schemas import (
    ClientCreate,
    ClientUpdate,
    ClientOut,
    CreditTopUpRequest,
    PaymentRequest,
    CreditNoteCreate,
    LedgerEntryOut,
)
from ..services.accounting import top_up_credit_balance, record_payment, apply_credit_note

router = APIRouter(prefix="/api/clients", tags=["Clientes y Saldos"])


@router.get("", response_model=List[ClientOut])
def list_clients(db: Session = Depends(get_db)):
    return db.query(Client).order_by(Client.id.asc()).all()


@router.post("", response_model=ClientOut, status_code=201)
def create_client(payload: ClientCreate, db: Session = Depends(get_db)):
    exists = db.query(Client).filter(Client.code == payload.code).first()
    if exists:
        raise HTTPException(status_code=400, detail="El código de cliente ya existe.")

    client = Client(
        code=payload.code.upper(),
        business_name=payload.business_name,
        commercial_name=payload.commercial_name,
        rfc=payload.rfc.upper(),
        tax_regime=payload.tax_regime,
        cfdi_use=payload.cfdi_use,
        postal_code=payload.postal_code,
        email=payload.email,
        whatsapp_phone=payload.whatsapp_phone,
        credit_limit=payload.credit_limit,
        credit_days=payload.credit_days,
        credit_balance=payload.initial_credit_balance,
        low_balance_threshold=payload.low_balance_threshold,
        receivable_balance=Decimal("0.00"),
    )
    db.add(client)
    db.flush()

    if payload.initial_credit_balance > 0:
        db.add(
            LedgerEntry(
                client_id=client.id,
                entry_type="credit_topup",
                reference="SALDO-INICIAL",
                description="Saldo a favor inicial registrado",
                debit=Decimal("0.00"),
                credit=payload.initial_credit_balance,
                credit_balance_delta=payload.initial_credit_balance,
                running_receivable=Decimal("0.00"),
                running_credit_balance=payload.initial_credit_balance,
            )
        )

    db.commit()
    db.refresh(client)
    return client


@router.patch("/{client_id}", response_model=ClientOut)
def update_client(client_id: int, payload: ClientUpdate, db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(client, field, value)

    db.commit()
    db.refresh(client)
    return client


@router.post("/{client_id}/credit-topup", response_model=ClientOut)
def add_credit_balance(client_id: int, payload: CreditTopUpRequest, db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")
    return top_up_credit_balance(
        db=db,
        client=client,
        amount=payload.amount,
        reference=payload.reference,
        description=payload.description,
    )


@router.post("/{client_id}/payments", response_model=ClientOut)
def register_client_payment(client_id: int, payload: PaymentRequest, db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")
    return record_payment(
        db=db,
        client=client,
        amount=payload.amount,
        reference=payload.reference,
        description=payload.description,
        service_id=payload.service_id,
    )


@router.post("/{client_id}/credit-note", response_model=ClientOut)
def create_credit_note(client_id: int, payload: CreditNoteCreate, db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")
    try:
        return apply_credit_note(db, client, payload.amount, payload.reason)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/{client_id}/ledger", response_model=List[LedgerEntryOut])
def get_client_ledger(client_id: int, db: Session = Depends(get_db)):
    client = db.query(Client).filter(Client.id == client_id).first()
    if not client:
        raise HTTPException(status_code=404, detail="Cliente no encontrado.")
    return (
        db.query(LedgerEntry)
        .filter(LedgerEntry.client_id == client_id)
        .order_by(LedgerEntry.id.desc())
        .all()
    )
