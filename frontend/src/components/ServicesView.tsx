import React, { useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { Client, ServiceCharge, api, mxn } from '../api';

interface Props {
  clients: Client[];
  services: ServiceCharge[];
  onRefresh: () => void;
}

export const ServicesView: React.FC<Props> = ({ clients, services, onRefresh }) => {
  const [clientId, setClientId] = useState<number>(clients[0]?.id || 1);
  const [serviceType, setServiceType] = useState('Control Integral de Plagas');
  const [description, setDescription] = useState('');
  const [subtotal, setSubtotal] = useState('');
  const [autoApply, setAutoApply] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedClient = clients.find((c) => c.id === Number(clientId));
  const subNum = Number(subtotal) || 0;
  const taxNum = Math.round(subNum * 0.16 * 100) / 100;
  const totalNum = Math.round((subNum + taxNum) * 100) / 100;
  const previewCreditApplied =
    autoApply && selectedClient ? Math.min(selectedClient.credit_balance, totalNum) : 0;

  const clientMap = new Map(clients.map((c) => [c.id, c]));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.createService({
        client_id: Number(clientId),
        service_type: serviceType,
        description,
        subtotal: Number(subtotal),
        auto_apply_credit: autoApply,
      });
      setDescription('');
      setSubtotal('');
      onRefresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Servicios y Descuento Automático de Saldo</h2>
        <p className="text-sm text-slate-500">
          Al registrar un servicio, el sistema descuenta automáticamente del saldo a favor del cliente y notifica si baja del límite.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Plus className="h-4 w-4 text-blue-600" /> Registrar Servicio
          </h3>
          {error && <div className="rounded bg-rose-50 p-2 text-xs text-rose-700">{error}</div>}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Cliente</label>
            <select
              value={clientId}
              onChange={(e) => setClientId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.commercial_name} (Favor: {mxn(c.credit_balance)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Tipo de Servicio</label>
            <select
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option>Control Integral de Plagas</option>
              <option>Fumigación Industrial</option>
              <option>Desratización y Termonebulización</option>
              <option>Sanitización Grado Hospitalario</option>
              <option>Tratamiento Fitosanitario</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Descripción</label>
            <textarea
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej. Fumigación mensual en planta y almacén"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Subtotal (MXN sin IVA)</label>
            <input
              required
              type="number"
              step="0.01"
              min="1"
              value={subtotal}
              onChange={(e) => setSubtotal(e.target.value)}
              placeholder="10000.00"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={autoApply}
              onChange={(e) => setAutoApply(e.target.checked)}
              className="rounded border-slate-300"
            />
            Descontar automáticamente de Saldo a Favor
          </label>

          {subNum > 0 && (
            <div className="space-y-1 rounded-lg bg-slate-50 p-3 text-xs">
              <div className="flex justify-between">
                <span>Subtotal + IVA (16%):</span>
                <span className="font-semibold">{mxn(totalNum)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3 w-3" /> Descuento saldo a favor:
                </span>
                <span className="font-semibold">-{mxn(previewCreditApplied)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-slate-900">
                <span>Saldo a crédito / por cobrar:</span>
                <span>{mxn(Math.max(0, totalNum - previewCreditApplied))}</span>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-blue-700 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            {submitting ? 'Registrando...' : 'Registrar Servicio y Aplicar Saldo'}
          </button>
        </form>

        {/* Services Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
          <div className="border-b border-slate-200 px-6 py-4">
            <h3 className="text-base font-semibold text-slate-900">Historial de Servicios</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Folio</th>
                  <th className="px-4 py-3">Cliente</th>
                  <th className="px-4 py-3">Servicio</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Saldo Favor Aplicado</th>
                  <th className="px-4 py-3 text-right">Por Cobrar</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3">SAT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {services.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-semibold text-slate-800">{s.folio}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {clientMap.get(s.client_id)?.commercial_name || `ID ${s.client_id}`}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{s.service_type}</td>
                    <td className="px-4 py-3 text-right font-semibold">{mxn(s.total_amount)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                      {s.credit_applied > 0 ? mxn(s.credit_applied) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-900">
                      {mxn(s.balance_due)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          s.status === 'paid'
                            ? 'bg-emerald-100 text-emerald-800'
                            : s.status === 'overdue'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {s.invoiced ? (
                        <span className="text-indigo-700 font-medium">Facturado</span>
                      ) : (
                        <span className="text-slate-400">Pendiente</span>
                      )}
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
