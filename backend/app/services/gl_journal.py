from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import List, Tuple, Optional
from sqlalchemy.orm import Session
from ..models import GLAccount, JournalEntry, JournalLine


def _q(val: Decimal) -> Decimal:
    return Decimal(val).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _get_or_create_account(db: Session, code: str) -> GLAccount:
    acc = db.query(GLAccount).filter(GLAccount.code == code).first()
    if acc:
        return acc
    defaults = {
        "1020": ("Bancos Nacionales", "Activo", "debit", "102.01"),
        "1050": ("Clientes Nacionales (Cuentas por Cobrar)", "Activo", "debit", "105.01"),
        "1180": ("IVA Acreditable Pagado", "Activo", "debit", "118.01"),
        "2010": ("Proveedores Nacionales (Cuentas por Pagar)", "Pasivo", "credit", "201.01"),
        "2050": ("Anticipos de Clientes (Saldos a Favor)", "Pasivo", "credit", "206.01"),
        "2080": ("IVA Trasladado no Cobrado", "Pasivo", "credit", "209.01"),
        "2081": ("IVA Trasladado Cobrado", "Pasivo", "credit", "208.01"),
        "3010": ("Capital Social", "Capital", "credit", "301.01"),
        "4010": ("Ingresos por Servicios", "Ingresos", "credit", "401.01"),
        "4020": ("Devoluciones y Descuentos sobre Ventas", "Ingresos", "debit", "402.01"),
        "5010": ("Costo de Insumos y Operación", "Costos", "debit", "501.01"),
        "6010": ("Gastos de Administración", "Gastos", "debit", "601.01"),
    }
    name, acc_type, norm, sat_code = defaults.get(code, (f"Cuenta {code}", "Activo", "debit", None))
    acc = GLAccount(code=code, name=name, account_type=acc_type, normal_balance=norm, sat_grouping_code=sat_code)
    db.add(acc)
    db.flush()
    return acc


def post_journal_entry(
    db: Session,
    reference: str,
    description: str,
    lines: List[Tuple[str, Decimal, Decimal, Optional[int], str]],
    source_module: str = "FI-AR",
    entry_date: Optional[date] = None,
) -> JournalEntry:
    """
    Crea una póliza contable de partida doble en el Universal Journal.
    Cada tupla en lines es: (account_code, debit, credit, client_id, memo)
    """
    total_debit = _q(sum((_q(l[1]) for l in lines), Decimal("0.00")))
    total_credit = _q(sum((_q(l[2]) for l in lines), Decimal("0.00")))
    if total_debit != total_credit:
        raise ValueError(f"Póliza descuadrada: Cargo {total_debit} != Abono {total_credit}")

    d = entry_date or date.today()
    count = (db.query(JournalEntry).count() or 0) + 1
    entry_number = f"POL-{d.year}-{count:05d}"

    entry = JournalEntry(
        entry_number=entry_number,
        entry_date=d,
        reference=reference,
        description=description,
        source_module=source_module,
    )
    db.add(entry)
    db.flush()

    for acc_code, debit, credit, client_id, memo in lines:
        d_amt = _q(debit)
        c_amt = _q(credit)
        if d_amt == Decimal("0.00") and c_amt == Decimal("0.00"):
            continue
        acc = _get_or_create_account(db, acc_code)
        db.add(
            JournalLine(
                entry_id=entry.id,
                account_id=acc.id,
                client_id=client_id,
                debit=d_amt,
                credit=c_amt,
                memo=memo,
            )
        )

    return entry


