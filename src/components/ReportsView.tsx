import React, { useState, useMemo } from 'react';
import { useAccounting } from '../context/AccountingContext';
import type { Account, Currency } from '../types/accounting';
import { PRODUCTION_SOURCES } from '../types/accounting';
import { getInvoiceCostInCurrency } from '../utils/printCostCalculator';

export const ReportsView: React.FC = () => {
  const { accounts, journalEntries, invoices, companySettings, getAccountBalance } = useAccounting();

  const [reportCurrency, setReportCurrency] = useState<Currency>('USD');
  const curr = reportCurrency === 'SYP' ? 'ل.س' : '$';

  const [activeReport, setActiveReport] = useState<'income' | 'balance' | 'trial' | 'ledger' | 'machines'>('income');
  const [showTrialDetails, setShowTrialDetails] = useState(false);
  const [selectedLedgerAccountId, setSelectedLedgerAccountId] = useState<string>(() => accounts.find(a => a.code === '1110')?.id || accounts[0]?.id || '');

  // Date Range Filter States
  const [filterPeriod, setFilterPeriod] = useState<'month' | 'quarter' | 'year' | 'all' | 'custom'>('year');
  const [startDate, setStartDate] = useState<string>(() => `${new Date().getFullYear()}-01-01`);
  const [endDate, setEndDate] = useState<string>(() => new Date().toISOString().split('T')[0]);

  // Handle Preset Changes
  const handlePresetChange = (preset: 'month' | 'quarter' | 'year' | 'all') => {
    setFilterPeriod(preset);
    const now = new Date();
    const yyyy = now.getFullYear();

    if (preset === 'month') {
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      setStartDate(`${yyyy}-${mm}-01`);
      setEndDate(now.toISOString().split('T')[0]);
    } else if (preset === 'quarter') {
      const q = Math.floor(now.getMonth() / 3);
      const startMonth = String(q * 3 + 1).padStart(2, '0');
      setStartDate(`${yyyy}-${startMonth}-01`);
      setEndDate(now.toISOString().split('T')[0]);
    } else if (preset === 'year') {
      setStartDate(`${yyyy}-01-01`);
      setEndDate(`${yyyy}-12-31`);
    } else if (preset === 'all') {
      setStartDate('2000-01-01');
      setEndDate(now.toISOString().split('T')[0]);
    }
  };

  // Compute Account Balance within Date Range strictly from journalEntries (per selected currency)
  const getAccountPeriodBalance = (acc: Account, includeChildren = false): number => {
    const isBalanceSheetAccount = acc.category === 'asset' || acc.category === 'liability' || acc.category === 'equity';
    return getAccountBalance(acc.id, {
      currency: reportCurrency,
      from: isBalanceSheetAccount ? undefined : startDate,
      to: endDate,
      includeChildren,
      excludeClosing: !isBalanceSheetAccount,
    });
  };

  // Income Statement Accounts
  const revenueAccounts = accounts.filter(a => a.category === 'revenue').map(a => ({
    ...a,
    periodBalance: getAccountPeriodBalance(a)
  }));
  const expenseAccounts = accounts.filter(a => a.category === 'expense').map(a => ({
    ...a,
    periodBalance: getAccountPeriodBalance(a)
  }));

  const totalPeriodRevenue = revenueAccounts.reduce((s, a) => s + a.periodBalance, 0);
  const totalPeriodExpense = expenseAccounts.reduce((s, a) => s + a.periodBalance, 0);
  const periodNetProfit = totalPeriodRevenue - totalPeriodExpense;

  // Balance Sheet Accounts (hide hiddenInUI partner sub-accounts and aggregate into parents 2140 / 3100 / 3300)
  const hasHiddenChildren = (accId: string) => accounts.some(c => c.parentId === accId && c.hiddenInUI);
  const visibleBsAccounts = (cat: 'asset' | 'liability' | 'equity') =>
    accounts
      .filter(a => a.category === cat && !a.hiddenInUI)
      .map(a => ({
        ...a,
        periodBalance: getAccountPeriodBalance(a, hasHiddenChildren(a.id)),
      }));

  const assetAccounts = visibleBsAccounts('asset');
  const currentAssetAccounts = assetAccounts.filter(a => a.code.startsWith('11'));
  const fixedAssetAccounts = assetAccounts.filter(a => a.code.startsWith('12'));
  const otherAssetAccounts = assetAccounts.filter(a => !a.code.startsWith('11') && !a.code.startsWith('12'));
  const totalCurrentAssets = currentAssetAccounts.reduce((s, a) => s + a.periodBalance, 0);
  // Note: 1290 is a contra-asset (credit type), so subtract its positive credit balance from fixed assets
  const totalFixedAssets = fixedAssetAccounts.reduce(
    (s, a) => s + (a.type === 'credit' ? -a.periodBalance : a.periodBalance),
    0
  );
  const bsTotalAssets = Math.round(
    assetAccounts.reduce((s, a) => s + (a.type === 'credit' ? -a.periodBalance : a.periodBalance), 0) * 100
  ) / 100;

  const liabilityAccounts = visibleBsAccounts('liability');
  const bsTotalLiabilities = Math.round(
    liabilityAccounts.reduce((s, a) => s + (a.type === 'debit' ? -a.periodBalance : a.periodBalance), 0) * 100
  ) / 100;

  const equityAccounts = visibleBsAccounts('equity');
  const capitalAccounts = equityAccounts.filter(a => a.code.startsWith('31'));
  const otherEquityAccounts = equityAccounts.filter(a => !a.code.startsWith('31'));
  const totalCapitalOnly = capitalAccounts.reduce((s, a) => s + a.periodBalance, 0);
  // Cumulative unclosed net profit up to endDate
  const cumulativeNetProfit = useMemo(() => {
    const rev = accounts.filter(a => a.category === 'revenue').reduce((s, a) => s + getAccountBalance(a.id, { currency: reportCurrency, to: endDate }), 0);
    const exp = accounts.filter(a => a.category === 'expense').reduce((s, a) => s + getAccountBalance(a.id, { currency: reportCurrency, to: endDate }), 0);
    return Math.round((rev - exp) * 100) / 100;
  }, [accounts, getAccountBalance, reportCurrency, endDate]);
  const bsTotalEquity = Math.round(
    (equityAccounts.reduce((s, a) => s + (a.type === 'debit' ? -a.periodBalance : a.periodBalance), 0) + cumulativeNetProfit) * 100
  ) / 100;

  // Trial Balance calculation (aggregated parents by default, or all leaf accounts if showTrialDetails)
  const trialBalanceRows = accounts
    .filter(a => showTrialDetails || !a.hiddenInUI)
    .map(a => {
      const bal = getAccountBalance(a.id, {
        currency: reportCurrency,
        to: endDate,
        includeChildren: !showTrialDetails && hasHiddenChildren(a.id),
      });
      let debit = 0;
      let credit = 0;
      if (a.type === 'debit') {
        if (bal >= 0) debit = bal;
        else credit = Math.abs(bal);
      } else {
        if (bal >= 0) credit = bal;
        else debit = Math.abs(bal);
      }
      return { ...a, debit, credit };
    });

  const totalTrialDebit = trialBalanceRows.reduce((s, r) => s + r.debit, 0);
  const totalTrialCredit = trialBalanceRows.reduce((s, r) => s + r.credit, 0);
  const trialBalanced = Math.abs(totalTrialDebit - totalTrialCredit) < 0.01;

  // General Ledger rows for selected account
  const selectedLedgerAccount = accounts.find(a => a.id === selectedLedgerAccountId);
  const ledgerRows = useMemo(() => {
    if (!selectedLedgerAccount) return [];
    const childIds = new Set(
      accounts.filter(a => a.parentId === selectedLedgerAccount.id).map(a => a.id)
    );
    const rows: Array<{ id: string; date: string; entryNumber: string; description: string; debit: number; credit: number; runningBalance: number }> = [];
    const sorted = [...journalEntries]
      .filter(e => (e.currency || 'USD') === reportCurrency)
      .filter(e => (!startDate || e.date >= startDate) && (!endDate || e.date <= endDate))
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

    let running = 0;
    sorted.forEach(entry => {
      entry.lines.forEach((line, idx) => {
        if (line.accountId === selectedLedgerAccount.id || childIds.has(line.accountId)) {
          const debit = Number(line.debit) || 0;
          const credit = Number(line.credit) || 0;
          running += selectedLedgerAccount.type === 'debit' ? (debit - credit) : (credit - debit);
          rows.push({
            id: `${entry.id}_${idx}`,
            date: entry.date,
            entryNumber: entry.entryNumber,
            description: line.description || entry.notes,
            debit,
            credit,
            runningBalance: Math.round(running * 100) / 100,
          });
        }
      });
    });
    return rows;
  }, [selectedLedgerAccount, accounts, journalEntries, reportCurrency, startDate, endDate]);

  const handlePrint = () => {
    window.print();
  };

  const machinePeriodStats = useMemo(() => {
    const periodInvs = invoices.filter(
      inv =>
        (inv.currency || 'USD') === reportCurrency &&
        (!startDate || inv.date >= startDate) &&
        (!endDate || inv.date <= endDate)
    );
    return PRODUCTION_SOURCES.map(src => {
      const list = periodInvs.filter(inv => (inv.productionSource || 'general') === src.id);
      const count = list.length;
      const qty = list.reduce((s, inv) => s + inv.items.reduce((ls, it) => ls + (Number(it.quantity) || 0), 0), 0);
      const revenue = Math.round(list.reduce((s, inv) => s + (Number(inv.totalAmount) || 0), 0) * 100) / 100;
      const cost = Math.round(list.reduce((s, inv) => s + getInvoiceCostInCurrency(inv), 0) * 100) / 100;
      const profit = Math.round((revenue - cost) * 100) / 100;
      const margin = revenue > 0 ? Math.round((profit / revenue) * 100) : 0;
      return { ...src, count, qty, revenue, cost, profit, margin };
    });
  }, [invoices, reportCurrency, startDate, endDate]);

  const machineMonthlyBreakdown = useMemo(() => {
    const periodInvs = invoices.filter(
      inv =>
        (inv.currency || 'USD') === reportCurrency &&
        (!startDate || inv.date >= startDate) &&
        (!endDate || inv.date <= endDate)
    );
    const months = Array.from(new Set(periodInvs.map(i => (i.date || '').slice(0, 7)).filter(Boolean))).sort().reverse();
    return months.map(month => {
      const monthInvs = periodInvs.filter(i => (i.date || '').startsWith(month));
      const sources = PRODUCTION_SOURCES.map(src => {
        const list = monthInvs.filter(i => (i.productionSource || 'general') === src.id);
        const revenue = Math.round(list.reduce((s, i) => s + (Number(i.totalAmount) || 0), 0) * 100) / 100;
        const cost = Math.round(list.reduce((s, i) => s + getInvoiceCostInCurrency(i), 0) * 100) / 100;
        return {
          id: src.id,
          label: src.label,
          icon: src.icon,
          count: list.length,
          revenue,
          cost,
          profit: Math.round((revenue - cost) * 100) / 100,
        };
      }).filter(s => s.count > 0);
      const totalRev = Math.round(sources.reduce((s, x) => s + x.revenue, 0) * 100) / 100;
      const totalProfit = Math.round(sources.reduce((s, x) => s + x.profit, 0) * 100) / 100;
      const totalCount = sources.reduce((s, x) => s + x.count, 0);
      return { month, sources, totalRev, totalProfit, totalCount };
    });
  }, [invoices, reportCurrency, startDate, endDate]);

  return (
    <div>
      <div className="top-header no-print">
        <div className="page-title">
          <h2>التقارير والقوائم المالية (Financial Statements)</h2>
          <p>استخراج وتحليل القوائم المالية الختامية وفق المعايير المحاسبية المعتمدة</p>
        </div>
        <div className="header-actions">
          <button className="btn btn-outline" onClick={handlePrint}>
            🖨️ طباعة التقرير الحالي
          </button>
        </div>
      </div>

      {/* Date Range Filter Panel */}
      <div className="table-card no-print" style={{ padding: '1rem 1.5rem', marginBottom: '1.25rem', backgroundColor: '#ffffff', border: '1px solid var(--border-color)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          
          {/* Quick Period Presets */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--text-dark)', marginLeft: '0.5rem' }}>
              📅 تحديد الفترة المالية:
            </span>
            {[
              { id: 'month', label: 'هذا الشهر' },
              { id: 'quarter', label: 'الربع الحالي' },
              { id: 'year', label: `السنة المالية ${new Date().getFullYear()}` },
              { id: 'all', label: 'كافة الفترات' },
            ].map(p => (
              <button
                key={p.id}
                type="button"
                onClick={() => handlePresetChange(p.id as any)}
                className={`btn btn-sm ${filterPeriod === p.id ? 'btn-primary' : 'btn-outline'}`}
                style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Custom Date Inputs */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>من تاريخ:</label>
              <input 
                type="date" 
                className="form-input" 
                style={{ padding: '0.35rem 0.5rem', fontSize: '0.85rem', width: '145px' }}
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setFilterPeriod('custom');
                }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <label style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>إلى تاريخ:</label>
              <input 
                type="date" 
                className="form-input" 
                style={{ padding: '0.35rem 0.5rem', fontSize: '0.85rem', width: '145px' }}
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setFilterPeriod('custom');
                }}
              />
            </div>
          </div>

        </div>
      </div>

      {/* Report Selection Tabs + Currency Switcher */}
      <div className="table-card no-print" style={{ padding: '0.75rem 1.5rem', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
            <button
              onClick={() => setActiveReport('income')}
              className={`btn btn-sm ${activeReport === 'income' ? 'btn-primary' : 'btn-outline'}`}
            >
              📊 قائمة الدخل (P&L)
            </button>
            <button
              onClick={() => setActiveReport('balance')}
              className={`btn btn-sm ${activeReport === 'balance' ? 'btn-primary' : 'btn-outline'}`}
            >
              ⚖️ الميزانية العمومية
            </button>
            <button
              onClick={() => setActiveReport('trial')}
              className={`btn btn-sm ${activeReport === 'trial' ? 'btn-primary' : 'btn-outline'}`}
            >
              📑 ميزان المراجعة
            </button>
            <button
              onClick={() => setActiveReport('ledger')}
              className={`btn btn-sm ${activeReport === 'ledger' ? 'btn-primary' : 'btn-outline'}`}
            >
              📒 دفتر الأستاذ
            </button>
            <button
              onClick={() => setActiveReport('machines')}
              className={`btn btn-sm ${activeReport === 'machines' ? 'btn-primary' : 'btn-outline'}`}
            >
              🏭 أرباح الماكينات شهرياً
            </button>
          </div>

          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>العملة:</span>
            <button className={`btn btn-sm ${reportCurrency === 'USD' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setReportCurrency('USD')}>💵 $</button>
            <button className={`btn btn-sm ${reportCurrency === 'SYP' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setReportCurrency('SYP')}>🇸🇾 ل.س</button>
          </div>
        </div>
      </div>

      {/* REPORT 1: INCOME STATEMENT */}
      {activeReport === 'income' && (
        <div className="table-card printable-report" style={{ padding: '2rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem', borderBottom: '2px solid var(--border-color)', paddingBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{companySettings.companyName}</h2>
            <h3 style={{ fontSize: '1.2rem', color: 'var(--primary-color)', margin: '0.35rem 0' }}>قائمة الدخل والأرباح والخسائر</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              عن الفترة المالية من: <strong>{startDate}</strong> إلى: <strong>{endDate}</strong> - (القيم بـ {curr})
            </p>
          </div>

          <div style={{ maxWidth: '750px', margin: '0 auto' }}>
            {/* Revenues Section */}
            <div style={{ marginBottom: '1.75rem' }}>
              <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--primary-color)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.4rem', marginBottom: '0.75rem' }}>
                أولاً: الإيرادات التشغيلية (Revenues)
              </h4>
              <table style={{ margin: 0 }}>
                <tbody>
                  {revenueAccounts.map(a => (
                    <tr key={a.id}>
                      <td style={{ color: 'var(--text-muted)' }}>{a.code}</td>
                      <td style={{ fontWeight: 600 }}>{a.name}</td>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>{curr} {a.periodBalance.toLocaleString()}</td>
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: '#f1f5f9', fontWeight: 800 }}>
                    <td colSpan={2}>إجمالي الإيرادات للفترة:</td>
                    <td style={{ textAlign: 'left', color: 'var(--primary-color)', fontSize: '1.1rem' }}>
                      {curr} {totalPeriodRevenue.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Expenses Section */}
            <div style={{ marginBottom: '1.75rem' }}>
              <h4 style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--danger-color)', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.4rem', marginBottom: '0.75rem' }}>
                ثانياً: المصروفات والتكاليف التشغيلية (Expenses)
              </h4>
              <table style={{ margin: 0 }}>
                <tbody>
                  {expenseAccounts.map(a => (
                    <tr key={a.id}>
                      <td style={{ color: 'var(--text-muted)' }}>{a.code}</td>
                      <td style={{ fontWeight: 600 }}>{a.name}</td>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>{curr} {a.periodBalance.toLocaleString()}</td>
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: '#f1f5f9', fontWeight: 800 }}>
                    <td colSpan={2}>إجمالي المصروفات للفترة:</td>
                    <td style={{ textAlign: 'left', color: 'var(--danger-color)', fontSize: '1.1rem' }}>
                      {curr} {totalPeriodExpense.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Net Income Summary Box */}
            <div style={{ 
              backgroundColor: periodNetProfit >= 0 ? 'var(--success-light)' : 'var(--danger-light)', 
              border: `2px solid ${periodNetProfit >= 0 ? '#10b981' : '#ef4444'}`,
              borderRadius: '8px',
              padding: '1.25rem 1.5rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: periodNetProfit >= 0 ? 'var(--success-text)' : 'var(--danger-text)' }}>
                  {periodNetProfit >= 0 ? 'صافي أرباح الفترة المحددة (Net Income):' : 'صافي خسائر الفترة المحددة (Net Loss):'}
                </h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                  ناتج طرح المصروفات من الإيرادات بين {startDate} و {endDate}
                </p>
              </div>
              <div style={{ fontSize: '1.8rem', fontWeight: 800, color: periodNetProfit >= 0 ? 'var(--success-text)' : 'var(--danger-text)' }}>
                {curr} {periodNetProfit.toLocaleString()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REPORT 2: BALANCE SHEET */}
      {activeReport === 'balance' && (
        <div className="table-card printable-report" style={{ padding: '2rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem', borderBottom: '2px solid var(--border-color)', paddingBottom: '1.5rem' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{companySettings.companyName}</h2>
            <h3 style={{ fontSize: '1.2rem', color: 'var(--primary-color)', margin: '0.35rem 0' }}>الميزانية العمومية (قائمة المركز المالي)</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              كما هي في تاريخ: <strong>{endDate}</strong> - (القيم بـ {curr})
            </p>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
            {/* Right Column: Assets (Divided into Current & Fixed Assets) */}
            <div>
              <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary-color)', borderBottom: '2px solid var(--primary-color)', paddingBottom: '0.4rem', marginBottom: '0.75rem' }}>
                الأصول (Assets) — ما تمتلكه المطبعة
              </h4>
              <table>
                <tbody>
                  {/* Current Assets */}
                  <tr style={{ backgroundColor: '#f8fafc' }}>
                    <td colSpan={3} style={{ fontWeight: 800, color: '#1e40af', fontSize: '0.88rem' }}>
                      💵 الأصول المتداولة (السيولة والمخزون والعملاء)
                    </td>
                  </tr>
                  {currentAssetAccounts.map(a => (
                    <tr key={a.id}>
                      <td style={{ color: 'var(--text-muted)', width: '60px' }}>{a.code}</td>
                      <td style={{ fontWeight: 600 }}>{a.name}</td>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>{curr} {a.periodBalance.toLocaleString()}</td>
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: '#f1f5f9', fontWeight: 700, fontSize: '0.88rem' }}>
                    <td colSpan={2}>مجموع الأصول المتداولة:</td>
                    <td style={{ textAlign: 'left', color: '#1e40af' }}>{curr} {totalCurrentAssets.toLocaleString()}</td>
                  </tr>

                  {/* Fixed Assets */}
                  <tr style={{ backgroundColor: '#f8fafc' }}>
                    <td colSpan={3} style={{ fontWeight: 800, color: '#0369a1', fontSize: '0.88rem', paddingTop: '0.85rem' }}>
                      🖨️ الأصول الثابتة (الماكينات والمعدات والتجهيزات)
                    </td>
                  </tr>
                  {fixedAssetAccounts.map(a => (
                    <tr key={a.id}>
                      <td style={{ color: 'var(--text-muted)', width: '60px' }}>{a.code}</td>
                      <td style={{ fontWeight: 600 }}>{a.name}</td>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>{curr} {a.periodBalance.toLocaleString()}</td>
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: '#f1f5f9', fontWeight: 700, fontSize: '0.88rem' }}>
                    <td colSpan={2}>مجموع الأصول الثابتة:</td>
                    <td style={{ textAlign: 'left', color: '#0369a1' }}>{curr} {totalFixedAssets.toLocaleString()}</td>
                  </tr>

                  {/* Any Other / Custom Assets */}
                  {otherAssetAccounts.length > 0 && (
                    <>
                      <tr style={{ backgroundColor: '#f8fafc' }}>
                        <td colSpan={3} style={{ fontWeight: 800, color: '#475569', fontSize: '0.88rem', paddingTop: '0.85rem' }}>
                          📦 أصول أخرى
                        </td>
                      </tr>
                      {otherAssetAccounts.map(a => (
                        <tr key={a.id}>
                          <td style={{ color: 'var(--text-muted)', width: '60px' }}>{a.code}</td>
                          <td style={{ fontWeight: 600 }}>{a.name}</td>
                          <td style={{ textAlign: 'left', fontWeight: 700 }}>{curr} {a.periodBalance.toLocaleString()}</td>
                        </tr>
                      ))}
                    </>
                  )}

                  <tr style={{ backgroundColor: '#eff6ff', fontWeight: 800 }}>
                    <td colSpan={2}>إجمالي الأصول:</td>
                    <td style={{ textAlign: 'left', color: 'var(--primary-color)', fontSize: '1.15rem' }}>
                      {curr} {bsTotalAssets.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Left Column: Liabilities & Equity (Capital separated clearly) */}
            <div>
              <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f766e', borderBottom: '2px solid #0f766e', paddingBottom: '0.4rem', marginBottom: '0.75rem' }}>
                الخصوم (Liabilities) — الالتزامات والديون
              </h4>
              <table style={{ marginBottom: '1.5rem' }}>
                <tbody>
                  {liabilityAccounts.map(a => (
                    <tr key={a.id}>
                      <td style={{ color: 'var(--text-muted)', width: '60px' }}>{a.code}</td>
                      <td style={{ fontWeight: 600 }}>{a.name}</td>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>{curr} {a.periodBalance.toLocaleString()}</td>
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: '#f0fdfa', fontWeight: 800 }}>
                    <td colSpan={2}>إجمالي الخصوم:</td>
                    <td style={{ textAlign: 'left', color: '#0f766e' }}>
                      {curr} {bsTotalLiabilities.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>

              <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--success-color)', borderBottom: '2px solid var(--success-color)', paddingBottom: '0.4rem', marginBottom: '0.75rem' }}>
                رأس المال وحقوق الملكية (Capital & Equity)
              </h4>
              <table>
                <tbody>
                  {/* Partner & Paid-in Capital */}
                  <tr style={{ backgroundColor: '#f0fdf4' }}>
                    <td colSpan={3} style={{ fontWeight: 800, color: '#166534', fontSize: '0.88rem' }}>
                      💼 رأس المال (حصص الشركاء)
                    </td>
                  </tr>
                  {capitalAccounts.map(a => (
                    <tr key={a.id}>
                      <td style={{ color: 'var(--text-muted)', width: '60px' }}>{a.code}</td>
                      <td style={{ fontWeight: 600 }}>{a.name}</td>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>{curr} {a.periodBalance.toLocaleString()}</td>
                    </tr>
                  ))}
                  <tr style={{ backgroundColor: '#f8fafc', fontWeight: 700, fontSize: '0.88rem' }}>
                    <td colSpan={2}>إجمالي رأس المال:</td>
                    <td style={{ textAlign: 'left', color: '#166534' }}>{curr} {totalCapitalOnly.toLocaleString()}</td>
                  </tr>

                  {/* Retained Earnings, Drawings & Current Profit */}
                  <tr style={{ backgroundColor: '#f0fdf4' }}>
                    <td colSpan={3} style={{ fontWeight: 800, color: '#15803d', fontSize: '0.88rem', paddingTop: '0.85rem' }}>
                      📈 الأرباح والمسحوبات
                    </td>
                  </tr>
                  {otherEquityAccounts.map(a => (
                    <tr key={a.id}>
                      <td style={{ color: 'var(--text-muted)', width: '60px' }}>{a.code}</td>
                      <td style={{ fontWeight: 600 }}>{a.name}</td>
                      <td style={{ textAlign: 'left', fontWeight: 700 }}>{curr} {a.periodBalance.toLocaleString()}</td>
                    </tr>
                  ))}
                  <tr>
                    <td style={{ color: 'var(--text-muted)' }}>-</td>
                    <td style={{ fontWeight: 600 }}>أرباح الفترة الحالية</td>
                    <td style={{ textAlign: 'left', fontWeight: 700, color: 'var(--success-color)' }}>
                      {curr} {cumulativeNetProfit.toLocaleString()}
                    </td>
                  </tr>
                  <tr style={{ backgroundColor: '#ecfdf5', fontWeight: 800 }}>
                    <td colSpan={2}>إجمالي حقوق الملكية ورأس المال:</td>
                    <td style={{ textAlign: 'left', color: 'var(--success-color)' }}>
                      {curr} {bsTotalEquity.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div style={{ marginTop: '1rem', padding: '0.75rem 1rem', backgroundColor: '#f1f5f9', borderRadius: '6px', display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: '1.1rem' }}>
                <span>مجموع الخصوم وحقوق الملكية:</span>
                <span style={{ color: 'var(--text-dark)' }}>{curr} {(bsTotalLiabilities + bsTotalEquity).toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '2rem', textAlign: 'center' }}>
            {(() => {
              const balanceDiff = bsTotalAssets - (bsTotalLiabilities + bsTotalEquity);
              const isBalanced = Math.abs(balanceDiff) < 0.01;
              return (
                <span className={`badge ${isBalanced ? 'badge-green' : 'badge-red'}`} style={{ fontSize: '0.9rem', padding: '0.5rem 1.5rem' }}>
                  {isBalanced
                    ? `✓ الميزانية متوازنة: الأصول (${bsTotalAssets.toLocaleString()}) = الخصوم وحقوق الملكية (${(bsTotalLiabilities + bsTotalEquity).toLocaleString()})`
                    : `⚠ الميزانية غير متوازنة — الفرق: ${curr} ${Math.abs(balanceDiff).toLocaleString()}`}
                </span>
              );
            })()}
          </div>
        </div>
      )}

      {/* REPORT 3: TRIAL BALANCE */}
      {activeReport === 'trial' && (
        <div className="table-card printable-report" style={{ padding: '2rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.5rem', borderBottom: '2px solid var(--border-color)', paddingBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{companySettings.companyName}</h2>
            <h3 style={{ fontSize: '1.2rem', color: 'var(--primary-color)', margin: '0.35rem 0' }}>ميزان المراجعة بالأرصدة (Trial Balance)</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              حركة وأرصدة الحسابات حتى تاريخ: <strong>{endDate}</strong> - (القيم بـ {curr})
            </p>
            <label className="no-print" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', marginTop: '0.5rem' }}>
              <input type="checkbox" checked={showTrialDetails} onChange={e => setShowTrialDetails(e.target.checked)} />
              إظهار تفاصيل الشركاء
            </label>
          </div>

          <div className="table-responsive">
            <table>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9' }}>
                  <th style={{ width: '100px' }}>رقم الحساب</th>
                  <th>اسم الحساب المالي</th>
                  <th>التصنيف</th>
                  <th style={{ textAlign: 'left', width: '160px' }}>رصيد مدين (Debit)</th>
                  <th style={{ textAlign: 'left', width: '160px' }}>رصيد دائن (Credit)</th>
                </tr>
              </thead>
              <tbody>
                {trialBalanceRows.map(r => (
                  <tr key={r.id}>
                    <td style={{ fontWeight: 800, color: 'var(--primary-color)' }}>{r.code}</td>
                    <td style={{ fontWeight: 600 }}>{r.name}</td>
                    <td><span className="badge badge-gray">{r.category}</span></td>
                    <td style={{ textAlign: 'left', fontWeight: r.debit > 0 ? 700 : 400, color: r.debit > 0 ? 'var(--text-dark)' : 'var(--text-light)' }}>
                      {r.debit > 0 ? `${curr} ${r.debit.toLocaleString()}` : '-'}
                    </td>
                    <td style={{ textAlign: 'left', fontWeight: r.credit > 0 ? 700 : 400, color: r.credit > 0 ? 'var(--text-dark)' : 'var(--text-light)' }}>
                      {r.credit > 0 ? `${curr} ${r.credit.toLocaleString()}` : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ backgroundColor: '#f8fafc', fontWeight: 800, fontSize: '1.05rem', borderTop: '2px solid var(--text-dark)' }}>
                  <td colSpan={3} style={{ textAlign: 'left' }}>الإجمالي العام للأرصدة:</td>
                  <td style={{ textAlign: 'left', color: 'var(--primary-color)' }}>{curr} {totalTrialDebit.toLocaleString()}</td>
                  <td style={{ textAlign: 'left', color: '#0f766e' }}>{curr} {totalTrialCredit.toLocaleString()}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div style={{ marginTop: '1.5rem', textAlign: 'center' }}>
            <span className={`badge ${trialBalanced ? 'badge-green' : 'badge-red'}`} style={{ fontSize: '0.9rem', padding: '0.5rem 1.5rem' }}>
              {trialBalanced ? '✓ ميزان المراجعة متطابق ومتوازن بنسبة 100%' : '⚠ يوجد عدم توازن في ميزان المراجعة'}
            </span>
          </div>
        </div>
      )}

      {/* REPORT 4: GENERAL LEDGER */}
      {activeReport === 'ledger' && (
        <div className="table-card printable-report" style={{ padding: '2rem' }}>
          <div className="no-print" style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
            <label style={{ fontWeight: 800 }}>اختر الحساب لعرض دفتر الأستاذ:</label>
            <select
              className="form-select"
              style={{ maxWidth: '380px' }}
              value={selectedLedgerAccountId}
              onChange={e => setSelectedLedgerAccountId(e.target.value)}
            >
              {accounts.map(a => (
                <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
              ))}
            </select>
          </div>

          <div style={{ textAlign: 'center', marginBottom: '1.5rem', borderBottom: '2px solid var(--border-color)', paddingBottom: '1rem' }}>
            <h2 style={{ fontSize: '1.4rem', fontWeight: 800 }}>{companySettings.companyName}</h2>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--primary-color)', margin: '0.3rem 0' }}>
              دفتر الأستاذ: {selectedLedgerAccount ? `${selectedLedgerAccount.code} — ${selectedLedgerAccount.name}` : ''}
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              الفترة من {startDate} إلى {endDate} ({curr})
            </p>
          </div>

          <div className="table-responsive">
            <table>
              <thead>
                <tr style={{ backgroundColor: '#f1f5f9' }}>
                  <th>التاريخ</th>
                  <th>رقم القيد</th>
                  <th>البيان</th>
                  <th style={{ textAlign: 'left' }}>مدين</th>
                  <th style={{ textAlign: 'left' }}>دائن</th>
                  <th style={{ textAlign: 'left' }}>الرصيد التراكمي</th>
                </tr>
              </thead>
              <tbody>
                {ledgerRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                      لا توجد حركات لهذا الحساب في الفترة والعملة المحددة.
                    </td>
                  </tr>
                ) : (
                  ledgerRows.map(r => (
                    <tr key={r.id}>
                      <td>{r.date}</td>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.entryNumber}</td>
                      <td>{r.description}</td>
                      <td style={{ textAlign: 'left' }}>{r.debit > 0 ? `${curr} ${r.debit.toLocaleString()}` : '-'}</td>
                      <td style={{ textAlign: 'left' }}>{r.credit > 0 ? `${curr} ${r.credit.toLocaleString()}` : '-'}</td>
                      <td style={{ textAlign: 'left', fontWeight: 800 }}>{curr} {r.runningBalance.toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* REPORT 5: MACHINE & PRODUCTION SOURCE PROFITABILITY & MONTHLY COUNTS */}
      {activeReport === 'machines' && (
        <div className="table-card printable-report" style={{ padding: '2rem' }}>
          <div style={{ textAlign: 'center', marginBottom: '1.75rem', borderBottom: '2px solid var(--border-color)', paddingBottom: '1.25rem' }}>
            <h2 style={{ fontSize: '1.45rem', fontWeight: 800 }}>{companySettings.companyName}</h2>
            <h3 style={{ fontSize: '1.15rem', color: 'var(--primary-color)', margin: '0.35rem 0' }}>
              تقرير إحصاء وأرباح الماكينات والأقسام ({curr})
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
              الفترة من {startDate} إلى {endDate}
            </p>
          </div>

          {/* Summary Table by Machine / Source */}
          <h4 style={{ fontWeight: 800, marginBottom: '0.75rem', color: 'var(--text-dark)' }}>
            📊 ملخص الفترة حسب الماكينة / مصدر التنفيذ:
          </h4>
          <div className="table-responsive" style={{ marginBottom: '2rem' }}>
            <table>
              <thead>
                <tr>
                  <th>الماكينة / القسم</th>
                  <th style={{ textAlign: 'center' }}>عدد مرات التنفيذ</th>
                  <th style={{ textAlign: 'center' }}>إجمالي القطع</th>
                  <th style={{ textAlign: 'left' }}>إجمالي المبيعات</th>
                  <th style={{ textAlign: 'left' }}>إجمالي التكلفة</th>
                  <th style={{ textAlign: 'left' }}>صافي الربح</th>
                  <th style={{ textAlign: 'center' }}>الهامش %</th>
                </tr>
              </thead>
              <tbody>
                {machinePeriodStats.map(m => (
                  <tr key={m.id}>
                    <td style={{ fontWeight: 800, color: m.badgeColor }}>{m.icon} {m.label}</td>
                    <td style={{ textAlign: 'center', fontWeight: 800 }}>{m.count}</td>
                    <td style={{ textAlign: 'center' }}>{Math.round(m.qty * 100) / 100}</td>
                    <td style={{ textAlign: 'left', fontWeight: 700 }}>{curr} {m.revenue.toLocaleString()}</td>
                    <td style={{ textAlign: 'left', color: '#92400e' }}>{curr} {m.cost.toLocaleString()}</td>
                    <td style={{ textAlign: 'left', fontWeight: 900, color: m.profit >= 0 ? '#15803d' : '#b91c1c' }}>
                      {curr} {m.profit.toLocaleString()}
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>{m.margin}%</td>
                  </tr>
                ))}
                <tr style={{ backgroundColor: '#f8fafc', fontWeight: 900 }}>
                  <td>الإجمالي الكلي</td>
                  <td style={{ textAlign: 'center' }}>{machinePeriodStats.reduce((s, m) => s + m.count, 0)}</td>
                  <td style={{ textAlign: 'center' }}>{Math.round(machinePeriodStats.reduce((s, m) => s + m.qty, 0) * 100) / 100}</td>
                  <td style={{ textAlign: 'left' }}>{curr} {Math.round(machinePeriodStats.reduce((s, m) => s + m.revenue, 0) * 100) / 100}</td>
                  <td style={{ textAlign: 'left', color: '#92400e' }}>{curr} {Math.round(machinePeriodStats.reduce((s, m) => s + m.cost, 0) * 100) / 100}</td>
                  <td style={{ textAlign: 'left', color: '#15803d' }}>{curr} {Math.round(machinePeriodStats.reduce((s, m) => s + m.profit, 0) * 100) / 100}</td>
                  <td style={{ textAlign: 'center' }}>—</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Monthly Breakdown */}
          <h4 style={{ fontWeight: 800, marginBottom: '0.75rem', color: 'var(--text-dark)' }}>
            📅 التفصيل الشهري (عدد المرات وصافي الربح لكل شغلة):
          </h4>
          {machineMonthlyBreakdown.length === 0 ? (
            <div style={{ padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)', border: '1px dashed var(--border-color)', borderRadius: '8px' }}>
              لا توجد عمليات بيع مسجلة بهذه العملة في الفترة المحددة.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {machineMonthlyBreakdown.map(mb => (
                <div key={mb.month} style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden' }}>
                  <div style={{ padding: '0.65rem 1rem', backgroundColor: '#f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800 }}>
                    <span>شهر: {mb.month}</span>
                    <span>
                      العمليات: {mb.totalCount} | المبيعات: {curr} {mb.totalRev.toLocaleString()} | صافي الربح: <strong style={{ color: '#15803d' }}>{curr} {mb.totalProfit.toLocaleString()}</strong>
                    </span>
                  </div>
                  <div className="table-responsive">
                    <table>
                      <thead>
                        <tr>
                          <th>القسم / الماكينة</th>
                          <th style={{ textAlign: 'center' }}>عدد المرات</th>
                          <th style={{ textAlign: 'left' }}>المبيعات</th>
                          <th style={{ textAlign: 'left' }}>التكلفة</th>
                          <th style={{ textAlign: 'left' }}>صافي الربح</th>
                        </tr>
                      </thead>
                      <tbody>
                        {mb.sources.map(s => (
                          <tr key={s.id}>
                            <td style={{ fontWeight: 700 }}>{s.icon} {s.label}</td>
                            <td style={{ textAlign: 'center', fontWeight: 800 }}>{s.count}</td>
                            <td style={{ textAlign: 'left' }}>{curr} {s.revenue.toLocaleString()}</td>
                            <td style={{ textAlign: 'left', color: '#92400e' }}>{curr} {s.cost.toLocaleString()}</td>
                            <td style={{ textAlign: 'left', fontWeight: 800, color: s.profit >= 0 ? '#15803d' : '#b91c1c' }}>{curr} {s.profit.toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
