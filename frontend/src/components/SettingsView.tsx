import React, { useState, useEffect } from 'react';
import { Save, ShieldCheck } from 'lucide-react';
import { IntegrationConfig, api } from '../api';

interface Props {
  integrations: IntegrationConfig[];
  onRefresh: () => void;
}

export const SettingsView: React.FC<Props> = ({ integrations, onRefresh }) => {
  const [drafts, setDrafts] = useState<Record<string, IntegrationConfig>>({});
  const [savedKey, setSavedKey] = useState<string | null>(null);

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
          Configura tus credenciales reales de PAC SAT, WhatsApp Cloud API y SMTP cuando estés listo para salir de modo Sandbox.
        </p>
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
