export type AccountCategory = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';

export interface Account {
  id: string;
  code: string;
  name: string;
  category: AccountCategory;
  type: 'debit' | 'credit';
  balance: number; // Legacy field kept for backward compatibility only — balances are computed from journalEntries
  description?: string;
  parentId?: string | null;
  isSystem?: boolean;
  partnerId?: 'amjad' | 'nour';
  hiddenInUI?: boolean;
}

export interface JournalLine {
  accountId: string;
  accountName: string;
  accountCode: string;
  description: string;
  debit: number;
  credit: number;
  contactId?: string; // للعملاء والموردين
  partnerId?: string; // 'amjad' | 'nour'
}

export type Currency = 'USD' | 'SYP';

export type JournalSourceType =
  | 'invoice'
  | 'invoice_payment'
  | 'expense'
  | 'product_purchase'
  | 'asset'
  | 'depreciation'
  | 'partner_capital'
  | 'partner_repayment'
  | 'partner_drawing'
  | 'profit_distribution'
  | 'closing'
  | 'manual'
  | 'correction'
  | 'reversal';

export interface JournalEntry {
  id: string;
  entryNumber: string;
  date: string;
  reference?: string;
  notes: string;
  currency?: Currency;
  currencySymbol?: string;
  lines: JournalLine[];
  sourceType?: JournalSourceType;
  sourceId?: string;
  status?: 'posted' | 'reversed';
  reversalOf?: string;
  exchangeRate?: number;
  createdBy?: string;
  createdAt: string;
}

export type ProductionSource = 'uv' | 'dtf' | 'laser' | 'press' | 'regular_print' | 'external' | 'general';

export interface ProductionSourceInfo {
  id: ProductionSource;
  label: string;
  icon: string;
  description: string;
  badgeBg: string;
  badgeColor: string;
  badgeBorder: string;
}

export const PRODUCTION_SOURCES: ProductionSourceInfo[] = [
  {
    id: 'dtf',
    label: 'طابعة ألبسة DTF',
    icon: '👕',
    description: 'طباعة حرارية للملابس والأقمشة والتيشرتات والأعلام',
    badgeBg: '#d1fae5',
    badgeColor: '#047857',
    badgeBorder: '#6ee7b7'
  },
  {
    id: 'uv',
    label: 'ماكينة UV مسطحة',
    icon: '🖨️',
    description: 'طباعة مسطحة / أسطح صلبة وأكريليك وخشب وهدايا',
    badgeBg: '#ede9fe',
    badgeColor: '#6d28d9',
    badgeBorder: '#c4b5fd'
  },
  {
    id: 'laser',
    label: 'ماكينة ليزر صغيرة',
    icon: '⚡',
    description: 'قص ونقش وحفر ليزري على الخشب والأكريليك والجلود والدروع',
    badgeBg: '#fef3c7',
    badgeColor: '#b45309',
    badgeBorder: '#fde68a'
  },
  {
    id: 'press',
    label: 'مكبس حراري 8*1',
    icon: '♨️',
    description: 'كبس حراري وتثبيت طباعة على التيشرتات والأكواب والدروع',
    badgeBg: '#fef2f2',
    badgeColor: '#dc2626',
    badgeBorder: '#fecaca'
  },
  {
    id: 'regular_print',
    label: 'طابعة عادية (ورق ومستندات)',
    icon: '📄',
    description: 'طباعة ورقية ومستندات وفواتير وتصوير وملفات',
    badgeBg: '#e0f2fe',
    badgeColor: '#0369a1',
    badgeBorder: '#bae6fd'
  },
  {
    id: 'external',
    label: 'مصدر خارجي',
    icon: '🌐',
    description: 'تنفيذ لدى ورش ومطابع خارجية أو موردين معتمدين',
    badgeBg: '#fff7ed',
    badgeColor: '#c2410c',
    badgeBorder: '#fed7aa'
  },
  {
    id: 'general',
    label: 'بضاعة عامة / بدون طباعة',
    icon: '📦',
    description: 'مبيعات المخزن المباشرة أو خدمات عامة متنوعة',
    badgeBg: '#f1f5f9',
    badgeColor: '#475569',
    badgeBorder: '#cbd5e1'
  }
];

export const getProductionSourceDetails = (source?: ProductionSource): ProductionSourceInfo => {
  return PRODUCTION_SOURCES.find(s => s.id === source) || PRODUCTION_SOURCES[6];
};

export type AssetCategory = 'printers' | 'heat_press' | 'laser' | 'equipment' | 'leasehold' | 'vehicles' | 'other';

