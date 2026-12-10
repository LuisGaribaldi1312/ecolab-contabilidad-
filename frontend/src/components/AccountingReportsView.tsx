import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Plus, X, Receipt, Landmark, Scale } from 'lucide-react';
import { FinancialReports, GLAccount, JournalEntry, ExpenseRecord, api, mxn } from '../api';

interface Props {
  reports: FinancialReports | null;
  accounts: GLAccount[];
  journal: JournalEntry[];
  expenses: ExpenseRecord[];
  onRefresh: () => void;
}

export const AccountingReportsView: React.FC<Props> = ({
  reports,
  accounts,
  journal,
  expenses,
  onRefresh,
}) => {
  const [sub, setSub] = useState<
    'balance' | 'income' | 'trial' | 'tax' | 'expenses' | 'journal' | 'accounts'
  >('balance');
  const [showNewAcc, setShowNewAcc] = useState(false);
  const [showNewExp, setShowNewExp] = useState(false);
  const [showNewPol, setShowNewPol] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newAcc, setNewAcc] = useState({
    code: '',
    name: '',
    account_type: 'Gastos',
    normal_balance: 'debit',
    sat_grouping_code: '',
  });

  const [newExp, setNewExp] = useState({
    supplier_name: '',
    supplier_rfc: '',
    category: 'Gastos',
    description: '',
    subtotal: '',
    payment_status: 'paid',
  });

  const [newPol, setNewPol] = useState({
    reference: '',
    description: '',
    debit_code: '1020',
    credit_code: '3010',
    amount: '',
  });

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createGLAccount(newAcc);
      setShowNewAcc(false);
      setNewAcc({ code: '', name: '', account_type: 'Gastos', normal_balance: 'debit', sat_grouping_code: '' });
      onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleCreateExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createExpense({
        ...newExp,
        subtotal: Number(newExp.subtotal),
      });
      setShowNewExp(false);
      setNewExp({
        supplier_name: '',
        supplier_rfc: '',
        category: 'Gastos',
        description: '',
        subtotal: '',
        payment_status: 'paid',
      });
      onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleCreatePoliza = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const amt = Number(newPol.amount);
    try {
      await api.createManualJournal({
        reference: newPol.reference || 'POL-MANUAL',
        description: newPol.description,
        lines: [
          { account_code: newPol.debit_code, debit: amt, credit: 0, memo: newPol.description },
          { account_code: newPol.credit_code, debit: 0, credit: amt, memo: newPol.description },
        ],
      });
      setShowNewPol(false);
      setNewPol({ reference: '', description: '', debit_code: '1020', credit_code: '3010', amount: '' });
      onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-950">Contabilidad General (FI-GL &amp; FI-AP)</h2>
          <p className="text-xs text-slate-500">
            Balance General, Estado de Resultados, Balanza, IVA SAT, Flujo de Efectivo, Gastos y Pólizas.
          </p>
        </div>

        <div className="no-scrollbar inline-flex max-w-full flex-wrap gap-1 overflow-x-auto rounded-xl border border-slate-900/20 bg-white p-1">
          {[
            { id: 'balance', label: 'Balance General' },
            { id: 'income', label: 'Estado de Resultados' },
            { id: 'trial', label: 'Balanza' },
            { id: 'tax', label: 'IVA & Flujo' },
            { id: 'expenses', label: `Gastos/Costos (${expenses.length})` },
            { id: 'journal', label: `Pólizas (${journal.length})` },
            { id: 'accounts', label: `Cuentas (${accounts.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() =>
                setSub(
                  t.id as 'balance' | 'income' | 'trial' | 'tax' | 'expenses' | 'journal' | 'accounts'
                )
              }
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                sub === t.id
                  ? 'erp-btn-primary text-white'
                  : 'text-slate-600 hover:bg-sky-50 hover:text-slate-950'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Balance General */}
      {sub === 'balance' && reports && (
        <div className="erp-card rounded-2xl p-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-950">
              <Scale className="h-4 w-4 text-sky-600" /> Balance General (Activo = Pasivo + Capital)
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {reports.balance_sheet.equation_balanced ? 'Ecuación contable cuadrada' : 'Descuadre'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Activos */}
            <div className="rounded-xl border border-slate-200 p-4">
              <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-sky-700">Activo</h4>
              <div className="space-y-2 text-xs">
                {reports.balance_sheet.assets.map((a) => (
                  <div key={a.code} className="flex justify-between">
                    <span className="text-slate-600">
                      <span className="font-mono font-semibold text-slate-800">{a.code}</span> · {a.name}
                    </span>
                    <span className="font-semibold text-slate-950">{mxn(a.ending_balance)}</span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-950">
                  <span>Total Activo</span>
                  <span>{mxn(reports.balance_sheet.total_assets)}</span>
                </div>
              </div>
            </div>

            {/* Pasivo + Capital */}
            <div className="space-y-4 rounded-xl border border-slate-200 p-4">
              <div>
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wider text-blue-800">Pasivo</h4>
                <div className="space-y-2 text-xs">
                  {reports.balance_sheet.liabilities.map((l) => (
                    <div key={l.code} className="flex justify-between">
                      <span className="text-slate-600">
                        <span className="font-mono font-semibold text-slate-800">{l.code}</span> · {l.name}
                      </span>
                      <span className="font-semibold text-slate-950">{mxn(l.ending_balance)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-slate-100 pt-1.5 font-bold">
                    <span>Total Pasivo</span>
                    <span>{mxn(reports.balance_sheet.total_liabilities)}</span>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-800">
                  Capital Contable
                </h4>
                <div className="space-y-2 text-xs">
                  {reports.balance_sheet.equity.map((eq) => (
                    <div key={eq.code} className="flex justify-between">
                      <span className="text-slate-600">
                        <span className="font-mono font-semibold text-slate-800">{eq.code}</span> · {eq.name}
                      </span>
                      <span className="font-semibold">{mxn(eq.ending_balance)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between">
                    <span className="text-slate-600">Resultado del Ejercicio</span>
                    <span className="font-semibold">{mxn(reports.balance_sheet.net_income)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-slate-950">
                    <span>Total Pasivo + Capital</span>
                    <span>{mxn(reports.balance_sheet.liabilities_plus_equity)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Balanza */}
      {sub === 'trial' && reports && (
        <div className="erp-card rounded-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <BookOpen className="h-4 w-4 text-slate-700" /> Balanza de Comprobación
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              {reports.trial_balance.is_balanced ? 'Partida doble cuadrada' : 'Descuadre detectado'}
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Cuenta</th>
                  <th className="px-5 py-3">Nombre</th>
                  <th className="px-5 py-3">Naturaleza</th>
                  <th className="px-5 py-3">Cód. SAT</th>
                  <th className="px-5 py-3 text-right">Cargos</th>
                  <th className="px-5 py-3 text-right">Abonos</th>
                  <th className="px-5 py-3 text-right">Saldo Final</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reports.trial_balance.rows.map((r) => (
                  <tr key={r.code} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-mono font-bold text-slate-900">{r.code}</td>
                    <td className="px-5 py-3 font-medium text-slate-800">{r.name}</td>
                    <td className="px-5 py-3 text-slate-500">{r.account_type}</td>
                    <td className="px-5 py-3 font-mono text-slate-500">{r.sat_grouping_code || '—'}</td>
                    <td className="px-5 py-3 text-right">{mxn(r.debit)}</td>
                    <td className="px-5 py-3 text-right">{mxn(r.credit)}</td>
                    <td className="px-5 py-3 text-right font-bold text-slate-900">
                      {mxn(r.ending_balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-slate-50 font-bold text-slate-900">
                <tr>
                  <td colSpan={4} className="px-5 py-3 text-right">
                    Sumas Iguales:
                  </td>
                  <td className="px-5 py-3 text-right">{mxn(reports.trial_balance.total_debit)}</td>
                  <td className="px-5 py-3 text-right">{mxn(reports.trial_balance.total_credit)}</td>
                  <td className="px-5 py-3 text-right">—</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Estado de Resultados */}
      {sub === 'income' && reports && (
        <div className="erp-card mx-auto w-full max-w-3xl rounded-2xl p-6">
          <h3 className="mb-4 text-base font-bold text-slate-900">Estado de Resultados</h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-600">Ingresos Netos por Servicios (4010 - 4020)</span>
              <span className="font-bold text-slate-900">{mxn(reports.income_statement.revenues)}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-600">(-) Costos de Operación (5010)</span>
              <span className="text-rose-600">-{mxn(reports.income_statement.costs)}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2 font-semibold">
              <span>Utilidad Bruta</span>
              <span>{mxn(reports.income_statement.gross_profit)}</span>
            </div>
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-600">(-) Gastos Generales (6010)</span>
              <span className="text-rose-600">-{mxn(reports.income_statement.operating_expenses)}</span>
            </div>
            <div className="erp-gradient-hero flex justify-between rounded-xl border border-slate-950 px-4 py-3 text-white">
              <span className="font-bold">Utilidad Neta ({reports.income_statement.net_margin_pct}%)</span>
              <span className="text-lg font-bold">{mxn(reports.income_statement.net_income)}</span>
            </div>
          </div>
        </div>
      )}

      {/* IVA SAT & Flujo de Efectivo */}
      {sub === 'tax' && reports && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="erp-card rounded-2xl p-6">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-950">
              <Receipt className="h-4 w-4 text-sky-600" /> Determinación de IVA (Base Flujo SAT)
            </h3>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-600">IVA Trasladado Cobrado (2081)</span>
                <span className="font-semibold">{mxn(reports.tax_and_cashflow.iva_trasladado_cobrado)}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-600">(-) IVA Acreditable Pagado (1180)</span>
                <span className="font-semibold text-emerald-700">
                  -{mxn(reports.tax_and_cashflow.iva_acreditable)}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2 text-slate-400">
                <span>IVA Trasladado Pendiente de Cobro (2080)</span>
                <span>{mxn(reports.tax_and_cashflow.iva_trasladado_por_cobrar)}</span>
              </div>
              <div className="flex justify-between rounded-xl bg-slate-950 px-4 py-3 text-sm font-bold text-white">
                <span>
                  {reports.tax_and_cashflow.iva_neto_sat >= 0 ? 'IVA Neto a Pagar SAT' : 'IVA a Favor'}
                </span>
                <span>{mxn(Math.abs(reports.tax_and_cashflow.iva_neto_sat))}</span>
              </div>
            </div>
          </div>

          <div className="erp-card rounded-2xl p-6">
            <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-950">
              <Landmark className="h-4 w-4 text-blue-700" /> Flujo de Efectivo en Bancos (1020)
            </h3>
            <div className="space-y-2.5 text-xs">
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-600">Entradas a Bancos (Cobros y Anticipos)</span>
                <span className="font-bold text-emerald-700">
                  +{mxn(reports.tax_and_cashflow.cash_inflows)}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-100 pb-2">
                <span className="text-slate-600">Salidas de Bancos (Gastos y Costos)</span>
                <span className="font-bold text-rose-600">
                  -{mxn(reports.tax_and_cashflow.cash_outflows)}
                </span>
              </div>
              <div className="erp-gradient-hero flex justify-between rounded-xl border border-slate-950 px-4 py-3 text-sm font-bold text-white">
                <span>Saldo Neto Disponible en Bancos</span>
                <span>{mxn(reports.tax_and_cashflow.net_cash_balance)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Gastos y Proveedores */}
      {sub === 'expenses' && (
        <div className="erp-card overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <span className="text-sm font-bold text-slate-900">Gastos, Costos y Proveedores (FI-AP)</span>
            <button
              onClick={() => setShowNewExp(true)}
              className="erp-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" /> Registrar Gasto / Costo
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Folio</th>
                  <th className="px-5 py-3">Proveedor</th>
                  <th className="px-5 py-3">Categoría</th>
                  <th className="px-5 py-3">Descripción</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3">Pago</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {expenses.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-slate-400">
                      Sin gastos o costos registrados aún.
                    </td>
                  </tr>
                ) : (
                  expenses.map((ex) => (
                    <tr key={ex.id}>
                      <td className="px-5 py-3 font-mono font-bold">{ex.folio}</td>
                      <td className="px-5 py-3 font-medium">{ex.supplier_name}</td>
                      <td className="px-5 py-3">{ex.category}</td>
                      <td className="px-5 py-3 text-slate-600">{ex.description}</td>
                      <td className="px-5 py-3 text-right font-semibold">{mxn(ex.total_amount)}</td>
                      <td className="px-5 py-3">
                        {ex.payment_status === 'paid' ? 'Pagado (Bancos)' : 'Crédito (Proveedores)'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pólizas */}
      {sub === 'journal' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              onClick={() => setShowNewPol(true)}
              className="erp-btn-primary inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" /> Nueva Póliza Manual
            </button>
          </div>
          {journal.length === 0 ? (
            <div className="erp-card rounded-2xl p-10 text-center text-xs text-slate-400">
              Sin pólizas registradas aún. Cada servicio, anticipo, pago o gasto genera su póliza automáticamente.
            </div>
          ) : (
            journal.map((e) => (
              <div key={e.id} className="erp-card rounded-2xl p-4 text-xs">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
                  <div>
                    <span className="font-mono font-bold text-slate-900">{e.entry_number}</span>
                    <span className="mx-2 text-slate-300">|</span>
                    <span className="font-semibold text-slate-700">{e.description}</span>
                  </div>
                  <span className="text-slate-400">
                    {e.entry_date} · Ref: {e.reference}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="text-[11px] uppercase text-slate-400">
                      <tr>
                        <th className="py-1">Cuenta</th>
                        <th className="py-1">Concepto</th>
                        <th className="py-1 text-right">Cargo</th>
                        <th className="py-1 text-right">Abono</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {e.lines.map((ln, idx) => (
                        <tr key={idx}>
                          <td className="py-1.5 font-mono">
                            {ln.account_code} · {ln.account_name}
                          </td>
                          <td className="py-1.5 text-slate-500">{ln.memo}</td>
                          <td className="py-1.5 text-right">{ln.debit > 0 ? mxn(ln.debit) : '—'}</td>
                          <td className="py-1.5 text-right">{ln.credit > 0 ? mxn(ln.credit) : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Plan de Cuentas */}
      {sub === 'accounts' && (
        <div className="erp-card overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <span className="text-sm font-bold text-slate-900">Catálogo de Cuentas</span>
            <button
              onClick={() => setShowNewAcc(true)}
              className="erp-btn-primary inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" /> Nueva Cuenta
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Código</th>
                  <th className="px-5 py-3">Nombre</th>
                  <th className="px-5 py-3">Tipo</th>
                  <th className="px-5 py-3">Naturaleza</th>
                  <th className="px-5 py-3">Cód. Agrupador SAT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accounts.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-2.5 font-mono font-bold">{a.code}</td>
                    <td className="px-5 py-2.5">{a.name}</td>
                    <td className="px-5 py-2.5">{a.account_type}</td>
                    <td className="px-5 py-2.5">{a.normal_balance === 'debit' ? 'Deudora' : 'Acreedora'}</td>
                    <td className="px-5 py-2.5 font-mono text-slate-500">{a.sat_grouping_code || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Nueva Cuenta */}
      {showNewAcc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Agregar Cuenta Contable</h3>
              <button onClick={() => setShowNewAcc(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            {error && <div className="mb-3 rounded bg-rose-50 p-2 text-xs text-rose-700">{error}</div>}
            <form onSubmit={handleCreateAccount} className="space-y-3 text-sm">
              <input
                required
                placeholder="Código (ej. 6020)"
                value={newAcc.code}
                onChange={(e) => setNewAcc({ ...newAcc, code: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                required
                placeholder="Nombre de la cuenta"
                value={newAcc.name}
                onChange={(e) => setNewAcc({ ...newAcc, name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newAcc.account_type}
                  onChange={(e) => setNewAcc({ ...newAcc, account_type: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option>Activo</option>
                  <option>Pasivo</option>
                  <option>Capital</option>
                  <option>Ingresos</option>
                  <option>Costos</option>
                  <option>Gastos</option>
                </select>
                <select
                  value={newAcc.normal_balance}
                  onChange={(e) => setNewAcc({ ...newAcc, normal_balance: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="debit">Deudora</option>
                  <option value="credit">Acreedora</option>
                </select>
              </div>
              <input
                placeholder="Código Agrupador SAT (opcional)"
                value={newAcc.sat_grouping_code}
                onChange={(e) => setNewAcc({ ...newAcc, sat_grouping_code: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <button type="submit" className="erp-btn-primary w-full rounded-xl py-2.5 font-semibold">
                Guardar Cuenta
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Nuevo Gasto */}
      {showNewExp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Registrar Gasto o Costo</h3>
              <button onClick={() => setShowNewExp(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            {error && <div className="mb-3 rounded bg-rose-50 p-2 text-xs text-rose-700">{error}</div>}
            <form onSubmit={handleCreateExpense} className="space-y-3 text-sm">
              <input
                required
                placeholder="Proveedor / Acreedor"
                value={newExp.supplier_name}
                onChange={(e) => setNewExp({ ...newExp, supplier_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                placeholder="RFC Proveedor (opcional)"
                value={newExp.supplier_rfc}
                onChange={(e) => setNewExp({ ...newExp, supplier_rfc: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2 text-xs">
                <select
                  value={newExp.category}
                  onChange={(e) => setNewExp({ ...newExp, category: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option value="Gastos">Gastos (6010)</option>
                  <option value="Costos">Costos Insumos (5010)</option>
                </select>
                <select
                  value={newExp.payment_status}
                  onChange={(e) => setNewExp({ ...newExp, payment_status: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2"
                >
                  <option value="paid">Pagado (Bancos 1020)</option>
                  <option value="credit">Crédito (Proveedores 2010)</option>
                </select>
              </div>
              <input
                required
                placeholder="Descripción"
                value={newExp.description}
                onChange={(e) => setNewExp({ ...newExp, description: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                required
                type="number"
                step="0.01"
                min="1"
                placeholder="Subtotal sin IVA (MXN)"
                value={newExp.subtotal}
                onChange={(e) => setNewExp({ ...newExp, subtotal: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <button type="submit" className="erp-btn-primary w-full rounded-xl py-2.5 font-semibold">
                Registrar Gasto y Póliza
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Póliza Manual */}
      {showNewPol && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Nueva Póliza Manual (Partida Doble)</h3>
              <button onClick={() => setShowNewPol(false)} className="text-slate-400">
                <X className="h-5 w-5" />
              </button>
            </div>
            {error && <div className="mb-3 rounded bg-rose-50 p-2 text-xs text-rose-700">{error}</div>}
            <form onSubmit={handleCreatePoliza} className="space-y-3 text-sm">
              <input
                required
                placeholder="Referencia (ej. APORTACION-01)"
                value={newPol.reference}
                onChange={(e) => setNewPol({ ...newPol, reference: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <input
                required
                placeholder="Concepto de la póliza"
                value={newPol.description}
                onChange={(e) => setNewPol({ ...newPol, description: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <label className="mb-1 block font-medium text-slate-500">Cuenta Cargo</label>
                  <select
                    value={newPol.debit_code}
                    onChange={(e) => setNewPol({ ...newPol, debit_code: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-2 py-2"
                  >
                    {accounts.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-medium text-slate-500">Cuenta Abono</label>
                  <select
                    value={newPol.credit_code}
                    onChange={(e) => setNewPol({ ...newPol, credit_code: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 px-2 py-2"
                  >
                    {accounts.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.code} · {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                placeholder="Monto MXN"
                value={newPol.amount}
                onChange={(e) => setNewPol({ ...newPol, amount: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <button type="submit" className="erp-btn-primary w-full rounded-xl py-2.5 font-semibold">
                Contabilizar Póliza
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
