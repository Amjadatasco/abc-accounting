import React, { useState, useMemo } from 'react';
import { useAccounting } from '../context/AccountingContext';
import type { Currency } from '../types/accounting';
import { PartnerPersonalUseModal } from './PartnerPersonalUseModal';

export const PartnersView: React.FC = () => {
  const {
    accounts,
    journalEntries,
    companySettings,
    getAccountBalance,
    depositPartnerCapital,
    repayPartnerDebt,
    recordPartnerDrawing,
    convertPartnerDebtToCapital,
    distributeProfits,
    closeFiscalYear,
  } = useAccounting();

  const partners = companySettings.partners || [];

  const [selectedCurrency, setSelectedCurrency] = useState<Currency>('USD');
  const [fromDate, setFromDate] = useState<string>(() => `${new Date().getFullYear()}-01-01`);
  const [toDate, setToDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [selectedLedgerPartner, setSelectedLedgerPartner] = useState<'amjad' | 'nour'>('amjad');

  // Action Modals
  const [activeModal, setActiveModal] = useState<'capital' | 'repay' | 'drawing' | 'convert' | 'distribute' | 'close_year' | null>(null);
  const [modalPartner, setModalPartner] = useState<'amjad' | 'nour'>('amjad');
  const [modalAmount, setModalAmount] = useState('');
  const [modalAccountId, setModalAccountId] = useState(() => accounts.find(a => a.code === '1110')?.id || '');
  const [modalDate, setModalDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [modalNotes, setModalNotes] = useState('');
  const [closeYearInput, setCloseYearInput] = useState(() => String(new Date().getFullYear()));
  const [closeConfirmText, setCloseConfirmText] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isPersonalUseOpen, setIsPersonalUseOpen] = useState(false);

  const currSym = selectedCurrency === 'SYP' ? 'ل.س' : '$';
  const cashAccounts = accounts.filter(a => ['1110', '1120', '1125'].includes(a.code));
  const drawingFundingAccounts = accounts.filter(a => ['1110', '1120', '1125', '1140'].includes(a.code));

  // Period Net Profit (for selected currency & date range, excluding closing entries)
  const periodNetProfit = useMemo(() => {
    const rev = accounts
      .filter(a => a.category === 'revenue')
      .reduce((s, a) => s + getAccountBalance(a.id, { currency: selectedCurrency, from: fromDate, to: toDate, excludeClosing: true }), 0);
    const exp = accounts
      .filter(a => a.category === 'expense')
      .reduce((s, a) => s + getAccountBalance(a.id, { currency: selectedCurrency, from: fromDate, to: toDate, excludeClosing: true }), 0);
    return Math.round((rev - exp) * 100) / 100;
  }, [accounts, getAccountBalance, selectedCurrency, fromDate, toDate]);

  // Compute partner summary stats
  const partnerStats = useMemo(() => {
    const retainedAcc = accounts.find(a => a.code === '3200');
    const totalDistributedInPeriod = journalEntries
      .filter(e =>
        e.status !== 'reversed' &&
        e.sourceType === 'profit_distribution' &&
        (e.currency || 'USD') === selectedCurrency &&
        (!fromDate || e.date >= fromDate) &&
        (!toDate || e.date <= toDate)
      )
      .reduce((s, e) => s + e.lines.filter(l => l.accountId === retainedAcc?.id || l.accountCode === '3200').reduce((ls, l) => ls + (Number(l.debit) || 0), 0), 0);
    const undistributedPeriodProfit = Math.round((periodNetProfit - totalDistributedInPeriod) * 100) / 100;

    return partners.map(p => {
      const capAcc = accounts.find(a => a.code === p.capitalAccountCode);
      const payAcc = accounts.find(a => a.code === p.payableAccountCode);
      const drawAcc = accounts.find(a => a.code === p.drawingsAccountCode);

      const capital = capAcc ? getAccountBalance(capAcc.id, { currency: selectedCurrency, to: toDate }) : 0;
      const debtBalance = payAcc ? getAccountBalance(payAcc.id, { currency: selectedCurrency, to: toDate }) : 0;
      const drawings = drawAcc ? getAccountBalance(drawAcc.id, { currency: selectedCurrency, to: toDate }) : 0;

      let totalPaidForShop = 0; // Credit movements on 214x (excluding profit distribution)
      let totalRepaidToPartner = 0; // Cash/actual Debit movements on 214x (excluding debt-to-capital conversions)
      let distributedProfit = 0; // Profit already distributed to this partner (in 214x)
      let debtConvertedToCapital = 0; // Avoid double-counting in totalOutOfPocket

      if (payAcc) {
        journalEntries.forEach(entry => {
          if (entry.status === 'reversed' || entry.sourceType === 'reversal') return;
          if ((entry.currency || 'USD') !== selectedCurrency) return;
          if (toDate && entry.date > toDate) return;
          entry.lines.forEach(line => {
            if (line.accountId === payAcc.id) {
              const deb = Number(line.debit) || 0;
              const cred = Number(line.credit) || 0;
              if (entry.sourceType === 'partner_capital') {
                debtConvertedToCapital += deb;
              } else {
                totalRepaidToPartner += deb;
              }
              if (entry.sourceType === 'profit_distribution') {
                if (!fromDate || entry.date >= fromDate) {
                  distributedProfit += cred;
                }
              } else {
                totalPaidForShop += cred;
              }
            }
          });
        });
      }

      const profitShare = Math.round(undistributedPeriodProfit * (p.profitSharePercent / 100) * 100) / 100;
      const netEntitlement = Math.round((capital + debtBalance + profitShare - drawings) * 100) / 100;
      const totalOutOfPocket = Math.round((capital + totalPaidForShop - debtConvertedToCapital) * 100) / 100;

      return {
        ...p,
        capital,
        debtBalance,
        distributedProfit: Math.round(distributedProfit * 100) / 100,
        totalPaidForShop: Math.round(totalPaidForShop * 100) / 100,
        totalRepaidToPartner: Math.round(totalRepaidToPartner * 100) / 100,
        drawings,
        profitShare,
        netEntitlement,
        totalOutOfPocket,
      };
    });
  }, [partners, accounts, journalEntries, getAccountBalance, selectedCurrency, fromDate, toDate, periodNetProfit]);

  // Ledger statement for selected partner
  const ledgerRows = useMemo(() => {
    const p = partners.find(x => x.id === selectedLedgerPartner);
    if (!p) return [];
    const targetCodes = new Set([p.capitalAccountCode, p.payableAccountCode, p.drawingsAccountCode]);
    const rows: Array<{
      id: string;
      date: string;
      entryNumber: string;
      accountName: string;
      description: string;
      debit: number;
      credit: number;
      runningBalance: number;
    }> = [];

    const chronological = [...journalEntries]
      .filter(e => (e.currency || 'USD') === selectedCurrency)
      .filter(e => (!fromDate || e.date >= fromDate) && (!toDate || e.date <= toDate))
      .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

    let running = 0;
    chronological.forEach(entry => {
      entry.lines.forEach((line, idx) => {
        if (targetCodes.has(line.accountCode) || line.partnerId === p.id) {
          const acc = accounts.find(a => a.id === line.accountId);
          const debit = Number(line.debit) || 0;
          const credit = Number(line.credit) || 0;
          // Credit increases partner equity/payable; Debit reduces it (repayment or drawing)
          running += credit - debit;
          rows.push({
            id: `${entry.id}_${idx}`,
            date: entry.date,
            entryNumber: entry.entryNumber,
            accountName: acc?.name || line.accountName,
            description: line.description || entry.notes,
            debit,
            credit,
            runningBalance: Math.round(running * 100) / 100,
          });
        }
      });
    });

    return rows;
  }, [partners, selectedLedgerPartner, journalEntries, selectedCurrency, fromDate, toDate, accounts]);

  const openModal = (type: typeof activeModal) => {
    setStatusMsg(null);
    setModalAmount('');
    setModalNotes('');
    setCloseConfirmText('');
    setModalDate(new Date().toISOString().split('T')[0]);
    setModalAccountId(accounts.find(a => a.code === '1110')?.id || cashAccounts[0]?.id || '');
    setActiveModal(type);
  };

  const handleModalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(modalAmount) || 0;
    let res: { success: boolean; error?: string } = { success: false };

    if (activeModal === 'capital') {
      res = depositPartnerCapital({
        partnerId: modalPartner,
        amount: amt,
        currency: selectedCurrency,
        depositAccountId: modalAccountId,
        date: modalDate,
        notes: modalNotes,
      });
    } else if (activeModal === 'repay') {
      const pStat = partnerStats.find(s => s.id === modalPartner);
      if (pStat && amt > pStat.debtBalance + 0.01) {
        const proceed = window.confirm(
          `تنبيه: المبلغ المطلوب تسديده (${currSym} ${amt.toLocaleString()}) أكبر من رصيد دين المحل للشريك (${currSym} ${pStat.debtBalance.toLocaleString()}). هل تريد المتابعة؟`
        );
        if (!proceed) return;
      }
      res = repayPartnerDebt({
        partnerId: modalPartner,
        amount: amt,
        currency: selectedCurrency,
        fundingAccountId: modalAccountId,
        date: modalDate,
        notes: modalNotes,
      });
    } else if (activeModal === 'drawing') {
      res = recordPartnerDrawing({
        partnerId: modalPartner,
        amount: amt,
        currency: selectedCurrency,
        fundingAccountId: modalAccountId,
        date: modalDate,
        notes: modalNotes,
      });
    } else if (activeModal === 'convert') {
      res = convertPartnerDebtToCapital({
        partnerId: modalPartner,
        amount: amt,
        currency: selectedCurrency,
        date: modalDate,
        notes: modalNotes,
      });
    } else if (activeModal === 'distribute') {
      res = distributeProfits({
        currency: selectedCurrency,
        from: fromDate,
        to: toDate,
        date: modalDate,
        notes: modalNotes,
      });
    } else if (activeModal === 'close_year') {
      if (closeConfirmText.trim() !== 'إقفال') {
        setStatusMsg({ type: 'error', text: 'يرجى كتابة كلمة "إقفال" للتأكيد المزدوج.' });
        return;
      }
      res = closeFiscalYear({
        year: closeYearInput,
        currency: selectedCurrency,
        date: modalDate,
      });
    }

    if (res.success) {
      setStatusMsg({ type: 'success', text: 'تم تسجيل القيد المحاسبي بنجاح ✓' });
      setActiveModal(null);
    } else {
      setStatusMsg({ type: 'error', text: res.error || 'تعذر تنفيذ العملية' });
    }
  };

  const sumField = (key: keyof typeof partnerStats[0]) =>
    partnerStats.reduce((s, p) => s + (Number(p[key]) || 0), 0);

  return (
    <div>
      <div className="top-header no-print">
        <div className="page-title">
          <h2>🤝 حساب الشركاء ورأس المال ({companySettings.partners?.map(p => `${p.name} ${p.profitSharePercent}%`).join(' / ') || 'أمجد 70% / نور 30%'})</h2>
          <p>متابعة رأس المال المدفوع، مستحقات وديون الشركاء، المسحوبات الشخصية، وحصص الأرباح</p>
        </div>
        <div className="header-actions" style={{ flexWrap: 'wrap' }}>
          <button className="btn btn-primary" onClick={() => openModal('capital')}>💰 إيداع رأس مال</button>
          <button className="btn btn-outline" style={{ borderColor: '#0284c7', color: '#0369a1' }} onClick={() => openModal('repay')}>💸 تسديد للشريك</button>
          <button className="btn btn-outline" style={{ borderColor: '#f59e0b', color: '#b45309' }} onClick={() => openModal('drawing')}>🧾 مسحوبات شخصية</button>
          <button className="btn btn-outline" style={{ borderColor: '#8b5cf6', color: '#6d28d9' }} onClick={() => setIsPersonalUseOpen(true)}>🛍️ سحب بضاعة / طباعة شخصية</button>
          <button className="btn btn-outline" onClick={() => openModal('convert')}>🔄 تحويل دين لرأس مال</button>
          <button className="btn btn-outline" style={{ borderColor: '#16a34a', color: '#15803d' }} onClick={() => openModal('distribute')}>📈 اعتماد توزيع أرباح</button>
          <button className="btn btn-outline" style={{ borderColor: '#dc2626', color: '#b91c1c' }} onClick={() => openModal('close_year')}>🔒 إقفال السنة</button>
        </div>
      </div>

      {statusMsg && (
        <div
          className="no-print"
          style={{
            marginBottom: '1rem',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            backgroundColor: statusMsg.type === 'success' ? '#f0fdf4' : '#fef2f2',
            border: `1.5px solid ${statusMsg.type === 'success' ? '#86efac' : '#fca5a5'}`,
            color: statusMsg.type === 'success' ? '#166534' : '#b91c1c',
            fontWeight: 800,
          }}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Filter Bar */}
      <div className="table-card no-print" style={{ padding: '1rem 1.25rem', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <span style={{ fontWeight: 800, fontSize: '0.88rem' }}>العملة:</span>
            <button
              className={`btn btn-sm ${selectedCurrency === 'USD' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setSelectedCurrency('USD')}
            >
              💵 دولار ($)
            </button>
            <button
              className={`btn btn-sm ${selectedCurrency === 'SYP' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setSelectedCurrency('SYP')}
            >
              🇸🇾 ليرة سورية (ل.س)
            </button>
          </div>

          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>من:</span>
            <input type="date" className="form-input" style={{ width: 'auto', padding: '0.35rem 0.6rem' }} value={fromDate} onChange={e => setFromDate(e.target.value)} />
            <span style={{ fontSize: '0.82rem', fontWeight: 700 }}>إلى:</span>
            <input type="date" className="form-input" style={{ width: 'auto', padding: '0.35rem 0.6rem' }} value={toDate} onChange={e => setToDate(e.target.value)} />
            <button className="btn btn-sm btn-outline" onClick={() => window.print()}>🖨️ طباعة الكشف</button>
          </div>
        </div>
      </div>

      {/* Partners Comparison Table */}
      <div className="table-card printable-report" style={{ marginBottom: '1.5rem' }}>
        <div className="table-header">
          <h3>ملخص حقوق ومستحقات الشركاء ({currSym}) — حتى {toDate}</h3>
          <span className="badge badge-blue">صافي ربح الفترة: {currSym} {periodNetProfit.toLocaleString()}</span>
        </div>
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>البند المحاسبي</th>
                {partnerStats.map(p => (
                  <th key={p.id} style={{ textAlign: 'left' }}>{p.name} ({p.profitSharePercent}%)</th>
                ))}
                <th style={{ textAlign: 'left', backgroundColor: '#f1f5f9' }}>المجموع</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ fontWeight: 700 }}>💼 رأس المال المدفوع (311x)</td>
                {partnerStats.map(p => <td key={p.id} style={{ textAlign: 'left', fontWeight: 700 }}>{currSym} {p.capital.toLocaleString()}</td>)}
                <td style={{ textAlign: 'left', fontWeight: 800, backgroundColor: '#f8fafc' }}>{currSym} {sumField('capital').toLocaleString()}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 700 }}>💳 ديون المحل له (214x) — الرصيد الحالي</td>
                {partnerStats.map(p => <td key={p.id} style={{ textAlign: 'left', fontWeight: 800, color: '#0369a1' }}>{currSym} {p.debtBalance.toLocaleString()}</td>)}
                <td style={{ textAlign: 'left', fontWeight: 800, color: '#0369a1', backgroundColor: '#f8fafc' }}>{currSym} {sumField('debtBalance').toLocaleString()}</td>
              </tr>
              <tr style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                <td style={{ paddingRight: '2rem' }}>↳ منها: مبالغ دفعها عن المحل (دائن 214x)</td>
                {partnerStats.map(p => <td key={p.id} style={{ textAlign: 'left' }}>{currSym} {p.totalPaidForShop.toLocaleString()}</td>)}
                <td style={{ textAlign: 'left', backgroundColor: '#f8fafc' }}>{currSym} {sumField('totalPaidForShop').toLocaleString()}</td>
              </tr>
              <tr style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                <td style={{ paddingRight: '2rem' }}>↳ منها: ما تم تسديده له (مدين 214x)</td>
                {partnerStats.map(p => <td key={p.id} style={{ textAlign: 'left' }}>{currSym} {p.totalRepaidToPartner.toLocaleString()}</td>)}
                <td style={{ textAlign: 'left', backgroundColor: '#f8fafc' }}>{currSym} {sumField('totalRepaidToPartner').toLocaleString()}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 700, color: '#b45309' }}>🧾 المسحوبات الشخصية (331x)</td>
                {partnerStats.map(p => <td key={p.id} style={{ textAlign: 'left', fontWeight: 700, color: '#b45309' }}>{currSym} {p.drawings.toLocaleString()}</td>)}
                <td style={{ textAlign: 'left', fontWeight: 800, color: '#b45309', backgroundColor: '#f8fafc' }}>{currSym} {sumField('drawings').toLocaleString()}</td>
              </tr>
              <tr style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                <td style={{ paddingRight: '2rem' }}>↳ منها: أرباح موزّعة له (ضمن 214x)</td>
                {partnerStats.map(p => <td key={p.id} style={{ textAlign: 'left' }}>{currSym} {p.distributedProfit.toLocaleString()}</td>)}
                <td style={{ textAlign: 'left', backgroundColor: '#f8fafc' }}>{currSym} {sumField('distributedProfit').toLocaleString()}</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 700, color: '#15803d' }}>📈 حصته من ربح لم يوزّع بعد</td>
                {partnerStats.map(p => <td key={p.id} style={{ textAlign: 'left', fontWeight: 700, color: '#15803d' }}>{currSym} {p.profitShare.toLocaleString()}</td>)}
                <td style={{ textAlign: 'left', fontWeight: 800, color: '#15803d', backgroundColor: '#f8fafc' }}>{currSym} {sumField('profitShare').toLocaleString()}</td>
              </tr>
              <tr style={{ backgroundColor: '#eff6ff', fontWeight: 900 }}>
                <td>⭐ صافي حقه في المحل (رأس المال + الديون + حصة الربح − المسحوبات)</td>
                {partnerStats.map(p => <td key={p.id} style={{ textAlign: 'left', color: 'var(--primary-color)', fontSize: '1.05rem' }}>{currSym} {p.netEntitlement.toLocaleString()}</td>)}
                <td style={{ textAlign: 'left', color: 'var(--primary-color)', fontSize: '1.05rem' }}>{currSym} {sumField('netEntitlement').toLocaleString()}</td>
              </tr>
              <tr style={{ backgroundColor: '#f8fafc', fontWeight: 800 }}>
                <td>💵 إجمالي ما دفعه من جيبه (رأس المال + مدفوعاته عن المحل)</td>
                {partnerStats.map(p => <td key={p.id} style={{ textAlign: 'left' }}>{currSym} {p.totalOutOfPocket.toLocaleString()}</td>)}
                <td style={{ textAlign: 'left' }}>{currSym} {sumField('totalOutOfPocket').toLocaleString()}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Partner Ledger */}
      <div className="table-card printable-report">
        <div className="table-header">
          <h3>كشف حركات الشريك التفصيلي</h3>
          <div className="no-print" style={{ display: 'flex', gap: '0.5rem' }}>
            {partners.map(p => (
              <button
                key={p.id}
                className={`btn btn-sm ${selectedLedgerPartner === p.id ? 'btn-primary' : 'btn-outline'}`}
                onClick={() => setSelectedLedgerPartner(p.id)}
              >
                👤 {p.name}
              </button>
            ))}
          </div>
        </div>
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>التاريخ</th>
                <th>رقم القيد</th>
                <th>الحساب</th>
                <th>البيان</th>
                <th style={{ textAlign: 'left' }}>مدين (عليه/مسدد له)</th>
                <th style={{ textAlign: 'left' }}>دائن (له)</th>
                <th style={{ textAlign: 'left' }}>الرصيد التراكمي</th>
              </tr>
            </thead>
            <tbody>
              {ledgerRows.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: '1.5rem', color: 'var(--text-muted)' }}>
                    لا توجد حركات مسجلة لهذا الشريك في الفترة والعملة المحددة.
                  </td>
                </tr>
              ) : (
                ledgerRows.map(r => (
                  <tr key={r.id}>
                    <td>{r.date}</td>
                    <td style={{ fontFamily: 'monospace', fontWeight: 700 }}>{r.entryNumber}</td>
                    <td><span className="badge badge-gray">{r.accountName}</span></td>
                    <td>{r.description}</td>
                    <td style={{ textAlign: 'left', color: r.debit > 0 ? '#b91c1c' : 'var(--text-light)' }}>
                      {r.debit > 0 ? `${currSym} ${r.debit.toLocaleString()}` : '-'}
                    </td>
                    <td style={{ textAlign: 'left', color: r.credit > 0 ? '#15803d' : 'var(--text-light)' }}>
                      {r.credit > 0 ? `${currSym} ${r.credit.toLocaleString()}` : '-'}
                    </td>
                    <td style={{ textAlign: 'left', fontWeight: 800 }}>
                      {currSym} {r.runningBalance.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Action Modal */}
      {activeModal && (
        <div className="modal-overlay">
          <div className="modal-content modal-sm">
            <div className="modal-header">
              <h3>
                {activeModal === 'capital' && '💰 إيداع رأس مال جديد'}
                {activeModal === 'repay' && '💸 تسديد دين الشريك'}
                {activeModal === 'drawing' && '🧾 تسجيل مسحوبات شخصية'}
                {activeModal === 'convert' && '🔄 تحويل مستحقات إلى رأس مال'}
                {activeModal === 'distribute' && '📈 اعتماد توزيع الأرباح'}
                {activeModal === 'close_year' && '🔒 إقفال السنة المالية'}
              </h3>
              <button className="modal-close" onClick={() => setActiveModal(null)}>×</button>
            </div>
            <form onSubmit={handleModalSubmit}>
              <div className="modal-body">
                {activeModal !== 'distribute' && activeModal !== 'close_year' && (
                  <div className="form-group">
                    <label className="form-label">الشريك *</label>
                    <select className="form-select" value={modalPartner} onChange={e => setModalPartner(e.target.value as 'amjad' | 'nour')}>
                      {partners.map(p => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                {activeModal === 'distribute' && (
                  <div style={{ padding: '0.85rem', backgroundColor: '#f0fdf4', borderRadius: '8px', border: '1px solid #bbf7d0', marginBottom: '1rem', fontSize: '0.88rem' }}>
                    صافي ربح الفترة ({fromDate} ← {toDate}): <strong>{currSym} {periodNetProfit.toLocaleString()}</strong>
                    <div style={{ marginTop: '0.35rem', fontSize: '0.8rem', color: '#166534' }}>
                      سيتم ترحيل حصص الشركاء إلى حسابات مستحقاتهم ({partners.map(p => `${p.name} ${p.profitSharePercent}%`).join(' / ')}).
                    </div>
                  </div>
                )}

                {activeModal === 'close_year' && (
                  <>
                    <div style={{ padding: '0.85rem', backgroundColor: '#fef2f2', borderRadius: '8px', border: '1px solid #fecaca', marginBottom: '1rem', fontSize: '0.84rem', color: '#991b1b' }}>
                      سيتم إقفال الإيرادات والمصروفات في حساب الأرباح المبقاة (3200)، وإقفال مسحوبات الشركاء في حسابات رأس المال.
                    </div>
                    <div className="form-group">
                      <label className="form-label">السنة المالية *</label>
                      <input type="number" className="form-input" value={closeYearInput} onChange={e => setCloseYearInput(e.target.value)} required />
                    </div>
                    <div className="form-group">
                      <label className="form-label">اكتب كلمة "إقفال" للتأكيد *</label>
                      <input type="text" className="form-input" value={closeConfirmText} onChange={e => setCloseConfirmText(e.target.value)} placeholder="إقفال" required />
                    </div>
                  </>
                )}

                {activeModal !== 'distribute' && activeModal !== 'close_year' && (
                  <div className="form-group">
                    <label className="form-label">المبلغ ({currSym}) *</label>
                    <input type="number" step="any" min="0.01" className="form-input" value={modalAmount} onChange={e => setModalAmount(e.target.value)} required />
                  </div>
                )}

                {(activeModal === 'capital' || activeModal === 'repay' || activeModal === 'drawing') && (
                  <div className="form-group">
                    <label className="form-label">
                      {activeModal === 'capital' ? 'أُودع في حساب *' : 'من حساب *'}
                    </label>
                    <select className="form-select" value={modalAccountId} onChange={e => setModalAccountId(e.target.value)}>
                      {(activeModal === 'drawing' ? drawingFundingAccounts : cashAccounts).map(a => (
                        <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">التاريخ *</label>
                  <input type="date" className="form-input" value={modalDate} onChange={e => setModalDate(e.target.value)} required />
                </div>

                {activeModal !== 'close_year' && (
                  <div className="form-group">
                    <label className="form-label">ملاحظات / البيان</label>
                    <input type="text" className="form-input" value={modalNotes} onChange={e => setModalNotes(e.target.value)} placeholder="اختياري..." />
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setActiveModal(null)}>إلغاء</button>
                <button type="submit" className="btn btn-primary">تأكيد وترحيل القيد</button>
              </div>
            </form>
          </div>
        </div>
      )}
      <PartnerPersonalUseModal
        isOpen={isPersonalUseOpen}
        onClose={() => setIsPersonalUseOpen(false)}
        onSuccess={(msg) => setStatusMsg({ type: 'success', text: msg })}
      />
    </div>
  );
};
