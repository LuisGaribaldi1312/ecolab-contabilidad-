import React, { useState } from 'react';
import { Download, XCircle, Mail, MessageCircle, Send, FileCheck2 } from 'lucide-react';
import { Client, InvoiceCFDI, NotificationLog, PaymentComplementREP, api, mxn } from '../api';

interface Props {
  clients: Client[];
  invoices: InvoiceCFDI[];
  reps: PaymentComplementREP[];
  notifications: NotificationLog[];
  onOpenNewInvoice: () => void;
  onRefresh: () => void;
}

export const FiscalAndCommsWorkspace: React.FC<Props> = ({
  clients,
  invoices,
  reps,
  notifications,
  onOpenNewInvoice,
  onRefresh,
}) => {
  const [section, setSection] = useState<'cfdi' | 'rep' | 'comms'>('cfdi');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [repTarget, setRepTarget] = useState<InvoiceCFDI | null>(null);
  const [repAmount, setRepAmount] = useState('');
  const clientMap = new Map(clients.map((c) => [c.id, c]));

  const handleWeekly = async () => {
    setBusy(true);
    try {
      const res = await api.runWeeklyStatements();
      setMsg(
        `Resumen semanal enviado a ${res.clients_notified} clientes (${res.messages_dispatched} envíos por Correo y WhatsApp).`
      );
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex flex-wrap rounded-xl border border-slate-900/20 bg-white p-1">
          <button
            onClick={() => setSection('cfdi')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              section === 'cfdi' ? 'erp-btn-primary text-white' : 'text-slate-600 hover:bg-sky-50 hover:text-slate-950'
            }`}
          >
            Facturación SAT (CFDI 4.0)
          </button>
          <button
            onClick={() => setSection('rep')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              section === 'rep' ? 'erp-btn-primary text-white' : 'text-slate-600 hover:bg-sky-50 hover:text-slate-950'
            }`}
          >
            Complementos REP 2.0 ({reps.length})
          </button>
          <button
            onClick={() => setSection('comms')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
              section === 'comms' ? 'erp-btn-primary text-white' : 'text-slate-600 hover:bg-sky-50 hover:text-slate-950'
            }`}
          >
            Envíos Email &amp; WhatsApp ({notifications.length})
          </button>
        </div>

        <div className="flex gap-2">
          {section === 'cfdi' ? (
            <button
              onClick={onOpenNewInvoice}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <FileCheck2 className="h-4 w-4" /> Nueva Factura CFDI 4.0
            </button>
          ) : (
            <button
              onClick={handleWeekly}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" /> Enviar Saldos Semanales Ahora
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {section === 'cfdi' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                <tr>
                  <th className="px-5 py-3">Serie / Folio</th>
                  <th className="px-5 py-3">Cliente</th>
                  <th className="px-5 py-3">UUID SAT</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3">Estado</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-400">
                      Sin facturas CFDI 4.0 emitidas aún.
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-mono font-bold text-slate-900">
                      {inv.serie}-{inv.folio}
                    </td>
                    <td className="px-5 py-3.5 font-medium">
                      {clientMap.get(inv.client_id)?.commercial_name || `ID ${inv.client_id}`}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500">
                      {inv.uuid_sat}
                    </td>
                    <td className="px-5 py-3.5 text-right font-semibold">{mxn(inv.total)}</td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          inv.status === 'timbrada'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex gap-2">
                        <a
                          href={`/api/invoices/${inv.id}/xml`}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700 hover:bg-slate-200"
                        >
                          <Download className="h-3 w-3" /> XML
                        </a>
                        {inv.status === 'timbrada' && inv.payment_method === 'PPD' && (
                          <button
                            onClick={() => {
                              setRepTarget(inv);
                              setRepAmount(String(inv.total));
                            }}
                            className="rounded-lg bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            + REP 2.0
                          </button>
                        )}
                        {inv.status === 'timbrada' && (
                          <button
                            onClick={async () => {
                              await api.cancelInvoice(inv.id, '02');
                              onRefresh();
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-rose-700 hover:bg-rose-100"
                          >
                            <XCircle className="h-3 w-3" /> Cancelar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : section === 'rep' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3">Folio REP</th>
                <th className="px-5 py-3">Cliente</th>
                <th className="px-5 py-3">Parcialidad</th>
                <th className="px-5 py-3 text-right">Pagado</th>
                <th className="px-5 py-3 text-right">Saldo Insoluto</th>
                <th className="px-5 py-3 text-right">XML</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {reps.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-xs text-slate-400">
                    Sin Complementos de Pago (REP 2.0) emitidos aún. Emite uno desde cualquier factura PPD.
                  </td>
                </tr>
              ) : (
                reps.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3 font-mono font-bold">
                      {r.serie}-{r.folio}
                    </td>
                    <td className="px-5 py-3">
                      {clientMap.get(r.client_id)?.commercial_name || `ID ${r.client_id}`}
                    </td>
                    <td className="px-5 py-3">#{r.installment_number}</td>
                    <td className="px-5 py-3 text-right font-semibold text-emerald-700">
                      {mxn(r.amount_paid)}
                    </td>
                    <td className="px-5 py-3 text-right">{mxn(r.remaining_balance)}</td>
                    <td className="px-5 py-3 text-right">
                      <a
                        href={`/api/invoices/rep/${r.id}/xml`}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1 text-slate-700 hover:bg-slate-200"
                      >
                        <Download className="h-3 w-3" /> XML REP
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {notifications.map((n) => (
            <div key={n.id} className="px-5 py-3.5 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {n.channel === 'email' ? (
                    <Mail className="h-3.5 w-3.5 text-blue-600" />
                  ) : (
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                  <span className="font-semibold uppercase text-slate-700">{n.channel}</span>
                  <span className="font-mono text-slate-500">{n.recipient}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px]">
                    {n.notification_type}
                  </span>
                </div>
                <span className="text-slate-400">
                  {new Date(n.created_at).toLocaleString('es-MX')}
                </span>
              </div>
              {n.subject && <p className="mt-1 font-medium text-slate-800">{n.subject}</p>}
              <p className="mt-0.5 whitespace-pre-line text-slate-600">{n.body}</p>
            </div>
          ))}
        </div>
      )}

      {repTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-900">
              Emitir Complemento REP 2.0 · {repTarget.serie}-{repTarget.folio}
            </h3>
            <p className="mt-1 text-xs text-slate-500">Total factura PPD: {mxn(repTarget.total)}</p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await api.issueREP(repTarget.id, {
                  amount_paid: Number(repAmount),
                  payment_form: '03',
                });
                setRepTarget(null);
                onRefresh();
              }}
              className="mt-4 space-y-3 text-sm"
            >
              <input
                required
                type="number"
                step="0.01"
                min="0.01"
                value={repAmount}
                onChange={(e) => setRepAmount(e.target.value)}
                placeholder="Monto recibido MXN"
                className="w-full rounded-xl border border-slate-200 px-3 py-2"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setRepTarget(null)}
                  className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-indigo-700 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
                >
                  Timbrar REP 2.0
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
