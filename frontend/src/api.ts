export interface Client {
  id: number;
  code: string;
  business_name: string;
  commercial_name: string;
  rfc: string;
  tax_regime: string;
  cfdi_use: string;
  postal_code: string;
  email: string;
  whatsapp_phone: string;
  credit_limit: number;
  credit_days: number;
  credit_balance: number;
  low_balance_threshold: number;
  receivable_balance: number;
  credit_blocked: boolean;
  credit_block_reason: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ServiceCharge {
  id: number;
  folio: string;
  client_id: number;
  service_type: string;
  description: string;
  service_date: string;
  due_date: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  credit_applied: number;
  amount_paid: number;
  balance_due: number;
  status: string;
  invoiced: boolean;
  invoice_id: number | null;
  created_at: string;
}

export interface LedgerEntry {
  id: number;
  client_id: number;
  entry_type: string;
  reference: string;
  description: string;
  debit: number;
  credit: number;
  credit_balance_delta: number;
  running_receivable: number;
  running_credit_balance: number;
  created_at: string;
}

export interface InvoiceCFDI {
  id: number;
  serie: string;
  folio: string;
  uuid_sat: string;
  client_id: number;
  status: string;
  payment_form: string;
  payment_method: string;
  cfdi_use: string;
  currency: string;
  subtotal: number;
  tax_amount: number;
  total: number;
  pac_provider: string;
  cancel_reason: string | null;
  issued_at: string;
  cancelled_at: string | null;
}

export interface AlertEvent {
  id: number;
  client_id: number;
  alert_type: string;
  severity: string;
  title: string;
  message: string;
  amount_involved: number;
  days_overdue: number;
  status: string;
  notified_email: boolean;
  notified_whatsapp: boolean;
  created_at: string;
  resolved_at: string | null;
}

export interface NotificationLog {
  id: number;
  client_id: number;
  channel: string;
  notification_type: string;
  recipient: string;
  subject: string | null;
  body: string;
  status: string;
  provider_response: string | null;
  created_at: string;
}

export interface IntegrationConfig {
  key: string;
  category: string;
  config: Record<string, unknown>;
  is_sandbox: boolean;
  is_enabled: boolean;
  updated_at: string;
}

export interface DashboardData {
  kpis: {
    total_receivable: number;
    total_overdue: number;
    total_credit_balance: number;
    total_invoiced_mxn: number;
    invoices_count: number;
    active_alerts_count: number;
    collection_rate: number;
    notifications_sent: number;
    active_clients: number;
    total_billed_services: number;
    total_credit_applied: number;
    total_direct_paid: number;
    email_notifications: number;
    whatsapp_notifications: number;
    dso_days: number;
    dbt_days: number;
  };
  aging_chart: Array<{ bucket: string; amount: number; color: string }>;
  client_summary: Array<{
    id: number;
    code: string;
    commercial_name: string;
    rfc: string;
    receivable_balance: number;
    credit_balance: number;
    low_balance_threshold: number;
    credit_limit: number;
    below_threshold: boolean;
    total_billed: number;
    total_collected: number;
    credit_applied: number;
    credit_utilization_pct: number;
    collection_pct: number;
  }>;
}

export interface GLAccount {
  id: number;
  code: string;
  name: string;
  account_type: string;
  normal_balance: string;
  sat_grouping_code: string | null;
  is_active: boolean;
}

export interface JournalEntry {
  id: number;
  entry_number: string;
  entry_date: string;
  reference: string;
  description: string;
  source_module: string;
  created_at: string;
  lines: Array<{
    account_code: string;
    account_name: string;
    debit: number;
    credit: number;
    memo: string | null;
  }>;
}

export interface FinancialReports {
  trial_balance: {
    rows: Array<{
      code: string;
      name: string;
      account_type: string;
      sat_grouping_code: string | null;
      normal_balance: string;
      debit: number;
      credit: number;
      ending_balance: number;
    }>;
    total_debit: number;
    total_credit: number;
    is_balanced: boolean;
  };
  income_statement: {
    revenues: number;
    costs: number;
    gross_profit: number;
    operating_expenses: number;
    net_income: number;
    net_margin_pct: number;
  };
  balance_sheet: {
    assets: Array<{ code: string; name: string; ending_balance: number }>;
    liabilities: Array<{ code: string; name: string; ending_balance: number }>;
    equity: Array<{ code: string; name: string; ending_balance: number }>;
    net_income: number;
    total_assets: number;
    total_liabilities: number;
    total_equity: number;
    liabilities_plus_equity: number;
    equation_balanced: boolean;
  };
  tax_and_cashflow: {
    cash_inflows: number;
    cash_outflows: number;
    net_cash_balance: number;
    iva_trasladado_cobrado: number;
    iva_trasladado_por_cobrar: number;
    iva_acreditable: number;
    iva_neto_sat: number;
  };
}

export interface ExpenseRecord {
  id: number;
  folio: string;
  supplier_name: string;
  supplier_rfc: string | null;
  category: string;
  account_code: string;
  description: string;
  expense_date: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  payment_status: string;
  created_at: string;
}

export interface PaymentComplementREP {
  id: number;
  serie: string;
  folio: string;
  uuid_sat: string;
  invoice_id: number;
  client_id: number;
  payment_form: string;
  installment_number: number;
  previous_balance: number;
  amount_paid: number;
  remaining_balance: number;
  issued_at: string;
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || 'Error de servidor');
  }
  return res.json();
}

