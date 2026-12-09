import React, { useState } from 'react';
import { BellRing, Send, CheckCircle, Mail, MessageCircle, RefreshCw } from 'lucide-react';
import { AlertEvent, NotificationLog, api, mxn } from '../api';

interface Props {
  alerts: AlertEvent[];
  notifications: NotificationLog[];
  onRefresh: () => void;
}

export const AlertsView: React.FC<Props> = ({ alerts, notifications, onRefresh }) => {
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const handleEvaluate = async () => {
    setBusy(true);
    try {
      const res = await api.evaluateAlerts(false);
      setBanner(`Evaluación completada: ${res.evaluated} alertas revisadas (15, 30 y 45+ días).`);
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  const handleWeekly = async () => {
    setBusy(true);
    try {
      const res = await api.runWeeklyStatements();
      setBanner(
        `Resumen semanal enviado a ${res.clients_notified} clientes (${res.messages_dispatched} mensajes por Correo y WhatsApp).`
      );
      onRefresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">
            Alarmas (15/30/45 días y Saldo Bajo) · Envíos Semanales
          </h2>
          <p className="text-sm text-slate-500">
            Gestión de cobranza vencida, alertas de saldo a favor por debajo del límite y estados de cuenta semanales.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleEvaluate}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-4 w-4" /> Evaluar Vencimientos 15/30/45d
          </button>
          <button
            onClick={handleWeekly}
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Send className="h-4 w-4" /> Enviar Saldos Semanales (Email + WA)
          </button>
        </div>
      </div>

      {banner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {banner}
        </div>
      )}

      {/* Alerts List */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <BellRing className="h-4 w-4 text-amber-600" /> Alarmas Registradas ({alerts.length})
          </h3>
        </div>
        <div className="divide-y divide-slate-100">
          {alerts.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      a.severity === 'critical'
                        ? 'bg-rose-100 text-rose-800'
                        : a.severity === 'high'
                          ? 'bg-orange-100 text-orange-800'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {a.alert_type}
                  </span>
                  <h4 className="font-semibold text-slate-900">{a.title}</h4>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                      a.status === 'resolved'
                        ? 'bg-emerald-100 text-emerald-700'
                        : a.status === 'notified'
                          ? 'bg-blue-100 text-blue-700'
                          : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {a.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{a.message}</p>
              </div>
              <div className="flex items-center gap-2">
                <span className="mr-2 font-bold text-slate-900">{mxn(a.amount_involved)}</span>
                {a.status !== 'resolved' && (
                  <>
                    <button
                      onClick={async () => {
                        await api.notifyAlert(a.id);
                        onRefresh();
                      }}
                      className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                    >
                      Notificar Email + WA
                    </button>
                    <button
                      onClick={async () => {
                        await api.resolveAlert(a.id);
                        onRefresh();
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      <CheckCircle className="h-3.5 w-3.5" /> Resolver
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Notification Logs */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h3 className="text-base font-semibold text-slate-900">
            Bitácora de Envíos (Correo Electrónico &amp; WhatsApp)
          </h3>
        </div>
        <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
          {notifications.map((n) => (
            <div key={n.id} className="px-6 py-3 text-xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {n.channel === 'email' ? (
                    <Mail className="h-3.5 w-3.5 text-blue-600" />
                  ) : (
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600" />
                  )}
                  <span className="font-semibold uppercase text-slate-700">{n.channel}</span>
                  <span className="text-slate-400">·</span>
                  <span className="font-mono text-slate-600">{n.recipient}</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px]">{n.notification_type}</span>
                </div>
                <span className="text-slate-400">
                  {n.status} · {new Date(n.created_at).toLocaleString('es-MX')}
                </span>
              </div>
              {n.subject && <p className="mt-1 font-medium text-slate-800">{n.subject}</p>}
              <p className="mt-1 whitespace-pre-line text-slate-600">{n.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
