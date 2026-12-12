import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { DEFAULT_LOGO } from '../assets/logo';
import type { 
  Account, 
  JournalEntry, 
  JournalLine,
  Invoice, 
  ExpenseBill, 
  Contact, 
  CompanySettings,
  PartnerConfig,
  Currency,
  ProductionSource,
  Product,
  Asset,
  Quotation,
  InvoiceItem,
  ExpensePayer,
  Task,
  TaskStatus
} from '../types/accounting';
import { 
  initialAccounts, 
  initialContacts, 
  initialInvoices, 
  initialExpenses, 
  initialJournalEntries, 
  initialCompanySettings,
  initialProducts,
  initialAssets,
  initialQuotations,
  initialTasks
} from '../data/initialData';

import { 
  getSupabaseClient, 
  getSupabaseConfig 
} from '../lib/supabaseClient';

export interface CurrencyMetrics {
  revenue: number;
  expenses: number;
  netProfit: number;
  receivables: number;
  payables: number;
  invoicesCount: number;
  expensesCount: number;
}

interface AccountingContextType {
  accounts: Account[];
  journalEntries: JournalEntry[];
  invoices: Invoice[];
  expenses: ExpenseBill[];
  contacts: Contact[];
  products: Product[];
  assets: Asset[];
  quotations: Quotation[];
  tasks: Task[];
  companySettings: CompanySettings;
  globalExchangeRate: number;
  setGlobalExchangeRate: (rate: number) => void;
  
  // Cloud Sync
  cloudSyncStatus: 'disconnected' | 'connecting' | 'connected' | 'syncing' | 'error';
  cloudSyncMessage: string;
  isCloudEnabled: boolean;
  cloudUserEmail: string | null;
  signInWithCloudEmail: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signOutCloud: () => Promise<void>;
  refreshFromCloud: () => Promise<void>;
  pushAllToCloud: () => Promise<boolean>;

  // Actions
  addAccount: (account: Omit<Account, 'id'> & { id?: string }) => Account;
  deleteAccount: (id: string) => boolean;
  addJournalEntry: (entry: Omit<JournalEntry, 'id' | 'createdAt'>) => { success: boolean; error?: string };
  reverseJournalEntry: (id: string, reason?: string) => { success: boolean; error?: string };
  resolveFundingAccount: (params: {
    payer: ExpensePayer;
    debitAccount: Account;
    paymentMethod?: 'cash' | 'bank' | 'sham_cash' | 'credit';
    isPaid?: boolean;
  }) => { account: Account; partnerId?: 'amjad' | 'nour' };
  addInvoice: (invoice: Omit<Invoice, 'id' | 'createdAt'>) => void;
  updateInvoice: (invoice: Invoice) => void;
  markInvoicePaid: (id: string, accountId?: string, amount?: number, paymentDate?: string) => void;
  deleteInvoice: (id: string) => void;
  addExpense: (expense: Omit<ExpenseBill, 'id' | 'createdAt'>) => void;
  updateExpense: (expense: ExpenseBill) => void;
  deleteExpense: (id: string) => void;
  updateJournalEntry: (entry: JournalEntry) => { success: boolean; error?: string };
  deleteJournalEntry: (id: string, reason?: string) => void;
  addContact: (contact: Omit<Contact, 'id' | 'createdAt'>) => void;
  updateContact: (contact: Contact) => void;
  deleteContact: (id: string) => void;
  addProduct: (product: Omit<Product, 'id' | 'createdAt'>) => void;
  addBatchProducts: (products: Omit<Product, 'id' | 'createdAt'>[]) => void;
  updateProduct: (product: Product) => void;
  updateProductPayer: (productId: string, paidBy: ExpensePayer) => void;
  deleteProduct: (id: string) => { success: boolean; error?: string };
  adjustProductStock: (productId: string, deltaQuantity: number, reason?: string, postEntry?: boolean) => void;
  addAsset: (asset: Omit<Asset, 'id' | 'createdAt'>) => void;
  updateAsset: (asset: Asset) => void;
  deleteAsset: (id: string) => { success: boolean; error?: string };
  runMonthlyDepreciation: (monthStr?: string) => { count: number; message: string };
  depositPartnerCapital: (params: { partnerId: 'amjad' | 'nour'; amount: number; currency: Currency; depositAccountId: string; date: string; notes?: string }) => { success: boolean; error?: string };
  repayPartnerDebt: (params: { partnerId: 'amjad' | 'nour'; amount: number; currency: Currency; fundingAccountId: string; date: string; notes?: string }) => { success: boolean; error?: string };
  recordPartnerDrawing: (params: { partnerId: 'amjad' | 'nour'; amount: number; currency: Currency; fundingAccountId: string; date: string; notes?: string }) => { success: boolean; error?: string };
  recordPartnerPersonalUse: (params: {
    partnerId: 'amjad' | 'nour';
    itemType: 'product' | 'print';
    productId?: string;
    quantity: number;
    amount: number;
    currency: Currency;
    productionSource?: ProductionSource;
    date: string;
    notes?: string;
  }) => { success: boolean; error?: string };
  convertPartnerDebtToCapital: (params: { partnerId: 'amjad' | 'nour'; amount: number; currency: Currency; date: string; notes?: string }) => { success: boolean; error?: string };
  distributeProfits: (params: { currency: Currency; from?: string; to?: string; date: string; notes?: string }) => { success: boolean; error?: string };
  closeFiscalYear: (params: { year: string; currency: Currency; date: string }) => { success: boolean; error?: string };
  addQuotation: (quotation: Omit<Quotation, 'id' | 'createdAt'>) => Quotation;
  updateQuotation: (quotation: Quotation) => void;
  deleteQuotation: (id: string) => void;
  convertQuotationToInvoice: (quotationId: string) => Invoice | null;
  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'taskNumber'>) => void;
  updateTask: (task: Task) => void;
  deleteTask: (id: string) => void;
  clearAllTasks: () => void;
  toggleTaskStatus: (id: string, newStatus?: TaskStatus) => void;
  toggleSubTask: (taskId: string, subTaskId: string) => void;
  updateCompanySettings: (settings: CompanySettings) => void;
  resetToDefaultData: () => void;
  exportDataJSON: () => string;
  importDataJSON: (jsonStr: string) => boolean;
  getAccountBalance: (
    accountId: string,
    opts: { currency: Currency; from?: string; to?: string; includeChildren?: boolean; excludeClosing?: boolean }
  ) => number;
  getContactBalance: (contactId: string, currency?: Currency) => number;

  // Financial Computations
  metrics: {
    totalRevenue: number;
    totalExpenses: number;
    netProfit: number;
    cashAndBank: number;
    accountsReceivable: number;
    accountsPayable: number;
    totalAssets: number;
    totalLiabilities: number;
    totalEquity: number;
  };
  metricsByCurrency: {
    USD: CurrencyMetrics;
    SYP: CurrencyMetrics;
  };
}

const AccountingContext = createContext<AccountingContextType | undefined>(undefined);

const STORAGE_KEY = 'abc_accounting_erp_data_v6';

