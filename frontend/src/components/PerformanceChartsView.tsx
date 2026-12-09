import React from 'react';
import { TrendingUp, PieChart, BarChart3, Activity, Mail, MessageCircle } from 'lucide-react';
import { DashboardData, mxn } from '../api';

interface Props {
  data: DashboardData | null;
}

export const PerformanceChartsView: React.FC<Props> = ({ data }) => {
  if (!data) {
    return <div className="py-12 text-center text-sm text-slate-400">Cargando gráficas...</div>;
  }

  const { kpis, aging_chart, client_summary } = data;

  // Donut 1: Aging distribution
  const totalAging = aging_chart.reduce((acc, a) => acc + a.amount, 0);
  const agingSegments = (() => {
    let offset = 0;
    const circumference = 2 * Math.PI * 52;
    return aging_chart.map((item) => {
      const pct = totalAging > 0 ? item.amount / totalAging : 0;
      const dash = pct * circumference;
      const seg = {
        ...item,
        pct: Math.round(pct * 100),
        dashArray: `${dash} ${circumference}`,
        dashOffset: -offset,
      };
      offset += dash;
      return seg;
    });
  })();

  // Donut 2: Revenue recovery mix
  const recoveryItems = [
    { label: 'Descuento Saldo a Favor', amount: kpis.total_credit_applied, color: '#10b981' },
    { label: 'Pagos Directos', amount: kpis.total_direct_paid, color: '#3b82f6' },
    { label: 'Por Cobrar', amount: kpis.total_receivable, color: '#f59e0b' },
  ];
  const totalRecoveryBase = recoveryItems.reduce((acc, r) => acc + r.amount, 0);
  const recoverySegments = (() => {
    let offset = 0;
    const circumference = 2 * Math.PI * 52;
    return recoveryItems.map((item) => {
      const pct = totalRecoveryBase > 0 ? item.amount / totalRecoveryBase : 0;
      const dash = pct * circumference;
      const seg = {
        ...item,
        pct: Math.round(pct * 100),
        dashArray: `${dash} ${circumference}`,
        dashOffset: -offset,
      };
      offset += dash;
      return seg;
    });
  })();

  const maxClientBilled = Math.max(...client_summary.map((c) => c.total_billed), 1);
  const totalNotifs = Math.max(kpis.email_notifications + kpis.whatsapp_notifications, 1);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Dashboard de Gráficas y Rendimientos</h2>
        <p className="text-xs text-slate-500">
          Indicadores visuales estilo SAP Fiori: DSO, DBT, antigüedad de cartera, uso de crédito y recuperación por cliente.
        </p>
      </div>

      {/* DSO & DBT SAP Fiori Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="erp-card rounded-2xl border-t-4 border-t-sky-500 p-4">
          <span className="text-xs font-medium text-slate-500">DSO (Días Promedio de Cobro)</span>
          <p className="mt-1 text-2xl font-bold text-slate-950">{kpis.dso_days} días</p>
        </div>
        <div className="erp-card rounded-2xl border-t-4 border-t-slate-950 p-4">
          <span className="text-xs font-medium text-slate-500">DBT (Días Promedio de Atraso)</span>
          <p className="mt-1 text-2xl font-bold text-rose-700">{kpis.dbt_days} días</p>
        </div>
        <div className="erp-card rounded-2xl border-t-4 border-t-blue-700 p-4">
          <span className="text-xs font-medium text-slate-500">Tasa de Cobranza</span>
          <p className="mt-1 text-2xl font-bold text-blue-800">{kpis.collection_rate}%</p>
        </div>
        <div className="erp-card rounded-2xl border-t-4 border-t-[#0a2463] p-4">
          <span className="text-xs font-medium text-slate-500">Total Servicios Facturados</span>
          <p className="mt-1 text-2xl font-bold text-slate-950">{mxn(kpis.total_billed_services)}</p>
        </div>
      </div>

      {/* Top 2 Donut Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Donut 1: Aging */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <PieChart className="h-4 w-4 text-rose-600" /> Distribución de Cartera por Antigüedad
            </h3>
            <span className="text-xs font-semibold text-slate-500">Total: {mxn(totalAging)}</span>
          </div>
          <div className="flex flex-wrap items-center justify-around gap-6">
            <div className="relative h-40 w-40">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                <circle cx="70" cy="70" r="52" fill="none" stroke="#f1f5f9" strokeWidth="18" />
                {agingSegments.map((seg) => (
                  <circle
                    key={seg.bucket}
                    cx="70"
                    cy="70"
                    r="52"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="18"
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] text-slate-400">Vencido</span>
                <span className="text-xs font-bold text-rose-700">{mxn(kpis.total_overdue)}</span>
              </div>
            </div>
            <div className="flex-1 space-y-2.5 text-xs">
              {agingSegments.map((seg) => (
                <div key={seg.bucket} className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-700">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                    {seg.bucket}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {mxn(seg.amount)} <span className="text-slate-400">({seg.pct}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Donut 2: Recovery Mix */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <TrendingUp className="h-4 w-4 text-emerald-600" /> Mix de Recuperación de Servicios
            </h3>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
              {kpis.collection_rate}% cobrado
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-around gap-6">
            <div className="relative h-40 w-40">
              <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
                <circle cx="70" cy="70" r="52" fill="none" stroke="#f1f5f9" strokeWidth="18" />
                {recoverySegments.map((seg) => (
                  <circle
                    key={seg.label}
                    cx="70"
                    cy="70"
                    r="52"
                    fill="none"
                    stroke={seg.color}
                    strokeWidth="18"
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[10px] text-slate-400">Servicios</span>
                <span className="text-xs font-bold text-slate-900">
                  {mxn(kpis.total_billed_services)}
                </span>
              </div>
            </div>
            <div className="flex-1 space-y-2.5 text-xs">
              {recoverySegments.map((seg) => (
                <div key={seg.label} className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-slate-700">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                    {seg.label}
                  </span>
                  <span className="font-semibold text-slate-900">
                    {mxn(seg.amount)} <span className="text-slate-400">({seg.pct}%)</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Bar Chart: Facturado vs Cobrado por Cliente */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <BarChart3 className="h-4 w-4 text-blue-600" /> Rendimiento: Facturado vs Cobrado por Cliente
          </h3>
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="h-2.5 w-2.5 rounded-xs bg-slate-800" /> Total Servicios
            </span>
            <span className="flex items-center gap-1.5 text-slate-600">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500" /> Cobrado / Descontado
            </span>
          </div>
        </div>
        <div className="space-y-4">
          {client_summary.map((c) => {
            const billedPct = Math.max(2, Math.round((c.total_billed / maxClientBilled) * 100));
            const collectedPct = Math.round((c.total_collected / maxClientBilled) * 100);
            return (
              <div key={c.id} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">{c.commercial_name}</span>
                  <span className="text-slate-500">
                    Servicios: <strong className="text-slate-900">{mxn(c.total_billed)}</strong> · Cobrado:{' '}
                    <strong className="text-emerald-700">{mxn(c.total_collected)}</strong> ({c.collection_pct}%)
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-slate-800"
                      style={{ width: `${c.total_billed > 0 ? billedPct : 0}%` }}
                    />
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${c.total_collected > 0 ? collectedPct : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Row: Credit Utilization + Notification Channels */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-2">
          <h3 className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
            <Activity className="h-4 w-4 text-indigo-600" /> Utilización de Límite de Crédito por Cliente
          </h3>
          <div className="space-y-3.5">
            {client_summary.map((c) => {
              const barColor =
                c.credit_utilization_pct >= 80
                  ? '#ef4444'
                  : c.credit_utilization_pct >= 50
                    ? '#f59e0b'
                    : '#3b82f6';
              return (
                <div key={c.id} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-800">{c.commercial_name}</span>
                    <span className="text-slate-500">
                      {mxn(c.receivable_balance)} / {mxn(c.credit_limit)} ({c.credit_utilization_pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(c.receivable_balance > 0 ? 3 : 0, c.credit_utilization_pct))}%`,
                        backgroundColor: barColor,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="mb-4 text-sm font-bold text-slate-900">Rendimiento de Notificaciones</h3>
          <div className="space-y-4">
            <div className="rounded-xl bg-blue-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
                <span className="flex items-center gap-1.5">
                  <Mail className="h-4 w-4 text-blue-600" /> Correo Electrónico
                </span>
                <span>{kpis.email_notifications} envíos</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-blue-100">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{ width: `${Math.round((kpis.email_notifications / totalNotifs) * 100)}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl bg-emerald-50/70 p-4">
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-900">
                <span className="flex items-center gap-1.5">
                  <MessageCircle className="h-4 w-4 text-emerald-600" /> WhatsApp
                </span>
                <span>{kpis.whatsapp_notifications} envíos</span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-emerald-100">
                <div
                  className="h-full rounded-full bg-emerald-600"
                  style={{ width: `${Math.round((kpis.whatsapp_notifications / totalNotifs) * 100)}%` }}
                />
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              Incluye alertas de saldo a favor bajo límite, vencimientos 15/30/45d y envíos semanales.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
