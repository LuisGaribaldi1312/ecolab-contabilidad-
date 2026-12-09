import React, { useState, useEffect } from 'react';
import { Save, ShieldCheck, Send } from 'lucide-react';
import { IntegrationConfig, api } from '../api';

interface Props {
  integrations: IntegrationConfig[];
  onRefresh: () => void;
}

export const SettingsView: React.FC<Props> = ({ integrations, onRefresh }) => {
  const [drafts, setDrafts] = useState<Record<string, IntegrationConfig>>({});
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [testEmail, setTestEmail] = useState('');
  const [testWhatsApp, setTestWhatsApp] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    email: { mode: string; recipient: string; status: string; detail: Record<string, unknown> };
    whatsapp: { mode: string; recipient: string; status: string; detail: Record<string, unknown> };
  } | null>(null);

  useEffect(() => {
    const map: Record<string, IntegrationConfig> = {};
    for (const item of integrations) {
      map[item.key] = JSON.parse(JSON.stringify(item));
    }
    setDrafts(map);
  }, [integrations]);

  const handleFieldChange = (key: string, field: string, value: unknown) => {
    setDrafts((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        config: { ...prev[key].config, [field]: value },
      },
    }));
  };

  const handleToggle = (key: string, prop: 'is_sandbox' | 'is_enabled', val: boolean) => {
    setDrafts((prev) => ({
      ...prev,
      [key]: { ...prev[key], [prop]: val },
    }));
  };

  const handleSave = async (key: string) => {
    const d = drafts[key];
    await api.updateIntegration(key, {
      config: d.config,
      is_sandbox: d.is_sandbox,
      is_enabled: d.is_enabled,
    });
    setSavedKey(key);
    setTimeout(() => setSavedKey(null), 2500);
    onRefresh();
  };

  const titles: Record<string, string> = {
    sat_pac: 'SAT México · Proveedor PAC y Certificados CSD (CFDI 4.0)',
    whatsapp_provider: 'WhatsApp Business Cloud API (Meta / Twilio)',
    email_provider: 'Correo Electrónico (SMTP / SendGrid / Resend)',
    weekly_schedule: 'Programación de Envío Semanal de Saldos Vigentes',
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Conectores y Credenciales (Sandbox / Producción)</h2>
        <p className="text-sm text-slate-500">
          Configura tus credenciales reales de PAC SAT, WhatsApp Cloud API y SMTP/Resend. Desmarca Sandbox para enviar mensajes reales.
        </p>
      </div>

      {/* Diagnostic Test Panel */}
      <div className="rounded-2xl border border-slate-900/20 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Prueba de Verificación (Correo y WhatsApp)</h3>
            <p className="text-xs text-slate-500">
              Verifica si tus canales están listos para enviar alarmas (15/30/45 días, saldo bajo y resumen semanal).
            </p>
          </div>
          <button
            onClick={async () => {
              setTesting(true);
              try {
                const res = await api.testChannels({
                  test_email: testEmail || undefined,
                  test_whatsapp: testWhatsApp || undefined,
                });
                setTestResult(res);
              } finally {
                setTesting(false);
              }
            }}
            disabled={testing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" /> {testing ? 'Probando...' : 'Probar Envío Ahora'}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="email"
            placeholder="Correo de prueba (ej. tu@correo.com)"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <input
            type="text"
            placeholder="WhatsApp de prueba (ej. +525512345678)"
            value={testWhatsApp}
            onChange={(e) => setTestWhatsApp(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
        </div>

        {testResult && (
          <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            {(['email', 'whatsapp'] as const).map((ch) => {
              const r = testResult[ch];
              const ok = r.status === 'sent_live' || r.status === 'sent_sandbox';
              return (
                <div
                  key={ch}
                  className={`rounded-xl border p-3 ${
                    ok ? 'border-emerald-200 bg-emerald-50/60' : 'border-rose-200 bg-rose-50/60'
                  }`}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span className="uppercase">{ch}</span>
                    <span>
                      {r.status} ({r.mode})
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">Destino: {r.recipient}</p>
                  <pre className="mt-1 overflow-x-auto text-[11px] text-slate-700">
                    {JSON.stringify(r.detail, null, 2)}
                  </pre>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {Object.values(drafts).map((item) => (
          <div key={item.key} className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <ShieldCheck className="h-4 w-4 text-blue-600" />
                  {titles[item.key] || item.key}
                </h3>
                <span className="mt-1 inline-block rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {item.is_sandbox ? 'Modo Sandbox / Simulador' : 'Modo Producción Activo'}
                </span>
              </div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={item.is_sandbox}
                  onChange={(e) => handleToggle(item.key, 'is_sandbox', e.target.checked)}
                />
                Sandbox
              </label>
            </div>

            <div className="space-y-3">
              {Object.entries(item.config).map(([field, val]) => (
                <div key={field} className="text-xs">
                  <label className="mb-1 block font-mono font-medium text-slate-600">{field}</label>
                  {typeof val === 'boolean' ? (
                    <input
                      type="checkbox"
                      checked={val}
                      onChange={(e) => handleFieldChange(item.key, field, e.target.checked)}
                    />
                  ) : (
                    <input
                      type={field.includes('token') || field.includes('key') ? 'password' : 'text'}
                      value={String(val ?? '')}
                      onChange={(e) => handleFieldChange(item.key, field, e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <span className="text-xs text-emerald-700">
                {savedKey === item.key ? '✓ Configuración guardada' : ''}
              </span>
              <button
                onClick={() => handleSave(item.key)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Save className="h-3.5 w-3.5" /> Guardar
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
