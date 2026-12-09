import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Plus, X } from 'lucide-react';
import { FinancialReports, GLAccount, JournalEntry, api, mxn } from '../api';

interface Props {
  reports: FinancialReports | null;
  accounts: GLAccount[];
  journal: JournalEntry[];
  onRefresh: () => void;
}

export const AccountingReportsView: React.FC<Props> = ({
  reports,
  accounts,
  journal,
  onRefresh,
}) => {
  const [sub, setSub] = useState<'trial' | 'income' | 'journal' | 'accounts'>('trial');
  const [showNewAcc, setShowNewAcc] = useState(false);
  const [newAcc, setNewAcc] = useState({
    code: '',
    name: '',
    account_type: 'Gastos',
    normal_balance: 'debit',
    sat_grouping_code: '',
  });
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Contabilidad General (FI-GL)</h2>
          <p className="text-xs text-slate-500">
            Universal Journal de partida doble, Balanza de Comprobación, Estado de Resultados y Plan de Cuentas.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-slate-900/20 bg-white p-1">
          {[
            { id: 'trial', label: 'Balanza de Comprobación' },
            { id: 'income', label: 'Estado de Resultados' },
            { id: 'journal', label: `Pólizas (${journal.length})` },
            { id: 'accounts', label: `Plan de Cuentas (${accounts.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSub(t.id as 'trial' | 'income' | 'journal' | 'accounts')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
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

      {sub === 'trial' && reports && (
        <div className="rounded-2xl border border-slate-200 bg-white">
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

      {sub === 'income' && reports && (
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="mb-4 text-base font-bold text-slate-900">Estado de Resultados</h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between border-b border-slate-100 pb-2">
              <span className="text-slate-600">Ingresos por Servicios (4010)</span>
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
            <div className="flex justify-between rounded-xl bg-slate-900 px-4 py-3 text-white">
              <span className="font-bold">Utilidad Neta ({reports.income_statement.net_margin_pct}%)</span>
              <span className="text-lg font-bold">{mxn(reports.income_statement.net_income)}</span>
            </div>
          </div>
        </div>
      )}

      {sub === 'journal' && (
        <div className="space-y-3">
          {journal.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-400">
              Sin pólizas registradas aún. Cada servicio, anticipo o pago genera su póliza automáticamente.
            </div>
          ) : (
            journal.map((e) => (
              <div key={e.id} className="rounded-2xl border border-slate-200 bg-white p-4 text-xs">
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
            ))
          )}
        </div>
      )}

      {sub === 'accounts' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <span className="text-sm font-bold text-slate-900">Catálogo de Cuentas</span>
            <button
              onClick={() => setShowNewAcc(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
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

      {showNewAcc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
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
              <button
                type="submit"
                className="w-full rounded-xl bg-slate-900 py-2.5 font-semibold text-white hover:bg-slate-800"
              >
                Guardar Cuenta
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
