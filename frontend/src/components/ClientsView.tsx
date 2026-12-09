import React, { useState } from 'react';
import { Plus, BookOpen, ArrowUpCircle, CreditCard, SlidersHorizontal, X } from 'lucide-react';
import { Client, LedgerEntry, api, mxn } from '../api';

interface Props {
  clients: Client[];
  onRefresh: () => void;
}

export const ClientsView: React.FC<Props> = ({ clients, onRefresh }) => {
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [modalMode, setModalMode] = useState<'new' | 'topup' | 'payment' | 'threshold' | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Forms
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [thresholdInput, setThresholdInput] = useState('');
  const [newClient, setNewClient] = useState({
    code: '',
    business_name: '',
    commercial_name: '',
    rfc: '',
    postal_code: '06600',
    email: '',
    whatsapp_phone: '+52',
    credit_limit: '50000',
    credit_days: '30',
    initial_credit_balance: '0',
    low_balance_threshold: '5000',
  });

  const openLedger = async (client: Client) => {
    setSelectedClient(client);
    const entries = await api.getClientLedger(client.id);
    setLedger(entries);
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await api.createClient({
        ...newClient,
        credit_limit: Number(newClient.credit_limit),
        credit_days: Number(newClient.credit_days),
        initial_credit_balance: Number(newClient.initial_credit_balance),
        low_balance_threshold: Number(newClient.low_balance_threshold),
      });
      setModalMode(null);
      onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;
    setError(null);
    try {
      await api.topUpCredit(selectedClient.id, {
        amount: Number(amount),
        reference: reference || 'ANTICIPO-TRANSF',
        description: 'Recarga de saldo a favor de cliente',
      });
      setModalMode(null);
      setAmount('');
      setReference('');
      onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handlePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;
    setError(null);
    try {
      await api.recordPayment(selectedClient.id, {
        amount: Number(amount),
        reference: reference || 'PAGO-SPEI',
        description: 'Abono a cuenta por cobrar',
      });
      setModalMode(null);
      setAmount('');
      setReference('');
      onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleUpdateThreshold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;
    setError(null);
    try {
      await api.updateClient(selectedClient.id, {
        low_balance_threshold: Number(thresholdInput),
      });
      setModalMode(null);
      onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Clientes, Créditos y Saldos a Favor</h2>
          <p className="text-sm text-slate-500">
            Administra límites de crédito, saldos a favor, umbrales de alerta y libro mayor contable exacto.
          </p>
        </div>
        <button
          onClick={() => setModalMode('new')}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800"
        >
          <Plus className="h-4 w-4" /> Nuevo Cliente
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {clients.map((c) => {
          const isLow = c.credit_balance < c.low_balance_threshold;
          return (
            <div
              key={c.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      {c.code}
                    </span>
                    <h3 className="text-lg font-bold text-slate-900">{c.commercial_name}</h3>
                    {isLow && (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                        Saldo a favor bajo límite
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {c.business_name} · RFC: <span className="font-mono font-medium">{c.rfc}</span> · Régimen {c.tax_regime} · CP {c.postal_code}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Email: {c.email} · WhatsApp: {c.whatsapp_phone} · Crédito: {c.credit_days} días (Límite {mxn(c.credit_limit)})
                  </p>
                </div>

                <div className="flex flex-wrap gap-6 text-right">
                  <div>
                    <span className="block text-xs text-slate-500">Saldo por Cobrar</span>
                    <span className="text-lg font-bold text-slate-900">{mxn(c.receivable_balance)}</span>
                  </div>
                  <div>
                    <span className="block text-xs text-slate-500">Saldo a Favor</span>
                    <span className="text-lg font-bold text-emerald-700">{mxn(c.credit_balance)}</span>
                    <span className="block text-[11px] text-slate-400">
                      Alerta &lt; {mxn(c.low_balance_threshold)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                <button
                  onClick={() => {
                    setSelectedClient(c);
                    setModalMode('topup');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <ArrowUpCircle className="h-3.5 w-3.5" /> Recargar Saldo a Favor
                </button>
                <button
                  onClick={() => {
                    setSelectedClient(c);
                    setModalMode('payment');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <CreditCard className="h-3.5 w-3.5" /> Registrar Pago
                </button>
                <button
                  onClick={() => {
                    setSelectedClient(c);
                    setThresholdInput(String(c.low_balance_threshold));
                    setModalMode('threshold');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" /> Configurar Límite Saldo Favor
                </button>
                <button
                  onClick={() => openLedger(c)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                >
                  <BookOpen className="h-3.5 w-3.5" /> Ver Libro Mayor
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Ledger Drawer / Modal */}
      {selectedClient && modalMode === null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[85vh] w-full max-w-4xl overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Libro Mayor Contable · {selectedClient.commercial_name}
                </h3>
                <p className="text-xs text-slate-500">
                  Saldo por cobrar: {mxn(selectedClient.receivable_balance)} | Saldo a favor:{' '}
                  {mxn(selectedClient.credit_balance)}
                </p>
              </div>
              <button onClick={() => setSelectedClient(null)} className="text-slate-400 hover:text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="max-h-[65vh] overflow-y-auto p-6">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Fecha</th>
                    <th className="px-3 py-2">Tipo</th>
                    <th className="px-3 py-2">Referencia</th>
                    <th className="px-3 py-2">Descripción</th>
                    <th className="px-3 py-2 text-right">Cargo</th>
                    <th className="px-3 py-2 text-right">Abono</th>
                    <th className="px-3 py-2 text-right">Por Cobrar</th>
                    <th className="px-3 py-2 text-right">Saldo Favor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledger.map((e) => (
                    <tr key={e.id}>
                      <td className="px-3 py-2 text-slate-500">
                        {new Date(e.created_at).toLocaleDateString('es-MX')}
                      </td>
                      <td className="px-3 py-2 font-mono">{e.entry_type}</td>
                      <td className="px-3 py-2 font-medium">{e.reference}</td>
                      <td className="px-3 py-2">{e.description}</td>
                      <td className="px-3 py-2 text-right text-rose-600">
                        {e.debit > 0 ? mxn(e.debit) : '—'}
                      </td>
                      <td className="px-3 py-2 text-right text-emerald-700">
                        {e.credit > 0 ? mxn(e.credit) : '—'}
                      </td>
                      <td className="px-3 py-2 text-right font-semibold">{mxn(e.running_receivable)}</td>
                      <td className="px-3 py-2 text-right font-semibold text-emerald-700">
                        {mxn(e.running_credit_balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Action Modals */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {modalMode === 'new' && 'Registrar Nuevo Cliente'}
                {modalMode === 'topup' && `Recargar Saldo a Favor · ${selectedClient?.commercial_name}`}
                {modalMode === 'payment' && `Registrar Pago · ${selectedClient?.commercial_name}`}
                {modalMode === 'threshold' && `Límite de Alerta · ${selectedClient?.commercial_name}`}
              </h3>
              <button
                onClick={() => {
                  setModalMode(null);
                  setError(null);
                }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {error && <div className="mb-3 rounded bg-rose-50 p-2 text-xs text-rose-700">{error}</div>}

            {modalMode === 'new' && (
              <form onSubmit={handleCreateClient} className="grid grid-cols-2 gap-3 text-sm">
                <input
                  required
                  placeholder="Código (ej. CLI-006)"
                  value={newClient.code}
                  onChange={(e) => setNewClient({ ...newClient, code: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  placeholder="RFC (12-13 caracteres)"
                  value={newClient.rfc}
                  onChange={(e) => setNewClient({ ...newClient, rfc: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  placeholder="Razón Social"
                  value={newClient.business_name}
                  onChange={(e) => setNewClient({ ...newClient, business_name: e.target.value })}
                  className="col-span-2 rounded border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  placeholder="Nombre Comercial"
                  value={newClient.commercial_name}
                  onChange={(e) => setNewClient({ ...newClient, commercial_name: e.target.value })}
                  className="col-span-2 rounded border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  type="email"
                  placeholder="Correo electrónico"
                  value={newClient.email}
                  onChange={(e) => setNewClient({ ...newClient, email: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  placeholder="WhatsApp (+52...)"
                  value={newClient.whatsapp_phone}
                  onChange={(e) => setNewClient({ ...newClient, whatsapp_phone: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  type="number"
                  placeholder="Saldo a favor inicial"
                  value={newClient.initial_credit_balance}
                  onChange={(e) => setNewClient({ ...newClient, initial_credit_balance: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  type="number"
                  placeholder="Límite alerta saldo favor"
                  value={newClient.low_balance_threshold}
                  onChange={(e) => setNewClient({ ...newClient, low_balance_threshold: e.target.value })}
                  className="rounded border border-slate-300 px-3 py-2"
                />
                <button
                  type="submit"
                  className="col-span-2 mt-2 rounded-lg bg-blue-700 py-2 font-semibold text-white hover:bg-blue-800"
                >
                  Guardar Cliente
                </button>
              </form>
            )}

            {(modalMode === 'topup' || modalMode === 'payment') && (
              <form onSubmit={modalMode === 'topup' ? handleTopUp : handlePayment} className="space-y-3 text-sm">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Monto (MXN)</label>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-600">Referencia / Folio Bancario</label>
                  <input
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    placeholder="Ej. SPEI-994821"
                    className="w-full rounded border border-slate-300 px-3 py-2"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-blue-700 py-2 font-semibold text-white hover:bg-blue-800"
                >
                  Confirmar Operación
                </button>
              </form>
            )}

            {modalMode === 'threshold' && (
              <form onSubmit={handleUpdateThreshold} className="space-y-3 text-sm">
                <p className="text-xs text-slate-500">
                  Cuando el saldo a favor del cliente baje de este monto al descontar un servicio, se enviará alerta automática por Email y WhatsApp.
                </p>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  value={thresholdInput}
                  onChange={(e) => setThresholdInput(e.target.value)}
                  className="w-full rounded border border-slate-300 px-3 py-2"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-amber-600 py-2 font-semibold text-white hover:bg-amber-700"
                >
                  Actualizar Límite
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