export const api = {
  getDashboard: () => request<DashboardData>('/api/dashboard'),
  getClients: () => request<Client[]>('/api/clients'),
  createClient: (data: Record<string, unknown>) =>
    request<Client>('/api/clients', { method: 'POST', body: JSON.stringify(data) }),
  updateClient: (id: number, data: Record<string, unknown>) =>
    request<Client>(`/api/clients/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  topUpCredit: (id: number, data: { amount: number; reference: string; description: string }) =>
    request<Client>(`/api/clients/${id}/credit-topup`, { method: 'POST', body: JSON.stringify(data) }),
  recordPayment: (id: number, data: { amount: number; reference: string; description: string }) =>
    request<Client>(`/api/clients/${id}/payments`, { method: 'POST', body: JSON.stringify(data) }),
  getClientLedger: (id: number) => request<LedgerEntry[]>(`/api/clients/${id}/ledger`),

  getServices: () => request<ServiceCharge[]>('/api/services'),
  createService: (data: Record<string, unknown>) =>
    request<ServiceCharge>('/api/services', { method: 'POST', body: JSON.stringify(data) }),

  getInvoices: () => request<InvoiceCFDI[]>('/api/invoices'),
  createInvoice: (data: Record<string, unknown>) =>
    request<InvoiceCFDI>('/api/invoices', { method: 'POST', body: JSON.stringify(data) }),
  cancelInvoice: (id: number, reason: string) =>
    request<InvoiceCFDI>(`/api/invoices/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  getAlerts: () => request<AlertEvent[]>('/api/alerts'),
  evaluateAlerts: (autoNotify = false) =>
    request<{ evaluated: number }>(`/api/alerts/evaluate?auto_notify=${autoNotify}`, { method: 'POST' }),
  notifyAlert: (id: number) => request<AlertEvent>(`/api/alerts/${id}/notify`, { method: 'POST' }),
  resolveAlert: (id: number) => request<AlertEvent>(`/api/alerts/${id}/resolve`, { method: 'POST' }),
  getNotifications: () => request<NotificationLog[]>('/api/alerts/notifications'),
  runWeeklyStatements: () =>
    request<{ clients_notified: number; messages_dispatched: number }>('/api/alerts/weekly-statements/run', {
      method: 'POST',
    }),

  getIntegrations: () => request<IntegrationConfig[]>('/api/settings/integrations'),
  updateIntegration: (key: string, data: Record<string, unknown>) =>
    request<IntegrationConfig>(`/api/settings/integrations/${key}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  getGLAccounts: () => request<GLAccount[]>('/api/accounting/accounts'),
  createGLAccount: (data: Record<string, unknown>) =>
    request<GLAccount>('/api/accounting/accounts', { method: 'POST', body: JSON.stringify(data) }),
  getJournalEntries: () => request<JournalEntry[]>('/api/accounting/journal'),
  createManualJournal: (data: Record<string, unknown>) =>
    request<JournalEntry>('/api/accounting/journal', { method: 'POST', body: JSON.stringify(data) }),
  getExpenses: () => request<ExpenseRecord[]>('/api/accounting/expenses'),
  createExpense: (data: Record<string, unknown>) =>
    request<ExpenseRecord>('/api/accounting/expenses', { method: 'POST', body: JSON.stringify(data) }),
  applyCreditNote: (clientId: number, data: { amount: number; reason: string }) =>
    request<Client>(`/api/clients/${clientId}/credit-note`, { method: 'POST', body: JSON.stringify(data) }),
  getFinancialReports: () => request<FinancialReports>('/api/accounting/reports'),
  getREPs: () => request<PaymentComplementREP[]>('/api/invoices/rep/all'),
  issueREP: (invoiceId: number, data: { amount_paid: number; payment_form: string }) =>
    request<PaymentComplementREP>(`/api/invoices/${invoiceId}/rep`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  testChannels: (data: { test_email?: string; test_whatsapp?: string }) =>
    request<{
      email: { mode: string; recipient: string; status: string; detail: Record<string, unknown> };
      whatsapp: { mode: string; recipient: string; status: string; detail: Record<string, unknown> };
    }>('/api/alerts/test-channels', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
};

export const mxn = (val: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(val);
