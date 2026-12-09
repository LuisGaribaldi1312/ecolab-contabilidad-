from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import GLAccount, JournalEntry
from ..schemas import GLAccountCreate, GLAccountOut, JournalEntryOut, JournalLineOut
from ..services.gl_journal import get_trial_balance, get_income_statement

router = APIRouter(prefix="/api/accounting", tags=["Contabilidad SAP FI-GL"])


@router.get("/accounts", response_model=List[GLAccountOut])
def list_accounts(db: Session = Depends(get_db)):
    return db.query(GLAccount).order_by(GLAccount.code.asc()).all()


@router.post("/accounts", response_model=GLAccountOut, status_code=201)
def create_account(payload: GLAccountCreate, db: Session = Depends(get_db)):
    if db.query(GLAccount).filter(GLAccount.code == payload.code).first():
        raise HTTPException(status_code=400, detail="El código de cuenta contable ya existe.")
    acc = GLAccount(**payload.model_dump())
    db.add(acc)
    db.commit()
    db.refresh(acc)
    return acc


@router.get("/journal", response_model=List[JournalEntryOut])
def list_journal_entries(db: Session = Depends(get_db)):
    entries = db.query(JournalEntry).order_by(JournalEntry.id.desc()).limit(100).all()
    result = []
    for e in entries:
        result.append(
            JournalEntryOut(
                id=e.id,
                entry_number=e.entry_number,
                entry_date=e.entry_date,
                reference=e.reference,
                description=e.description,
                source_module=e.source_module,
                created_at=e.created_at,
                lines=[
                    JournalLineOut(
                        account_code=ln.account.code,
                        account_name=ln.account.name,
                        debit=ln.debit,
                        credit=ln.credit,
                        memo=ln.memo,
                    )
                    for ln in e.lines
                ],
            )
        )
    return result


@router.get("/reports")
def get_financial_reports(db: Session = Depends(get_db)):
    return {
        "trial_balance": get_trial_balance(db),
        "income_statement": get_income_statement(db),
    }
