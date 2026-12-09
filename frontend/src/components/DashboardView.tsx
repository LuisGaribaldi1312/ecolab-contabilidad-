import React from 'react';
import {
  TrendingUp,
  AlertTriangle,
  Wallet,
  FileCheck2,
  BellRing,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { DashboardData, mxn } from '../api';

interface Props {
  data: DashboardData | null;
  onNavigate: (tab: string) => void;
}

export const DashboardView: React.FC<Props> = ({ data, onNavigate }) => {
  if (!data) {
    return (
      <div className="p-8 text-center text-slate-500">Cargando métricas contables...</div>
    );
  }

  const { kpis, aging_chart, client_summary } = data;
  const maxAging = Math.max(...aging_chart.map((a) => a.amount), 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Dashboard Contable Ejecutivo</h2>
          <p className="text-sm text-slate-500">
            Control exacto de cartera, saldos a favor, antigüedad de saldos (15/30/45d) y facturación SAT CFDI 4.0
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => onNavigate('services')}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-800"
          >
            + Nuevo Servicio
          </button>
          <button
            onClick={() => onNavigate('invoices')}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Facturar SAT CFDI 4.0
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Cartera por Cobrar
            </span>
            <TrendingUp className="h-5 w-5 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{mxn(kpis.total_receivable)}</p>
          <p className="mt-1 text-xs text-slate-500">
            Tasa de recuperación: <span className="font-semibold text-emerald-600">{kpis.collection_rate}%</span>
          </p>
        </div>

        <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-rose-700">
              Saldo Vencido (15/30/45+d)
            </span>
            <AlertTriangle className="h-5 w-5 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-rose-700">{mxn(kpis.total_overdue)}</p>
          <p className="mt-1 text-xs text-rose-600">
            {kpis.active_alerts_count} alertas activas de cobranza/saldo
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Saldos a Favor en Custodia
            </span>
            <Wallet className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{mxn(kpis.total_credit_balance)}</p>
          <p className="mt-1 text-xs text-emerald-600">Descuento automático activo en servicios</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Facturado SAT (CFDI 4.0)
            </span>
            <FileCheck2 className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{mxn(kpis.total_invoiced_mxn)}</p>
          <p className="mt-1 text-xs text-slate-500">
            {kpis.invoices_count} CFDIs timbrados · {kpis.notifications_sent} avisos enviados
          </p>
        </div>
      </div>

      {/* Aging Chart + Quick Status */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Antigüedad de Saldos por Cobrar (Aging)
              </h3>
              <p className="text-xs text-slate-500">
                Segmentación automática para alarmas de 15, 30 y 45+ días vencidos
              </p>
            </div>
            <button
              onClick={() => onNavigate('alerts')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Ver alarmas →
            </button>
          </div>
          <div className="space-y-4">
            {aging_chart.map((item) => {
              const pct = Math.max(4, Math.round((item.amount / maxAging) * 100));
              return (
                <div key={item.bucket} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-slate-700">{item.bucket}</span>
                    <span className="font-semibold text-slate-900">{mxn(item.amount)}</span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${item.amount > 0 ? pct : 0}%`, backgroundColor: item.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900">Resumen Operativo</h3>
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3">
              <div className="flex items-center gap-2.5">
                <Users className="h-4 w-4 text-blue-600" />
                <span className="text-sm text-slate-700">Clientes activos</span>
              </div>
              <span className="font-bold text-slate-900">{kpis.active_clients}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3">
              <div className="flex items-center gap-2.5">
                <BellRing className="h-4 w-4 text-amber-600" />
                <span className="text-sm text-slate-700">Alertas pendientes</span>
              </div>
              <span className="font-bold text-amber-700">{kpis.active_alerts_count}</span>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 p-3">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span className="text-sm text-slate-700">Notificaciones (Email/WA)</span>
              </div>
              <span className="font-bold text-slate-900">{kpis.notifications_sent}</span>
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-500">
            Todas las operaciones utilizan precisión decimal exacta (`Numeric(14,2)`) con libro mayor auditable por cliente.
          </p>
        </div>
      </div>

      {/* Client Balances Table */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-semibold text-slate-900">
            Estado de Saldos y Límites por Cliente
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-6 py-3">Cliente</th>
                <th className="px-6 py-3">RFC</th>
                <th className="px-6 py-3 text-right">Saldo por Cobrar</th>
                <th className="px-6 py-3 text-right">Saldo a Favor</th>
                <th className="px-6 py-3 text-right">Límite Alerta Favor</th>
                <th className="px-6 py-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {client_summary.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3 font-medium text-slate-900">
                    <span className="mr-2 text-xs text-slate-400">{c.code}</span>
                    {c.commercial_name}
                  </td>
                  <td className="px-6 py-3 font-mono text-xs text-slate-600">{c.rfc}</td>
                  <td className="px-6 py-3 text-right font-semibold text-slate-900">
                    {mxn(c.receivable_balance)}
                  </td>
                  <td className="px-6 py-3 text-right font-semibold text-emerald-700">
                    {mxn(c.credit_balance)}
                  </td>
                  <td className="px-6 py-3 text-right text-slate-600">
                    {mxn(c.low_balance_threshold)}
                  </td>
                  <td className="px-6 py-3">
                    {c.below_threshold ? (
                      <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                        Saldo a favor bajo límite
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                        En rango
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