export interface Asset {
  id: string;
  code: string;
  name: string;
  category: AssetCategory;
  productionSourceKey?: ProductionSource; // 'dtf' | 'uv' | 'press' | 'general'
  purchasePrice: number;
  currency: Currency;
  currencySymbol: string;
  purchaseDate: string;
  supplier: string;
  invoiceRef?: string;
  status: 'active' | 'maintenance' | 'standby';
  description?: string;
  serialNumber?: string;
  notes?: string;
  accountCode?: string; // 1210/1220/1230/1240/1250
  paidBy?: ExpensePayer;
  paymentMethod?: 'cash' | 'bank' | 'sham_cash' | 'credit';
  usefulLifeMonths?: number; // افتراضي: ماكينات 60، كمبيوتر 36، ديكور 60، سيارات 96
  salvageValue?: number; // القيمة المتبقية، افتراضي 0
  depreciationStartDate?: string;
  createdAt: string;
}

export interface InvoiceItem {
  id: string;
  productId?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  costPrice?: number; // تكلفة رأس المال الفردية للقطعة
  taxRate: number; // percentage e.g. 15 or 0
  total: number;
  productionSource?: ProductionSource;
  assetId?: string;
}

export type ExpensePayer = 'abc' | 'amjad' | 'nour';

export interface Product {
  id: string;
  name: string;
  code?: string;
  category: string;
  costPrice: number;
  sellingPrice: number;
  currency: Currency;
  currencySymbol: string;
  quantity: number; // Current stock available
  minQuantityAlert?: number; // Low stock threshold
  unit?: string; // قطعة, كرتونة, رول, متر, إلخ
  paidBy?: ExpensePayer; // 'abc' (صندوق الشركة) | 'amjad' (أمجد) | 'nour' (نور)
  notes?: string;
  supplier?: string; // اسم المورد / التاجر
  purchaseInvoiceRef?: string; // رقم أو مرجع فاتورة الشراء
  packageQuantity?: number; // عدد القطع في الكرتونة/العبوة
  packagePrice?: number; // سعر شراء الكرتونة/العبوة
  shippingCost?: number; // مصاريف الشحن والتوصيل المخصصة للقطعة
  createdAt: string;
  updatedAt?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  customerId: string;
  customerName: string;
  date: string;
  dueDate: string;
  items: InvoiceItem[];
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  currency?: Currency;
  currencySymbol?: string;
  exchangeRate?: number; // سعر صرف 1 دولار مقابل الليرة السورية في هذا اليوم
  equivalentAmount?: number; // المبلغ المعادل بالعملة المقابلة
  saleType?: 'service' | 'product' | 'external';
  productionSource?: ProductionSource;
  assetId?: string;
  paymentMethod?: 'cash' | 'bank' | 'sham_cash' | 'credit';
  status: 'paid' | 'partial' | 'unpaid' | 'cancelled';
  paidAmount: number;
  initialPaidAmount?: number; // المبلغ المدفوع عند إنشاء الفاتورة فقط (لعدم ضياع الدفعات اللاحقة عند التعديل)
  notes?: string;
  internalNotes?: string;
  costPrice?: number; // تكلفة رأس المال الفردية للقطعة
  totalCost?: number; // إجمالي تكلفة رأس المال للبضاعة/العملية
  totalProfit?: number; // صافي ربح العملية
  productPayer?: ExpensePayer; // من دفع تكلفة رأس المال للبضاعة (أمجد / نور / صندوق الشركة)
  externalSupplierName?: string;
  externalCost?: number;
  externalPaymentMethod?: 'cash' | 'bank' | 'sham_cash' | 'credit';
  externalStatus?: 'paid' | 'unpaid';
  printWidthCm?: number;
  printHeightCm?: number;
  printMeters?: number;
  printCost?: number;
  createdAt: string;
}

export interface ExpenseBill {
  id: string;
  billNumber: string;
  vendorId?: string;
  vendorName: string;
  accountId: string; // expense account
  date: string;
  amount: number;
  taxAmount: number;
  currency?: Currency;
  currencySymbol?: string;
  exchangeRate?: number; // سعر صرف 1 دولار مقابل الليرة السورية في هذا اليوم (مثلاً 14800 ل.س)
  equivalentAmount?: number; // المبلغ المعادل بالعملة المقابلة
  paymentMethod: 'cash' | 'bank' | 'sham_cash' | 'credit';
  paidBy?: ExpensePayer; // 'abc' = Company Funds, 'amjad' = Amjad, 'nour' = Nour
  status: 'paid' | 'unpaid';
  notes?: string;
  createdAt: string;
}

