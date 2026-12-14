import { useState, useEffect } from 'react';
import { AccountingProvider, useAccounting } from './context/AccountingContext';
import { DEFAULT_LOGO } from './assets/logo';
import { DashboardView } from './components/DashboardView';
import { SalesView } from './components/SalesView';
import { AccountsView } from './components/AccountsView';
import { JournalView } from './components/JournalView';
import { InvoicesView } from './components/InvoicesView';
import { ExpensesView } from './components/ExpensesView';
import { ContactsView } from './components/ContactsView';
import { ProductsView } from './components/ProductsView';
import { AssetsView } from './components/AssetsView';
import { QuotationsView } from './components/QuotationsView';
import { ExternalSourcesView } from './components/ExternalSourcesView';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import { BackupModal } from './components/BackupModal';
import { InstallDesktopModal } from './components/InstallDesktopModal';
import { TasksView } from './components/TasksView';
import { PartnersView } from './components/PartnersView';
import { saveLiveSyncFileToComputer } from './utils/localSyncFile';
import type { ProductionSource } from './types/accounting';

const MainApp = () => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'tasks' | 'sales' | 'quotations' | 'external' | 'products' | 'assets' | 'invoices' | 'expenses' | 'partners' | 'contacts' | 'journal' | 'accounts' | 'reports' | 'settings'>('dashboard');
  const [salesInitialSource, setSalesInitialSource] = useState<ProductionSource | undefined>(undefined);
  const [salesModalTrigger, setSalesModalTrigger] = useState(0);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isJournalModalOpen, setIsJournalModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [navLayout, setNavLayout] = useState<'top' | 'sidebar'>(() => {
    return (localStorage.getItem('abc_nav_layout') as 'top' | 'sidebar') || 'top';
  });

  const toggleNavLayout = () => {
    const next = navLayout === 'top' ? 'sidebar' : 'top';
    setNavLayout(next);
    localStorage.setItem('abc_nav_layout', next);
  };

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const {
    companySettings,
    invoices,
    journalEntries,
    tasks,
    isCloudEnabled,
    cloudSyncStatus,
    cloudSyncMessage,
    refreshFromCloud,
    exportDataJSON,
    globalExchangeRate,
    setGlobalExchangeRate,
  } = useAccounting();
  const [isManualSyncing, setIsManualSyncing] = useState(false);
  const [isFetchingRate, setIsFetchingRate] = useState(false);
  const [syncSavedNotice, setSyncSavedNotice] = useState<string | null>(null);
  const [rateInput, setRateInput] = useState<string>(() => String(globalExchangeRate));

  useEffect(() => {
    setRateInput(String(globalExchangeRate));
  }, [globalExchangeRate]);

  const handleGlobalRateChange = (val: string) => {
    setRateInput(val);
    const num = parseFloat(val);
    if (!isNaN(num) && num > 0) {
      setGlobalExchangeRate(num);
    }
  };

  const handleFetchLiveRate = async () => {
    if (isFetchingRate) return;
    setIsFetchingRate(true);
    try {
      let result: { success: boolean; rate?: number; error?: string };
      const electronAPI = (window as any).electronAPI;
      if (electronAPI && typeof electronAPI.fetchSyriaSellRate === 'function') {
        result = await electronAPI.fetchSyriaSellRate();
      } else {
        const res = await fetch('/api/exchange-rate');
        result = await res.json();
      }
      if (result.success && typeof result.rate === 'number' && result.rate > 0) {
        setGlobalExchangeRate(result.rate);
        setRateInput(String(result.rate));
        setSyncSavedNotice(`✓ تم تحديث سعر المبيع (سوريا - عام): 1$ = ${result.rate} ل.س جديدة`);
      } else {
        setSyncSavedNotice(`⚠️ تعذر جلب السعر تلقائياً (${result.error || 'خطأ في الاتصال'}) — يمكنك تعديله يدوياً`);
      }
    } catch {
      setSyncSavedNotice('⚠️ تعذر جلب السعر تلقائياً — تأكد من الاتصال بالإنترنت أو عدّله يدوياً');
    } finally {
      setIsFetchingRate(false);
      setTimeout(() => setSyncSavedNotice(null), 5000);
    }
  };

  const handleManualSync = async () => {
    if (isManualSyncing || cloudSyncStatus === 'syncing') return;
    setIsManualSyncing(true);
    try {
      if (isCloudEnabled) {
        await refreshFromCloud();
      }
      const jsonSnapshot = exportDataJSON();
      const saveRes = await saveLiveSyncFileToComputer(jsonSnapshot);
      if (saveRes.success) {
        setSyncSavedNotice(`تم تحديث الملف: ${saveRes.location}`);
        setTimeout(() => setSyncSavedNotice(null), 3500);
      }
    } finally {
      setIsManualSyncing(false);
    }
  };
  const effectiveLogo = (companySettings.logoUrl && !companySettings.logoUrl.startsWith('/abc_logo') && companySettings.logoUrl !== '/abc_logo.jpg') 
    ? companySettings.logoUrl 
    : DEFAULT_LOGO;
  const unpaidCount = invoices.filter(i => i.status !== 'paid' && i.status !== 'cancelled').length;
  const activeTasksCount = tasks.filter(t => t.status !== 'completed' && t.status !== 'cancelled').length;

  const navItems = [
    { id: 'dashboard', label: 'لوحة التحكم', icon: '📊' },
    { id: 'tasks', label: 'المهام وتكليف الموظفين', icon: '📋', badge: activeTasksCount > 0 ? activeTasksCount : undefined, badgeColor: 'badge-blue' },
    { id: 'sales', label: 'المبيعات والخدمات', icon: '🛒' },
    { id: 'quotations', label: 'عروض الأسعار', icon: '📋' },
    { id: 'external', label: 'حاسبة وتكاليف الطباعة والتنفيذ', icon: '🖨️' },
    { id: 'products', label: 'البضائع والمنتجات', icon: '📦' },
    { id: 'assets', label: 'الأصول والماكينات', icon: '⚙️' },
    { id: 'invoices', label: 'فواتير المبيعات', icon: '🧾', badge: unpaidCount > 0 ? unpaidCount : undefined, badgeColor: 'badge-orange' },
    { id: 'expenses', label: 'المصروفات والمشتريات', icon: '💳' },
    { id: 'partners', label: 'حساب الشركاء', icon: '🤝' },
    { id: 'contacts', label: 'العملاء والموردون', icon: '👥' },
    { id: 'journal', label: 'قيود اليومية', icon: '📑', badge: journalEntries.length },
    { id: 'accounts', label: 'دليل الحسابات', icon: '🌳' },
    { id: 'reports', label: 'التقارير والقوائم المالية', icon: '📈' },
    { id: 'settings', label: 'إعدادات المنشأة', icon: '⚙️' }
  ];

  const handleNavClick = (tabId: any) => {
    setActiveTab(tabId);
    setIsMobileMenuOpen(false); // Close sidebar automatically on mobile selection
  };

  return (
    <div className={`app-container ${navLayout === 'top' ? 'top-nav-mode' : ''}`}>
      {/* Mobile Top Header */}
      <header className="mobile-topbar no-print">
        <button 
          className="mobile-menu-btn" 
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          aria-label="القائمة الرئيسية"
        >
          {isMobileMenuOpen ? '✕' : '☰'}
        </button>

        <div className="mobile-brand">
          <img 
            src={effectiveLogo} 
            alt="ABC Logo" 
            className="mobile-logo" 
            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = DEFAULT_LOGO; }}
          />
          <span className="mobile-title">محاسب ABC</span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <button 
            type="button"
            onClick={() => setIsBackupModalOpen(true)}
            style={{ 
              background: 'none', 
              border: 'none', 
              fontSize: '1.25rem', 
              cursor: 'pointer',
              padding: '2px 4px'
            }}
            title="تنزيل نسخة احتياطية"
          >
            💾
          </button>
          <div className="mobile-status-dot" title={isCloudEnabled ? 'سحابي متصل' : 'محلي'}>
            <span className={`status-pill ${isCloudEnabled ? 'online' : 'offline'}`}>
              {isCloudEnabled ? '🟢' : '⚪'}
            </span>
          </div>
        </div>
      </header>

      {/* Mobile Overlay Backdrop */}
      {isMobileMenuOpen && (
        <div 
          className="mobile-backdrop no-print" 
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* =========================================================
          MODE 1: TOP NAVBAR (Full-Page Horizontal Layout)
          ========================================================= */}
      {navLayout === 'top' && (
        <header className="top-navbar no-print">
          {/* Upper Bar: Brand & Quick Action Buttons */}
          <div className="top-navbar-main">
            <div className="top-navbar-brand">
              <img 
                src={effectiveLogo} 
                alt="ABC Logo" 
                className="top-navbar-logo" 
                onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = DEFAULT_LOGO; }}
              />
              <div className="top-navbar-title">
                <h1>محاسب ABC</h1>
                <p>{companySettings.tagline || 'خدمات الطباعة والإعلان والدعاية والتنفيذ'}</p>
              </div>
            </div>

            {/* Quick Action Center */}
            <div className="top-navbar-actions">
              <button 
                type="button"
                className="top-action-btn primary"
                onClick={() => handleNavClick('sales')}
                title="تسجيل عملية بيع أو خدمة طباعة جديدة"
              >
                <span>🛒</span>
                <span>+ تسجيل بيع</span>
              </button>
              <button 
                type="button"
                className="top-action-btn outline"
                onClick={() => {
                  handleNavClick('invoices');
                  setIsInvoiceModalOpen(true);
                }}
                title="إنشاء فاتورة ضريبية رسمية"
              >
                <span>🧾</span>
                <span>+ فاتورة</span>
              </button>
              <button 
                type="button"
                className="top-action-btn outline"
                onClick={() => {
                  handleNavClick('journal');
                  setIsJournalModalOpen(true);
                }}
                title="إضافة قيد يومية محاسبي"
              >
                <span>📑</span>
                <span>+ قيد يومية</span>
              </button>
              <button 
                type="button"
                className="top-action-btn backup"
                onClick={() => setIsBackupModalOpen(true)}
                title="تنزيل نسخة احتياطية محلية لقاعدة البيانات"
              >
                <span>💾</span>
                <span>نسخة احتياطية</span>
              </button>
            </div>

            {/* Status, Global Exchange Rate & Layout Switcher */}
            <div className="top-navbar-meta">
              <div
                title="سعر الصرف المعتمد — يطبق على كل إدخال جديد بعد تعديل السعر فقط (ولا يغير السجلات القديمة)"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  backgroundColor: '#fffbeb',
                  border: '1.5px solid #fcd34d',
                  borderRadius: '8px',
                  padding: '0.25rem 0.55rem',
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  color: '#92400e',
                }}
              >
                <span>💵 1$ =</span>
                <input
                  type="number"
                  min="1"
                  step="any"
                  value={rateInput}
                  onChange={(e) => handleGlobalRateChange(e.target.value)}
                  style={{
                    width: '78px',
                    padding: '0.15rem 0.35rem',
                    borderRadius: '5px',
                    border: '1px solid #f59e0b',
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    textAlign: 'center',
                  }}
                />
                <span>ل.س</span>
                <button
                  type="button"
                  onClick={handleFetchLiveRate}
                  disabled={isFetchingRate}
                  title="تحديث سعر المبيع اللحظي (سوريا - عام - ليرة جديدة) من sp-today.com"
                  style={{
                    border: 'none',
                    borderRadius: '5px',
                    padding: '0.18rem 0.45rem',
                    backgroundColor: isFetchingRate ? '#e2e8f0' : '#f59e0b',
                    color: '#ffffff',
                    fontWeight: 800,
                    fontSize: '0.74rem',
                    cursor: isFetchingRate ? 'wait' : 'pointer',
                  }}
                >
                  {isFetchingRate ? '...' : '🔄 تحديث'}
                </button>
              </div>
              <div className={`status-pill ${isCloudEnabled ? 'online' : 'offline'}`} title={cloudSyncMessage || (isCloudEnabled ? 'سحابي متصل' : 'محلي')}>
                <span>{cloudSyncStatus === 'syncing' || isManualSyncing ? '🔄 جاري المزامنة...' : isCloudEnabled ? '🟢 سحابي ومحفوظ' : '⚪ محلي (Offline)'}</span>
              </div>
              <button
                type="button"
                onClick={handleManualSync}
                disabled={isManualSyncing || cloudSyncStatus === 'syncing'}
                className="layout-toggle-btn"
                title={syncSavedNotice || cloudSyncMessage || 'مزامنة السحابة + تحديث ملف النسخة المحفوظ على الكمبيوتر'}
                style={{
                  backgroundColor: syncSavedNotice ? '#ecfdf5' : cloudSyncStatus === 'error' ? '#fef2f2' : '#eff6ff',
                  borderColor: syncSavedNotice ? '#86efac' : cloudSyncStatus === 'error' ? '#fca5a5' : '#bfdbfe',
                  color: syncSavedNotice ? '#15803d' : cloudSyncStatus === 'error' ? '#b91c1c' : '#1d4ed8',
                  fontWeight: 800,
                  opacity: isManualSyncing || cloudSyncStatus === 'syncing' ? 0.75 : 1,
                  cursor: isManualSyncing || cloudSyncStatus === 'syncing' ? 'wait' : 'pointer',
                }}
              >
                <span>{isManualSyncing || cloudSyncStatus === 'syncing' ? '⏳' : syncSavedNotice ? '✅' : '🔄'}</span>
                <span>{isManualSyncing || cloudSyncStatus === 'syncing' ? 'جاري المزامنة...' : syncSavedNotice ? 'تم الحفظ والمزامنة' : 'مزامنة'}</span>
              </button>
              <button
                type="button"
                onClick={toggleNavLayout}
                className="layout-toggle-btn"
                title="التبديل إلى نمط القائمة الجانبية"
              >
                <span>📋</span>
                <span>قائمة جانبية</span>
              </button>
            </div>
          </div>

          {/* Lower Bar: Horizontal Full-Width Tabs */}
          <nav className="top-navbar-tabs">
            {navItems.map(item => (
              <button
                key={item.id}
                type="button"
                className={`top-tab-item ${activeTab === item.id ? 'active' : ''} ${item.id === 'external' ? 'printing-tab' : ''}`}
                onClick={() => handleNavClick(item.id)}
              >
                <span className="top-tab-icon">{item.icon}</span>
                <span>{item.label}</span>
                {item.badge !== undefined && (
                  <span className={`badge ${item.badgeColor || 'badge-blue'}`} style={{ fontSize: '0.68rem', padding: '0.1rem 0.4rem', marginRight: '4px' }}>
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </header>
      )}

      {/* =========================================================
          MODE 2: SIDEBAR (Compact Side Layout)
          ========================================================= */}
      {navLayout === 'sidebar' && (
        <aside className={`sidebar compact-mode no-print ${isMobileMenuOpen ? 'mobile-open' : ''}`}>
          <div className="sidebar-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <img 
                src={effectiveLogo} 
                alt="ABC Logo" 
                className="sidebar-logo" 
                onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = DEFAULT_LOGO; }}
              />
              <div className="sidebar-title">
                <h1 style={{ fontSize: '1.05rem', margin: 0 }}>محاسب ABC</h1>
                <p style={{ fontSize: '0.7rem', margin: 0 }}>{companySettings.tagline || 'الإدارة المالية الشاملة'}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleNavLayout}
              className="layout-toggle-btn"
              style={{ padding: '4px 6px', fontSize: '0.72rem' }}
              title="التبديل إلى شريط علوي كامل بعرض الصفحة"
            >
              🗂️ علوي
            </button>
          </div>

          {/* Cloud Status Indicator */}
          <div 
            style={{ 
              margin: '0.2rem 0.25rem 0.4rem', 
              padding: '0.35rem 0.5rem', 
              borderRadius: '6px', 
              backgroundColor: isCloudEnabled ? '#f0fdf4' : '#f8fafc', 
              border: `1px solid ${isCloudEnabled ? '#bbf7d0' : '#e2e8f0'}`, 
              fontSize: '0.72rem', 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              gap: '0.3rem',
              userSelect: 'none'
            }}
          >
            <span style={{ color: isCloudEnabled ? '#15803d' : '#64748b', fontWeight: 800 }}>
              {isCloudEnabled ? '🟢 سحابي (متصل ومحفوظ)' : '⚪ محلي (Offline)'}
            </span>
          </div>

          {/* Global Exchange Rate in Sidebar */}
          <div
            title="سعر الصرف المعتمد للإدخالات الجديدة فقط"
            style={{
              margin: '0 0.25rem 0.55rem',
              padding: '0.35rem 0.5rem',
              borderRadius: '6px',
              backgroundColor: '#fffbeb',
              border: '1px solid #fcd34d',
              fontSize: '0.75rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.3rem',
              fontWeight: 800,
              color: '#92400e',
            }}
          >
            <span>💵 1$ =</span>
            <input
              type="number"
              min="1"
              step="any"
              value={rateInput}
              onChange={(e) => handleGlobalRateChange(e.target.value)}
              style={{
                width: '72px',
                padding: '0.1rem 0.3rem',
                borderRadius: '4px',
                border: '1px solid #f59e0b',
                backgroundColor: '#ffffff',
                color: '#0f172a',
                fontWeight: 800,
                fontSize: '0.76rem',
                textAlign: 'center',
              }}
            />
            <span>ل.س</span>
            <button
              type="button"
              onClick={handleFetchLiveRate}
              disabled={isFetchingRate}
              title="تحديث سعر المبيع اللحظي (سوريا - عام) من sp-today.com"
              style={{
                border: 'none',
                borderRadius: '4px',
                padding: '0.12rem 0.35rem',
                backgroundColor: isFetchingRate ? '#e2e8f0' : '#f59e0b',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '0.68rem',
                cursor: isFetchingRate ? 'wait' : 'pointer',
              }}
            >
              {isFetchingRate ? '...' : '🔄'}
            </button>
          </div>

          <nav className="nav-menu">
            {navItems.map(item => (
              <div
                key={item.id}
                className={`nav-item ${activeTab === item.id ? 'active' : ''}`}
                onClick={() => handleNavClick(item.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  <span className="nav-item-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && (
                  <span className={`badge ${item.badgeColor || 'badge-blue'}`} style={{ fontSize: '0.7rem', padding: '0.15rem 0.5rem' }}>
                    {item.badge}
                  </span>
                )}
              </div>
            ))}
          </nav>

          <div style={{ marginTop: 'auto', paddingTop: '0.5rem', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
            <button 
              className="btn btn-primary" 
              style={{ width: '100%', padding: '0.5rem', fontSize: '0.8rem', fontWeight: 800 }}
              onClick={() => handleNavClick('sales')}
            >
              🛒 + تسجيل بيع جديد
            </button>
            <button 
              type="button"
              className="btn btn-outline" 
              style={{ 
                width: '100%', 
                padding: '0.4rem', 
                fontSize: '0.75rem', 
                fontWeight: 800,
                backgroundColor: '#eff6ff', 
                color: '#1d4ed8', 
                borderColor: '#bfdbfe'
              }}
              onClick={() => setIsBackupModalOpen(true)}
            >
              <span>💾</span>
              <span>تنزيل نسخة احتياطية</span>
            </button>
          </div>
        </aside>
      )}

      {/* Main View Container */}
      <main className={`main-content ${navLayout === 'top' ? 'full-width' : ''}`}>
        {activeTab === 'dashboard' && (
          <DashboardView 
            onNavigate={(tab) => setActiveTab(tab as any)}
            onOpenNewInvoice={() => setActiveTab('sales')}
            onOpenNewJournal={() => {
              setActiveTab('journal');
              setIsJournalModalOpen(true);
            }}
            onOpenBackup={() => setIsBackupModalOpen(true)}
            onOpenInstallModal={() => setIsInstallModalOpen(true)}
          />
        )}

        {activeTab === 'tasks' && <TasksView />}

        {activeTab === 'sales' && (
          <SalesView 
            initialSource={salesInitialSource}
            modalTrigger={salesModalTrigger}
          />
        )}

        {activeTab === 'quotations' && (
          <QuotationsView 
            onNavigateToInvoices={() => setActiveTab('invoices')} 
          />
        )}

        {activeTab === 'external' && (
          <ExternalSourcesView 
            onNavigateToSalesWithSource={(source) => {
              setSalesInitialSource(source);
              setSalesModalTrigger(prev => prev + 1);
              setActiveTab('sales');
            }}
            onNavigateToQuotations={() => setActiveTab('quotations')}
            onNavigateToInvoices={() => setActiveTab('invoices')}
          />
        )}

        {activeTab === 'products' && <ProductsView />}

        {activeTab === 'assets' && (
          <AssetsView 
            onNavigateToSalesWithSource={(source) => {
              setSalesInitialSource(source);
              setSalesModalTrigger(prev => prev + 1);
              setActiveTab('sales');
            }}
          />
        )}

        {activeTab === 'accounts' && <AccountsView />}

        {activeTab === 'journal' && (
          <JournalView 
            isModalOpen={isJournalModalOpen}
            onOpenModal={() => setIsJournalModalOpen(true)}
            onCloseModal={() => setIsJournalModalOpen(false)}
          />
        )}

        {activeTab === 'invoices' && (
          <InvoicesView 
            isModalOpen={isInvoiceModalOpen}
            onOpenModal={() => setIsInvoiceModalOpen(true)}
            onCloseModal={() => setIsInvoiceModalOpen(false)}
          />
        )}

        {activeTab === 'expenses' && <ExpensesView />}

        {activeTab === 'partners' && <PartnersView />}

        {activeTab === 'contacts' && <ContactsView />}

        {activeTab === 'reports' && <ReportsView />}

        {activeTab === 'settings' && <SettingsView />}
      </main>

      {/* Mobile Bottom Navigation Bar (Optimized for iOS Safari & Phone ergonomics) */}
      <nav className="mobile-bottom-nav no-print" aria-label="شريط التنقل السريع">
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => handleNavClick('dashboard')}
        >
          <span className="mobile-nav-icon">📊</span>
          <span className="mobile-nav-label">الرئيسية</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'tasks' ? 'active' : ''}`}
          onClick={() => handleNavClick('tasks')}
          style={{ position: 'relative' }}
        >
          <span className="mobile-nav-icon">📋</span>
          <span className="mobile-nav-label">المهام</span>
          {activeTasksCount > 0 && (
            <span style={{
              position: 'absolute',
              top: '4px',
              left: '50%',
              marginLeft: '6px',
              backgroundColor: '#ef4444',
              color: 'white',
              fontSize: '0.65rem',
              fontWeight: 800,
              padding: '1px 5px',
              borderRadius: '999px',
              lineHeight: '1'
            }}>
              {activeTasksCount}
            </span>
          )}
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'sales' ? 'active' : ''}`}
          onClick={() => handleNavClick('sales')}
        >
          <span className="mobile-nav-icon">🛒</span>
          <span className="mobile-nav-label">المبيعات</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'expenses' ? 'active' : ''}`}
          onClick={() => handleNavClick('expenses')}
        >
          <span className="mobile-nav-icon">💳</span>
          <span className="mobile-nav-label">المصاريف</span>
        </button>

        <button
          type="button"
          className={`mobile-nav-btn ${isMobileMenuOpen || !['dashboard', 'tasks', 'sales', 'expenses'].includes(activeTab) ? 'active' : ''}`}
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        >
          <span className="mobile-nav-icon">{isMobileMenuOpen ? '✕' : '☰'}</span>
          <span className="mobile-nav-label">المزيد</span>
        </button>
      </nav>

      {/* Global Backup & Export Modal */}
      <BackupModal 
        isOpen={isBackupModalOpen} 
        onClose={() => setIsBackupModalOpen(false)} 
      />

      {/* Desktop App & Installation Modal */}
      <InstallDesktopModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
        deferredPrompt={deferredPrompt}
      />
    </div>
  );
};

function App() {
  return (
    <AccountingProvider>
      <MainApp />
    </AccountingProvider>
  );
}

export default App;
