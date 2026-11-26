import { useState, useEffect } from 'react';
import { AccountingProvider, useAccounting } from './context/AccountingContext';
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
import type { ProductionSource } from './types/accounting';

const MainApp = () => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'tasks' | 'sales' | 'quotations' | 'external' | 'products' | 'assets' | 'invoices' | 'expenses' | 'contacts' | 'journal' | 'accounts' | 'reports' | 'settings'>('dashboard');
  const [salesInitialSource, setSalesInitialSource] = useState<ProductionSource | undefined>(undefined);
  const [salesModalTrigger, setSalesModalTrigger] = useState(0);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isJournalModalOpen, setIsJournalModalOpen] = useState(false);
  const [isBackupModalOpen, setIsBackupModalOpen] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
  }, []);

  const { companySettings, invoices, journalEntries, tasks, isCloudEnabled } = useAccounting();
  const unpaidCount = invoices.filter(i => i.status !== 'paid').length;
  const activeTasksCount = tasks.filter(t => t.status !== 'completed' && t.status !== 'cancelled').length;

  const navItems = [
    { id: 'dashboard', label: 'لوحة التحكم', icon: '📊' },
    { id: 'tasks', label: 'المهام وتكليف الموظفين', icon: '📋', badge: activeTasksCount > 0 ? activeTasksCount : undefined, badgeColor: 'badge-blue' },
    { id: 'sales', label: 'المبيعات والخدمات', icon: '🛒' },
    { id: 'quotations', label: 'عروض الأسعار', icon: '📋' },
    { id: 'external', label: 'مصادر خارجية وتنفيذ', icon: '🌐' },
    { id: 'products', label: 'البضائع والمنتجات', icon: '📦' },
    { id: 'assets', label: 'الأصول والماكينات', icon: '🖨️' },
    { id: 'invoices', label: 'فواتير المبيعات', icon: '🧾', badge: unpaidCount > 0 ? unpaidCount : undefined, badgeColor: 'badge-orange' },
    { id: 'expenses', label: 'المصروفات والمشتريات', icon: '💳' },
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
    <div className="app-container">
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
            src={companySettings.logoUrl || '/abc_logo.jpg'} 
            alt="ABC Logo" 
            className="mobile-logo" 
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

      {/* Sidebar Navigation */}
      <aside className={`sidebar no-print ${isMobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-header">
          <img 
            src={companySettings.logoUrl || '/abc_logo.jpg'} 
            alt="ABC Logo" 
            className="sidebar-logo" 
          />
          <div className="sidebar-title">
            <h1>محاسب ABC</h1>
            <p>{companySettings.tagline || 'الإدارة المالية الشاملة'}</p>
          </div>
        </div>

        {/* Cloud Status Indicator */}
        <div 
          style={{ 
            margin: '0.25rem 0.5rem 0.75rem', 
            padding: '0.45rem 0.75rem', 
            borderRadius: '6px', 
            backgroundColor: isCloudEnabled ? '#f0fdf4' : '#f8fafc', 
            border: `1px solid ${isCloudEnabled ? '#bbf7d0' : '#e2e8f0'}`, 
            fontSize: '0.75rem', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            gap: '0.4rem',
            userSelect: 'none'
          }}
        >
          <span style={{ color: isCloudEnabled ? '#15803d' : '#64748b', fontWeight: 800 }}>
            {isCloudEnabled ? '🟢 سحابي (متصل ومحفوظ)' : '⚪ محلي (Offline)'}
          </span>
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

        <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <button 
            className="btn btn-primary" 
            style={{ width: '100%', padding: '0.65rem', fontSize: '0.85rem', fontWeight: 800 }}
            onClick={() => handleNavClick('sales')}
          >
            🛒 + تسجيل بيع جديد
          </button>
          <button 
            className="btn btn-outline" 
            style={{ width: '100%', padding: '0.45rem', fontSize: '0.75rem' }}
            onClick={() => {
              handleNavClick('invoices');
              setIsInvoiceModalOpen(true);
            }}
          >
            + فاتورة ضريبية مفصلة
          </button>
          <button 
            type="button"
            className="btn btn-outline" 
            style={{ 
              width: '100%', 
              padding: '0.5rem', 
              fontSize: '0.8rem', 
              fontWeight: 800,
              backgroundColor: '#eff6ff', 
              color: '#1d4ed8', 
              borderColor: '#bfdbfe',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem'
            }}
            onClick={() => setIsBackupModalOpen(true)}
          >
            <span>💾</span>
            <span>تنزيل نسخة احتياطية</span>
          </button>
          <button 
            type="button"
            className="btn btn-outline" 
            style={{ 
              width: '100%', 
              padding: '0.5rem', 
              fontSize: '0.8rem', 
              fontWeight: 800,
              backgroundColor: '#faf5ff', 
              color: '#7c3aed', 
              borderColor: '#d8b4fe',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem',
              marginTop: '0.35rem'
            }}
            onClick={() => setIsInstallModalOpen(true)}
          >
            <span>💻</span>
            <span>تطبيق الحاسب والكمبيوتر</span>
          </button>
        </div>
      </aside>

      {/* Main View Container */}
      <main className="main-content">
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