def get_trial_balance(db: Session) -> dict:
    accounts = db.query(GLAccount).order_by(GLAccount.code.asc()).all()
    lines = db.query(JournalLine).all()

    totals_by_acc: dict[int, dict[str, Decimal]] = {}
    for ln in lines:
        bucket = totals_by_acc.setdefault(ln.account_id, {"debit": Decimal("0.00"), "credit": Decimal("0.00")})
        bucket["debit"] += Decimal(ln.debit)
        bucket["credit"] += Decimal(ln.credit)

    rows = []
    grand_debit = Decimal("0.00")
    grand_credit = Decimal("0.00")

    for acc in accounts:
        t = totals_by_acc.get(acc.id, {"debit": Decimal("0.00"), "credit": Decimal("0.00")})
        d = _q(t["debit"])
        c = _q(t["credit"])
        grand_debit += d
        grand_credit += c
        net = d - c if acc.normal_balance == "debit" else c - d
        rows.append(
            {
                "code": acc.code,
                "name": acc.name,
                "account_type": acc.account_type,
                "sat_grouping_code": acc.sat_grouping_code,
                "normal_balance": acc.normal_balance,
                "debit": float(d),
                "credit": float(c),
                "ending_balance": float(_q(net)),
            }
        )

    return {
        "rows": rows,
        "total_debit": float(_q(grand_debit)),
        "total_credit": float(_q(grand_credit)),
        "is_balanced": _q(grand_debit) == _q(grand_credit),
    }


def get_income_statement(db: Session) -> dict:
    tb = get_trial_balance(db)["rows"]
    revenues = Decimal("0.00")
    for r in tb:
        if r["account_type"] == "Ingresos":
            bal = Decimal(str(r["ending_balance"]))
            revenues += -bal if r["normal_balance"] == "debit" else bal

    costs = sum(Decimal(str(r["ending_balance"])) for r in tb if r["account_type"] == "Costos")
    expenses = sum(Decimal(str(r["ending_balance"])) for r in tb if r["account_type"] == "Gastos")

    gross_profit = _q(revenues - costs)
    net_income = _q(gross_profit - expenses)
    margin_pct = float(round((net_income / revenues) * 100, 1)) if revenues > 0 else 0.0

    return {
        "revenues": float(_q(revenues)),
        "costs": float(_q(costs)),
        "gross_profit": float(gross_profit),
        "operating_expenses": float(_q(expenses)),
        "net_income": float(net_income),
        "net_margin_pct": margin_pct,
    }


def get_balance_sheet(db: Session) -> dict:
    tb = get_trial_balance(db)["rows"]
    inc = get_income_statement(db)

    assets = [r for r in tb if r["account_type"] == "Activo"]
    liabilities = [r for r in tb if r["account_type"] == "Pasivo"]
    equity = [r for r in tb if r["account_type"] == "Capital"]

    total_assets = _q(sum((Decimal(str(r["ending_balance"])) for r in assets), Decimal("0.00")))
    total_liabilities = _q(sum((Decimal(str(r["ending_balance"])) for r in liabilities), Decimal("0.00")))
    net_income = _q(Decimal(str(inc["net_income"])))
    total_equity_accounts = _q(sum((Decimal(str(r["ending_balance"])) for r in equity), Decimal("0.00")))
    total_equity = _q(total_equity_accounts + net_income)
    liabilities_plus_equity = _q(total_liabilities + total_equity)

    return {
        "assets": assets,
        "liabilities": liabilities,
        "equity": equity,
        "net_income": float(net_income),
        "total_assets": float(total_assets),
        "total_liabilities": float(total_liabilities),
        "total_equity": float(total_equity),
        "liabilities_plus_equity": float(liabilities_plus_equity),
        "equation_balanced": total_assets == liabilities_plus_equity,
    }


def get_tax_and_cashflow(db: Session) -> dict:
    tb = {r["code"]: r for r in get_trial_balance(db)["rows"]}

    bank_row = tb.get("1020", {"debit": 0.0, "credit": 0.0, "ending_balance": 0.0})
    iva_cobrado = Decimal(str(tb.get("2081", {}).get("ending_balance", 0.0)))
    iva_por_cobrar = Decimal(str(tb.get("2080", {}).get("ending_balance", 0.0)))
    iva_acreditable = Decimal(str(tb.get("1180", {}).get("ending_balance", 0.0)))
    iva_neto = _q(iva_cobrado - iva_acreditable)

    return {
        "cash_inflows": float(_q(Decimal(str(bank_row["debit"])))),
        "cash_outflows": float(_q(Decimal(str(bank_row["credit"])))),
        "net_cash_balance": float(_q(Decimal(str(bank_row["ending_balance"])))),
        "iva_trasladado_cobrado": float(_q(iva_cobrado)),
        "iva_trasladado_por_cobrar": float(_q(iva_por_cobrar)),
        "iva_acreditable": float(_q(iva_acreditable)),
        "iva_neto_sat": float(iva_neto),
    }