export interface Contact {
  id: string;
  type: 'customer' | 'vendor' | 'both';
  name: string;
  company?: string;
  phone: string;
  email?: string;
  taxNumber?: string;
  address?: string;
  currency?: Currency;
  currencySymbol?: string;
  balance: number; // positive = owes us (receivable) or we owe them (payable)
  createdAt: string;
}

export interface PartnerConfig {
  id: 'amjad' | 'nour';
  name: string;
  profitSharePercent: number;
  capitalAccountCode: string;
  payableAccountCode: string;
  drawingsAccountCode: string;
}

export interface CompanySettings {
  companyName: string;
  tagline: string;
  taxNumber: string;
  commercialRecord: string;
  phone: string;
  email: string;
  address: string;
  currency: string;
  currencySymbol: string;
  logoUrl?: string;
  partners?: PartnerConfig[];
}

export type QuotationStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'converted';

export interface QuotationItem {
  id: string;
  productId?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  unit?: string;
  productionSource?: ProductionSource;
  notes?: string;
  taxRate?: number;
  total: number;
}

export interface Quotation {
  id: string;
  quotationNumber: string; // e.g. QUO-2026-001
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  customerCompany?: string;
  customerAddress?: string;
  customerEmail?: string;
  date: string;
  validUntil: string;
  validityDays?: number; // e.g. 7 or 15 days
  items: QuotationItem[];
  subtotal: number;
  discountAmount?: number;
  taxAmount: number;
  totalAmount: number;
  currency?: Currency;
  currencySymbol?: string;
  exchangeRate?: number;
  equivalentAmount?: number;
  productionSource?: ProductionSource;
  status: QuotationStatus;
  deliveryTime?: string; // e.g. 2-4 أيام عمل
  paymentTerms?: string; // e.g. 50% دفعة مقدمة و50% عند التسليم
  notes?: string; // شروط وملاحظات تظهر للعميل
  internalNotes?: string; // ملاحظات خاصة
  convertedInvoiceId?: string; // إذا تم تحويله لفاتورة
  createdAt: string;
  updatedAt?: string;
}

export const DEFAULT_DELIVERY_TIME_PRESETS = [
  'خلال 2 إلى 4 أيام عمل من تاريخ اعتماد التصميم النهائي',
  'خلال 24 إلى 48 ساعة (تنفيذ سريع ومستعجل)',
  'خلال 4 إلى 6 أيام عمل من تاريخ اعتماد البروفة',
  'خلال أسبوع عمل (5 إلى 7 أيام)',
  'خلال 7 إلى 10 أيام عمل',
  'خلال أسبوعين عمل من تثبيت الطلب',
  'تسليم فوري في نفس اليوم',
  'حسب جدول المشغل والاتفاق مع العميل'
];

export const DEFAULT_PAYMENT_TERMS_PRESETS = [
  '50% دفعة مقدمة عند تثبيت الطلب، و50% عند الاستلام',
  'نقداً عند الاستلام بالكامل',
  '100% دفعة كاملة مقدماً مع أمر المباشرة',
  '30% دفعة أولى، 40% عند المعاينة، و30% عند التسليم',
  'آجل (تسديد كامل المبلغ خلال 30 يوم من تاريخ التسليم)'
];

export const DEFAULT_QUOTATION_NOTES_PRESETS = [
  'الأسعار تشمل تجهيز البروفات والطباعة وفق المواصفات المذكورة، ولا تشمل أجور الشحن والتوصيل الخارجي.',
  'الأسعار تشمل كافة أعمال الطباعة والقص والتغليف والتسليم في مركزنا.',
  'الأسعار خاضعة لسعر صرف اليوم وتعتبر لاغية في حال تغير سعر الصرف بنسبة تزيد عن 3%.',
  'التعديلات على التصميم متاحة لمرتين مجاناً قبل الاعتماد والبدء بالطباعة.',
  'يتم اعتماد الألوان ومطابقتها وفق كود CMYK المعتمد في البروفة النهائية.'
];

// Tasks & Employee Workflow
export type TaskPriority = 'urgent' | 'high' | 'medium' | 'low';
export type TaskStatus = 'pending' | 'in_progress' | 'in_review' | 'completed' | 'cancelled';
export type TaskCategory = 'design' | 'print' | 'workshop' | 'purchasing' | 'accounting' | 'delivery' | 'followup' | 'general';

export interface SubTask {
  id: string;
  text: string;
  completed: boolean;
}

export interface Task {
  id: string;
  taskNumber: string; // e.g. TSK-101
  title: string;
  description?: string;
  assignedTo: string; // اسم الموظف المكلف
  category: TaskCategory;
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string; // HH:mm
  completedAt?: string;
  relatedClient?: string;
  relatedOrder?: string;
  subtasks: SubTask[];
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}
