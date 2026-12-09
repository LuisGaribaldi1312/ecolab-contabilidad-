import React, { useState } from 'react';
import {
  Plus,
  FileCheck2,
  Send,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { DashboardData, AlertEvent, api, mxn } from '../api';

interface Props {
  dashboard: DashboardData | null;
  alerts: AlertEvent[];
  onOpenNewService: () => void;
  onOpenNewInvoice: () => void;
  onSelectClient: (clientId: number) => void;
  onRefresh: () => void;
}

export const HomeWorkspace: React.FC<Props> = ({
  dashboard,
  alerts,
  onOpenNewService,
  onOpenNewInvoice,
  onSelectClient,
  onRefresh,
}) => {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!dashboard) {
    return <div className="py-12 text-center text-sm text-slate-400">Cargando resumen...</div>;
  }

  const { kpis, aging_chart, client_summary } = dashboard;
  const maxAging = Math.max(...aging_chart.map((a) => a.amount), 1);
  const openAlerts = alerts.filter((a) => a.status !== 'resolved');

  const handleWeekly = async () => {
    setBusy(true);
    try {
      const res = await api.runWeeklyStatements();
      setStatusMsg(
        `Saldos semanales enviados a ${res.clients_notified} clientes (${res.messages_dispatched} mensajes por Correo y WhatsApp).`
      );
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleEvaluate = async () => {
    setBusy(true);
    try {
      const res = await api.evaluateAlerts(false);
      setStatusMsg(`Evaluación 15/30/45 días completada (${res.evaluated} alertas revisadas).`);
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Gradient Strip - Modern Celeste / Navy / Black Accent */}
      <div className="erp-gradient-hero rounded-2xl border-2 border-slate-950 p-5 text-white shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-white">
              Sistema ERP Contable en Tiempo Real
            </h2>
            <p className="mt-0.5 text-xs text-sky-100">
              Fuente única de verdad: centraliza clientes, compensación de saldos, facturación SAT CFDI 4.0 y cobranza sin duplicidades.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <button
              onClick={onOpenNewService}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-950 bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950 shadow-xs transition hover:bg-sky-300"
            >
              <Plus className="h-4 w-4" /> Registrar Servicio
            </button>
            <button
              onClick={onOpenNewInvoice}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-950 bg-slate-950/80 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-950"
            >
              <FileCheck2 className="h-4 w-4 text-sky-400" /> Facturar SAT
            </button>
            <button
              onClick={handleWeekly}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/20 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5 text-sky-300" /> Enviar Saldos Semanales
            </button>
            <button
              onClick={handleEvaluate}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-black/25 px-3.5 py-2 text-xs font-medium text-sky-100 transition hover:bg-black/40 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Revisar 15/30/45d
            </button>
          </div>
        </div>

        {/* End-to-End ERP Flow */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/20 pt-4 text-[11px] sm:grid-cols-4">
          <div className="rounded-xl border border-black/30 bg-slate-950/45 px-3 py-2 backdrop-blur-xs">
            <span className="font-bold text-sky-300">1. Maestro de Clientes</span>
            <p className="text-sky-100/80">RFC, crédito, límites y saldos</p>
          </div>
          <div className="rounded-xl border border-black/30 bg-slate-950/45 px-3 py-2 backdrop-blur-xs">
            <span className="font-bold text-sky-300">2. Operaciones y Saldos</span>
            <p className="text-sky-100/80">Descuento automático a favor</p>
          </div>
          <div className="rounded-xl border border-black/30 bg-slate-950/45 px-3 py-2 backdrop-blur-xs">
            <span className="font-bold text-sky-300">3. Timbrado SAT CFDI 4.0</span>
            <p className="text-sky-100/80">XML fiscal y libro mayor</p>
          </div>
          <div className="rounded-xl border border-black/30 bg-slate-950/45 px-3 py-2 backdrop-blur-xs">
            <span className="font-bold text-sky-300">4. Cobranza y Analítica</span>
            <p className="text-sky-100/80">Alertas 15/30/45d y envíos</p>
          </div>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          {statusMsg}
        </div>
      )}

      {/* 4 Clean KPI Cards with Navy/Celeste/Black Top Accents */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="erp-card rounded-2xl border-t-4 border-t-sky-500 p-5">
          <span className="text-xs font-semibold text-slate-500">Por Cobrar</span>
          <p className="mt-1.5 text-2xl font-bold text-slate-950">{mxn(kpis.total_receivable)}</p>
          <span className="mt-1 block text-xs text-sky-700">
            Recuperación: {kpis.collection_rate}%
          </span>
        </div>
        <div className="erp-card rounded-2xl border-t-4 border-t-slate-950 p-5">
          <span className="text-xs font-semibold text-rose-700">Vencido (15 / 30 / 45+d)</span>
          <p className="mt-1.5 text-2xl font-bold text-rose-700">{mxn(kpis.total_overdue)}</p>
          <span className="mt-1 block text-xs text-rose-600">
            {openAlerts.length} alertas activas
          </span>
        </div>
        <div className="erp-card rounded-2xl border-t-4 border-t-blue-700 p-5">
          <span className="text-xs font-semibold text-blue-900">Saldos a Favor</span>
          <p className="mt-1.5 text-2xl font-bold text-blue-800">{mxn(kpis.total_credit_balance)}</p>
          <span className="mt-1 block text-xs text-sky-700">Descuento automático activo</span>
        </div>
        <div className="erp-card rounded-2xl border-t-4 border-t-[#0a2463] p-5">
          <span className="text-xs font-semibold text-slate-500">Facturado SAT (CFDI 4.0)</span>
          <p className="mt-1.5 text-2xl font-bold text-slate-950">{mxn(kpis.total_invoiced_mxn)}</p>
          <span className="mt-1 block text-xs text-slate-500">
            {kpis.invoices_count} timbradas · {kpis.notifications_sent} avisos
          </span>
        </div>
      </div>

      {/* Main 2-column grid: Actionable Alerts + Aging */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Actionable Alerts */}
        <div className="rounded-2xl border border-slate-200 bg-white lg:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <AlertCircle className="h-4 w-4 text-amber-500" />
              Pendientes de Atención ({openAlerts.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {openAlerts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Sin alertas pendientes por atender.
              </div>
            ) : (
              openAlerts.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          a.severity === 'critical'
                            ? 'bg-rose-100 text-rose-800'
                            : a.severity === 'high'
                              ? 'bg-orange-100 text-orange-800'
                              : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {a.alert_type}
                      </span>
                      <span className="text-xs font-semibold text-slate-900">{a.title}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">{a.message}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={async () => {
                        await api.notifyAlert(a.id);
                        onRefresh();
                      }}
                      className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      Avisar Email + WA
                    </button>
                    <button
                      onClick={async () => {
                        await api.resolveAlert(a.id);
                        onRefresh();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      <CheckCircle2 className="h-3 w-3" /> Resolver
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Aging & Quick Client Access */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="mb-4 text-sm font-semibold text-slate-900">Antigüedad de Saldos</h3>
            <div className="space-y-3">
              {aging_chart.map((item) => {
                const pct = Math.max(4, Math.round((item.amount / maxAging) * 100));
                return (
                  <div key={item.bucket} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-600">{item.bucket}</span>
                      <span className="font-semibold text-slate-900">{mxn(item.amount)}</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${item.amount > 0 ? pct : 0}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Acceso Rápido a Clientes</h3>
            {client_summary.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-400">
                Sin clientes registrados aún. Crea el primero desde la pestaña Clientes (360°).
              </p>
            ) : (
              <div className="space-y-2">
                {client_summary.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => onSelectClient(c.id)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-100 px-3 py-2 text-left text-xs transition hover:border-slate-300 hover:bg-slate-50"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{c.commercial_name}</p>
                      <p className="text-[11px] text-slate-500">
                        Cobrar: {mxn(c.receivable_balance)} · Favor: {mxn(c.credit_balance)}
                      </p>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
