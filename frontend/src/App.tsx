import { useEffect, useState, useCallback } from 'react';
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  FileCheck2,
  BellRing,
  Settings,
  Shield,
} from 'lucide-react';
import {
  api,
  DashboardData,
  Client,
  ServiceCharge,
  InvoiceCFDI,
  AlertEvent,
  NotificationLog,
  IntegrationConfig,
} from './api';
import { DashboardView } from './components/DashboardView';
import { ClientsView } from './components/ClientsView';
import { ServicesView } from './components/ServicesView';
import { InvoicesView } from './components/InvoicesView';
import { AlertsView } from './components/AlertsView';
import { SettingsView } from './components/SettingsView';

const NAV = [
  { id: 'dashboard', label: 'Dashboard Contable', icon: LayoutDashboard },
  { id: 'clients', label: 'Clientes y Saldos', icon: Users },
  { id: 'services', label: 'Servicios y Descuentos', icon: ClipboardList },
  { id: 'invoices', label: 'Facturación SAT (CFDI)', icon: FileCheck2 },
  { id: 'alerts', label: 'Alarmas & Semanal', icon: BellRing },
  { id: 'settings', label: 'Conectores (SAT/WA)', icon: Settings },
];

export function App() {
  const [tab, setTab] = useState('dashboard');
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<ServiceCharge[]>([]);
  const [invoices, setInvoices] = useState<InvoiceCFDI[]>([]);
  const [alerts, setAlerts] = useState<AlertEvent[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationConfig[]>([]);

  const loadAll = useCallback(async () => {
    try {
      const [d, c, s, i, a, n, cfg] = await Promise.all([
        api.getDashboard(),
        api.getClients(),
        api.getServices(),
        api.getInvoices(),
        api.getAlerts(),
        api.getNotifications(),
        api.getIntegrations(),
      ]);
      setDashboard(d);
      setClients(c);
      setServices(s);
      setInvoices(i);
      setAlerts(a);
      setNotifications(n);
      setIntegrations(cfg);
    } catch (err) {
      console.error('Error cargando datos:', err);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const activeAlertsCount = alerts.filter((a) => a.status !== 'resolved').length;

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar */}
      <aside className="flex w-64 flex-col border-r border-slate-200 bg-slate-900 text-slate-100">
        <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 font-bold text-white">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">ECOLAB</h1>
            <p className="text-[11px] text-slate-400">Contabilidad &amp; SAT México</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.id === 'alerts' && activeAlertsCount > 0 && (
                  <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[11px] font-bold text-white">
                    {activeAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 text-[11px] text-slate-400">
          <p className="font-semibold text-slate-300">Fase 1: Contabilidad &amp; SAT</p>
          <p className="mt-0.5">Modo Sandbox activo · CFDI 4.0</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-6 lg:p-8">
        <div className="mx-auto max-w-7xl">
          {tab === 'dashboard' && <DashboardView data={dashboard} onNavigate={setTab} />}
          {tab === 'clients' && <ClientsView clients={clients} onRefresh={loadAll} />}
          {tab === 'services' && (
            <ServicesView clients={clients} services={services} onRefresh={loadAll} />
          )}
          {tab === 'invoices' && (
            <InvoicesView
              clients={clients}
              services={services}
              invoices={invoices}
              onRefresh={loadAll}
            />
          )}
          {tab === 'alerts' && (
            <AlertsView alerts={alerts} notifications={notifications} onRefresh={loadAll} />
          )}
          {tab === 'settings' && <SettingsView integrations={integrations} onRefresh={loadAll} />}
        </div>
      </main>
    </div>
  );
}

export default App;
