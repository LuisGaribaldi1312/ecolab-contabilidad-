import React, { useState } from 'react';
import { FileCheck2, Download, XCircle } from 'lucide-react';
import { Client, ServiceCharge, InvoiceCFDI, api, mxn } from '../api';

interface Props {
  clients: Client[];
  services: ServiceCharge[];
  invoices: InvoiceCFDI[];
  onRefresh: () => void;
}

export const InvoicesView: React.FC<Props> = ({ clients, services, invoices, onRefresh }) => {
  const [clientId, setClientId] = useState<number>(clients[0]?.id || 1);
  const [selectedServices, setSelectedServices] = useState<number[]>([]);
  const [paymentForm, setPaymentForm] = useState('03');
  const [paymentMethod, setPaymentMethod] = useState('PUE');
  const [cfdiUse, setCfdiUse] = useState('G03');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const clientMap = new Map(clients.map((c) => [c.id, c]));
  const uninvoicedForClient = services.filter((s) => s.client_id === Number(clientId) && !s.invoiced);

  const toggleService = (id: number) => {
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleIssueCFDI = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedServices.length === 0) {
      setError('Selecciona al menos un servicio pendiente de facturar.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await api.createInvoice({
        client_id: Number(clientId),
        service_ids: selectedServices,
        payment_form: paymentForm,
        payment_method: paymentMethod,
        cfdi_use: cfdiUse,
      });
      setSelectedServices([]);
      onRefresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id: number) => {
    try {
      await api.cancelInvoice(id, '02');
      onRefresh();
    } catch (err) {
      alert((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Facturación Electrónica SAT (CFDI 4.0)</h2>
        <p className="text-sm text-slate-500">
          Timbrado directo de servicios desde Ecolab con generación de UUID fiscal y descarga de XML CFDI 4.0.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleIssueCFDI}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <FileCheck2 className="h-4 w-4 text-indigo-600" /> Emitir Factura CFDI 4.0
          </h3>
          {error && <div className="rounded bg-rose-50 p-2 text-xs text-rose-700">{error}</div>}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Cliente Receptor</label>
            <select
              value={clientId}
              onChange={(e) => {
                setClientId(Number(e.target.value));
                setSelectedServices([]);
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.commercial_name} ({c.rfc})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Servicios pendientes de timbrar ({uninvoicedForClient.length})
            </label>
            <div className="max-h-40 space-y-2 overflow-y-auto rounded-lg border border-slate-200 p-2">
              {uninvoicedForClient.length === 0 ? (
                <p className="text-xs text-slate-400">Sin servicios pendientes para este cliente.</p>
              ) : (
                uninvoicedForClient.map((s) => (
                  <label key={s.id} className="flex cursor-pointer items-center justify-between text-xs">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedServices.includes(s.id)}
                        onChange={() => toggleService(s.id)}
                      />
                      <span className="font-mono font-semibold">{s.folio}</span> · {s.service_type}
                    </span>
                    <span className="font-semibold">{mxn(s.total_amount)}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="mb-1 block font-medium text-slate-600">Forma de Pago SAT</label>
              <select
                value={paymentForm}
                onChange={(e) => setPaymentForm(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2 py-2"
              >
                <option value="03">03 - Transferencia</option>
                <option value="01">01 - Efectivo</option>
                <option value="04">04 - Tarjeta Crédito</option>
                <option value="99">99 - Por definir</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-600">Método Pago</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-2 py-2"
              >
                <option value="PUE">PUE - Una exhibición</option>
                <option value="PPD">PPD - Parcialidades</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Uso CFDI</label>
            <select
              value={cfdiUse}
              onChange={(e) => setCfdiUse(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            >
              <option value="G03">G03 - Gastos en general</option>
              <option value="G01">G01 - Adquisición de mercancías</option>
              <option value="S01">S01 - Sin efectos fiscales</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting || uninvoicedForClient.length === 0}
            className="w-full rounded-lg bg-indigo-700 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
          >
            {submitting ? 'Timbrando ante PAC...' : 'Timbrar CFDI 4.0'}
          </button>
        </form>

        {/* Invoices Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
          <div className="border-b border-slate-200 px-6 py-4">
            <h3 className="text-base font-semibold text-slate-900">CFDIs Emitidos</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Serie/Folio</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">UUID SAT</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">
                      {inv.serie}-{inv.folio}
                    </td>
                    <td className="px-4 py-3 font-medium">
                      {clientMap.get(inv.client_id)?.commercial_name || `ID ${inv.client_id}`}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                      {inv.uuid_sat.slice(0, 18)}...
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{mxn(inv.total)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          inv.status === 'timbrada'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <a
                          href={`/api/invoices/${inv.id}/xml`}
                          className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-1 text-slate-700 hover:bg-slate-200"
                        >
                          <Download className="h-3 w-3" /> XML
                        </a>
                        {inv.status === 'timbrada' && (
                          <button
                            onClick={() => handleCancel(inv.id)}
                            className="inline-flex items-center gap-1 rounded bg-rose-50 px-2 py-1 text-rose-700 hover:bg-rose-100"
                          >
                            <XCircle className="h-3 w-3" /> Cancelar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
