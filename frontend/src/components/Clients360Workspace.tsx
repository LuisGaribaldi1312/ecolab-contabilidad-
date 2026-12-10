import React, { useEffect, useState } from 'react';
import {
  Search,
  Plus,
  ArrowUpCircle,
  CreditCard,
  SlidersHorizontal,
  FileCheck2,
  X,
} from 'lucide-react';
import { Client, ServiceCharge, InvoiceCFDI, LedgerEntry, api, mxn } from '../api';

interface Props {
  clients: Client[];
  services: ServiceCharge[];
  invoices: InvoiceCFDI[];
  selectedClientId: number | null;
  onSelectClientId: (id: number) => void;
  onOpenNewService: (clientId: number) => void;
  onOpenNewInvoice: (clientId: number) => void;
  onRefresh: () => void;
}

export const Clients360Workspace: React.FC<Props> = ({
  clients,
  services,
  invoices,
  selectedClientId,
  onSelectClientId,
  onOpenNewService,
  onOpenNewInvoice,
  onRefresh,
}) => {
  const [query, setQuery] = useState('');
  const [subTab, setSubTab] = useState<'services' | 'invoices' | 'ledger'>('services');
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [modal, setModal] = useState<'new_client' | 'topup' | 'payment' | 'credit_note' | 'threshold' | null>(null);
  const [amount, setAmount] = useState('');
  const [reference, setReference] = useState('');
  const [thresholdInput, setThresholdInput] = useState('');
  const [error, setError] = useState<string | null>(null);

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

  const activeClient =
    clients.find((c) => c.id === selectedClientId) || clients[0] || null;

  useEffect(() => {
    if (activeClient) {
      api.getClientLedger(activeClient.id).then(setLedger).catch(() => setLedger([]));
    }
  }, [activeClient, services, invoices]);

  const filteredClients = clients.filter(
    (c) =>
      c.commercial_name.toLowerCase().includes(query.toLowerCase()) ||
      c.rfc.toLowerCase().includes(query.toLowerCase()) ||
      c.code.toLowerCase().includes(query.toLowerCase())
  );

  const clientServices = activeClient
    ? services.filter((s) => s.client_id === activeClient.id)
    : [];
  const clientInvoices = activeClient
    ? invoices.filter((i) => i.client_id === activeClient.id)
    : [];

  const handleAction = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      if (modal === 'new_client') {
        const created = await api.createClient({
          ...newClient,
          credit_limit: Number(newClient.credit_limit),
          credit_days: Number(newClient.credit_days),
          initial_credit_balance: Number(newClient.initial_credit_balance),
          low_balance_threshold: Number(newClient.low_balance_threshold),
        });
        onSelectClientId(created.id);
      } else if (modal === 'topup' && activeClient) {
        await api.topUpCredit(activeClient.id, {
          amount: Number(amount),
          reference: reference || 'ANTICIPO',
          description: 'Recarga de saldo a favor',
        });
      } else if (modal === 'payment' && activeClient) {
        await api.recordPayment(activeClient.id, {
          amount: Number(amount),
          reference: reference || 'PAGO-SPEI',
          description: 'Abono a cuenta por cobrar',
        });
      } else if (modal === 'credit_note' && activeClient) {
        await api.applyCreditNote(activeClient.id, {
          amount: Number(amount),
          reason: reference || 'Bonificación comercial',
        });
      } else if (modal === 'threshold' && activeClient) {
        await api.updateClient(activeClient.id, {
          low_balance_threshold: Number(thresholdInput),
        });
      }
      setModal(null);
      setAmount('');
      setReference('');
      onRefresh();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Master List */}
      <div className="flex flex-col rounded-2xl border border-slate-200 bg-white lg:col-span-4 xl:col-span-3">
        <div className="border-b border-slate-100 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">Clientes ({clients.length})</h2>
            <button
              onClick={() => setModal('new_client')}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" /> Nuevo
            </button>
          </div>
          <div className="relative">
            <Search className="absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por nombre, RFC o código..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs"
            />
          </div>
        </div>

        <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto sm:max-h-72 lg:max-h-[calc(100vh-14rem)]">
          {filteredClients.map((c) => {
            const isSelected = activeClient?.id === c.id;
            const isLow = c.credit_balance < c.low_balance_threshold;
            return (
              <button
                key={c.id}
                onClick={() => onSelectClientId(c.id)}
                className={`w-full px-4 py-3 text-left transition ${
                  isSelected
                    ? 'erp-gradient-nav border-l-4 border-l-slate-950 text-white'
                    : 'hover:bg-sky-50/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{c.commercial_name}</span>
                  {isLow && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        isSelected ? 'bg-amber-400 text-slate-900' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      Saldo bajo
                    </span>
                  )}
                </div>
                <p className={`mt-0.5 text-[11px] ${isSelected ? 'text-slate-300' : 'text-slate-500'}`}>
                  {c.rfc} · Cobrar: {mxn(c.receivable_balance)}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Right Detail 360° */}
      <div className="space-y-5 lg:col-span-8 xl:col-span-9">
        {!activeClient ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-sm font-semibold text-slate-700">Base de clientes en blanco</p>
            <p className="mt-1 text-xs text-slate-400">
              Registra tu primer cliente para centralizar sus saldos, servicios, facturación CFDI y libro mayor.
            </p>
            <button
              onClick={() => setModal('new_client')}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" /> Registrar Primer Cliente
            </button>
          </div>
        ) : (
          <>
            {/* Header & Balances */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                    {activeClient.code}
                  </span>
                  {activeClient.credit_blocked && (
                    <span className="ml-2 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-800">
                      Crédito Bloqueado (45+ días)
                    </span>
                  )}
                  <h3 className="mt-1 text-xl font-bold text-slate-900">{activeClient.commercial_name}</h3>
                  <p className="text-xs text-slate-500">
                    {activeClient.business_name} · RFC: {activeClient.rfc} · CP {activeClient.postal_code}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {activeClient.email} · WhatsApp: {activeClient.whatsapp_phone} · Crédito {activeClient.credit_days} días
                  </p>
                </div>

                <div className="grid w-full grid-cols-2 gap-3 text-right sm:flex sm:w-auto sm:gap-5">
                  <div className="rounded-xl bg-slate-50 px-4 py-2.5">
                    <span className="block text-[11px] text-slate-500">Por Cobrar</span>
                    <span className="text-lg font-bold text-slate-900">
                      {mxn(activeClient.receivable_balance)}
                    </span>
                  </div>
                  <div className="rounded-xl bg-emerald-50 px-4 py-2.5">
                    <span className="block text-[11px] text-emerald-700">Saldo a Favor</span>
                    <span className="text-lg font-bold text-emerald-700">
                      {mxn(activeClient.credit_balance)}
                    </span>
                    <span className="block text-[10px] text-emerald-600">
                      Alerta &lt; {mxn(activeClient.low_balance_threshold)}
                    </span>
                  </div>
                </div>
              </div>

              {/* 1-Click Actions for this Client */}
              <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-900/15 pt-4">
                <button
                  onClick={() => onOpenNewService(activeClient.id)}
                  className="erp-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
                >
                  <Plus className="h-3.5 w-3.5" /> Nuevo Servicio
                </button>
                <button
                  onClick={() => setModal('topup')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <ArrowUpCircle className="h-3.5 w-3.5" /> Recargar Saldo a Favor
                </button>
                <button
                  onClick={() => setModal('payment')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <CreditCard className="h-3.5 w-3.5" /> Registrar Pago
                </button>
                <button
                  onClick={() => setModal('credit_note')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Nota de Crédito
                </button>
                <button
                  onClick={() => onOpenNewInvoice(activeClient.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <FileCheck2 className="h-3.5 w-3.5 text-indigo-600" /> Facturar SAT
                </button>
                <button
                  onClick={() => {
                    setThresholdInput(String(activeClient.low_balance_threshold));
                    setModal('threshold');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" /> Límite Alerta
                </button>
                {activeClient.credit_blocked && (
                  <button
                    onClick={async () => {
                      await api.updateClient(activeClient.id, {
                        credit_blocked: false,
                        credit_block_reason: null,
                      });
                      onRefresh();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    Desbloquear Crédito
                  </button>
                )}
              </div>
            </div>

            {/* Sub-tabs inside Client 360 */}
            <div className="rounded-2xl border border-slate-200 bg-white">
              <div className="no-scrollbar flex gap-1 overflow-x-auto border-b border-slate-100 px-4 pt-3">
                {[
                  { id: 'services', label: `Servicios (${clientServices.length})` },
                  { id: 'invoices', label: `Facturas CFDI (${clientInvoices.length})` },
                  { id: 'ledger', label: `Libro Mayor (${ledger.length})` },
                ].map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setSubTab(t.id as 'services' | 'invoices' | 'ledger')}
                    className={`shrink-0 border-b-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap transition ${
                      subTab === t.id
                        ? 'border-slate-900 text-slate-900'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto p-4">
                {subTab === 'services' && (
                  <table className="w-full text-left text-xs">
                    <thead className="text-[11px] uppercase text-slate-400">
                      <tr>
                        <th className="py-2">Folio</th>
                        <th className="py-2">Servicio</th>
                        <th className="py-2 text-right">Total</th>
                        <th className="py-2 text-right">Favor Aplicado</th>
                        <th className="py-2 text-right">Pendiente</th>
                        <th className="py-2 text-right">Estado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {clientServices.map((s) => (
                        <tr key={s.id}>
                          <td className="py-2.5 font-mono font-semibold">{s.folio}</td>
                          <td className="py-2.5">{s.service_type}</td>
                          <td className="py-2.5 text-right">{mxn(s.total_amount)}</td>
                          <td className="py-2.5 text-right text-emerald-700">
                            {s.credit_applied > 0 ? mxn(s.credit_applied) : '—'}
                          </td>
                          <td className="py-2.5 text-right font-semibold">{mxn(s.balance_due)}</td>
                          <td className="py-2.5 text-right">{s.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {subTab === 'invoices' && (
                  <table className="w-full text-left text-xs">
                    <thead className="text-[11px] uppercase text-slate-400">
                      <tr>
                        <th className="py-2">Folio</th>
                        <th className="py-2">UUID SAT</th>
                        <th className="py-2 text-right">Total</th>
                        <th className="py-2">Estado</th>
                        <th className="py-2 text-right">XML</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {clientInvoices.map((inv) => (
                        <tr key={inv.id}>
                          <td className="py-2.5 font-mono font-semibold">
                            {inv.serie}-{inv.folio}
                          </td>
                          <td className="py-2.5 font-mono text-[11px] text-slate-500">
                            {inv.uuid_sat.slice(0, 20)}...
                          </td>
                          <td className="py-2.5 text-right font-semibold">{mxn(inv.total)}</td>
                          <td className="py-2.5">{inv.status}</td>
                          <td className="py-2.5 text-right">
                            <a
                              href={`/api/invoices/${inv.id}/xml`}
                              className="font-semibold text-indigo-600 hover:underline"
                            >
                              Descargar XML
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {subTab === 'ledger' && (
                  <table className="w-full text-left text-xs">
                    <thead className="text-[11px] uppercase text-slate-400">
                      <tr>
                        <th className="py-2">Fecha</th>
                        <th className="py-2">Ref</th>
                        <th className="py-2">Descripción</th>
                        <th className="py-2 text-right">Cargo</th>
                        <th className="py-2 text-right">Abono</th>
                        <th className="py-2 text-right">Por Cobrar</th>
                        <th className="py-2 text-right">Favor</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {ledger.map((e) => (
                        <tr key={e.id}>
                          <td className="py-2 text-slate-500">
                            {new Date(e.created_at).toLocaleDateString('es-MX')}
                          </td>
                          <td className="py-2 font-mono">{e.reference}</td>
                          <td className="py-2">{e.description}</td>
                          <td className="py-2 text-right text-rose-600">
                            {e.debit > 0 ? mxn(e.debit) : '—'}
                          </td>
                          <td className="py-2 text-right text-emerald-700">
                            {e.credit > 0 ? mxn(e.credit) : '—'}
                          </td>
                          <td className="py-2 text-right font-semibold">{mxn(e.running_receivable)}</td>
                          <td className="py-2 text-right font-semibold text-emerald-700">
                            {mxn(e.running_credit_balance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modals */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                {modal === 'new_client' && 'Nuevo Cliente'}
                {modal === 'topup' && 'Recargar Saldo a Favor'}
                {modal === 'payment' && 'Registrar Pago'}
                {modal === 'credit_note' && 'Aplicar Nota de Crédito'}
                {modal === 'threshold' && 'Configurar Límite de Alerta'}
              </h3>
              <button onClick={() => setModal(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </div>
            {error && <div className="mb-3 rounded-lg bg-rose-50 p-2 text-xs text-rose-700">{error}</div>}
            <form onSubmit={handleAction} className="space-y-3 text-sm">
              {modal === 'new_client' ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    required
                    placeholder="Código (CLI-006)"
                    value={newClient.code}
                    onChange={(e) => setNewClient({ ...newClient, code: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2"
                  />
                  <input
                    required
                    placeholder="RFC"
                    value={newClient.rfc}
                    onChange={(e) => setNewClient({ ...newClient, rfc: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2"
                  />
                  <input
                    required
                    placeholder="Razón Social"
                    value={newClient.business_name}
                    onChange={(e) => setNewClient({ ...newClient, business_name: e.target.value })}
                    className="col-span-2 rounded-xl border border-slate-200 px-3 py-2"
                  />
                  <input
                    required
                    placeholder="Nombre Comercial"
                    value={newClient.commercial_name}
                    onChange={(e) => setNewClient({ ...newClient, commercial_name: e.target.value })}
                    className="col-span-2 rounded-xl border border-slate-200 px-3 py-2"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Correo"
                    value={newClient.email}
                    onChange={(e) => setNewClient({ ...newClient, email: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2"
                  />
                  <input
                    required
                    placeholder="WhatsApp (+52...)"
                    value={newClient.whatsapp_phone}
                    onChange={(e) => setNewClient({ ...newClient, whatsapp_phone: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Saldo favor inicial"
                    value={newClient.initial_credit_balance}
                    onChange={(e) => setNewClient({ ...newClient, initial_credit_balance: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2"
                  />
                  <input
                    required
                    type="number"
                    placeholder="Límite alerta favor"
                    value={newClient.low_balance_threshold}
                    onChange={(e) => setNewClient({ ...newClient, low_balance_threshold: e.target.value })}
                    className="rounded-xl border border-slate-200 px-3 py-2"
                  />
                </div>
              ) : modal === 'threshold' ? (
                <input
                  required
                  type="number"
                  step="0.01"
                  value={thresholdInput}
                  onChange={(e) => setThresholdInput(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
                />
              ) : (
                <>
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="Monto MXN"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
                  />
                  <input
                    placeholder="Referencia (SPEI / Folio)"
                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5"
                  />
                </>
              )}
              <button
                type="submit"
                className="w-full rounded-xl bg-slate-900 py-2.5 font-semibold text-white hover:bg-slate-800"
              >
                Guardar
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