export const AccountingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [accounts, setAccounts] = useState<Account[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_accounts`);
    if (!saved) return initialAccounts;
    try {
      const parsed: Account[] = JSON.parse(saved);
      const sysByCode = new Map(initialAccounts.map(a => [a.code, a]));
      let changed = false;
      const updatedExisting = parsed.map(acc => {
        const sys = sysByCode.get(acc.code);
        if (sys && (acc.partnerId !== sys.partnerId || acc.hiddenInUI !== sys.hiddenInUI || acc.isSystem !== sys.isSystem || acc.parentId !== sys.parentId)) {
          changed = true;
          return {
            ...acc,
            partnerId: sys.partnerId,
            hiddenInUI: sys.hiddenInUI,
            isSystem: sys.isSystem ?? acc.isSystem,
            parentId: sys.parentId ?? acc.parentId,
          };
        }
        return acc;
      });
      const existingCodes = new Set(updatedExisting.map(a => a.code));
      const missing = initialAccounts.filter(a => !existingCodes.has(a.code));
      if (missing.length > 0 || changed) {
        const merged = [...updatedExisting, ...missing].sort((a, b) => a.code.localeCompare(b.code));
        localStorage.setItem(`${STORAGE_KEY}_accounts`, JSON.stringify(merged));
        return merged;
      }
      return updatedExisting;
    } catch {
      return initialAccounts;
    }
  });

  const [journalEntries, setJournalEntries] = useState<JournalEntry[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_journal`);
    return saved ? JSON.parse(saved) : initialJournalEntries;
  });

  const [invoices, setInvoices] = useState<Invoice[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_invoices`);
    if (!saved) return initialInvoices;
    try {
      const parsed: Invoice[] = JSON.parse(saved);
      let changed = false;
      const migrated = parsed.map(inv => {
        if (inv.assetId === 'ast_xp600_01') {
          changed = true;
          return { ...inv, assetId: 'ast_dtf_01', productionSource: inv.productionSource || 'dtf' };
        }
        return inv;
      });
      if (changed) localStorage.setItem(`${STORAGE_KEY}_invoices`, JSON.stringify(migrated));
      return migrated;
    } catch {
      return initialInvoices;
    }
  });

  const [expenses, setExpenses] = useState<ExpenseBill[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_expenses`);
    if (!saved) return initialExpenses;
    try {
      const parsed: ExpenseBill[] = JSON.parse(saved);
      const cleanedExpenses = parsed.filter(e => e.id !== 'exp_raslan_01' && e.id !== 'exp_raslan_02');
      const initialMap = new Map(initialExpenses.map(e => [e.id, e]));
      const updated = cleanedExpenses.map(exp => {
        const init = initialMap.get(exp.id);
        if (init && (exp.accountId === 'acc_5600' || exp.accountId === 'acc_5400' || !exp.accountId) && init.accountId !== exp.accountId) {
          return { ...exp, accountId: init.accountId };
        }
        return exp;
      });
      const existingIds = new Set(updated.map(e => e.id));
      const missing = initialExpenses.filter(e => !existingIds.has(e.id));
      const finalExpenses = missing.length > 0 ? [...updated, ...missing] : updated;
      localStorage.setItem(`${STORAGE_KEY}_expenses`, JSON.stringify(finalExpenses));
      return finalExpenses;
    } catch {
      return initialExpenses;
    }
  });

  const [contacts, setContacts] = useState<Contact[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_contacts`);
    if (!saved) return initialContacts;
    try {
      const parsed: Contact[] = JSON.parse(saved);
      const existingIds = new Set(parsed.map(c => c.id));
      const missing = initialContacts.filter(c => !existingIds.has(c.id));
      const finalContacts = missing.length > 0 ? [...parsed, ...missing] : parsed;
      localStorage.setItem(`${STORAGE_KEY}_contacts`, JSON.stringify(finalContacts));
      return finalContacts;
    } catch {
      return initialContacts;
    }
  });

  const [products, setProducts] = useState<Product[]>(() => {
    const oldIds = new Set(['prd_001', 'prd_002', 'prd_003', 'prd_004', 'prd_005']);
    const saved = localStorage.getItem(`${STORAGE_KEY}_products`);
    if (!saved) return initialProducts.filter(p => !oldIds.has(p.id));
    try {
      const parsed: Product[] = JSON.parse(saved);
      const cleaned = parsed.filter(p => !oldIds.has(p.id));
      const initialMap = new Map(initialProducts.map(p => [p.id, p]));
      const updatedExisting = cleaned.map(p => {
        const init = initialMap.get(p.id);
        if (init && !p.paidBy && init.paidBy) {
          return { ...p, paidBy: init.paidBy };
        }
        return p;
      });
      const existingIds = new Set(updatedExisting.map(p => p.id));
      const missing = initialProducts.filter(p => !oldIds.has(p.id) && !existingIds.has(p.id));
      const finalProducts = missing.length > 0 ? [...updatedExisting, ...missing] : updatedExisting;
      localStorage.setItem(`${STORAGE_KEY}_products`, JSON.stringify(finalProducts));
      return finalProducts;
    } catch {
      return initialProducts.filter(p => !oldIds.has(p.id));
    }
  });

  const [assets, setAssets] = useState<Asset[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_assets`);
    if (!saved) return initialAssets;
    try {
      const parsed: Asset[] = JSON.parse(saved);
      const existingIds = new Set(parsed.map(a => a.id));
      const missing = initialAssets.filter(a => !existingIds.has(a.id));
      const updatedExisting = parsed.map(p => {
        const init = initialAssets.find(i => i.id === p.id);
        let next = p;
        if (init && (init.purchasePrice !== p.purchasePrice || init.category !== p.category || init.supplier !== p.supplier)) {
          next = {
            ...next,
            purchasePrice: init.purchasePrice,
            category: init.category,
            supplier: init.supplier,
            description: init.description,
            notes: init.notes,
          };
        }
        if ((next.id === 'ast_xp600_01' || next.code === 'AST-PRT-XP600') && next.productionSourceKey === 'dtf') {
          next = { ...next, productionSourceKey: 'general', status: 'standby' };
        }
        return next;
      });
      const merged = [...updatedExisting, ...missing];
      if (missing.length > 0 || JSON.stringify(merged) !== saved) {
        localStorage.setItem(`${STORAGE_KEY}_assets`, JSON.stringify(merged));
      }
      return merged;
    } catch {
      return initialAssets;
    }
  });

  const [quotations, setQuotations] = useState<Quotation[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_quotations`);
    if (!saved) return initialQuotations;
    try {
      return JSON.parse(saved);
    } catch {
      return initialQuotations;
    }
  });

  const [tasks, setTasks] = useState<Task[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_tasks`);
    if (!saved) {
      localStorage.setItem(`${STORAGE_KEY}_tasks`, JSON.stringify(initialTasks));
      return initialTasks;
    }
    try {
      const parsed: Task[] = JSON.parse(saved);
      if (parsed.length === 0) {
        localStorage.setItem(`${STORAGE_KEY}_tasks`, JSON.stringify(initialTasks));
        return initialTasks;
      }
      // If user had existing tasks, ensure all standard workshop tasks exist as well
      const existingIds = new Set(parsed.map(t => t.id));
      const missing = initialTasks.filter(t => !existingIds.has(t.id));
      if (missing.length > 0) {
        const merged = [...parsed, ...missing];
        localStorage.setItem(`${STORAGE_KEY}_tasks`, JSON.stringify(merged));
        return merged;
      }
      return parsed;
    } catch {
      return initialTasks;
    }
  });

  const sanitizeCompanySettings = (settings: any): CompanySettings => {
    if (!settings) return initialCompanySettings;
    const sanitized = { ...settings };

    // Company Name & Tagline
    if (
      !sanitized.companyName ||
      sanitized.companyName.includes('للخدمات والتجارة') || 
      sanitized.companyName === 'مطبعة وإعلانات ABC'
    ) {
      sanitized.companyName = 'ABC للطباعة والإعلان';
    }

    if (
      !sanitized.tagline || 
      sanitized.tagline.includes('الأعمال الذكية') ||
      sanitized.tagline.includes('رقمية')
    ) {
      sanitized.tagline = 'خدمات الطباعة والإعلان والدعاية والتنفيذ';
    }

    // Clear legacy dummy Saudi tax / CR numbers
    if (sanitized.taxNumber === '300123456700003') {
      sanitized.taxNumber = '';
    }
    if (sanitized.commercialRecord === '1010456789') {
      sanitized.commercialRecord = '';
    }

    // Fix legacy address (e.g. Riyadh or Bab Al-Hawa) to official Homs address
    if (
      !sanitized.address || 
      sanitized.address.includes('الرياض') || 
      sanitized.address.includes('السعودية') || 
      sanitized.address.includes('الملك فهد') ||
      sanitized.address.includes('باب الهوى') ||
      sanitized.address.includes('سرمدا') ||
      sanitized.address.includes('المدينة الصناعية')
    ) {
      sanitized.address = 'حمص - جورة الشياح - خلف مقهى الروضة';
    }

    // Fix legacy phone number to official ABC phone number
    if (
      !sanitized.phone || 
      sanitized.phone.includes('966') || 
      sanitized.phone.includes('123 4567') || 
      sanitized.phone.includes('959 500 533') ||
      sanitized.phone === '+963 959 500 533'
    ) {
      sanitized.phone = '+963995688838';
    }

    // Fix company email to official address
    if (
      !sanitized.email || 
      sanitized.email === 'info@abc-company.com' ||
      sanitized.email === 'info@abc-print.com' ||
      sanitized.email.includes('abc-company')
    ) {
      sanitized.email = 'info@abc-prints.com';
    }

    if (!sanitized.logoUrl || sanitized.logoUrl === '/abc_logo.jpg' || sanitized.logoUrl.startsWith('/')) {
      sanitized.logoUrl = DEFAULT_LOGO;
    }

    if (!Array.isArray(sanitized.partners) || sanitized.partners.length === 0) {
      sanitized.partners = initialCompanySettings.partners;
    }

    return sanitized as CompanySettings;
  };

  const [companySettings, setCompanySettings] = useState<CompanySettings>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_settings`);
      const parsed = saved ? sanitizeCompanySettings(JSON.parse(saved)) : initialCompanySettings;
      if (saved && JSON.stringify(parsed) !== saved) {
        localStorage.setItem(`${STORAGE_KEY}_settings`, JSON.stringify(parsed));
      }
      return parsed;
    } catch {
      return initialCompanySettings;
    }
  });

  // Save changes to localStorage
  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_accounts`, JSON.stringify(accounts));
  }, [accounts]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_journal`, JSON.stringify(journalEntries));
  }, [journalEntries]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_invoices`, JSON.stringify(invoices));
  }, [invoices]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_expenses`, JSON.stringify(expenses));
  }, [expenses]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_contacts`, JSON.stringify(contacts));
  }, [contacts]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_products`, JSON.stringify(products));
    syncProductsToCloud(products);
  }, [products]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_assets`, JSON.stringify(assets));
    syncAssetsToCloud(assets);
  }, [assets]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_quotations`, JSON.stringify(quotations));
    syncQuotationsToCloud(quotations);
  }, [quotations]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_tasks`, JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_settings`, JSON.stringify(companySettings));
  }, [companySettings]);

  // Cloud Sync State
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'syncing' | 'error'>('disconnected');
  const [cloudSyncMessage, setCloudSyncMessage] = useState<string>('');

  // Global Exchange Rate (applies only to new entries created after updating)
  const [globalExchangeRate, setGlobalExchangeRateState] = useState<number>(() => {
    const saved = parseFloat(localStorage.getItem('last_dollar_rate') || '14800');
    return !isNaN(saved) && saved > 0 ? saved : 14800;
  });

  const setGlobalExchangeRate = (rate: number) => {
    if (!isNaN(rate) && rate > 0) {
      setGlobalExchangeRateState(rate);
      localStorage.setItem('last_dollar_rate', String(rate));
    }
  };
  const [isCloudEnabled, setIsCloudEnabled] = useState<boolean>(() => getSupabaseConfig().isConfigured);
  const [cloudUserEmail, setCloudUserEmail] = useState<string | null>(null);

  const signInWithCloudEmail = async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
    const client = getSupabaseClient();
    if (!client) return { success: false, error: 'السحابة غير مفعّلة في الإعدادات' };
    try {
      const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        return { success: false, error: error.message };
      }
      setCloudUserEmail(data.user?.email || email.trim());
      await refreshFromCloud();
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err?.message || 'فشل تسجيل الدخول' };
    }
  };

  const signOutCloud = async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut().catch(() => {});
    }
    setCloudUserEmail(null);
  };

  // Background Cloud Sync Helpers (Non-blocking optimistic updates)
  const syncProductsToCloud = async (productsList: Product[]) => {
    try {
      const client = getSupabaseClient();
      if (!client) return;
      await client.from('accounting_settings').upsert({
        id: 'inventory_products',
        data: productsList,
        updated_at: new Date().toISOString(),
      });
    } catch (err: any) {
      console.warn('Failed to sync products to cloud:', err);
    }
  };

  const syncAssetsToCloud = async (assetsList: Asset[]) => {
    try {
      const client = getSupabaseClient();
      if (!client) return;
      await client.from('accounting_settings').upsert({
        id: 'fixed_assets',
        data: assetsList,
        updated_at: new Date().toISOString(),
      });
    } catch (err: any) {
      console.warn('Failed to sync assets to cloud:', err);
    }
  };

  const syncQuotationsToCloud = async (quotationsList: Quotation[]) => {
    try {
      const client = getSupabaseClient();
      if (!client) return;
      await client.from('accounting_settings').upsert({
        id: 'price_quotations',
        data: quotationsList,
        updated_at: new Date().toISOString(),
      });
    } catch (err: any) {
      console.warn('Failed to sync quotations to cloud:', err);
    }
  };

  // Background Cloud Sync Helpers (Non-blocking optimistic updates)
  const syncRowToCloud = async (table: string, payload: any) => {
    try {
      const client = getSupabaseClient();
      if (!client) return;
      const { error } = await client.from(table).upsert(payload);
      if (error) console.warn(`Supabase upsert to ${table} error:`, error.message);
    } catch (err: any) {
      console.warn(`Supabase upsert to ${table} exception:`, err);
    }
  };

  const deleteRowFromCloud = async (table: string, id: string) => {
    try {
      const client = getSupabaseClient();
      if (!client) return;
      const { error } = await client.from(table).delete().eq('id', id);
      if (error) console.warn(`Supabase delete from ${table} error:`, error.message);
    } catch (err: any) {
      console.warn(`Supabase delete from ${table} exception:`, err);
    }
  };

  // Push all local data to Supabase
  const pushAllToCloud = async (): Promise<boolean> => {
    const client = getSupabaseClient();
    if (!client) return false;

    try {
      setCloudSyncStatus('syncing');
      setCloudSyncMessage('جاري رفع ومزامنة البيانات في السحابة...');

      // Settings
      await client.from('accounting_settings').upsert({
        id: 'default',
        data: companySettings,
        updated_at: new Date().toISOString(),
      });

      // Accounts
      if (accounts.length > 0) {
        await client.from('accounting_accounts').upsert(
          accounts.map(a => ({
            id: a.id,
            code: a.code,
            name: a.name,
            category: a.category,
            data: a,
            updated_at: new Date().toISOString(),
          }))
        );
      }

      // Contacts
      if (contacts.length > 0) {
        await client.from('accounting_contacts').upsert(
          contacts.map(c => ({
            id: c.id,
            name: c.name,
            type: c.type,
            phone: c.phone || '',
            currency: c.currency || 'USD',
            data: c,
            updated_at: new Date().toISOString(),
          }))
        );
      }

      // Invoices
      if (invoices.length > 0) {
        await client.from('accounting_invoices').upsert(
          invoices.map(inv => ({
            id: inv.id,
            invoice_number: inv.invoiceNumber,
            customer_id: inv.customerId,
            customer_name: inv.customerName,
            date: inv.date,
            due_date: inv.dueDate,
            currency: inv.currency || 'USD',
            currency_symbol: inv.currencySymbol || '$',
            total_amount: inv.totalAmount,
            paid_amount: inv.paidAmount,
            status: inv.status,
            sale_type: inv.saleType || 'service',
            payment_method: inv.paymentMethod || 'cash',
            data: inv,
            updated_at: new Date().toISOString(),
          }))
        );
      }

      // Expenses
      if (expenses.length > 0) {
        await client.from('accounting_expenses').upsert(
          expenses.map(exp => ({
            id: exp.id,
            bill_number: exp.billNumber,
            vendor_id: exp.vendorId,
            vendor_name: exp.vendorName,
            date: exp.date,
            category: exp.accountId,
            currency: exp.currency || 'USD',
            currency_symbol: exp.currencySymbol || '$',
            total_amount: exp.amount,
            paid_amount: exp.status === 'paid' ? exp.amount : 0,
            status: exp.status,
            data: exp,
            updated_at: new Date().toISOString(),
          }))
        );
      }

      // Journal
      if (journalEntries.length > 0) {
        await client.from('accounting_journal').upsert(
          journalEntries.map(j => ({
            id: j.id,
            entry_number: j.entryNumber,
            date: j.date,
            description: j.notes || j.entryNumber,
            currency: j.currency || 'USD',
            currency_symbol: j.currencySymbol || '$',
            total_amount: j.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0),
            source_type: j.sourceType || null,
            source_id: j.sourceId || null,
            status: j.status || 'posted',
            exchange_rate: j.exchangeRate || null,
            reversal_of: j.reversalOf || null,
            data: j,
            updated_at: new Date().toISOString(),
          }))
        );
      }

      // Products
      if (products.length > 0) {
        await client.from('accounting_settings').upsert({
          id: 'inventory_products',
          data: products,
          updated_at: new Date().toISOString(),
        });
      }

      // Fixed Assets
      if (assets.length > 0) {
        await client.from('accounting_settings').upsert({
          id: 'fixed_assets',
          data: assets,
          updated_at: new Date().toISOString(),
        });
      }

      // Price Quotations
      if (quotations.length > 0) {
        await client.from('accounting_settings').upsert({
          id: 'price_quotations',
          data: quotations,
          updated_at: new Date().toISOString(),
        });
      }

      setIsCloudEnabled(true);
      setCloudSyncStatus('connected');
      setCloudSyncMessage('تم حفظ ومزامنة كافة البيانات السحابية بنجاح! ✓');
      return true;
    } catch (err: any) {
      console.error('Push all to cloud failed:', err);
      setCloudSyncStatus('error');
      setCloudSyncMessage(`فشل الرفع: ${err?.message || 'خطأ'}`);
      return false;
    }
  };

  // Pull & bidirectional smart merge from Supabase
  const refreshFromCloud = async () => {
    const config = getSupabaseConfig();
    if (!config.isConfigured) {
      setIsCloudEnabled(false);
      setCloudSyncStatus('disconnected');
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      setIsCloudEnabled(false);
      setCloudSyncStatus('disconnected');
      return;
    }

    try {
      setCloudSyncStatus('syncing');
      setCloudSyncMessage('جاري الاتصال واستيراد البيانات من السحابة...');

      const { data: sessionData } = await client.auth.getSession();
      if (sessionData?.session?.user?.email) {
        setCloudUserEmail(sessionData.session.user.email);
      }

      const [invRes, expRes, conRes, jrnRes, accRes, setRes] = await Promise.all([
        client.from('accounting_invoices').select('*').order('date', { ascending: false }),
        client.from('accounting_expenses').select('*').order('date', { ascending: false }),
        client.from('accounting_contacts').select('*'),
        client.from('accounting_journal').select('*').order('date', { ascending: false }),
        client.from('accounting_accounts').select('*').order('code', { ascending: true }),
        client.from('accounting_settings').select('*'),
      ]);

      const authErr = [invRes, expRes, conRes, jrnRes, accRes, setRes].find(r => r.error)?.error;
      if (authErr && /401|403|JWT|row-level security|permission denied/i.test(authErr.message || String((authErr as any).code || ''))) {
        setCloudSyncStatus('error');
        setCloudSyncMessage('يرجى تسجيل الدخول في الإعدادات للمزامنة السحابية');
        return;
      }

      const getLocal = <T,>(key: string, fallback: T): T => {
        try {
          const item = localStorage.getItem(`${STORAGE_KEY}_${key}`);
          return item ? JSON.parse(item) : fallback;
        } catch {
          return fallback;
        }
      };

      const localInvoices = getLocal<Invoice[]>('invoices', invoices);
      const localExpenses = getLocal<ExpenseBill[]>('expenses', expenses);
      const localContacts = getLocal<Contact[]>('contacts', contacts);
      const localProducts = getLocal<Product[]>('products', products);
      const localAssets = getLocal<Asset[]>('assets', assets);
      const localQuotations = getLocal<Quotation[]>('quotations', quotations);
      const localJournal = getLocal<JournalEntry[]>('journal', journalEntries);
      const localAccounts = getLocal<Account[]>('accounts', accounts);
      const localSettings = getLocal<CompanySettings>('settings', companySettings);

      // 1. Invoices smart sync
      const cloudInvoices = (invRes.data || []).map(r => r.data as Invoice);
      const cloudInvIds = new Set(cloudInvoices.map(i => i.id));
      const extraLocalInvoices = localInvoices.filter(i => !cloudInvIds.has(i.id));

      if (extraLocalInvoices.length > 0) {
        await client.from('accounting_invoices').upsert(
          extraLocalInvoices.map(inv => ({
            id: inv.id,
            invoice_number: inv.invoiceNumber,
            customer_id: inv.customerId || null,
            customer_name: inv.customerName,
            date: inv.date,
            due_date: inv.dueDate || null,
            currency: inv.currency || 'USD',
            currency_symbol: inv.currencySymbol || '$',
            total_amount: inv.totalAmount,
            paid_amount: inv.paidAmount,
            status: inv.status,
            sale_type: inv.saleType || 'service',
            payment_method: inv.paymentMethod || 'cash',
            data: inv,
            updated_at: new Date().toISOString(),
          }))
        );
      }
      const finalInvoices = [...cloudInvoices, ...extraLocalInvoices];
      if (finalInvoices.length > 0 || cloudInvoices.length > 0) {
        setInvoices(finalInvoices);
      }

      // 2. Expenses smart sync
      const initialExpenseMap = new Map(initialExpenses.map(e => [e.id, e]));
      let needsCloudUpdate = false;
      const cloudExpenses = (expRes.data || []).map(r => {
        const exp = r.data as ExpenseBill;
        const init = initialExpenseMap.get(exp.id);
        if (init && (exp.accountId === 'acc_5600' || exp.accountId === 'acc_5400' || !exp.accountId) && init.accountId !== exp.accountId) {
          needsCloudUpdate = true;
          return { ...exp, accountId: init.accountId };
        }
        return exp;
      });
      const cloudExpIds = new Set(cloudExpenses.map(e => e.id));
      const extraLocalExpenses = localExpenses.filter(e => !cloudExpIds.has(e.id));
      const existingAllExpIds = new Set([...cloudExpIds, ...localExpenses.map(e => e.id)]);
      const missingInitialExpenses = initialExpenses.filter(e => !existingAllExpIds.has(e.id));
      const allNewExpenses = [...extraLocalExpenses, ...missingInitialExpenses];

      if (allNewExpenses.length > 0 || needsCloudUpdate) {
        const toUpsert = [
          ...allNewExpenses,
          ...(needsCloudUpdate ? cloudExpenses.filter(e => initialExpenseMap.has(e.id)) : [])
        ];
        if (toUpsert.length > 0) {
          await client.from('accounting_expenses').upsert(
            toUpsert.map(exp => ({
              id: exp.id,
              bill_number: exp.billNumber,
              vendor_id: exp.vendorId || null,
              vendor_name: exp.vendorName,
              date: exp.date,
              category: exp.accountId,
              currency: exp.currency || 'USD',
              currency_symbol: exp.currencySymbol || '$',
              total_amount: exp.amount,
              paid_amount: exp.status === 'paid' ? exp.amount : 0,
              status: exp.status,
              data: exp,
              updated_at: new Date().toISOString(),
            }))
          );
        }
      }
      const finalExpenses = [...cloudExpenses, ...extraLocalExpenses, ...missingInitialExpenses];
      if (finalExpenses.length > 0 || cloudExpenses.length > 0) {
        setExpenses(finalExpenses);
      }

      // 3. Contacts smart sync
      const cloudContacts = (conRes.data || []).map(r => r.data as Contact);
      const cloudConIds = new Set(cloudContacts.map(c => c.id));
      const extraLocalContacts = localContacts.filter(c => !cloudConIds.has(c.id));
      const existingAllConIds = new Set([...cloudConIds, ...localContacts.map(c => c.id)]);
      const missingInitialContacts = initialContacts.filter(c => !existingAllConIds.has(c.id));
      const allNewContacts = [...extraLocalContacts, ...missingInitialContacts];

      if (allNewContacts.length > 0) {
        await client.from('accounting_contacts').upsert(
          allNewContacts.map(c => ({
            id: c.id,
            name: c.name,
            type: c.type,
            phone: c.phone || '',
            currency: c.currency || 'USD',
            data: c,
            updated_at: new Date().toISOString(),
          }))
        );
      }
      const finalContacts = [...cloudContacts, ...extraLocalContacts, ...missingInitialContacts];
      if (finalContacts.length > 0 || cloudContacts.length > 0) {
        setContacts(finalContacts);
      }

      // 4. Products smart sync
      const oldProdIds = new Set(['prd_001', 'prd_002', 'prd_003', 'prd_004', 'prd_005']);
      const productsRow = (setRes.data || []).find((r: any) => r.id === 'inventory_products');
      const rawCloudProducts = (productsRow?.data as Product[]) || [];
      const cloudProducts = rawCloudProducts.filter(p => !oldProdIds.has(p.id));
      const cleanLocalProducts = localProducts.filter(p => !oldProdIds.has(p.id));
      const cloudProdIds = new Set(cloudProducts.map(p => p.id));
      const extraLocalProducts = cleanLocalProducts.filter(p => !cloudProdIds.has(p.id));
      const existingAllProdIds = new Set([...cloudProdIds, ...cleanLocalProducts.map(p => p.id)]);
      const missingInitialProducts = initialProducts.filter(p => !oldProdIds.has(p.id) && !existingAllProdIds.has(p.id));

      const mergedProd = [...cloudProducts, ...extraLocalProducts, ...missingInitialProducts];
      await client.from('accounting_settings').upsert({
        id: 'inventory_products',
        data: mergedProd,
        updated_at: new Date().toISOString(),
      });
      setProducts(mergedProd);

      // 5. Journal smart sync
      const cloudJournal = (jrnRes.data || []).map(r => r.data as JournalEntry);
      const cloudJrnIds = new Set(cloudJournal.map(j => j.id));
      const extraLocalJournal = localJournal.filter(j => !cloudJrnIds.has(j.id));

      if (extraLocalJournal.length > 0) {
        await client.from('accounting_journal').upsert(
          extraLocalJournal.map(j => ({
            id: j.id,
            entry_number: j.entryNumber,
            date: j.date,
            description: j.notes || j.entryNumber,
            currency: j.currency || 'USD',
            currency_symbol: j.currencySymbol || '$',
            total_amount: j.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0),
            data: j,
            updated_at: new Date().toISOString(),
          }))
        );
      }
      const finalJournal = [...cloudJournal, ...extraLocalJournal];
      if (finalJournal.length > 0 || cloudJournal.length > 0) {
        setJournalEntries(finalJournal);
      }

      // 6. Accounts sync (non-destructive: preserve all cloud accounts & append any missing system sub-accounts)
      const cloudAccounts = (accRes.data || []).map(r => r.data as Account);
      if (cloudAccounts.length > 0) {
        const cloudCodes = new Set(cloudAccounts.map(a => a.code));
        const missingFromCloud = initialAccounts.filter(a => !cloudCodes.has(a.code));
        if (missingFromCloud.length > 0) {
          const mergedCloud = [...cloudAccounts, ...missingFromCloud].sort((a, b) => a.code.localeCompare(b.code));
          setAccounts(mergedCloud);
          await client.from('accounting_accounts').upsert(
            missingFromCloud.map(a => ({
              id: a.id,
              code: a.code,
              name: a.name,
              category: a.category,
              data: a,
              updated_at: new Date().toISOString(),
            }))
          );
        } else {
          setAccounts(cloudAccounts.sort((a, b) => a.code.localeCompare(b.code)));
        }
      } else if (localAccounts.length > 0) {
        await client.from('accounting_accounts').upsert(
          localAccounts.map(a => ({
            id: a.id,
            code: a.code,
            name: a.name,
            category: a.category,
            data: a,
            updated_at: new Date().toISOString(),
          }))
        );
      }

      // 7. Settings sync
      const settingsRow = (setRes.data || []).find((r: any) => r.id === 'default');
      if (settingsRow && settingsRow.data) {
        const sanitized = sanitizeCompanySettings(settingsRow.data);
        setCompanySettings(sanitized);
        if (JSON.stringify(sanitized) !== JSON.stringify(settingsRow.data)) {
          await client.from('accounting_settings').upsert({
            id: 'default',
            data: sanitized,
            updated_at: new Date().toISOString(),
          });
        }
      } else {
        await client.from('accounting_settings').upsert({
          id: 'default',
          data: localSettings,
          updated_at: new Date().toISOString(),
        });
      }

      // 8. Fixed Assets smart sync
      const assetsRow = (setRes.data || []).find((r: any) => r.id === 'fixed_assets');
      const rawCloudAssets = (assetsRow?.data as Asset[]) || [];
      let normalizedCloudChanged = false;
      const cloudAssets = rawCloudAssets.map(a => {
        if ((a.id === 'ast_xp600_01' || a.code === 'AST-PRT-XP600') && a.productionSourceKey === 'dtf') {
          normalizedCloudChanged = true;
          return { ...a, productionSourceKey: 'general' as const, status: 'standby' as const };
        }
        return a;
      });
      const cloudAssetIds = new Set(cloudAssets.map(a => a.id));
      const extraLocalAssets = localAssets.filter(a => !cloudAssetIds.has(a.id));
      const existingAllAssetIds = new Set([...cloudAssetIds, ...localAssets.map(a => a.id)]);
      const missingInitialAssets = initialAssets.filter(a => !existingAllAssetIds.has(a.id));
      const mergedAst = [...cloudAssets, ...extraLocalAssets, ...missingInitialAssets];

      if (extraLocalAssets.length > 0 || missingInitialAssets.length > 0 || normalizedCloudChanged) {
        await client.from('accounting_settings').upsert({
          id: 'fixed_assets',
          data: mergedAst,
          updated_at: new Date().toISOString(),
        });
        setAssets(mergedAst);
      } else if (cloudAssets.length > 0) {
        setAssets(cloudAssets);
      } else if (localAssets.length > 0) {
        await client.from('accounting_settings').upsert({
          id: 'fixed_assets',
          data: localAssets,
          updated_at: new Date().toISOString(),
        });
      }

      // 9. Price Quotations smart sync
      const quotesRow = (setRes.data || []).find((r: any) => r.id === 'price_quotations');
      const cloudQuotations = (quotesRow?.data as Quotation[]) || [];
      const cloudQuoteIds = new Set(cloudQuotations.map(q => q.id));
      const extraLocalQuotes = localQuotations.filter(q => !cloudQuoteIds.has(q.id));

      if (extraLocalQuotes.length > 0) {
        const mergedQuotes = [...cloudQuotations, ...extraLocalQuotes];
        await client.from('accounting_settings').upsert({
          id: 'price_quotations',
          data: mergedQuotes,
          updated_at: new Date().toISOString(),
        });
        setQuotations(mergedQuotes);
      } else if (cloudQuotations.length > 0) {
        setQuotations(cloudQuotations);
      } else if (localQuotations.length > 0) {
        await client.from('accounting_settings').upsert({
          id: 'price_quotations',
          data: localQuotations,
          updated_at: new Date().toISOString(),
        });
      }

      setIsCloudEnabled(true);
      setCloudSyncStatus('connected');
      setCloudSyncMessage('متصل بسحابة Supabase ومحدّث بالكامل ✓');
    } catch (err: any) {
      console.error('Error syncing with Supabase:', err);
      setCloudSyncStatus('error');
      setCloudSyncMessage(`خطأ في المزامنة: ${err?.message || 'تعذر الاتصال'}`);
    }
  };

  useEffect(() => {
    refreshFromCloud();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshFromCloud();
      }
    };
    window.addEventListener('visibilitychange', handleVisibilityChange);
    return () => window.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);


  // Add Account
  const addAccount = (newAcc: Omit<Account, 'id'> & { id?: string }): Account => {
    const id = newAcc.id || `acc_${Date.now()}`;
    const accountObj: Account = { ...newAcc, id };
    setAccounts(prev => [...prev, accountObj]);
    syncRowToCloud('accounting_accounts', {
      id,
      code: accountObj.code,
      name: accountObj.name,
      category: accountObj.category,
      data: accountObj,
      updated_at: new Date().toISOString(),
    });
    return accountObj;
  };

  const deleteAccount = (id: string): boolean => {
    const target = accounts.find(a => a.id === id);
    if (!target || target.isSystem) return false;
    setAccounts(prev => prev.filter(a => a.id !== id));
    deleteRowFromCloud('accounting_accounts', id);
    return true;
  };

  // Indexed journal lines for fast O(1) per-account, per-currency balance computation
  const journalLineIndex = useMemo(() => {
    const idx = new Map<string, Record<Currency, Array<{ entry: JournalEntry; line: JournalLine }>>>();
    for (const entry of journalEntries) {
      const curr: Currency = entry.currency || 'USD';
      for (const line of entry.lines) {
        let bucket = idx.get(line.accountId);
        if (!bucket) {
          bucket = { USD: [], SYP: [] };
          idx.set(line.accountId, bucket);
        }
        bucket[curr].push({ entry, line });
      }
    }
    return idx;
  }, [journalEntries]);

  const getAccountBalance = (
    accountId: string,
    opts: { currency: Currency; from?: string; to?: string; includeChildren?: boolean; excludeClosing?: boolean }
  ): number => {
    const acc = accounts.find(a => a.id === accountId);
    if (!acc) return 0;

    let total = 0;
    const bucket = journalLineIndex.get(accountId)?.[opts.currency];
    if (bucket) {
      for (const { entry, line } of bucket) {
        if (opts.excludeClosing && entry.sourceType === 'closing') continue;
        if (opts.from && entry.date < opts.from) continue;
        if (opts.to && entry.date > opts.to) continue;
        const debit = Number(line.debit) || 0;
        const credit = Number(line.credit) || 0;
        total += acc.type === 'debit' ? (debit - credit) : (credit - debit);
      }
    }

    if (opts.includeChildren) {
      const children = accounts.filter(a => a.parentId === accountId);
      for (const child of children) {
        total += getAccountBalance(child.id, opts);
      }
    }

    return Math.round(total * 10000) / 10000;
  };

  const getContactBalance = (contactId: string, currency: Currency = 'USD'): number => {
    let bal = 0;
    for (const entry of journalEntries) {
      if ((entry.currency || 'USD') !== currency) continue;
      for (const line of entry.lines) {
        if (line.contactId === contactId) {
          if (line.accountCode === '1130') {
            bal += (Number(line.debit) || 0) - (Number(line.credit) || 0);
          } else if (line.accountCode === '2110') {
            bal += (Number(line.credit) || 0) - (Number(line.debit) || 0);
          }
        }
      }
    }
    return Math.round(bal * 10000) / 10000;
  };

  // Add Journal Entry (with Double-Entry Balance Check)
  const addJournalEntry = (entry: Omit<JournalEntry, 'id' | 'createdAt'>): { success: boolean; error?: string } => {
    const totalDebit = entry.lines.reduce((sum, l) => sum + (Number(l.debit) || 0), 0);
    const totalCredit = entry.lines.reduce((sum, l) => sum + (Number(l.credit) || 0), 0);

    if (Math.abs(totalDebit - totalCredit) > 0.01) {
      return { 
        success: false, 
        error: `القيد غير متوازن! مجموع المدين (${totalDebit.toLocaleString()}) يجب أن يساوي مجموع الدائن (${totalCredit.toLocaleString()}). الفارق: ${Math.abs(totalDebit - totalCredit)}` 
      };
    }

    if (totalDebit <= 0) {
      return { success: false, error: 'يجب أن يحتوي القيد على مبالغ أكبر من الصفر.' };
    }

    const currency: Currency = entry.currency || 'USD';
    const currencySymbol = entry.currencySymbol || (currency === 'SYP' ? 'ل.س' : '$');
    const uniqueId = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `entry_${crypto.randomUUID()}`
      : `entry_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const newEntry: JournalEntry = {
      ...entry,
      currency,
      currencySymbol,
      status: entry.status || 'posted',
      sourceType: entry.sourceType || 'manual',
      exchangeRate: entry.exchangeRate || globalExchangeRate,
      id: uniqueId,
      createdAt: new Date().toISOString()
    };

    setJournalEntries(prev => [newEntry, ...prev]);
    syncRowToCloud('accounting_journal', {
      id: newEntry.id,
      entry_number: newEntry.entryNumber,
      date: newEntry.date,
      description: newEntry.notes || newEntry.entryNumber,
      currency: newEntry.currency,
      currency_symbol: newEntry.currencySymbol,
      total_amount: totalDebit,
      source_type: newEntry.sourceType || null,
      source_id: newEntry.sourceId || null,
      status: newEntry.status || 'posted',
      exchange_rate: newEntry.exchangeRate || null,
      reversal_of: newEntry.reversalOf || null,
      data: newEntry,
      updated_at: new Date().toISOString(),
    });

    return { success: true };
  };

  // Phase 2.4: Central funding account resolver based on payer & debit account
  const resolveFundingAccount = (params: {
    payer: ExpensePayer;
    debitAccount: Account;
    paymentMethod?: 'cash' | 'bank' | 'sham_cash' | 'credit';
    isPaid?: boolean;
  }): { account: Account; partnerId?: 'amjad' | 'nour' } => {
    const partnersList: PartnerConfig[] = companySettings.partners || initialCompanySettings.partners || [];
    const { payer, debitAccount, paymentMethod = 'cash', isPaid = true } = params;
    const requireAcc = (found: Account | undefined, label: string): Account => {
      if (!found) {
        throw new Error(`الحساب المحاسبي المطلوب غير موجود في شجرة الحسابات: ${label}`);
      }
      return found;
    };

    if (payer === 'amjad' || payer === 'nour') {
      const partner = partnersList.find(p => p.id === payer);
      const isFixedAsset = debitAccount.code.startsWith('12');
      const targetCode = isFixedAsset
        ? (partner?.capitalAccountCode || (payer === 'amjad' ? '3110' : '3120'))
        : (partner?.payableAccountCode || (payer === 'amjad' ? '2141' : '2142'));
      const partnerAcc = requireAcc(
        accounts.find(a => a.code === targetCode) || accounts.find(a => a.code === '2110'),
        `حساب الشريك (${targetCode})`
      );
      return { account: partnerAcc, partnerId: payer };
    }

    // Company funds ('abc')
    if (!isPaid || paymentMethod === 'credit') {
      const apAcc = requireAcc(accounts.find(a => a.code === '2110'), 'حسابات دائنة - الموردون (2110)');
      return { account: apAcc };
    }
    if (paymentMethod === 'sham_cash') {
      const scAcc = requireAcc(
        accounts.find(a => a.code === '1125') || accounts.find(a => a.name.includes('شام كاش')) || accounts.find(a => a.code === '1110'),
        'شام كاش (1125)'
      );
      return { account: scAcc };
    }
    if (paymentMethod === 'bank') {
      const bankAcc = requireAcc(accounts.find(a => a.code === '1120') || accounts.find(a => a.code === '1110'), 'البنك (1120)');
      return { account: bankAcc };
    }
    const cashAcc = requireAcc(accounts.find(a => a.code === '1110') || accounts.find(a => a.code === '1120'), 'الصندوق (1110)');
    return { account: cashAcc };
  };

  // Phase 5.1: Reversal entry (never hard-delete posted journal entries)
  const reverseJournalEntry = (id: string, reason = 'عكس قيد محاسبي'): { success: boolean; error?: string } => {
    const orig = journalEntries.find(j => j.id === id);
    if (!orig) return { success: false, error: 'القيد غير موجود' };
    if (orig.status === 'reversed') return { success: false, error: 'تم عكس هذا القيد مسبقاً' };

    const reversedLines: JournalLine[] = orig.lines.map(l => ({
      ...l,
      debit: Number(l.credit) || 0,
      credit: Number(l.debit) || 0,
      description: `عكس: ${l.description}`,
    }));

    const today = new Date().toISOString().split('T')[0];
    const res = addJournalEntry({
      entryNumber: `REV-${orig.entryNumber}`,
      date: today,
      reference: orig.reference,
      notes: `عكس قيد (${orig.entryNumber}) — السبب: ${reason}`,
      currency: orig.currency || 'USD',
      currencySymbol: orig.currencySymbol || '$',
      lines: reversedLines,
      sourceType: 'reversal',
      sourceId: orig.sourceId,
      reversalOf: orig.id,
      status: 'posted',
      exchangeRate: orig.exchangeRate || globalExchangeRate,
    });

    if (!res.success) return res;

    const updatedOrig: JournalEntry = { ...orig, status: 'reversed' };
    setJournalEntries(prev => prev.map(j => j.id === id ? updatedOrig : j));
    syncRowToCloud('accounting_journal', {
      id: updatedOrig.id,
      entry_number: updatedOrig.entryNumber,
      date: updatedOrig.date,
      description: updatedOrig.notes || updatedOrig.entryNumber,
      currency: updatedOrig.currency || 'USD',
      currency_symbol: updatedOrig.currencySymbol || '$',
      total_amount: updatedOrig.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0),
      source_type: updatedOrig.sourceType || null,
      source_id: updatedOrig.sourceId || null,
      status: updatedOrig.status || 'reversed',
      exchange_rate: updatedOrig.exchangeRate || null,
      reversal_of: updatedOrig.reversalOf || null,
      data: updatedOrig,
      updated_at: new Date().toISOString(),
    });

    return { success: true };
  };

  const reverseEntriesBySource = (
    sourceId: string,
    legacyRefs: string[] = [],
    reason = 'تعديل أو إلغاء العملية'
  ) => {
    const matching = journalEntries.filter(j => {
      if (j.status === 'reversed' || j.sourceType === 'reversal') return false;
      if (j.sourceId && j.sourceId === sourceId) return true;
      if (legacyRefs.length > 0 && (legacyRefs.includes(j.entryNumber) || (j.reference && legacyRefs.includes(j.reference)))) return true;
      return false;
    });
    matching.forEach(j => reverseJournalEntry(j.id, reason));
  };

  // Product Actions (Phase 3: Inventory & COGS)
  const addProduct = (prodData: Omit<Product, 'id' | 'createdAt'>) => {
    const id = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `prd_${crypto.randomUUID()}`
      : `prd_${Date.now()}`;
    const today = new Date().toISOString().split('T')[0];
    const newProduct: Product = {
      ...prodData,
      id,
      createdAt: today,
      updatedAt: new Date().toISOString()
    };
    setProducts(prev => {
      const updated = [newProduct, ...prev];
      syncProductsToCloud(updated);
      return updated;
    });

    const totalVal = Math.round(((Number(newProduct.costPrice) || 0) * (Number(newProduct.quantity) || 0) + (Number(newProduct.shippingCost) || 0)) * 100) / 100;
    const invAcc = accounts.find(a => a.code === '1140');
    if (totalVal > 0 && invAcc) {
      const { account: creditAcc, partnerId } = resolveFundingAccount({
        payer: newProduct.paidBy || 'abc',
        debitAccount: invAcc,
        paymentMethod: 'cash',
        isPaid: true,
      });
      const curr: Currency = newProduct.currency || 'USD';
      const sym = newProduct.currencySymbol || (curr === 'SYP' ? 'ل.س' : '$');
      addJournalEntry({
        entryNumber: `JE-PRD-${Date.now().toString().slice(-6)}`,
        date: today,
        reference: newProduct.code || newProduct.name,
        notes: `شراء بضاعة للمخزن: ${newProduct.name} (${newProduct.quantity} ${newProduct.unit || 'قطعة'})`,
        currency: curr,
        currencySymbol: sym,
        sourceType: 'product_purchase',
        sourceId: id,
        lines: [
          {
            accountId: invAcc.id,
            accountCode: invAcc.code,
            accountName: invAcc.name,
            description: `دخول مخزون: ${newProduct.name}`,
            debit: totalVal,
            credit: 0,
          },
          {
            accountId: creditAcc.id,
            accountCode: creditAcc.code,
            accountName: creditAcc.name,
            description: `تمويل شراء بضاعة: ${newProduct.name}`,
            debit: 0,
            credit: totalVal,
            partnerId,
          },
        ],
      });
    }
  };

  const addBatchProducts = (newProds: Omit<Product, 'id' | 'createdAt'>[]) => {
    if (!newProds.length) return;
    const today = new Date().toISOString().split('T')[0];
    const createdProds: Product[] = newProds.map((p, idx) => ({
      ...p,
      id: typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `prd_${crypto.randomUUID()}`
        : `prd_${Date.now()}_${idx}`,
      createdAt: today,
      updatedAt: new Date().toISOString()
    }));
    setProducts(prev => {
      const updated = [...createdProds, ...prev];
      syncProductsToCloud(updated);
      return updated;
    });

    const invAcc = accounts.find(a => a.code === '1140');
    if (invAcc) {
      createdProds.forEach((prod, idx) => {
        const totalVal = Math.round(((Number(prod.costPrice) || 0) * (Number(prod.quantity) || 0) + (Number(prod.shippingCost) || 0)) * 100) / 100;
        if (totalVal <= 0) return;
        const { account: creditAcc, partnerId } = resolveFundingAccount({
          payer: prod.paidBy || 'abc',
          debitAccount: invAcc,
          paymentMethod: 'cash',
          isPaid: true,
        });
        const curr: Currency = prod.currency || 'USD';
        const sym = prod.currencySymbol || (curr === 'SYP' ? 'ل.س' : '$');
        addJournalEntry({
          entryNumber: `JE-PRD-${Date.now().toString().slice(-5)}${idx}`,
          date: today,
          reference: prod.purchaseInvoiceRef || prod.code || prod.name,
          notes: `شراء بضاعة (فاتورة مجمعة): ${prod.name}`,
          currency: curr,
          currencySymbol: sym,
          sourceType: 'product_purchase',
          sourceId: prod.id,
          lines: [
            {
              accountId: invAcc.id,
              accountCode: invAcc.code,
              accountName: invAcc.name,
              description: `دخول مخزون: ${prod.name}`,
              debit: totalVal,
              credit: 0,
            },
            {
              accountId: creditAcc.id,
              accountCode: creditAcc.code,
              accountName: creditAcc.name,
              description: `تمويل شراء بضاعة: ${prod.name}`,
              debit: 0,
              credit: totalVal,
              partnerId,
            },
          ],
        });
      });
    }
  };

  const updateProduct = (updatedProduct: Product) => {
    const oldProd = products.find(p => p.id === updatedProduct.id);
    setProducts(prev => {
      const updated = prev.map(p => p.id === updatedProduct.id ? { ...updatedProduct, updatedAt: new Date().toISOString() } : p);
      syncProductsToCloud(updated);
      return updated;
    });

    if (oldProd) {
      const oldVal = (Number(oldProd.costPrice) || 0) * (Number(oldProd.quantity) || 0);
      const newVal = (Number(updatedProduct.costPrice) || 0) * (Number(updatedProduct.quantity) || 0);
      const diff = Math.round((newVal - oldVal) * 100) / 100;
      const invAcc = accounts.find(a => a.code === '1140');
      const cogsAcc = accounts.find(a => a.code === '5050') || accounts.find(a => a.code === '5140');
      if (Math.abs(diff) > 0.01 && invAcc) {
        const curr: Currency = updatedProduct.currency || 'USD';
        const sym = updatedProduct.currencySymbol || (curr === 'SYP' ? 'ل.س' : '$');
        const today = new Date().toISOString().split('T')[0];
        if (diff > 0) {
          const { account: creditAcc, partnerId } = resolveFundingAccount({
            payer: updatedProduct.paidBy || 'abc',
            debitAccount: invAcc,
            paymentMethod: 'cash',
            isPaid: true,
          });
          addJournalEntry({
            entryNumber: `JE-PRD-ADJ-${Date.now().toString().slice(-5)}`,
            date: today,
            reference: updatedProduct.code || updatedProduct.name,
            notes: `تعديل زيادة قيمة مخزون: ${updatedProduct.name}`,
            currency: curr,
            currencySymbol: sym,
            sourceType: 'product_purchase',
            sourceId: updatedProduct.id,
            lines: [
              { accountId: invAcc.id, accountCode: invAcc.code, accountName: invAcc.name, description: `زيادة مخزون: ${updatedProduct.name}`, debit: diff, credit: 0 },
              { accountId: creditAcc.id, accountCode: creditAcc.code, accountName: creditAcc.name, description: `تعديل تمويل بضاعة: ${updatedProduct.name}`, debit: 0, credit: diff, partnerId },
            ],
          });
        } else if (cogsAcc) {
          const absDiff = Math.abs(diff);
          addJournalEntry({
            entryNumber: `JE-PRD-ADJ-${Date.now().toString().slice(-5)}`,
            date: today,
            reference: updatedProduct.code || updatedProduct.name,
            notes: `تعديل تخفيض قيمة مخزون: ${updatedProduct.name}`,
            currency: curr,
            currencySymbol: sym,
            sourceType: 'product_purchase',
            sourceId: updatedProduct.id,
            lines: [
              { accountId: cogsAcc.id, accountCode: cogsAcc.code, accountName: cogsAcc.name, description: `تخفيض/عجز مخزون: ${updatedProduct.name}`, debit: absDiff, credit: 0 },
              { accountId: invAcc.id, accountCode: invAcc.code, accountName: invAcc.name, description: `تخفيض مخزون: ${updatedProduct.name}`, debit: 0, credit: absDiff },
            ],
          });
        }
      }
    }
  };

  const updateProductPayer = (productId: string, paidBy: ExpensePayer) => {
    setProducts(prev => {
      const updated = prev.map(p => p.id === productId ? { ...p, paidBy, updatedAt: new Date().toISOString() } : p);
      syncProductsToCloud(updated);
      return updated;
    });
  };

  const deleteProduct = (id: string): { success: boolean; error?: string } => {
    const target = products.find(p => p.id === id);
    if (target && (Number(target.quantity) || 0) > 0) {
      return {
        success: false,
        error: `لا يمكن حذف "${target.name}" لأن لديه رصيداً بالمخزن (${target.quantity}). صفّر الكمية أو عدّلها أولاً.`
      };
    }
    setProducts(prev => {
      const updated = prev.filter(p => p.id !== id);
      syncProductsToCloud(updated);
      return updated;
    });
    return { success: true };
  };

  const adjustProductStock = (productId: string, deltaQuantity: number, reason?: string, postEntry = true) => {
    const target = products.find(p => p.id === productId);
    setProducts(prev => {
      const updated = prev.map(p => {
        if (p.id === productId) {
          const newQty = Math.max(0, (Number(p.quantity) || 0) + deltaQuantity);
          return { ...p, quantity: newQty, updatedAt: new Date().toISOString() };
        }
        return p;
      });
      syncProductsToCloud(updated);
      return updated;
    });

    if (postEntry && target && deltaQuantity !== 0) {
      const unitCost = Number(target.costPrice) || 0;
      const val = Math.round(Math.abs(deltaQuantity) * unitCost * 100) / 100;
      const invAcc = accounts.find(a => a.code === '1140');
      const cogsAcc = accounts.find(a => a.code === '5050') || accounts.find(a => a.code === '5140');
      if (val > 0 && invAcc) {
        const curr: Currency = target.currency || 'USD';
        const sym = target.currencySymbol || (curr === 'SYP' ? 'ل.س' : '$');
        const today = new Date().toISOString().split('T')[0];
        if (deltaQuantity > 0) {
          const { account: creditAcc, partnerId } = resolveFundingAccount({
            payer: target.paidBy || 'abc',
            debitAccount: invAcc,
            paymentMethod: 'cash',
            isPaid: true,
          });
          addJournalEntry({
            entryNumber: `JE-STK-${Date.now().toString().slice(-5)}`,
            date: today,
            reference: target.code || target.name,
            notes: reason || `وارد مخزون: ${target.name} (+${deltaQuantity})`,
            currency: curr,
            currencySymbol: sym,
            sourceType: 'product_purchase',
            sourceId: target.id,
            lines: [
              { accountId: invAcc.id, accountCode: invAcc.code, accountName: invAcc.name, description: `زيادة مخزون: ${target.name}`, debit: val, credit: 0 },
              { accountId: creditAcc.id, accountCode: creditAcc.code, accountName: creditAcc.name, description: `تمويل وارد مخزون`, debit: 0, credit: val, partnerId },
            ],
          });
        } else if (cogsAcc) {
          addJournalEntry({
            entryNumber: `JE-STK-${Date.now().toString().slice(-5)}`,
            date: today,
            reference: target.code || target.name,
            notes: reason || `صرف/عجز مخزون: ${target.name} (${deltaQuantity})`,
            currency: curr,
            currencySymbol: sym,
            sourceType: 'product_purchase',
            sourceId: target.id,
            lines: [
              { accountId: cogsAcc.id, accountCode: cogsAcc.code, accountName: cogsAcc.name, description: reason || `تخفيض مخزون: ${target.name}`, debit: val, credit: 0 },
              { accountId: invAcc.id, accountCode: invAcc.code, accountName: invAcc.name, description: `خروج من المخزون: ${target.name}`, debit: 0, credit: val },
            ],
          });
        }
      }
    }
  };

  // Asset Actions (Phase 4)
  const getAssetAccountForCategory = (cat: Asset['category'], explicitCode?: string): Account | undefined => {
    if (explicitCode) {
      const found = accounts.find(a => a.code === explicitCode);
      if (found) return found;
    }
    const mapCode =
      cat === 'vehicles' ? '1220' :
      cat === 'equipment' ? '1230' :
      cat === 'leasehold' ? '1240' :
      cat === 'other' ? '1250' : '1210';
    return accounts.find(a => a.code === mapCode) || accounts.find(a => a.code === '1210');
  };

  const addAsset = (assetData: Omit<Asset, 'id' | 'createdAt'>) => {
    const id = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `ast_${crypto.randomUUID()}`
      : `ast_${Date.now()}`;
    const defaultLife =
      assetData.category === 'equipment' ? 36 :
      assetData.category === 'vehicles' ? 96 : 60;
    const assetAcc = getAssetAccountForCategory(assetData.category, assetData.accountCode);
    const newAsset: Asset = {
      ...assetData,
      id,
      accountCode: assetAcc?.code || assetData.accountCode || '1210',
      paidBy: assetData.paidBy || 'abc',
      paymentMethod: assetData.paymentMethod || 'cash',
      usefulLifeMonths: assetData.usefulLifeMonths || defaultLife,
      salvageValue: assetData.salvageValue ?? 0,
      depreciationStartDate: assetData.depreciationStartDate || assetData.purchaseDate,
      createdAt: new Date().toISOString().split('T')[0]
    };
    setAssets(prev => {
      const updated = [newAsset, ...prev];
      syncAssetsToCloud(updated);
      return updated;
    });

    const price = Number(newAsset.purchasePrice) || 0;
    if (price > 0 && assetAcc) {
      const { account: creditAcc, partnerId } = resolveFundingAccount({
        payer: newAsset.paidBy || 'abc',
        debitAccount: assetAcc,
        paymentMethod: newAsset.paymentMethod || 'cash',
        isPaid: true,
      });
      const curr: Currency = newAsset.currency || 'USD';
      const sym = newAsset.currencySymbol || (curr === 'SYP' ? 'ل.س' : '$');
      addJournalEntry({
        entryNumber: `JE-AST-${Date.now().toString().slice(-6)}`,
        date: newAsset.purchaseDate || newAsset.createdAt,
        reference: newAsset.code || newAsset.name,
        notes: `شراء أصل ثابت: ${newAsset.name} (${newAsset.paidBy === 'amjad' ? 'رأس مال أمجد' : newAsset.paidBy === 'nour' ? 'رأس مال نور' : 'خزينة الشركة'})`,
        currency: curr,
        currencySymbol: sym,
        sourceType: 'asset',
        sourceId: id,
        lines: [
          {
            accountId: assetAcc.id,
            accountCode: assetAcc.code,
            accountName: assetAcc.name,
            description: `إثبات أصل ثابت: ${newAsset.name}`,
            debit: price,
            credit: 0,
          },
          {
            accountId: creditAcc.id,
            accountCode: creditAcc.code,
            accountName: creditAcc.name,
            description: `تمويل شراء أصل: ${newAsset.name}`,
            debit: 0,
            credit: price,
            partnerId,
          },
        ],
      });
    }
  };

  const updateAsset = (updatedAsset: Asset) => {
    const oldAsset = assets.find(a => a.id === updatedAsset.id);
    setAssets(prev => {
      const updated = prev.map(a => a.id === updatedAsset.id ? updatedAsset : a);
      syncAssetsToCloud(updated);
      return updated;
    });

    if (
      oldAsset &&
      (oldAsset.purchasePrice !== updatedAsset.purchasePrice ||
        oldAsset.paidBy !== updatedAsset.paidBy ||
        oldAsset.accountCode !== updatedAsset.accountCode ||
        oldAsset.currency !== updatedAsset.currency)
    ) {
      reverseEntriesBySource(updatedAsset.id, [], `تعديل بيانات الأصل ${updatedAsset.name}`);
      const assetAcc = getAssetAccountForCategory(updatedAsset.category, updatedAsset.accountCode);
      const price = Number(updatedAsset.purchasePrice) || 0;
      if (price > 0 && assetAcc) {
        const { account: creditAcc, partnerId } = resolveFundingAccount({
          payer: updatedAsset.paidBy || 'abc',
          debitAccount: assetAcc,
          paymentMethod: updatedAsset.paymentMethod || 'cash',
          isPaid: true,
        });
        const curr: Currency = updatedAsset.currency || 'USD';
        const sym = updatedAsset.currencySymbol || (curr === 'SYP' ? 'ل.س' : '$');
        addJournalEntry({
          entryNumber: `JE-AST-${Date.now().toString().slice(-6)}`,
          date: updatedAsset.purchaseDate || new Date().toISOString().split('T')[0],
          reference: updatedAsset.code || updatedAsset.name,
          notes: `تعديل قيد أصل ثابت: ${updatedAsset.name}`,
          currency: curr,
          currencySymbol: sym,
          sourceType: 'asset',
          sourceId: updatedAsset.id,
          lines: [
            { accountId: assetAcc.id, accountCode: assetAcc.code, accountName: assetAcc.name, description: `أصل ثابت: ${updatedAsset.name}`, debit: price, credit: 0 },
            { accountId: creditAcc.id, accountCode: creditAcc.code, accountName: creditAcc.name, description: `تمويل أصل: ${updatedAsset.name}`, debit: 0, credit: price, partnerId },
          ],
        });
      }
    }
  };

  const deleteAsset = (id: string): { success: boolean; error?: string } => {
    const target = assets.find(a => a.id === id);
    if (!target) return { success: false, error: 'الأصل غير موجود' };
    reverseEntriesBySource(id, [], `استبعاد الأصل: ${target.name}`);
    setAssets(prev => {
      const updated = prev.filter(a => a.id !== id);
      syncAssetsToCloud(updated);
      return updated;
    });
    return { success: true };
  };

  const runMonthlyDepreciation = (monthStr?: string): { count: number; message: string } => {
    const now = new Date();
    const targetMonth = monthStr || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthEnd = `${targetMonth}-28`;
    const depExpAcc = accounts.find(a => a.code === '5950');
    const accDepAcc = accounts.find(a => a.code === '1290');
    if (!depExpAcc || !accDepAcc) {
      return { count: 0, message: 'حسابات الإهلاك (5950 / 1290) غير موجودة في شجرة الحسابات' };
    }

    let count = 0;
    assets.forEach(ast => {
      if (ast.status !== 'active') return;
      const startDate = ast.depreciationStartDate || ast.purchaseDate;
      if (startDate && startDate > `${targetMonth}-31`) return;
      const depSourceId = `${ast.id}_${targetMonth}`;
      const alreadyDone = journalEntries.some(
        j => j.sourceType === 'depreciation' && j.sourceId === depSourceId && j.status !== 'reversed'
      );
      if (alreadyDone) return;

      const life = Number(ast.usefulLifeMonths) || 60;
      const salvage = Number(ast.salvageValue) || 0;
      const depreciable = Math.max(0, (Number(ast.purchasePrice) || 0) - salvage);
      const priorDep = journalEntries
        .filter(j => j.status !== 'reversed' && j.sourceType === 'depreciation' && j.sourceId?.startsWith(`${ast.id}_`))
        .reduce((s, j) => s + j.lines.reduce((ls, l) => ls + (Number(l.debit) || 0), 0), 0);
      const remainingDepreciable = Math.round((depreciable - priorDep) * 100) / 100;
      if (remainingDepreciable <= 0.005) return;
      const rawMonthly = Math.round((depreciable / life) * 100) / 100;
      const monthly = Math.min(rawMonthly, remainingDepreciable);
      if (monthly <= 0) return;

      const curr: Currency = ast.currency || 'USD';
      const sym = ast.currencySymbol || (curr === 'SYP' ? 'ل.س' : '$');
      const res = addJournalEntry({
        entryNumber: `JE-DEP-${targetMonth}-${ast.code}`,
        date: monthEnd,
        reference: ast.code,
        notes: `إهلاك شهر ${targetMonth} للأصل: ${ast.name}`,
        currency: curr,
        currencySymbol: sym,
        sourceType: 'depreciation',
        sourceId: depSourceId,
        lines: [
          { accountId: depExpAcc.id, accountCode: depExpAcc.code, accountName: depExpAcc.name, description: `مصروف إهلاك ${ast.name} (${targetMonth})`, debit: monthly, credit: 0 },
          { accountId: accDepAcc.id, accountCode: accDepAcc.code, accountName: accDepAcc.name, description: `مجمع إهلاك ${ast.name} (${targetMonth})`, debit: 0, credit: monthly },
        ],
      });
      if (res.success) count++;
    });

    return {
      count,
      message: count > 0 ? `تم احتساب وترحيل الإهلاك الشهري لـ ${count} أصل (${targetMonth}) ✓` : `لا توجد أصول مستحقة للإهلاك لشهر ${targetMonth}`,
    };
  };

  // Phase 2.5 & 2.6: Partner Operations
  const getPartnerConfig = (partnerId: 'amjad' | 'nour'): PartnerConfig => {
    const list = companySettings.partners || initialCompanySettings.partners || [];
    return (
      list.find(p => p.id === partnerId) ||
      (partnerId === 'amjad'
        ? { id: 'amjad', name: 'أمجد', profitSharePercent: 70, capitalAccountCode: '3110', payableAccountCode: '2141', drawingsAccountCode: '3310' }
        : { id: 'nour', name: 'نور', profitSharePercent: 30, capitalAccountCode: '3120', payableAccountCode: '2142', drawingsAccountCode: '3320' })
    );
  };

  const depositPartnerCapital: AccountingContextType['depositPartnerCapital'] = ({ partnerId, amount, currency, depositAccountId, date, notes }) => {
    if (amount <= 0) return { success: false, error: 'يجب أن يكون المبلغ أكبر من صفر' };
    const partner = getPartnerConfig(partnerId);
    const depositAcc = accounts.find(a => a.id === depositAccountId) || accounts.find(a => a.code === '1110');
    const capAcc = accounts.find(a => a.code === partner.capitalAccountCode);
    if (!depositAcc || !capAcc) return { success: false, error: 'الحسابات المطلوبة غير موجودة' };
    const sym = currency === 'SYP' ? 'ل.س' : '$';
    return addJournalEntry({
      entryNumber: `JE-CAP-${Date.now().toString().slice(-6)}`,
      date,
      notes: notes || `إيداع رأس مال من الشريك ${partner.name}`,
      currency,
      currencySymbol: sym,
      sourceType: 'partner_capital',
      sourceId: partnerId,
      lines: [
        { accountId: depositAcc.id, accountCode: depositAcc.code, accountName: depositAcc.name, description: `إيداع رأس مال (${partner.name})`, debit: amount, credit: 0 },
        { accountId: capAcc.id, accountCode: capAcc.code, accountName: capAcc.name, description: `زيادة رأس مال ${partner.name}`, debit: 0, credit: amount, partnerId },
      ],
    });
  };

  const repayPartnerDebt: AccountingContextType['repayPartnerDebt'] = ({ partnerId, amount, currency, fundingAccountId, date, notes }) => {
    if (amount <= 0) return { success: false, error: 'يجب أن يكون المبلغ أكبر من صفر' };
    const partner = getPartnerConfig(partnerId);
    const payAcc = accounts.find(a => a.code === partner.payableAccountCode);
    const fundAcc = accounts.find(a => a.id === fundingAccountId) || accounts.find(a => a.code === '1110');
    if (!payAcc || !fundAcc) return { success: false, error: 'الحسابات المطلوبة غير موجودة' };
    const sym = currency === 'SYP' ? 'ل.س' : '$';
    return addJournalEntry({
      entryNumber: `JE-REP-${Date.now().toString().slice(-6)}`,
      date,
      notes: notes || `تسديد مستحقات الشريك ${partner.name}`,
      currency,
      currencySymbol: sym,
      sourceType: 'partner_repayment',
      sourceId: partnerId,
      lines: [
        { accountId: payAcc.id, accountCode: payAcc.code, accountName: payAcc.name, description: `تسديد مستحقات ${partner.name}`, debit: amount, credit: 0, partnerId },
        { accountId: fundAcc.id, accountCode: fundAcc.code, accountName: fundAcc.name, description: `صرف تسديد للشريك ${partner.name}`, debit: 0, credit: amount },
      ],
    });
  };

  const recordPartnerDrawing: AccountingContextType['recordPartnerDrawing'] = ({ partnerId, amount, currency, fundingAccountId, date, notes }) => {
    if (amount <= 0) return { success: false, error: 'يجب أن يكون المبلغ أكبر من صفر' };
    const partner = getPartnerConfig(partnerId);
    const drawAcc = accounts.find(a => a.code === partner.drawingsAccountCode);
    const fundAcc = accounts.find(a => a.id === fundingAccountId) || accounts.find(a => a.code === '1110');
    if (!drawAcc || !fundAcc) return { success: false, error: 'الحسابات المطلوبة غير موجودة' };
    const sym = currency === 'SYP' ? 'ل.س' : '$';
    return addJournalEntry({
      entryNumber: `JE-DRW-${Date.now().toString().slice(-6)}`,
      date,
      notes: notes || `مسحوبات شخصية للشريك ${partner.name}`,
      currency,
      currencySymbol: sym,
      sourceType: 'partner_drawing',
      sourceId: partnerId,
      lines: [
        { accountId: drawAcc.id, accountCode: drawAcc.code, accountName: drawAcc.name, description: `مسحوبات شخصية (${partner.name})`, debit: amount, credit: 0, partnerId },
        { accountId: fundAcc.id, accountCode: fundAcc.code, accountName: fundAcc.name, description: `صرف مسحوبات ${partner.name}`, debit: 0, credit: amount },
      ],
    });
  };

  const recordPartnerPersonalUse: AccountingContextType['recordPartnerPersonalUse'] = ({
    partnerId,
    itemType,
    productId,
    quantity,
    amount,
    currency,
    productionSource = 'dtf',
    date,
    notes,
  }) => {
    const partner = getPartnerConfig(partnerId);
    const payAcc = accounts.find(a => a.code === partner.payableAccountCode);
    if (!payAcc) return { success: false, error: `حساب مستحقات الشريك (${partner.payableAccountCode}) غير موجود` };

    if (itemType === 'product') {
      const prod = products.find(p => p.id === productId);
      if (!prod) return { success: false, error: 'يرجى اختيار البضاعة من المخزون' };
      const qty = Number(quantity) || 0;
      if (qty <= 0) return { success: false, error: 'يرجى إدخال كمية صالحة أكبر من صفر' };
      if ((Number(prod.quantity) || 0) < qty) {
        return { success: false, error: `الكمية المتوفرة من (${prod.name}) هي ${prod.quantity} فقط` };
      }
      const invAcc = accounts.find(a => a.code === '1140');
      if (!invAcc) return { success: false, error: 'حساب المخزون (1140) غير موجود' };
      const effCurrency: Currency = prod.currency || currency;
      const sym = effCurrency === 'SYP' ? 'ل.س' : '$';
      const costAmount = amount > 0
        ? Math.round(amount * 100) / 100
        : Math.round((Number(prod.costPrice) || 0) * qty * 100) / 100;
      if (costAmount <= 0) return { success: false, error: 'قيمة رأس مال القطعة صفر، يرجى التأكد من تكلفة البضاعة' };

      adjustProductStock(prod.id, -qty, `سحب شخصي للشريك ${partner.name}: ${prod.name}`, false);
      return addJournalEntry({
        entryNumber: `JE-PDRW-${Date.now().toString().slice(-6)}`,
        date,
        notes: notes?.trim() || `سحب شخصي من المخزون (${partner.name}): ${prod.name} × ${qty} بسعر رأس المال`,
        currency: effCurrency,
        currencySymbol: sym,
        sourceType: 'partner_drawing',
        sourceId: partnerId,
        lines: [
          { accountId: payAcc.id, accountCode: payAcc.code, accountName: payAcc.name, description: `خصم سحب بضاعة من ديون ${partner.name} (${prod.name} × ${qty})`, debit: costAmount, credit: 0, partnerId },
          { accountId: invAcc.id, accountCode: invAcc.code, accountName: invAcc.name, description: `صرف مخزون شخصي (${prod.name} × ${qty})`, debit: 0, credit: costAmount },
        ],
      });
    }

    // Personal print / custom job
    const totalAmt = Math.round((Number(amount) || 0) * 100) / 100;
    if (totalAmt <= 0) return { success: false, error: 'يجب أن تكون قيمة الطباعة الشخصية أكبر من صفر' };
    const revCode = productionSource === 'dtf' ? '4110' : productionSource === 'uv' ? '4120' : '4100';
    const revAcc = accounts.find(a => a.code === revCode) || accounts.find(a => a.code === '4100') || accounts.find(a => a.category === 'revenue');
    if (!revAcc) return { success: false, error: 'حساب الإيراد / التشغيل غير موجود' };
    const sym = currency === 'SYP' ? 'ل.س' : '$';
    return addJournalEntry({
      entryNumber: `JE-PPRT-${Date.now().toString().slice(-6)}`,
      date,
      notes: notes?.trim() || `طباعة شخصية (${partner.name}) — ${productionSource.toUpperCase()}`,
      currency,
      currencySymbol: sym,
      sourceType: 'partner_drawing',
      sourceId: partnerId,
      lines: [
        { accountId: payAcc.id, accountCode: payAcc.code, accountName: payAcc.name, description: `خصم طباعة شخصية من ديون ${partner.name}`, debit: totalAmt, credit: 0, partnerId },
        { accountId: revAcc.id, accountCode: revAcc.code, accountName: revAcc.name, description: `طباعة داخلية/شخصية (${partner.name})`, debit: 0, credit: totalAmt },
      ],
    });
  };

  const convertPartnerDebtToCapital: AccountingContextType['convertPartnerDebtToCapital'] = ({ partnerId, amount, currency, date, notes }) => {
    if (amount <= 0) return { success: false, error: 'يجب أن يكون المبلغ أكبر من صفر' };
    const partner = getPartnerConfig(partnerId);
    const payAcc = accounts.find(a => a.code === partner.payableAccountCode);
    const capAcc = accounts.find(a => a.code === partner.capitalAccountCode);
    if (!payAcc || !capAcc) return { success: false, error: 'الحسابات المطلوبة غير موجودة' };
    const sym = currency === 'SYP' ? 'ل.س' : '$';
    return addJournalEntry({
      entryNumber: `JE-CONV-${Date.now().toString().slice(-6)}`,
      date,
      notes: notes || `تحويل مستحقات ${partner.name} إلى رأس مال`,
      currency,
      currencySymbol: sym,
      sourceType: 'partner_capital',
      sourceId: partnerId,
      lines: [
        { accountId: payAcc.id, accountCode: payAcc.code, accountName: payAcc.name, description: `إقفال مستحقات للتحويل لرأس مال (${partner.name})`, debit: amount, credit: 0, partnerId },
        { accountId: capAcc.id, accountCode: capAcc.code, accountName: capAcc.name, description: `زيادة رأس مال ${partner.name}`, debit: 0, credit: amount, partnerId },
      ],
    });
  };

  const distributeProfits: AccountingContextType['distributeProfits'] = ({ currency, from, to, date, notes }) => {
    const existingDistForCurrency = journalEntries.filter(
      j => j.status !== 'reversed' && j.sourceType === 'profit_distribution' && (j.currency || 'USD') === currency
    );
    const distSourceId = `dist_${currency}_${from || 'start'}_${to || date}`;
    if (existingDistForCurrency.some(j => j.sourceId === distSourceId)) {
      return { success: false, error: 'تم توزيع أرباح هذه الفترة بنفس العملة مسبقاً' };
    }

    const rev = accounts.filter(a => a.category === 'revenue').reduce((s, a) => s + getAccountBalance(a.id, { currency, from, to, excludeClosing: true }), 0);
    const exp = accounts.filter(a => a.category === 'expense').reduce((s, a) => s + getAccountBalance(a.id, { currency, from, to, excludeClosing: true }), 0);
    const periodProfit = Math.round((rev - exp) * 100) / 100;
    const retainedAcc = accounts.find(a => a.code === '3200');
    const amjad = getPartnerConfig('amjad');
    const nour = getPartnerConfig('nour');
    const amjadPay = accounts.find(a => a.code === amjad.payableAccountCode);
    const nourPay = accounts.find(a => a.code === nour.payableAccountCode);
    if (!retainedAcc || !amjadPay || !nourPay) return { success: false, error: 'حسابات التوزيع غير مكتملة' };

    const alreadyDistributedInPeriod = existingDistForCurrency
      .filter(j => (!from || j.date >= from) && (!to || j.date <= to))
      .reduce((s, j) => s + j.lines.filter(l => l.accountId === retainedAcc.id).reduce((ls, l) => ls + (Number(l.debit) || 0), 0), 0);
    const distributable = Math.round((periodProfit - alreadyDistributedInPeriod) * 100) / 100;
    if (distributable <= 0) return { success: false, error: 'لا يوجد صافي ربح غير موزّع للتوزيع في هذه الفترة' };

    const amjadShare = Math.round(distributable * (amjad.profitSharePercent / 100) * 100) / 100;
    const nourShare = Math.round((distributable - amjadShare) * 100) / 100;
    const sym = currency === 'SYP' ? 'ل.س' : '$';
    return addJournalEntry({
      entryNumber: `JE-DIST-${Date.now().toString().slice(-6)}`,
      date,
      notes: notes || `اعتماد توزيع أرباح (${amjad.profitSharePercent}% ${amjad.name} / ${nour.profitSharePercent}% ${nour.name})`,
      currency,
      currencySymbol: sym,
      sourceType: 'profit_distribution',
      sourceId: distSourceId,
      lines: [
        { accountId: retainedAcc.id, accountCode: retainedAcc.code, accountName: retainedAcc.name, description: `توزيع أرباح الفترة`, debit: distributable, credit: 0 },
        { accountId: amjadPay.id, accountCode: amjadPay.code, accountName: amjadPay.name, description: `حصة ${amjad.name} (${amjad.profitSharePercent}%)`, debit: 0, credit: amjadShare, partnerId: 'amjad' },
        { accountId: nourPay.id, accountCode: nourPay.code, accountName: nourPay.name, description: `حصة ${nour.name} (${nour.profitSharePercent}%)`, debit: 0, credit: nourShare, partnerId: 'nour' },
      ],
    });
  };

  const closeFiscalYear: AccountingContextType['closeFiscalYear'] = ({ year, currency, date }) => {
    const closeSourceId = `JE-CLOSE-${year}-${currency}`;
    const alreadyClosed = journalEntries.some(
      j => j.status !== 'reversed' && (j.sourceId === closeSourceId || j.entryNumber === closeSourceId)
    );
    if (alreadyClosed) {
      return { success: false, error: `تم إقفال السنة المالية ${year} بعملة ${currency} مسبقاً` };
    }

    const retainedAcc = accounts.find(a => a.code === '3200');
    if (!retainedAcc) return { success: false, error: 'حساب الأرباح المبقاة (3200) غير موجود' };
    const from = `${year}-01-01`;
    const to = `${year}-12-31`;
    const sym = currency === 'SYP' ? 'ل.س' : '$';

    const closingLines: JournalLine[] = [];
    let netYear = 0;

    accounts.filter(a => a.category === 'revenue').forEach(acc => {
      const bal = getAccountBalance(acc.id, { currency, from, to, excludeClosing: true });
      if (Math.abs(bal) > 0.001) {
        netYear += bal;
        closingLines.push({
          accountId: acc.id,
          accountCode: acc.code,
          accountName: acc.name,
          description: `إقفال إيرادات ${year}`,
          debit: bal > 0 ? bal : 0,
          credit: bal < 0 ? Math.abs(bal) : 0,
        });
      }
    });

    accounts.filter(a => a.category === 'expense').forEach(acc => {
      const bal = getAccountBalance(acc.id, { currency, from, to, excludeClosing: true });
      if (Math.abs(bal) > 0.001) {
        netYear -= bal;
        closingLines.push({
          accountId: acc.id,
          accountCode: acc.code,
          accountName: acc.name,
          description: `إقفال مصروفات ${year}`,
          debit: bal < 0 ? Math.abs(bal) : 0,
          credit: bal > 0 ? bal : 0,
        });
      }
    });

    if (closingLines.length > 0 && Math.abs(netYear) > 0.001) {
      closingLines.push({
        accountId: retainedAcc.id,
        accountCode: retainedAcc.code,
        accountName: retainedAcc.name,
        description: `ترحيل صافي نتيجة عام ${year}`,
        debit: netYear < 0 ? Math.abs(netYear) : 0,
        credit: netYear > 0 ? netYear : 0,
      });
      const res = addJournalEntry({
        entryNumber: closeSourceId,
        date,
        notes: `قيد إقفال السنة المالية ${year} (${sym})`,
        currency,
        currencySymbol: sym,
        sourceType: 'closing',
        sourceId: closeSourceId,
        lines: closingLines,
      });
      if (!res.success) return res;
    }

    // Close partner drawings (3310/3320) into capital accounts (3110/3120)
    (['amjad', 'nour'] as const).forEach(pid => {
      const partner = getPartnerConfig(pid);
      const drawAcc = accounts.find(a => a.code === partner.drawingsAccountCode);
      const capAcc = accounts.find(a => a.code === partner.capitalAccountCode);
      if (drawAcc && capAcc) {
        const drawBal = getAccountBalance(drawAcc.id, { currency, to, excludeClosing: true });
        if (drawBal > 0.001) {
          addJournalEntry({
            entryNumber: `JE-CLOSE-DRW-${year}-${pid}`,
            date,
            notes: `إقفال مسحوبات ${partner.name} لعام ${year}`,
            currency,
            currencySymbol: sym,
            sourceType: 'closing',
            sourceId: `${closeSourceId}-DRAWINGS`,
            lines: [
              { accountId: capAcc.id, accountCode: capAcc.code, accountName: capAcc.name, description: `تخفيض رأس مال بالمسحوبات (${year})`, debit: drawBal, credit: 0, partnerId: pid },
              { accountId: drawAcc.id, accountCode: drawAcc.code, accountName: drawAcc.name, description: `إقفال مسحوبات ${partner.name} (${year})`, debit: 0, credit: drawBal, partnerId: pid },
            ],
          });
        }
      }
    });

    return { success: true };
  };

  // Quotation Actions
  const addQuotation = (quotationData: Omit<Quotation, 'id' | 'createdAt'>): Quotation => {
    const id = `quo_${Date.now()}`;
    const newQuotation: Quotation = {
      ...quotationData,
      id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    setQuotations(prev => {
      const updated = [newQuotation, ...prev];
      syncQuotationsToCloud(updated);
      return updated;
    });
    return newQuotation;
  };

  const updateQuotation = (updatedQuote: Quotation) => {
    setQuotations(prev => {
      const withUpdate: Quotation = {
        ...updatedQuote,
        updatedAt: new Date().toISOString()
      };
      const updated = prev.map(q => q.id === updatedQuote.id ? withUpdate : q);
      syncQuotationsToCloud(updated);
      return updated;
    });
  };

  const deleteQuotation = (id: string) => {
    setQuotations(prev => {
      const updated = prev.filter(q => q.id !== id);
      syncQuotationsToCloud(updated);
      return updated;
    });
  };

  const convertQuotationToInvoice = (quotationId: string): Invoice | null => {
    const quote = quotations.find(q => q.id === quotationId);
    if (!quote) return null;

    const custTrimmed = quote.customerName.trim();
    let finalCustId = quote.customerId;
    const existingCust = contacts.find(c => c.name.trim().toLowerCase() === custTrimmed.toLowerCase());
    if (existingCust) {
      finalCustId = existingCust.id;
    } else if (custTrimmed) {
      finalCustId = `cnt_${Date.now()}`;
      addContact({
        name: custTrimmed,
        type: 'customer',
        phone: quote.customerPhone || 'غير مسجل',
        company: quote.customerCompany,
        address: quote.customerAddress,
        balance: 0,
        currency: quote.currency || 'USD',
        currencySymbol: quote.currencySymbol || '$'
      });
    }

    const invoiceNumber = `INV-${Date.now().toString().slice(-6)}`;
    const invoiceItems: InvoiceItem[] = quote.items.map((it, idx) => ({
      id: `item_${Date.now()}_${idx}`,
      productId: it.productId,
      description: it.description + (it.unit ? ` (${it.unit})` : ''),
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      taxRate: it.taxRate || 0,
      total: it.total,
      productionSource: it.productionSource || quote.productionSource
    }));

    const newInvoiceData: Omit<Invoice, 'id' | 'createdAt'> = {
      invoiceNumber,
      customerId: finalCustId || `cnt_${Date.now()}`,
      customerName: custTrimmed,
      date: new Date().toISOString().split('T')[0],
      dueDate: quote.validUntil || new Date().toISOString().split('T')[0],
      items: invoiceItems,
      subtotal: quote.subtotal,
      taxAmount: quote.taxAmount || 0,
      totalAmount: quote.totalAmount,
      currency: quote.currency || 'USD',
      currencySymbol: quote.currencySymbol || '$',
      exchangeRate: quote.exchangeRate,
      equivalentAmount: quote.equivalentAmount,
      productionSource: quote.productionSource || 'general',
      saleType: quote.items.some(i => i.productId) ? 'product' : 'service',
      paymentMethod: 'credit',
      status: 'unpaid',
      paidAmount: 0,
      notes: '',
      internalNotes: quote.internalNotes
    };

    addInvoice(newInvoiceData);

    updateQuotation({
      ...quote,
      status: 'converted',
      convertedInvoiceId: invoiceNumber
    });

    return {
      ...newInvoiceData,
      id: `inv_${Date.now()}`,
      createdAt: new Date().toISOString()
    };
  };

  // Tasks & Workflow Management
  const addTask = (taskData: Omit<Task, 'id' | 'createdAt' | 'taskNumber'>) => {
    const now = new Date();
    const existingNumbers = tasks.map(t => {
      const match = t.taskNumber?.match(/\d+/);
      return match ? parseInt(match[0], 10) : 0;
    });
    const nextNum = existingNumbers.length > 0 ? Math.max(...existingNumbers) + 1 : 1;
    const taskNumber = `TSK-${String(nextNum).padStart(3, '0')}`;
    const newTask: Task = {
      ...taskData,
      id: `tsk_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      taskNumber,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString()
    };
    setTasks(prev => [newTask, ...prev]);
  };

  const updateTask = (updatedTask: Task) => {
    setTasks(prev => prev.map(t => t.id === updatedTask.id ? { ...updatedTask, updatedAt: new Date().toISOString() } : t));
  };

  const deleteTask = (id: string) => {
    setTasks(prev => prev.filter(t => t.id !== id));
  };

  const clearAllTasks = () => {
    setTasks([]);
    localStorage.removeItem(`${STORAGE_KEY}_tasks`);
  };

  const toggleTaskStatus = (id: string, newStatus?: TaskStatus) => {
    setTasks(prev => prev.map(t => {
      if (t.id !== id) return t;
      const nextStatus = newStatus || (t.status === 'completed' ? 'in_progress' : 'completed');
      return {
        ...t,
        status: nextStatus,
        completedAt: nextStatus === 'completed' ? new Date().toISOString() : undefined,
        updatedAt: new Date().toISOString()
      };
    }));
  };

  const toggleSubTask = (taskId: string, subTaskId: string) => {
    setTasks(prev => prev.map(t => {
      if (t.id !== taskId) return t;
      const updatedSubtasks = t.subtasks.map(st => st.id === subTaskId ? { ...st, completed: !st.completed } : st);
      const allDone = updatedSubtasks.length > 0 && updatedSubtasks.every(st => st.completed);
      return {
        ...t,
        subtasks: updatedSubtasks,
        status: allDone ? 'completed' : t.status,
        completedAt: allDone ? (t.completedAt || new Date().toISOString()) : undefined,
        updatedAt: new Date().toISOString()
      };
    }));
  };

  // Helper: build balanced journal lines for an invoice (revenue, AR/cash, same-currency COGS, external cost)
  const buildInvoiceJournalLines = (inv: Invoice): JournalLine[] => {
    const revCode =
      inv.productionSource === 'dtf' ? '4110' :
      inv.productionSource === 'uv' ? '4120' :
      inv.saleType === 'product' ? '4130' : '4100';
    const salesAcc = accounts.find(a => a.code === revCode) || accounts.find(a => a.code === '4100') || accounts.find(a => a.category === 'revenue');
    const paymentAcc = inv.paymentMethod === 'sham_cash'
      ? (accounts.find(a => a.code === '1125') || accounts.find(a => a.name.includes('شام كاش')) || accounts.find(a => a.code === '1110'))
      : inv.paymentMethod === 'bank'
      ? (accounts.find(a => a.code === '1120') || accounts.find(a => a.code === '1110'))
      : (accounts.find(a => a.code === '1110') || accounts.find(a => a.code === '1120'));
    const arAcc = accounts.find(a => a.code === '1130');
    const taxAcc = accounts.find(a => a.code === '2120');
    const lines: JournalLine[] = [];
    const initialPaid = inv.initialPaidAmount !== undefined ? Number(inv.initialPaidAmount) : (Number(inv.paidAmount) || 0);
    const remaining = Math.max(0, inv.totalAmount - initialPaid);
    const taxAmt = Math.max(0, Number(inv.taxAmount) || 0);
    const revAmount = taxAcc && taxAmt > 0 ? Math.max(0, inv.totalAmount - taxAmt) : inv.totalAmount;

    if (salesAcc && inv.totalAmount > 0) {
      if (initialPaid > 0 && paymentAcc) {
        const methodLabel = inv.paymentMethod === 'sham_cash' ? 'محفظة شام كاش' : inv.paymentMethod === 'bank' ? 'حساب بنكي' : 'نقدي (خزينة)';
        lines.push({
          accountId: paymentAcc.id,
          accountCode: paymentAcc.code,
          accountName: paymentAcc.name,
          description: `تحصيل ${methodLabel} - مبيعات ${inv.invoiceNumber}`,
          debit: initialPaid,
          credit: 0,
        });
      }
      if (remaining > 0 && arAcc) {
        lines.push({
          accountId: arAcc.id,
          accountCode: arAcc.code,
          accountName: arAcc.name,
          description: `مستحق عملاء - فاتورة ${inv.invoiceNumber}`,
          debit: remaining,
          credit: 0,
          contactId: inv.customerId,
        });
      }
      if (revAmount > 0) {
        lines.push({
          accountId: salesAcc.id,
          accountCode: salesAcc.code,
          accountName: salesAcc.name,
          description: `إيراد مبيعات فاتورة ${inv.invoiceNumber}`,
          debit: 0,
          credit: revAmount,
        });
      }
      if (taxAcc && taxAmt > 0) {
        lines.push({
          accountId: taxAcc.id,
          accountCode: taxAcc.code,
          accountName: taxAcc.name,
          description: `ضريبة مبيعات فاتورة ${inv.invoiceNumber}`,
          debit: 0,
          credit: taxAmt,
        });
      }
    }

    // Phase 3.3: COGS for product items matching invoice currency (cross-currency COGS posted separately)
    const invCurrency: Currency = inv.currency || 'USD';
    const cogsAcc = accounts.find(a => a.code === '5050') || accounts.find(a => a.code === '5140');
    const invAcc = accounts.find(a => a.code === '1140');
    if (cogsAcc && invAcc) {
      let totalCogs = 0;
      inv.items.forEach(it => {
        if (it.productId && (Number(it.quantity) || 0) > 0) {
          const prod = products.find(p => p.id === it.productId);
          const prodCurr: Currency = prod?.currency || invCurrency;
          if (prodCurr !== invCurrency) return;
          const unitCost = it.costPrice !== undefined ? Number(it.costPrice) : (Number(prod?.costPrice) || 0);
          totalCogs += unitCost * Number(it.quantity);
        }
      });
      totalCogs = Math.round(totalCogs * 100) / 100;
      if (totalCogs > 0) {
        lines.push({
          accountId: cogsAcc.id,
          accountCode: cogsAcc.code,
          accountName: cogsAcc.name,
          description: `تكلفة بضاعة مباعة - فاتورة ${inv.invoiceNumber}`,
          debit: totalCogs,
          credit: 0,
        });
        lines.push({
          accountId: invAcc.id,
          accountCode: invAcc.code,
          accountName: invAcc.name,
          description: `صرف مخزون مباع - فاتورة ${inv.invoiceNumber}`,
          debit: 0,
          credit: totalCogs,
        });
      }
    }

    // Phase 3.4: External printing cost (Debit 5150 / Credit funding account)
    const extCost = Number(inv.externalCost) || 0;
    const extAcc = accounts.find(a => a.code === '5150');
    if (extCost > 0 && extAcc) {
      const { account: creditAcc } = resolveFundingAccount({
        payer: 'abc',
        debitAccount: extAcc,
        paymentMethod: inv.externalPaymentMethod || 'cash',
        isPaid: inv.externalStatus !== 'unpaid',
      });
      lines.push({
        accountId: extAcc.id,
        accountCode: extAcc.code,
        accountName: extAcc.name,
        description: `تكلفة تنفيذ خارجي (${inv.externalSupplierName || 'مطبعة خارجية'}) - ${inv.invoiceNumber}`,
        debit: extCost,
        credit: 0,
      });
      lines.push({
        accountId: creditAcc.id,
        accountCode: creditAcc.code,
        accountName: creditAcc.name,
        description: inv.externalStatus === 'unpaid'
          ? `مستحق مورد خارجي (${inv.externalSupplierName || ''})`
          : `سداد تكلفة خارجية - ${inv.invoiceNumber}`,
        debit: 0,
        credit: extCost,
      });
    }

    return lines;
  };

  // Post separate balanced COGS entries for products whose stock currency differs from invoice currency
  const postCrossCurrencyCogs = (inv: Invoice) => {
    const invCurrency: Currency = inv.currency || 'USD';
    const cogsAcc = accounts.find(a => a.code === '5050') || accounts.find(a => a.code === '5140');
    const invAcc = accounts.find(a => a.code === '1140');
    if (!cogsAcc || !invAcc) return;

    const byProdCurrency = new Map<Currency, number>();
    inv.items.forEach(it => {
      if (!it.productId || (Number(it.quantity) || 0) <= 0) return;
      const prod = products.find(p => p.id === it.productId);
      const prodCurr: Currency = prod?.currency || invCurrency;
      if (prodCurr === invCurrency) return;
      const unitCost = it.costPrice !== undefined ? Number(it.costPrice) : (Number(prod?.costPrice) || 0);
      const cost = unitCost * Number(it.quantity);
      if (cost > 0) {
        byProdCurrency.set(prodCurr, (byProdCurrency.get(prodCurr) || 0) + cost);
      }
    });

    byProdCurrency.forEach((rawCost, prodCurr) => {
      const totalCost = Math.round(rawCost * 100) / 100;
      if (totalCost <= 0) return;
      const sym = prodCurr === 'SYP' ? 'ل.س' : '$';
      addJournalEntry({
        entryNumber: `JE-COGS-${inv.invoiceNumber}-${prodCurr}`,
        date: inv.date,
        reference: inv.invoiceNumber,
        notes: `تكلفة بضاعة مباعة بعملة المخزون (${prodCurr}) - فاتورة ${inv.invoiceNumber}`,
        currency: prodCurr,
        currencySymbol: sym,
        sourceType: 'invoice',
        sourceId: inv.id,
        exchangeRate: inv.exchangeRate || globalExchangeRate,
        lines: [
          { accountId: cogsAcc.id, accountCode: cogsAcc.code, accountName: cogsAcc.name, description: `تكلفة بضاعة مباعة (${prodCurr}) - ${inv.invoiceNumber}`, debit: totalCost, credit: 0 },
          { accountId: invAcc.id, accountCode: invAcc.code, accountName: invAcc.name, description: `صرف مخزون مباع (${prodCurr}) - ${inv.invoiceNumber}`, debit: 0, credit: totalCost },
        ],
      });
    });
  };

  // Add Invoice
  const addInvoice = (invoiceData: Omit<Invoice, 'id' | 'createdAt'>) => {
    const currency: Currency = invoiceData.currency || 'USD';
    const currencySymbol = invoiceData.currencySymbol || (currency === 'SYP' ? 'ل.س' : '$');
    const id = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `inv_${crypto.randomUUID()}`
      : `inv_${Date.now()}`;

    const newInvoice: Invoice = {
      ...invoiceData,
      initialPaidAmount: invoiceData.initialPaidAmount !== undefined ? invoiceData.initialPaidAmount : invoiceData.paidAmount,
      currency,
      currencySymbol,
      exchangeRate: invoiceData.exchangeRate || globalExchangeRate,
      id,
      createdAt: new Date().toISOString()
    };

    setInvoices(prev => [newInvoice, ...prev]);
    syncRowToCloud('accounting_invoices', {
      id: newInvoice.id,
      invoice_number: newInvoice.invoiceNumber,
      customer_id: newInvoice.customerId,
      customer_name: newInvoice.customerName,
      date: newInvoice.date,
      due_date: newInvoice.dueDate,
      currency: newInvoice.currency || 'USD',
      currency_symbol: newInvoice.currencySymbol || '$',
      total_amount: newInvoice.totalAmount,
      paid_amount: newInvoice.paidAmount,
      status: newInvoice.status,
      sale_type: newInvoice.saleType || 'service',
      payment_method: newInvoice.paymentMethod || 'cash',
      data: newInvoice,
      updated_at: new Date().toISOString(),
    });

    // Deduct stock for products sold in this invoice (COGS entry is posted below)
    newInvoice.items.forEach(item => {
      if (item.productId && item.quantity > 0) {
        adjustProductStock(item.productId, -item.quantity, `خصم مبيعات فاتورة ${newInvoice.invoiceNumber}`, false);
      }
    });

    const lines = buildInvoiceJournalLines(newInvoice);
    if (lines.length >= 2) {
      addJournalEntry({
        entryNumber: `JE-INV-${newInvoice.invoiceNumber}`,
        date: newInvoice.date,
        reference: newInvoice.invoiceNumber,
        notes: `إثبات مبيعات الفاتورة ${newInvoice.invoiceNumber} للعميل ${newInvoice.customerName} (${currencySymbol})`,
        currency,
        currencySymbol,
        sourceType: 'invoice',
        sourceId: newInvoice.id,
        exchangeRate: newInvoice.exchangeRate,
        lines
      });
    }
    postCrossCurrencyCogs(newInvoice);
  };

  // Update Invoice (Phase 5.3: reverse only original 'invoice' entry, preserving 'invoice_payment' entries)
  const updateInvoice = (updatedInvoice: Invoice) => {
    const oldInv = invoices.find(i => i.id === updatedInvoice.id);
    if (!oldInv) return;

    const normalizedUpdated: Invoice = {
      ...updatedInvoice,
      initialPaidAmount: updatedInvoice.initialPaidAmount !== undefined
        ? updatedInvoice.initialPaidAmount
        : (oldInv.initialPaidAmount !== undefined ? oldInv.initialPaidAmount : oldInv.paidAmount),
    };

    setInvoices(prev => prev.map(inv => inv.id === normalizedUpdated.id ? normalizedUpdated : inv));
    syncRowToCloud('accounting_invoices', {
      id: normalizedUpdated.id,
      invoice_number: normalizedUpdated.invoiceNumber,
      customer_id: normalizedUpdated.customerId,
      customer_name: normalizedUpdated.customerName,
      date: normalizedUpdated.date,
      due_date: normalizedUpdated.dueDate,
      currency: normalizedUpdated.currency || 'USD',
      currency_symbol: normalizedUpdated.currencySymbol || '$',
      total_amount: normalizedUpdated.totalAmount,
      paid_amount: normalizedUpdated.paidAmount,
      status: normalizedUpdated.status,
      sale_type: normalizedUpdated.saleType || 'service',
      payment_method: normalizedUpdated.paymentMethod || 'cash',
      data: normalizedUpdated,
      updated_at: new Date().toISOString(),
    });

    // Stock adjustments (without extra stock journal entries since COGS handles it)
    oldInv.items.forEach(item => {
      if (item.productId && item.quantity > 0) {
        adjustProductStock(item.productId, item.quantity, `إلغاء خصم لتعديل فاتورة ${oldInv.invoiceNumber}`, false);
      }
    });
    normalizedUpdated.items.forEach(item => {
      if (item.productId && item.quantity > 0) {
        adjustProductStock(item.productId, -item.quantity, `خصم مبيعات معدلة ${normalizedUpdated.invoiceNumber}`, false);
      }
    });

    // Reverse only 'invoice' source entries (keep 'invoice_payment' entries untouched)
    const entriesToReverse = journalEntries.filter(
      j =>
        j.status !== 'reversed' &&
        j.sourceType !== 'reversal' &&
        j.sourceType !== 'invoice_payment' &&
        ((j.sourceId === normalizedUpdated.id && j.sourceType === 'invoice') ||
          (!j.sourceId && (j.reference === normalizedUpdated.invoiceNumber || j.reference === oldInv.invoiceNumber || j.entryNumber === `JE-INV-${oldInv.invoiceNumber}`)))
    );
    entriesToReverse.forEach(j => reverseJournalEntry(j.id, `تعديل الفاتورة ${normalizedUpdated.invoiceNumber}`));

    const lines = buildInvoiceJournalLines(normalizedUpdated);
    if (lines.length >= 2) {
      addJournalEntry({
        entryNumber: `JE-INV-${normalizedUpdated.invoiceNumber}-R${Date.now().toString().slice(-3)}`,
        date: normalizedUpdated.date,
        reference: normalizedUpdated.invoiceNumber,
        notes: `تعديل مبيعات الفاتورة ${normalizedUpdated.invoiceNumber} للعميل ${normalizedUpdated.customerName} (${normalizedUpdated.currencySymbol || '$'})`,
        currency: normalizedUpdated.currency || 'USD',
        currencySymbol: normalizedUpdated.currencySymbol || '$',
        sourceType: 'invoice',
        sourceId: normalizedUpdated.id,
        exchangeRate: normalizedUpdated.exchangeRate || globalExchangeRate,
        lines
      });
    }
    postCrossCurrencyCogs(normalizedUpdated);
  };

  // Phase 5.4: Safe markInvoicePaid (no side effects inside setState updater, supports partial payment)
  const markInvoicePaid = (id: string, depositAccountId?: string, amount?: number, paymentDate?: string) => {
    const inv = invoices.find(i => i.id === id);
    if (!inv || inv.status === 'cancelled') return;

    const unpaidAmount = Math.max(0, inv.totalAmount - inv.paidAmount);
    if (unpaidAmount <= 0) return;

    const payAmount = amount !== undefined ? Math.min(unpaidAmount, Math.max(0, amount)) : unpaidAmount;
    if (payAmount <= 0) return;

    const newPaidAmount = Math.round((inv.paidAmount + payAmount) * 100) / 100;
    const newStatus: Invoice['status'] = newPaidAmount >= inv.totalAmount - 0.01 ? 'paid' : 'partial';

    const updatedInv: Invoice = {
      ...inv,
      status: newStatus,
      paidAmount: newPaidAmount,
    };

    setInvoices(prev => prev.map(i => i.id === id ? updatedInv : i));
    syncRowToCloud('accounting_invoices', {
      id: updatedInv.id,
      invoice_number: updatedInv.invoiceNumber,
      customer_id: updatedInv.customerId,
      customer_name: updatedInv.customerName,
      date: updatedInv.date,
      due_date: updatedInv.dueDate,
      currency: updatedInv.currency || 'USD',
      currency_symbol: updatedInv.currencySymbol || '$',
      total_amount: updatedInv.totalAmount,
      paid_amount: updatedInv.paidAmount,
      status: updatedInv.status,
      sale_type: updatedInv.saleType || 'service',
      payment_method: updatedInv.paymentMethod || 'cash',
      data: updatedInv,
      updated_at: new Date().toISOString(),
    });

    const bankAcc = depositAccountId
      ? accounts.find(a => a.id === depositAccountId)
      : (accounts.find(a => a.code === '1120') || accounts.find(a => a.code === '1110'));
    const arAcc = accounts.find(a => a.code === '1130');
    const invSym = inv.currencySymbol || (inv.currency === 'SYP' ? 'ل.س' : '$');

    if (bankAcc && arAcc) {
      addJournalEntry({
        entryNumber: `JE-PAY-${inv.invoiceNumber}-${Date.now().toString().slice(-3)}`,
        date: paymentDate || new Date().toISOString().split('T')[0],
        reference: inv.invoiceNumber,
        notes: `${newStatus === 'paid' ? 'سداد كامل' : 'دفعة جزئية'} للفاتورة ${inv.invoiceNumber} (${invSym})`,
        currency: inv.currency || 'USD',
        currencySymbol: invSym,
        sourceType: 'invoice_payment',
        sourceId: inv.id,
        exchangeRate: inv.exchangeRate || globalExchangeRate,
        lines: [
          {
            accountId: bankAcc.id,
            accountCode: bankAcc.code,
            accountName: bankAcc.name,
            description: `تحصيل فاتورة ${inv.invoiceNumber}`,
            debit: payAmount,
            credit: 0,
          },
          {
            accountId: arAcc.id,
            accountCode: arAcc.code,
            accountName: arAcc.name,
            description: `تخفيض ذمة العميل ${inv.customerName}`,
            debit: 0,
            credit: payAmount,
            contactId: inv.customerId,
          },
        ],
      });
    }
  };

  // Phase 5.2: Cancel invoice instead of hard delete + reverse entries + restore stock
  const deleteInvoice = (id: string) => {
    const inv = invoices.find(i => i.id === id);
    if (!inv || inv.status === 'cancelled') return;

    inv.items.forEach(item => {
      if (item.productId && item.quantity > 0) {
        adjustProductStock(item.productId, item.quantity, `استرجاع مخزون بسبب إلغاء الفاتورة ${inv.invoiceNumber}`, false);
      }
    });

    reverseEntriesBySource(inv.id, [inv.invoiceNumber, `JE-INV-${inv.invoiceNumber}`, `JE-PAY-${inv.invoiceNumber}`], `إلغاء الفاتورة ${inv.invoiceNumber}`);

    const cancelledInv: Invoice = { ...inv, status: 'cancelled' };
    setInvoices(prev => prev.map(i => i.id === id ? cancelledInv : i));
    syncRowToCloud('accounting_invoices', {
      id: cancelledInv.id,
      invoice_number: cancelledInv.invoiceNumber,
      customer_id: cancelledInv.customerId,
      customer_name: cancelledInv.customerName,
      date: cancelledInv.date,
      due_date: cancelledInv.dueDate,
      currency: cancelledInv.currency || 'USD',
      currency_symbol: cancelledInv.currencySymbol || '$',
      total_amount: cancelledInv.totalAmount,
      paid_amount: cancelledInv.paidAmount,
      status: cancelledInv.status,
      sale_type: cancelledInv.saleType || 'service',
      payment_method: cancelledInv.paymentMethod || 'cash',
      data: cancelledInv,
      updated_at: new Date().toISOString(),
    });
  };

  // Add Expense (Phase 2.4: uses resolveFundingAccount so partner-paid expenses credit 2141/2142 or 3110/3120!)
  const addExpense = (expData: Omit<ExpenseBill, 'id' | 'createdAt'>) => {
    const currency: Currency = expData.currency || 'USD';
    const currencySymbol = expData.currencySymbol || (currency === 'SYP' ? 'ل.س' : '$');
    const paidBy = expData.paidBy || 'abc';
    const partnersList = companySettings.partners || initialCompanySettings.partners || [];
    const partnerObj = partnersList.find(p => p.id === paidBy);
    const id = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? `exp_${crypto.randomUUID()}`
      : `exp_${Date.now()}`;

    const newExp: ExpenseBill = {
      ...expData,
      currency,
      currencySymbol,
      paidBy,
      exchangeRate: expData.exchangeRate || globalExchangeRate,
      id,
      createdAt: new Date().toISOString()
    };

    setExpenses(prev => [newExp, ...prev]);
    syncRowToCloud('accounting_expenses', {
      id: newExp.id,
      bill_number: newExp.billNumber,
      vendor_id: newExp.vendorId,
      vendor_name: newExp.vendorName,
      date: newExp.date,
      category: newExp.accountId,
      currency: newExp.currency,
      currency_symbol: newExp.currencySymbol,
      total_amount: newExp.amount,
      paid_amount: newExp.status === 'paid' ? newExp.amount : 0,
      status: newExp.status,
      data: newExp,
      updated_at: new Date().toISOString(),
    });

    const expAcc = accounts.find(a => a.id === newExp.accountId) || accounts.find(a => a.category === 'expense');
    if (expAcc) {
      const { account: creditAcc, partnerId } = resolveFundingAccount({
        payer: paidBy,
        debitAccount: expAcc,
        paymentMethod: newExp.paymentMethod,
        isPaid: newExp.status === 'paid',
      });
      const payerLabel = partnerObj ? `بواسطة ${partnerObj.name}` : 'شركة ABC';
      addJournalEntry({
        entryNumber: `JE-${newExp.billNumber}`,
        date: newExp.date,
        reference: newExp.billNumber,
        notes: `تسجيل مصروف: ${newExp.notes || newExp.vendorName} [${payerLabel}] (${currencySymbol})`,
        currency,
        currencySymbol,
        sourceType: 'expense',
        sourceId: newExp.id,
        exchangeRate: newExp.exchangeRate,
        lines: [
          {
            accountId: expAcc.id,
            accountCode: expAcc.code,
            accountName: expAcc.name,
            description: newExp.notes || 'مصروف تشغيلي',
            debit: newExp.amount,
            credit: 0,
          },
          {
            accountId: creditAcc.id,
            accountCode: creditAcc.code,
            accountName: creditAcc.name,
            description: partnerObj
              ? `تمويل بواسطة الشريك ${partnerObj.name}`
              : newExp.status === 'paid'
              ? 'تسديد من خزينة الشركة'
              : `التزام مستحق للمورد ${newExp.vendorName}`,
            debit: 0,
            credit: newExp.amount,
            contactId: !partnerObj && newExp.status !== 'paid' ? newExp.vendorId : undefined,
            partnerId,
          },
        ],
      });
    }
  };

  // Phase 5.3: Update Expense via reversal + new entry
  const updateExpense = (updatedExp: ExpenseBill) => {
    setExpenses(prev => prev.map(e => e.id === updatedExp.id ? updatedExp : e));
    syncRowToCloud('accounting_expenses', {
      id: updatedExp.id,
      bill_number: updatedExp.billNumber,
      vendor_id: updatedExp.vendorId,
      vendor_name: updatedExp.vendorName,
      date: updatedExp.date,
      category: updatedExp.accountId,
      currency: updatedExp.currency,
      currency_symbol: updatedExp.currencySymbol,
      total_amount: updatedExp.amount,
      paid_amount: updatedExp.status === 'paid' ? updatedExp.amount : 0,
      status: updatedExp.status,
      data: updatedExp,
      updated_at: new Date().toISOString(),
    });

    reverseEntriesBySource(updatedExp.id, [updatedExp.billNumber, `JE-${updatedExp.billNumber}`], `تعديل المصروف ${updatedExp.billNumber}`);

    const expAcc = accounts.find(a => a.id === updatedExp.accountId) || accounts.find(a => a.category === 'expense');
    const paidBy = updatedExp.paidBy || 'abc';
    const partnersList = companySettings.partners || initialCompanySettings.partners || [];
    const partnerObj = partnersList.find(p => p.id === paidBy);

    if (expAcc) {
      const { account: creditAcc, partnerId } = resolveFundingAccount({
        payer: paidBy,
        debitAccount: expAcc,
        paymentMethod: updatedExp.paymentMethod,
        isPaid: updatedExp.status === 'paid',
      });
      const payerLabel = partnerObj ? `بواسطة ${partnerObj.name}` : 'شركة ABC';
      addJournalEntry({
        entryNumber: `JE-${updatedExp.billNumber}-R${Date.now().toString().slice(-3)}`,
        date: updatedExp.date,
        reference: updatedExp.billNumber,
        notes: `تعديل مصروف: ${updatedExp.notes || updatedExp.vendorName} [${payerLabel}] (${updatedExp.currencySymbol || '$'})`,
        currency: updatedExp.currency || 'USD',
        currencySymbol: updatedExp.currencySymbol || '$',
        sourceType: 'expense',
        sourceId: updatedExp.id,
        exchangeRate: updatedExp.exchangeRate || globalExchangeRate,
        lines: [
          {
            accountId: expAcc.id,
            accountCode: expAcc.code,
            accountName: expAcc.name,
            description: updatedExp.notes || 'مصروف تشغيلي',
            debit: updatedExp.amount,
            credit: 0,
          },
          {
            accountId: creditAcc.id,
            accountCode: creditAcc.code,
            accountName: creditAcc.name,
            description: partnerObj
              ? `تمويل بواسطة الشريك ${partnerObj.name}`
              : updatedExp.status === 'paid'
              ? 'تسديد من خزينة الشركة'
              : `التزام مستحق للمورد ${updatedExp.vendorName}`,
            debit: 0,
            credit: updatedExp.amount,
            contactId: !partnerObj && updatedExp.status !== 'paid' ? updatedExp.vendorId : undefined,
            partnerId,
          },
        ],
      });
    }
  };

  // Phase 5.2: Delete Expense reverses linked journal entry instead of deleting it
  const deleteExpense = (id: string) => {
    const target = expenses.find(e => e.id === id);
    if (target) {
      reverseEntriesBySource(target.id, [target.billNumber, `JE-${target.billNumber}`], `حذف المصروف ${target.billNumber}`);
    }
    setExpenses(prev => prev.filter(e => e.id !== id));
    deleteRowFromCloud('accounting_expenses', id);
  };

  // Phase 5.3: Update Journal Entry via reversal + new entry
  const updateJournalEntry = (updated: JournalEntry): { success: boolean; error?: string } => {
    const totalDebit = updated.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
    const totalCredit = updated.lines.reduce((s, l) => s + (Number(l.credit) || 0), 0);
    if (Math.abs(totalDebit - totalCredit) >= 0.01) {
      return { success: false, error: 'القيد غير متوازن: مجموع المدين يجب أن يساوي مجموع الدائن.' };
    }

    reverseJournalEntry(updated.id, 'تعديل القيد اليدوي');
    return addJournalEntry({
      entryNumber: `${updated.entryNumber}-R`,
      date: updated.date,
      reference: updated.reference,
      notes: updated.notes,
      currency: updated.currency || 'USD',
      currencySymbol: updated.currencySymbol || '$',
      lines: updated.lines,
      sourceType: updated.sourceType || 'manual',
      sourceId: updated.sourceId,
      exchangeRate: updated.exchangeRate || globalExchangeRate,
    });
  };

  // Phase 5.2: Delete Journal Entry uses reversal (never hard-delete)
  const deleteJournalEntry = (id: string, reason = 'إلغاء قيد يدوي') => {
    reverseJournalEntry(id, reason);
  };

  // Contacts
  const addContact = (contactData: Omit<Contact, 'id' | 'createdAt'>) => {
    const newContact: Contact = {
      ...contactData,
      id: `cnt_${Date.now()}`,
      createdAt: new Date().toISOString().split('T')[0]
    };
    setContacts(prev => [...prev, newContact]);
    syncRowToCloud('accounting_contacts', {
      id: newContact.id,
      name: newContact.name,
      type: newContact.type,
      phone: newContact.phone || '',
      currency: newContact.currency || 'USD',
      data: newContact,
      updated_at: new Date().toISOString(),
    });
  };

  const updateContact = (updated: Contact) => {
    setContacts(prev => prev.map(c => c.id === updated.id ? updated : c));
    syncRowToCloud('accounting_contacts', {
      id: updated.id,
      name: updated.name,
      type: updated.type,
      phone: updated.phone || '',
      currency: updated.currency || 'USD',
      data: updated,
      updated_at: new Date().toISOString(),
    });
  };

  const deleteContact = (id: string) => {
    setContacts(prev => prev.filter(c => c.id !== id));
    deleteRowFromCloud('accounting_contacts', id);
  };

  const updateCompanySettings = (settings: CompanySettings) => {
    setCompanySettings(settings);
    syncRowToCloud('accounting_settings', {
      id: 'default',
      data: settings,
      updated_at: new Date().toISOString(),
    });
  };

  const resetToDefaultData = async () => {
    setAccounts(initialAccounts);
    setJournalEntries([]);
    setInvoices([]);
    setExpenses([]);
    setContacts([]);
    setProducts(initialProducts);
    setAssets(initialAssets);
    setQuotations(initialQuotations);
    setTasks(initialTasks);
    setCompanySettings(initialCompanySettings);
    localStorage.removeItem(`${STORAGE_KEY}_accounts`);
    localStorage.removeItem(`${STORAGE_KEY}_journal`);
    localStorage.removeItem(`${STORAGE_KEY}_invoices`);
    localStorage.removeItem(`${STORAGE_KEY}_expenses`);
    localStorage.removeItem(`${STORAGE_KEY}_contacts`);
    localStorage.removeItem(`${STORAGE_KEY}_products`);
    localStorage.removeItem(`${STORAGE_KEY}_assets`);
    localStorage.removeItem(`${STORAGE_KEY}_quotations`);
    localStorage.removeItem(`${STORAGE_KEY}_tasks`);
    localStorage.removeItem(`${STORAGE_KEY}_settings`);

    // Wipe from cloud if configured
    const client = getSupabaseClient();
    if (client) {
      try {
        await Promise.all([
          client.from('accounting_invoices').delete().neq('id', '___none___'),
          client.from('accounting_expenses').delete().neq('id', '___none___'),
          client.from('accounting_contacts').delete().neq('id', '___none___'),
          client.from('accounting_journal').delete().neq('id', '___none___'),
          client.from('accounting_accounts').delete().neq('id', '___none___'),
        ]);
        // Reset products and assets in cloud
        await client.from('accounting_settings').upsert([
          {
            id: 'inventory_products',
            data: initialProducts,
            updated_at: new Date().toISOString(),
          },
          {
            id: 'fixed_assets',
            data: initialAssets,
            updated_at: new Date().toISOString(),
          }
        ]);
        // Re-upload zeroed accounts
        await client.from('accounting_accounts').upsert(
          initialAccounts.map(a => ({
            id: a.id,
            code: a.code,
            name: a.name,
            category: a.category,
            data: a,
            updated_at: new Date().toISOString(),
          }))
        );
      } catch (e) {
        console.warn('Error clearing cloud data:', e);
      }
    }
  };


  const exportDataJSON = () => {
    const fullBackup = {
      version: '1.0',
      exportDate: new Date().toISOString(),
      companySettings,
      accounts,
      journalEntries,
      invoices,
      expenses,
      contacts,
      products,
      assets,
      quotations,
      tasks
    };
    return JSON.stringify(fullBackup, null, 2);
  };

  const importDataJSON = (jsonStr: string): boolean => {
    try {
      const data = JSON.parse(jsonStr);
      if (data.accounts && data.journalEntries) {
        setAccounts(data.accounts);
        setJournalEntries(data.journalEntries);
        if (data.invoices) setInvoices(data.invoices);
        if (data.expenses) setExpenses(data.expenses);
        if (data.contacts) setContacts(data.contacts);
        if (data.products) setProducts(data.products);
        if (data.assets) setAssets(data.assets);
        if (data.quotations) setQuotations(data.quotations);
        if (data.tasks) setTasks(data.tasks);
        if (data.companySettings) setCompanySettings(data.companySettings);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // Metrics computation strictly from Journal Entries per currency
  const getMetricsForCurrency = (curr: Currency): CurrencyMetrics => {
    const revenue = accounts
      .filter(a => a.category === 'revenue')
      .reduce((sum, a) => sum + getAccountBalance(a.id, { currency: curr }), 0);

    const expenseTotal = accounts
      .filter(a => a.category === 'expense')
      .reduce((sum, a) => sum + getAccountBalance(a.id, { currency: curr }), 0);

    const profit = revenue - expenseTotal;

    const arAcc = accounts.find(a => a.code === '1130');
    const apAcc = accounts.find(a => a.code === '2110');
    const receivables = arAcc ? getAccountBalance(arAcc.id, { currency: curr }) : 0;
    const payables = apAcc ? getAccountBalance(apAcc.id, { currency: curr }) : 0;

    const invList = invoices.filter(inv => (inv.currency || 'USD') === curr && inv.status !== 'cancelled');
    const expList = expenses.filter(exp => (exp.currency || 'USD') === curr);

    return {
      revenue,
      expenses: expenseTotal,
      netProfit: profit,
      receivables,
      payables,
      invoicesCount: invList.length,
      expensesCount: expList.length
    };
  };

  const metricsByCurrency = {
    USD: getMetricsForCurrency('USD'),
    SYP: getMetricsForCurrency('SYP')
  };

  const totalRevenue = metricsByCurrency.USD.revenue;
  const totalExpenses = metricsByCurrency.USD.expenses;
  const netProfit = metricsByCurrency.USD.netProfit;

  const cashAndBank = accounts
    .filter(a => ['1110', '1120', '1125'].includes(a.code) || a.name.includes('شام كاش'))
    .reduce((sum, a) => sum + getAccountBalance(a.id, { currency: 'USD' }), 0);

  const accountsReceivable = metricsByCurrency.USD.receivables;
  const accountsPayable = metricsByCurrency.USD.payables;

  const totalAssets = accounts
    .filter(a => a.category === 'asset')
    .reduce((sum, a) => {
      const bal = getAccountBalance(a.id, { currency: 'USD' });
      return sum + (a.type === 'debit' ? bal : -bal);
    }, 0);

  const totalLiabilities = accounts
    .filter(a => a.category === 'liability')
    .reduce((sum, a) => {
      const bal = getAccountBalance(a.id, { currency: 'USD' });
      return sum + (a.type === 'credit' ? bal : -bal);
    }, 0);

  const totalEquity = accounts
    .filter(a => a.category === 'equity')
    .reduce((sum, a) => {
      const bal = getAccountBalance(a.id, { currency: 'USD' });
      return sum + (a.type === 'credit' ? bal : -bal);
    }, 0) + netProfit;

  return (
    <AccountingContext.Provider value={{
      accounts,
      journalEntries,
      invoices,
      expenses,
      contacts,
      products,
      assets,
      quotations,
      companySettings,
      globalExchangeRate,
      setGlobalExchangeRate,
      cloudSyncStatus,
      cloudSyncMessage,
      isCloudEnabled,
      cloudUserEmail,
      signInWithCloudEmail,
      signOutCloud,
      refreshFromCloud,
      pushAllToCloud,
      addAccount,
      deleteAccount,
      addJournalEntry,
      addInvoice,
      updateInvoice,
      markInvoicePaid,
      deleteInvoice,
      addExpense,
      updateExpense,
      deleteExpense,
      updateJournalEntry,
      deleteJournalEntry,
      addContact,
      updateContact,
      deleteContact,
      addProduct,
      addBatchProducts,
      updateProduct,
      updateProductPayer,
      deleteProduct,
      adjustProductStock,
      addAsset,
      updateAsset,
      deleteAsset,
      addQuotation,
      updateQuotation,
      deleteQuotation,
      convertQuotationToInvoice,
      tasks,
      addTask,
      updateTask,
      deleteTask,
      clearAllTasks,
      toggleTaskStatus,
      toggleSubTask,
      updateCompanySettings,
      resetToDefaultData,
      exportDataJSON,
      importDataJSON,
      getAccountBalance,
      getContactBalance,
      reverseJournalEntry,
      resolveFundingAccount,
      runMonthlyDepreciation,
      depositPartnerCapital,
      repayPartnerDebt,
      recordPartnerDrawing,
      recordPartnerPersonalUse,
      convertPartnerDebtToCapital,
      distributeProfits,
      closeFiscalYear,
      metrics: {
        totalRevenue,
        totalExpenses,
        netProfit,
        cashAndBank,
        accountsReceivable,
        accountsPayable,
        totalAssets,
        totalLiabilities,
        totalEquity
      },
      metricsByCurrency
    }}>
      {children}
    </AccountingContext.Provider>
  );
};

export const useAccounting = () => {
  const context = useContext(AccountingContext);
  if (!context) {
    throw new Error('useAccounting must be used within an AccountingProvider');
  }
  return context;
};
