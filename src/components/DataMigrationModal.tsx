import React, { useState, useMemo, useEffect } from 'react';
import { useAccounting } from '../context/AccountingContext';
import type { Currency, ExpensePayer, JournalLine } from '../types/accounting';

interface DataMigrationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface MigrationSuggestion {
  id: string;
  kind: 'expense_payer' | 'product_opening' | 'asset_opening' | 'orphan_invoice_je' | 'parent_3100_balance';
  title: string;
  details: string;
  currency: Currency;
  amount: number;
  selected: boolean;
  payerChoice?: ExpensePayer; // For assets without paidBy
  targetPartner?: 'amjad' | 'nour'; // For 3100 direct balance
  buildEntry: (payerChoice?: ExpensePayer, targetPartner?: 'amjad' | 'nour') => {
    notes: string;
    date?: string;
    lines: JournalLine[];
  } | null;
}

export const DataMigrationModal: React.FC<DataMigrationModalProps> = ({ isOpen, onClose }) => {
  const {
    accounts,
    journalEntries,
    expenses,
    products,
    assets,
    invoices,
    exportDataJSON,
    addJournalEntry,
    reverseJournalEntry,
    resolveFundingAccount,
    getAccountBalance,
  } = useAccounting();

  const [backupDownloaded, setBackupDownloaded] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [assetPayers, setAssetPayers] = useState<Record<string, ExpensePayer>>({});
  const [parentTargets, setParentTargets] = useState<Record<string, 'amjad' | 'nour'>>({});
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [hasApplied, setHasApplied] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setHasApplied(false);
      setResultMsg(null);
    }
  }, [isOpen]);

  const suggestions = useMemo<MigrationSuggestion[]>(() => {
    if (!isOpen) return [];
    const list: MigrationSuggestion[] = [];
    const hasCorrectionFor = (suggestionId: string) =>
      journalEntries.some(j => j.status !== 'reversed' && j.sourceId === suggestionId);

    // 1. Old partner-paid expenses credited to cash/bank instead of partner payable (2141/2142) or capital (3110/3120 if 12xx)
    expenses.forEach(exp => {
      if (exp.paidBy !== 'amjad' && exp.paidBy !== 'nour') return;
      const suggestionId = `mig_exp_${exp.id}`;
      if (hasCorrectionFor(suggestionId)) return;

      const je = journalEntries.find(
        j =>
          j.status !== 'reversed' &&
          (j.sourceId === exp.id || j.reference === exp.billNumber || j.entryNumber === `JE-${exp.billNumber}`)
      );
      if (!je) return;
      const cashLine = je.lines.find(l => l.credit > 0 && ['1110', '1120', '1125'].includes(l.accountCode));
      if (!cashLine) return;

      const expAcc = accounts.find(a => a.id === exp.accountId);
      const cashAcc = accounts.find(a => a.id === cashLine.accountId);
      if (!cashAcc) return;

      const { account: partnerAcc, partnerId } = resolveFundingAccount({
        payer: exp.paidBy,
        debitAccount: expAcc || cashAcc,
        paymentMethod: 'cash',
        isPaid: true,
      });

      list.push({
        id: suggestionId,
        kind: 'expense_payer',
        title: `تصحيح مصروف مدفوع من ${exp.paidBy === 'amjad' ? 'أمجد' : 'نور'}: ${exp.billNumber}`,
        details: `تم قيده سابقاً على ${cashAcc.name} بمبلغ ${exp.currencySymbol || '$'}${exp.amount.toLocaleString()} — الصحيح: ${partnerAcc.name}`,
        currency: exp.currency || 'USD',
        amount: exp.amount,
        selected: true,
        buildEntry: () => ({
          notes: `تصحيح دافع مصروف ${exp.billNumber} (${exp.paidBy === 'amjad' ? 'أمجد' : 'نور'})`,
          lines: [
            { accountId: cashAcc.id, accountCode: cashAcc.code, accountName: cashAcc.name, description: `رد مبلغ مصروف ${exp.billNumber} للصندوق`, debit: exp.amount, credit: 0 },
            { accountId: partnerAcc.id, accountCode: partnerAcc.code, accountName: partnerAcc.name, description: `إثبات ${partnerAcc.name} عن ${exp.billNumber}`, debit: 0, credit: exp.amount, partnerId },
          ],
        }),
      });
    });

    // 2. Existing products with stock > 0 and no product_purchase or migration journal entry
    const invAcc = accounts.find(a => a.code === '1140');
    const capParent = accounts.find(a => a.code === '3100');
    if (invAcc) {
      products.forEach(prod => {
        const val = Math.round((Number(prod.costPrice) || 0) * (Number(prod.quantity) || 0) * 100) / 100;
        if (val <= 0) return;
        const suggestionId = `mig_prd_${prod.id}`;
        if (hasCorrectionFor(suggestionId)) return;
        const hasJe = journalEntries.some(
          j => j.status !== 'reversed' && j.sourceType === 'product_purchase' && j.sourceId === prod.id
        );
        if (hasJe) return;

        const payer = prod.paidBy || 'abc';
        list.push({
          id: suggestionId,
          kind: 'product_opening',
          title: `رصيد افتتاحي لبضاعة: ${prod.name}`,
          details: `الكمية ${prod.quantity} × ${prod.costPrice} = ${prod.currencySymbol || '$'}${val.toLocaleString()} (بدون قيد شراء سابق)`,
          currency: prod.currency || 'USD',
          amount: val,
          selected: true,
          buildEntry: () => {
            const creditInfo =
              payer === 'abc' && capParent
                ? { account: capParent, partnerId: undefined }
                : resolveFundingAccount({ payer, debitAccount: invAcc, paymentMethod: 'cash', isPaid: true });
            return {
              notes: `قيد مخزون افتتاحي للبضاعة: ${prod.name}`,
              lines: [
                { accountId: invAcc.id, accountCode: invAcc.code, accountName: invAcc.name, description: `رصيد افتتاحي مخزون: ${prod.name}`, debit: val, credit: 0 },
                { accountId: creditInfo.account.id, accountCode: creditInfo.account.code, accountName: creditInfo.account.name, description: `مقابل مخزون افتتاحي (${payer === 'abc' ? 'رأس مال افتتاحي' : payer})`, debit: 0, credit: val, partnerId: creditInfo.partnerId },
              ],
            };
          },
        });
      });
    }

    // 3. Existing assets without journal entry (ask user who paid)
    assets.forEach(ast => {
      const price = Number(ast.purchasePrice) || 0;
      if (price <= 0) return;
      const suggestionId = `mig_ast_${ast.id}`;
      if (hasCorrectionFor(suggestionId)) return;
      const hasJe = journalEntries.some(
        j => j.status !== 'reversed' && j.sourceType === 'asset' && j.sourceId === ast.id
      );
      if (hasJe) return;

      const accCode = ast.accountCode || (ast.category === 'vehicles' ? '1220' : ast.category === 'equipment' ? '1230' : ast.category === 'leasehold' ? '1240' : ast.category === 'other' ? '1250' : '1210');
      const assetAcc = accounts.find(a => a.code === accCode) || accounts.find(a => a.code === '1210');
      if (!assetAcc) return;

      list.push({
        id: suggestionId,
        kind: 'asset_opening',
        title: `أصل ثابت بدون قيد: ${ast.name} (${ast.code})`,
        details: `سعر الشراء: ${ast.currencySymbol || '$'}${price.toLocaleString()} — اختر من دفع ثمنه`,
        currency: ast.currency || 'USD',
        amount: price,
        selected: false,
        payerChoice: ast.paidBy || 'abc',
        buildEntry: (payerChoice = 'abc') => {
          const { account: creditAcc, partnerId } = resolveFundingAccount({
            payer: payerChoice,
            debitAccount: assetAcc,
            paymentMethod: 'cash',
            isPaid: true,
          });
          return {
            notes: `إثبات أصل ثابت سابق: ${ast.name}`,
            date: ast.purchaseDate || undefined,
            lines: [
              { accountId: assetAcc.id, accountCode: assetAcc.code, accountName: assetAcc.name, description: `إثبات أصل ثابت: ${ast.name}`, debit: price, credit: 0 },
              { accountId: creditAcc.id, accountCode: creditAcc.code, accountName: creditAcc.name, description: `تمويل أصل سابق (${payerChoice})`, debit: 0, credit: price, partnerId },
            ],
          };
        },
      });
    });

    // 4. Orphan JE-INV-* entries whose invoice was deleted
    const invNums = new Set(invoices.map(i => i.invoiceNumber));
    const invIds = new Set(invoices.map(i => i.id));
    journalEntries.forEach(je => {
      if (je.status === 'reversed' || je.sourceType === 'reversal') return;
      if (!je.entryNumber.startsWith('JE-INV-')) return;
      const suggestionId = `mig_orp_${je.id}`;
      if (hasCorrectionFor(suggestionId) || journalEntries.some(r => r.reversalOf === je.id)) return;
      const refExists = (je.reference && invNums.has(je.reference)) || (je.sourceId && invIds.has(je.sourceId));
      if (refExists) return;

      const amt = je.lines.reduce((s, l) => s + (Number(l.debit) || 0), 0);
      list.push({
        id: suggestionId,
        kind: 'orphan_invoice_je',
        title: `قيد يتيم لفاتورة محذوفة: ${je.entryNumber}`,
        details: `القيد بتاريخ ${je.date} بمبلغ ${je.currencySymbol || '$'}${amt.toLocaleString()} لكن الفاتورة غير موجودة — يُقترح عكسه`,
        currency: je.currency || 'USD',
        amount: amt,
        selected: false,
        buildEntry: () => null, // handled via reverseJournalEntry
      });
    });

    // 5. Direct balance on parent 3100
    if (capParent) {
      (['USD', 'SYP'] as Currency[]).forEach(curr => {
        const suggestionId = `mig_3100_${curr}`;
        if (hasCorrectionFor(suggestionId)) return;
        const directBal = getAccountBalance(capParent.id, { currency: curr, includeChildren: false });
        if (Math.abs(directBal) > 0.01) {
          list.push({
            id: suggestionId,
            kind: 'parent_3100_balance',
            title: `رصيد مباشر على الحساب الأب 3100 (${curr})`,
            details: `يوجد رصيد ${curr === 'SYP' ? 'ل.س' : '$'}${directBal.toLocaleString()} على الحساب 3100 — اختر لأي شريك يُنقل`,
            currency: curr,
            amount: directBal,
            selected: false,
            targetPartner: 'amjad',
            buildEntry: (_, targetPartner = 'amjad') => {
              const targetCode = targetPartner === 'amjad' ? '3110' : '3120';
              const targetAcc = accounts.find(a => a.code === targetCode);
              if (!targetAcc) return null;
              return {
                notes: `ترحيل رصيد رأس المال 3100 إلى ${targetAcc.name} (${curr})`,
                lines: [
                  { accountId: capParent.id, accountCode: capParent.code, accountName: capParent.name, description: `نقل من الحساب الأب 3100`, debit: directBal, credit: 0 },
                  { accountId: targetAcc.id, accountCode: targetAcc.code, accountName: targetAcc.name, description: `إثبات رأس مال ${targetPartner === 'amjad' ? 'أمجد' : 'نور'}`, debit: 0, credit: directBal, partnerId: targetPartner },
                ],
              };
            },
          });
        }
      });
    }

    return list;
  }, [isOpen, expenses, journalEntries, products, assets, invoices, accounts, resolveFundingAccount, getAccountBalance]);

  if (!isOpen) return null;

  const handleMandatoryBackup = () => {
    const json = exportDataJSON();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ABC_PreMigration_Backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupDownloaded(true);
  };

  const isRowSelected = (s: MigrationSuggestion) =>
    selectedIds[s.id] !== undefined ? selectedIds[s.id] : s.selected;

  const handleApplySelected = () => {
    if (!backupDownloaded || hasApplied) return;
    const today = new Date().toISOString().split('T')[0];
    let appliedCount = 0;

    suggestions.forEach(s => {
      if (!isRowSelected(s)) return;
      if (s.kind === 'orphan_invoice_je') {
        const jeId = s.id.replace('mig_orp_', '');
        const res = reverseJournalEntry(jeId, 'تصحيح قيد يتيم لفاتورة محذوفة');
        if (res.success) appliedCount++;
        return;
      }

      const payerChoice = assetPayers[s.id] || s.payerChoice || 'abc';
      const targetPartner = parentTargets[s.id] || s.targetPartner || 'amjad';
      const built = s.buildEntry(payerChoice, targetPartner);
      if (!built) return;

      const sym = s.currency === 'SYP' ? 'ل.س' : '$';
      const res = addJournalEntry({
        entryNumber: `JE-COR-${Date.now().toString().slice(-5)}-${appliedCount + 1}`,
        date: built.date || today,
        notes: built.notes,
        currency: s.currency,
        currencySymbol: sym,
        sourceType: 'correction',
        sourceId: s.id,
        lines: built.lines,
      });
      if (res.success) appliedCount++;
    });

    setHasApplied(true);
    setSelectedIds({});
    setResultMsg(`تم اعتماد وترحيل ${appliedCount} قيد تصحيحي بنجاح ✓ يمكنك الآن مراجعة ميزان المراجعة والميزانية.`);
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content modal-xl" style={{ maxWidth: '980px' }}>
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0 }}>🔄 ترحيل وتصحيح البيانات القديمة للنظام المحاسبي الجديد</h3>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              معاينة شاملة لقيود التصحيح المقترحة — لا يتم تعديل أي بيانات قديمة بدون موافقتك واختيارك
            </p>
          </div>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          {/* Step 1: Mandatory Backup */}
          <div style={{
            padding: '1rem',
            borderRadius: '8px',
            backgroundColor: backupDownloaded ? '#f0fdf4' : '#fffbeb',
            border: `1.5px solid ${backupDownloaded ? '#86efac' : '#fcd34d'}`,
            marginBottom: '1rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}>
            <div>
              <strong style={{ color: backupDownloaded ? '#166534' : '#92400e', display: 'block' }}>
                {backupDownloaded ? '✓ تم تنزيل النسخة الاحتياطية الإجبارية بنجاح' : '1️⃣ الخطوة الأولى (إجبارية): تنزيل نسخة احتياطية JSON قبل أي ترحيل'}
              </strong>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                لضمان إمكانية الرجوع للوضع السابق في أي لحظة.
              </span>
            </div>
            <button type="button" className="btn btn-primary" onClick={handleMandatoryBackup}>
              💾 تنزيل نسخة احتياطية الآن
            </button>
          </div>

          {resultMsg && (
            <div style={{ padding: '0.85rem 1rem', backgroundColor: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: '8px', color: '#166534', fontWeight: 800, marginBottom: '1rem' }}>
              {resultMsg}
            </div>
          )}

          {/* Step 2: Preview Table */}
          {suggestions.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
              ✓ بياناتك متوافقة مع النظام المحاسبي الجديد ولا توجد قيود تصحيح مقترحة.
            </div>
          ) : (
            <div className="table-responsive" style={{ border: '1px solid var(--border-color)', borderRadius: '8px' }}>
              <table>
                <thead>
                  <tr style={{ backgroundColor: '#f8fafc' }}>
                    <th style={{ width: '44px', textAlign: 'center' }}>اعتماد</th>
                    <th>البند المقترح للتصحيح</th>
                    <th>التفاصيل</th>
                    <th style={{ width: '165px' }}>خيار إضافي</th>
                  </tr>
                </thead>
                <tbody>
                  {suggestions.map(s => (
                    <tr key={s.id}>
                      <td style={{ textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={isRowSelected(s)}
                          onChange={e => setSelectedIds(prev => ({ ...prev, [s.id]: e.target.checked }))}
                          style={{ width: '17px', height: '17px' }}
                        />
                      </td>
                      <td style={{ fontWeight: 800 }}>{s.title}</td>
                      <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{s.details}</td>
                      <td>
                        {s.kind === 'asset_opening' && (
                          <select
                            className="form-select"
                            style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}
                            value={assetPayers[s.id] || s.payerChoice || 'abc'}
                            onChange={e => setAssetPayers(prev => ({ ...prev, [s.id]: e.target.value as ExpensePayer }))}
                          >
                            <option value="abc">صندوق الشركة</option>
                            <option value="amjad">الشريك أمجد</option>
                            <option value="nour">الشريك نور</option>
                          </select>
                        )}
                        {s.kind === 'parent_3100_balance' && (
                          <select
                            className="form-select"
                            style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}
                            value={parentTargets[s.id] || s.targetPartner || 'amjad'}
                            onChange={e => setParentTargets(prev => ({ ...prev, [s.id]: e.target.value as 'amjad' | 'nour' }))}
                          >
                            <option value="amjad">نقل إلى أمجد (3110)</option>
                            <option value="nour">نقل إلى نور (3120)</option>
                          </select>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose}>إغلاق</button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!backupDownloaded || suggestions.length === 0 || hasApplied}
            onClick={handleApplySelected}
          >
            {hasApplied ? '✓ تم الاعتماد' : '✓ اعتماد وترحيل البنود المختارة'}
          </button>
        </div>
      </div>
    </div>
  );
};
