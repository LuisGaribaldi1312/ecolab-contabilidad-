import { useEffect, useState, useCallback } from 'react';
import {
  LayoutGrid,
  Users,
  FileText,
  BarChart3,
  BookOpen,
  Settings,
  Plus,
  X,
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
  GLAccount,
  JournalEntry,
  FinancialReports,
  PaymentComplementREP,
} from './api';
import { HomeWorkspace } from './components/HomeWorkspace';
import { PerformanceChartsView } from './components/PerformanceChartsView';
import { Clients360Workspace } from './components/Clients360Workspace';
import { FiscalAndCommsWorkspace } from './components/FiscalAndCommsWorkspace';
import { AccountingReportsView } from './components/AccountingReportsView';
import { SettingsView } from './components/SettingsView';
import { QuickServiceModal, QuickInvoiceModal } from './components/QuickModals';

export function App() {
  const [tab, setTab] = useState<'home' | 'charts' | 'accounting' | 'clients' | 'fiscal'>('home');
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [quickServiceClientId, setQuickServiceClientId] = useState<number | null | undefined>(undefined);
  const [quickInvoiceClientId, setQuickInvoiceClientId] = useState<number | null | undefined>(undefined);

  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<ServiceCharge[]>([]);
  const [invoices, setInvoices] = useState<InvoiceCFDI[]>([]);
  const [reps, setReps] = useState<PaymentComplementREP[]>([]);
  const [alerts, setAlerts] = useState<AlertEvent[]>([]);
  const [notifications, setNotifications] = useState<NotificationLog[]>([]);
  const [integrations, setIntegrations] = useState<IntegrationConfig[]>([]);
  const [accounts, setAccounts] = useState<GLAccount[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [reports, setReports] = useState<FinancialReports | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [d, c, s, i, r, a, n, cfg, acc, j, repData] = await Promise.all([
        api.getDashboard(),
        api.getClients(),
        api.getServices(),
        api.getInvoices(),
        api.getREPs(),
        api.getAlerts(),
        api.getNotifications(),
        api.getIntegrations(),
        api.getGLAccounts(),
        api.getJournalEntries(),
        api.getFinancialReports(),
      ]);
      setDashboard(d);
      setClients(c);
      setServices(s);
      setInvoices(i);
      setReps(r);
      setAlerts(a);
      setNotifications(n);
      setIntegrations(cfg);
      setAccounts(acc);
      setJournal(j);
      setReports(repData);
    } catch (err) {
      console.error('Error cargando datos:', err);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openAlertsCount = alerts.filter((a) => a.status !== 'resolved').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Unbranded Clean Responsive Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="flex w-full flex-wrap items-center justify-between gap-3 px-3 py-2.5 sm:px-5 lg:flex-nowrap lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
              <LayoutGrid className="h-4 w-4" />
            </div>
            <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
              Gestión Contable &amp; SAT
            </span>
          </div>

          <div className="flex items-center gap-2 lg:order-3">
            <button
              onClick={() => setQuickServiceClientId(null)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Nuevo Servicio</span>
              <span className="sm:hidden">Servicio</span>
            </button>
            <button
              onClick={() => setShowSettings(true)}
              title="Configuración de conectores (SAT, WhatsApp, Email)"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            >
              <Settings className="h-4 w-4" />
            </button>
          </div>

          <nav className="no-scrollbar order-3 flex w-full items-center gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 lg:order-2 lg:w-auto">
            <button
              onClick={() => setTab('home')}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'home' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Inicio
              {openAlertsCount > 0 && (
                <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">
                  {openAlertsCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setTab('charts')}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'charts' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" /> Rendimientos
            </button>
            <button
              onClick={() => setTab('accounting')}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'accounting' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" /> Contabilidad FI
            </button>
            <button
              onClick={() => setTab('clients')}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'clients' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="h-3.5 w-3.5" /> Clientes (360°)
            </button>
            <button
              onClick={() => setTab('fiscal')}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                tab === 'fiscal' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="h-3.5 w-3.5" /> Facturación SAT &amp; Envíos
            </button>
          </nav>
        </div>
      </header>

      <main className="w-full px-3 py-4 sm:px-5 sm:py-6 lg:px-8">
        {tab === 'home' && (
          <HomeWorkspace
            dashboard={dashboard}
            alerts={alerts}
            onOpenNewService={() => setQuickServiceClientId(null)}
            onOpenNewInvoice={() => setQuickInvoiceClientId(null)}
            onSelectClient={(id) => {
              setSelectedClientId(id);
              setTab('clients');
            }}
            onRefresh={loadAll}
          />
        )}

        {tab === 'charts' && <PerformanceChartsView data={dashboard} />}

        {tab === 'accounting' && (
          <AccountingReportsView
            reports={reports}
            accounts={accounts}
            journal={journal}
            onRefresh={loadAll}
          />
        )}

        {tab === 'clients' && (
          <Clients360Workspace
            clients={clients}
            services={services}
            invoices={invoices}
            selectedClientId={selectedClientId}
            onSelectClientId={setSelectedClientId}
            onOpenNewService={(id) => setQuickServiceClientId(id)}
            onOpenNewInvoice={(id) => setQuickInvoiceClientId(id)}
            onRefresh={loadAll}
          />
        )}

        {tab === 'fiscal' && (
          <FiscalAndCommsWorkspace
            clients={clients}
            invoices={invoices}
            reps={reps}
            notifications={notifications}
            onOpenNewInvoice={() => setQuickInvoiceClientId(null)}
            onRefresh={loadAll}
          />
        )}
      </main>

      {quickServiceClientId !== undefined && (
        <QuickServiceModal
          clients={clients}
          defaultClientId={quickServiceClientId ?? undefined}
          onClose={() => setQuickServiceClientId(undefined)}
          onSuccess={loadAll}
        />
      )}

      {quickInvoiceClientId !== undefined && (
        <QuickInvoiceModal
          clients={clients}
          services={services}
          defaultClientId={quickInvoiceClientId ?? undefined}
          onClose={() => setQuickInvoiceClientId(undefined)}
          onSuccess={loadAll}
        />
      )}

      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4">
          <div className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl bg-slate-50 p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-500">AJUSTES DEL SISTEMA</span>
              <button
                onClick={() => setShowSettings(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <SettingsView integrations={integrations} onRefresh={loadAll} />
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
