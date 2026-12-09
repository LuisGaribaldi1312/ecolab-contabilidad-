import React, { useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { Client, ServiceCharge, api, mxn } from '../api';

interface QuickServiceModalProps {
  clients: Client[];
  defaultClientId?: number;
  onClose: () => void;
  onSuccess: () => void;
}

export const QuickServiceModal: React.FC<QuickServiceModalProps> = ({
  clients,
  defaultClientId,
  onClose,
  onSuccess,
}) => {
  const [clientId, setClientId] = useState<number>(defaultClientId || clients[0]?.id || 1);
  const [serviceType, setServiceType] = useState('Control Integral de Plagas');
  const [description, setDescription] = useState('');
  const [subtotal, setSubtotal] = useState('');
  const [autoApply, setAutoApply] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedClient = clients.find((c) => c.id === Number(clientId));
  const subNum = Number(subtotal) || 0;
  const totalNum = Math.round(subNum * 1.16 * 100) / 100;
  const creditUsed = autoApply && selectedClient ? Math.min(selectedClient.credit_balance, totalNum) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await api.createService({
        client_id: Number(clientId),
        service_type: serviceType,
        description,
        subtotal: Number(subtotal),
        auto_apply_credit: autoApply,
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900">Registrar Servicio</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        {error && <div className="mb-3 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Cliente</label>
            <select
              value={clientId}
              onChange={(e) => setClientId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.commercial_name} (Favor: {mxn(c.credit_balance)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Tipo de servicio</label>
            <select
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
            >
              <option>Control Integral de Plagas</option>
              <option>Fumigación Industrial</option>
              <option>Desratización y Termonebulización</option>
              <option>Sanitización Grado Hospitalario</option>
              <option>Tratamiento Fitosanitario</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Descripción breve</label>
            <input
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ej. Fumigación mensual en planta"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Subtotal sin IVA (MXN)</label>
            <input
              required
              type="number"
              step="0.01"
              min="1"
              value={subtotal}
              onChange={(e) => setSubtotal(e.target.value)}
              placeholder="10000.00"
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
            />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={autoApply}
              onChange={(e) => setAutoApply(e.target.checked)}
              className="rounded border-slate-300"
            />
            Descontar automáticamente del saldo a favor
          </label>
          {subNum > 0 && (
            <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Total con IVA (16%)</span>
                <span className="font-semibold text-slate-900">{mxn(totalNum)}</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span className="flex items-center gap-1">
                  <Sparkles className="h-3 w-3" /> Descuento saldo a favor
                </span>
                <span className="font-semibold">-{mxn(creditUsed)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1 font-bold text-slate-900">
                <span>Saldo pendiente a crédito</span>
                <span>{mxn(Math.max(0, totalNum - creditUsed))}</span>
              </div>
            </div>
          )}
          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-slate-900 py-2.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? 'Guardando...' : 'Confirmar Servicio'}
          </button>
        </form>
      </div>
    </div>
  );
};

interface QuickInvoiceModalProps {
  clients: Client[];
  services: ServiceCharge[];
  defaultClientId?: number;
  onClose: () => void;
  onSuccess: () => void;
}

export const QuickInvoiceModal: React.FC<QuickInvoiceModalProps> = ({
  clients,
  services,
  defaultClientId,
  onClose,
  onSuccess,
}) => {
  const [clientId, setClientId] = useState<number>(defaultClientId || clients[0]?.id || 1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [paymentForm, setPaymentForm] = useState('03');
  const [paymentMethod, setPaymentMethod] = useState('PUE');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pending = services.filter((s) => s.client_id === Number(clientId) && !s.invoiced);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) {
      setError('Selecciona al menos un servicio.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.createInvoice({
        client_id: Number(clientId),
        service_ids: selectedIds,
        payment_form: paymentForm,
        payment_method: paymentMethod,
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-slate-900">Timbrar Factura SAT (CFDI 4.0)</h3>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>
        {error && <div className="mb-3 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Cliente</label>
            <select
              value={clientId}
              onChange={(e) => {
                setClientId(Number(e.target.value));
                setSelectedIds([]);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5"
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
              Servicios sin facturar ({pending.length})
            </label>
            <div className="max-h-36 space-y-2 overflow-y-auto rounded-xl border border-slate-200 p-3">
              {pending.length === 0 ? (
                <p className="text-xs text-slate-400">No hay servicios pendientes para este cliente.</p>
              ) : (
                pending.map((s) => (
                  <label key={s.id} className="flex cursor-pointer items-center justify-between text-xs">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(s.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(s.id) ? prev.filter((x) => x !== s.id) : [...prev, s.id]
                          )
                        }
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
              <label className="mb-1 block font-medium text-slate-600">Forma de pago</label>
              <select
                value={paymentForm}
                onChange={(e) => setPaymentForm(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2"
              >
                <option value="03">03 · Transferencia</option>
                <option value="01">01 · Efectivo</option>
                <option value="99">99 · Por definir</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-medium text-slate-600">Método</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2"
              >
                <option value="PUE">PUE · Una exhibición</option>
                <option value="PPD">PPD · Parcialidades</option>
              </select>
            </div>
          </div>
          <button
            type="submit"
            disabled={loading || pending.length === 0}
            className="w-full rounded-xl bg-slate-900 py-2.5 font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {loading ? 'Timbrando...' : 'Timbrar CFDI 4.0'}
          </button>
        </form>
      </div>
    </div>
  );
};
