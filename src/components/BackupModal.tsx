import React, { useState, useRef } from 'react';
import { useAccounting } from '../context/AccountingContext';

interface BackupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({ isOpen, onClose }) => {
  const { 
    exportDataJSON, 
    importDataJSON, 
    invoices, 
    expenses, 
    products, 
    assets, 
    contacts, 
    accounts, 
    journalEntries, 
    tasks,
    companySettings 
  } = useAccounting();

  const [restoreMessage, setRestoreMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  // Format current date and time for backup filename
  const getTimestamp = () => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}_${hh}-${min}`;
  };

  // 1. Download Complete JSON Backup
  const handleDownloadJSON = () => {
    try {
      const jsonStr = exportDataJSON();
      const filename = `ABC_Accounting_Full_Backup_${getTimestamp()}.json`;
      const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setDownloadSuccess(`✓ تم تنزيل النسخة الاحتياطية الشاملة بنجاح: ${filename}`);
      if ((window as any).electronAPI?.saveLocalBackup) {
        (window as any).electronAPI.saveLocalBackup(filename, jsonStr).then((res: any) => {
          if (res?.success) {
            setDownloadSuccess(`✓ تم حفظ النسخة وتأمينها تلقائياً على القرص الصلب في Documents\\ABC_Accounting_Backups`);
          }
        });
      }
      setTimeout(() => setDownloadSuccess(null), 5000);
    } catch (err) {
      alert('حدث خطأ أثناء تنزيل النسخة الاحتياطية');
      console.error(err);
    }
  };

  // Helper for CSV download with UTF-8 BOM for Arabic Excel support
  const downloadCSV = (filename: string, headers: string[], rows: (string | number)[][]) => {
    const csvContent = '\uFEFF' + [
      headers.map(h => `"${String(h).replace(/"/g, '""')}"`).join(','),
      ...rows.map(row => row.map(cell => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
    ].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // 2. Export Sales & Invoices to CSV / Excel
  const handleExportInvoicesCSV = () => {
    const headers = [
      'رقم الفاتورة',
      'تاريخ الفاتورة',
      'اسم العميل',
      'نوع المصدر / التنفيذ',
      'المورد الخارجي',
      'العملة',
      'إجمالي الفاتورة',
      'المبلغ المدفوع',
      'المبلغ المتبقي',
      'حالة السداد',
      'طريقة الدفع',
      'ملاحظات'
    ];

    const rows = invoices.map(inv => {
      const remaining = Number(inv.totalAmount || 0) - Number(inv.paidAmount || 0);
      return [
        inv.invoiceNumber,
        inv.date,
        inv.customerName,
        inv.productionSource === 'external' ? 'خارجي' : 'داخلي',
        inv.externalSupplierName || '',
        inv.currency || 'USD',
        inv.totalAmount,
        inv.paidAmount,
        remaining,
        inv.status === 'paid' ? 'مدفوعة' : inv.status === 'partial' ? 'مدفوعة جزئياً' : 'غير مدفوعة',
        inv.paymentMethod === 'cash' ? 'نقداً (كاش)' : inv.paymentMethod === 'bank' ? 'حوالة بنكية' : inv.paymentMethod || '',
        inv.notes || ''
      ];
    });

    downloadCSV(`ABC_المبيعات_والفواتير_${getTimestamp()}.csv`, headers, rows);
    setDownloadSuccess('✓ تم تنزيل سجل فواتير المبيعات بتنسيق Excel CSV بنجاح');
    setTimeout(() => setDownloadSuccess(null), 4000);
  };

  // 3. Export Expenses to CSV / Excel
  const handleExportExpensesCSV = () => {
    const headers = [
      'رقم الفاتورة/السند',
      'التاريخ',
      'اسم المورد / الجهة',
      'العملة',
      'المبلغ',
      'المبلغ المقابل بالدولار',
      'سعر الصرف',
      'طريقة الدفع',
      'من دفع المصروف',
      'الحالة',
      'ملاحظات'
    ];

    const rows = expenses.map(exp => [
      exp.billNumber || exp.id,
      exp.date,
      exp.vendorName || '',
      exp.currency || 'USD',
      exp.amount,
      exp.equivalentAmount || '',
      exp.exchangeRate || '',
      exp.paymentMethod === 'cash' ? 'نقداً' : exp.paymentMethod === 'bank' ? 'بنك' : exp.paymentMethod || '',
      exp.paidBy === 'amjad' ? 'أمجد' : exp.paidBy === 'nour' ? 'نور' : 'صندوق الشركة',
      exp.status === 'paid' ? 'مدفوع' : 'غير مدفوع',
      exp.notes || ''
    ]);

    downloadCSV(`ABC_المصروفات_والمشتريات_${getTimestamp()}.csv`, headers, rows);
    setDownloadSuccess('✓ تم تنزيل سجل المصروفات والمشتريات بتنسيق Excel CSV بنجاح');
    setTimeout(() => setDownloadSuccess(null), 4000);
  };

  // 4. Export Inventory & Products to CSV / Excel
  const handleExportProductsCSV = () => {
    const headers = [
      'كود الصنف',
      'اسم البضاعة / المنتج',
      'التصنيف',
      'الوحدة',
      'الكمية المتوفرة',
      'العملة',
      'سعر التكلفة الواقفة',
      'سعر البيع الافتراضي',
      'إجمالي رأس مال الصنف',
      'من دفع التكلفة',
      'المورد',
      'ملاحظات'
    ];

    const rows = products.map(p => {
      const qty = Number(p.quantity) || 0;
      const cost = Number(p.costPrice) || 0;
      return [
        p.code || '',
        p.name,
        p.category || 'عام',
        p.unit || 'قطعة',
        qty,
        p.currency,
        cost,
        p.sellingPrice,
        qty * cost,
        p.paidBy === 'amjad' ? 'أمجد' : p.paidBy === 'nour' ? 'نور' : 'صندوق الشركة',
        p.supplier || '',
        p.notes || ''
      ];
    });

    downloadCSV(`ABC_جرد_المخزون_والبضائع_${getTimestamp()}.csv`, headers, rows);
    setDownloadSuccess('✓ تم تنزيل جرد المخزون والبضائع بتنسيق Excel CSV بنجاح');
    setTimeout(() => setDownloadSuccess(null), 4000);
  };

  // 5. Export Assets to CSV / Excel
  const handleExportAssetsCSV = () => {
    const headers = [
      'كود الأصل',
      'اسم الأصل / الماكينة',
      'التصنيف',
      'تاريخ الشراء',
      'العملة',
      'سعر الشراء / التكلفة',
      'المورد',
      'الرقم التسلسلي',
      'الحالة التشغيلية',
      'البيان والتفاصيل',
      'ملاحظات'
    ];

    const rows = assets.map(a => [
      a.code || '',
      a.name,
      a.category,
      a.purchaseDate,
      a.currency,
      a.purchasePrice,
      a.supplier || '',
      a.serialNumber || '',
      a.status === 'active' ? 'يعمل بحالة ممتازة' : a.status === 'maintenance' ? 'تحت الصيانة' : 'في وضع الاستعداد',
      a.description || '',
      a.notes || ''
    ]);

    downloadCSV(`ABC_سجل_الأصول_والماكينات_${getTimestamp()}.csv`, headers, rows);
    setDownloadSuccess('✓ تم تنزيل سجل الأصول والماكينات بتنسيق Excel CSV بنجاح');
    setTimeout(() => setDownloadSuccess(null), 4000);
  };

  // 6. Export Contacts to CSV / Excel
  const handleExportContactsCSV = () => {
    const headers = [
      'الاسم',
      'النوع',
      'رقم الهاتف',
      'البريد الإلكتروني',
      'العنوان / المدينة',
      'اسم الشركة',
      'الرقم الضريبي',
      'الرصيد'
    ];

    const rows = contacts.map(c => [
      c.name,
      c.type === 'customer' ? 'عميل' : c.type === 'vendor' ? 'مورد' : 'عميل ومورد',
      c.phone || '',
      c.email || '',
      c.address || '',
      c.company || '',
      c.taxNumber || '',
      c.balance || 0
    ]);

    downloadCSV(`ABC_دليل_العملاء_والموردين_${getTimestamp()}.csv`, headers, rows);
    setDownloadSuccess('✓ تم تنزيل دليل العملاء والموردين بتنسيق Excel CSV بنجاح');
    setTimeout(() => setDownloadSuccess(null), 4000);
  };

  // 7. Export Tasks to CSV / Excel
  const handleExportTasksCSV = () => {
    const headers = [
      'كود المهمة',
      'عنوان المهمة',
      'المكلف بالإنجاز',
      'القسم',
      'الأولوية',
      'الحالة',
      'تاريخ الاستحقاق',
      'وقت الاستحقاق',
      'العميل المرتبط',
      'الطلبية المرتبطة',
      'الخطوات المنجزة',
      'تفاصيل المهمة'
    ];

    const rows = tasks.map(t => [
      t.taskNumber,
      t.title,
      t.assignedTo,
      t.category,
      t.priority === 'urgent' ? 'عاجل جداً' : t.priority === 'high' ? 'مرتفعة' : t.priority === 'medium' ? 'متوسطة' : 'عادية',
      t.status === 'completed' ? 'مكتملة' : t.status === 'in_progress' ? 'قيد التنفيذ' : t.status === 'in_review' ? 'بالمراجعة' : t.status === 'cancelled' ? 'ملغاة' : 'قيد الانتظار',
      t.dueDate,
      t.dueTime || '',
      t.relatedClient || '',
      t.relatedOrder || '',
      t.subtasks ? `${t.subtasks.filter(s => s.completed).length}/${t.subtasks.length}` : '0',
      t.description || ''
    ]);

    downloadCSV(`ABC_سجل_المهام_وتكليفات_الموظفين_${getTimestamp()}.csv`, headers, rows);
    setDownloadSuccess('✓ تم تنزيل سجل المهام وتكليفات الموظفين بتنسيق Excel CSV بنجاح');
    setTimeout(() => setDownloadSuccess(null), 4000);
  };

  // 8. Handle File Upload / Restore Backup
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      setRestoreMessage({
        type: 'error',
        text: 'عذراً، يجب اختيار ملف نسخة احتياطية بصيغة JSON (.json)'
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);

        if (!parsed.accounts || !parsed.journalEntries) {
          setRestoreMessage({
            type: 'error',
            text: 'الملف المختار غير صالح ولا يحتوي على بيانات حسابات متوافقة مع النظام.'
          });
          return;
        }

        const invCount = parsed.invoices ? parsed.invoices.length : 0;
        const expCount = parsed.expenses ? parsed.expenses.length : 0;
        const prodCount = parsed.products ? parsed.products.length : 0;
        const assetCount = parsed.assets ? parsed.assets.length : 0;
        const dateStr = parsed.exportDate ? new Date(parsed.exportDate).toLocaleString('ar-EG') : 'غير محدد';

        const confirmMsg = `هل أنت متأكد من استعادة هذه النسخة الاحتياطية؟\n\nتاريخ النسخة: ${dateStr}\nالمحتويات:\n- ${invCount} فاتورة مبيعات\n- ${expCount} حركة مصروفات\n- ${prodCount} صنف بضاعة\n- ${assetCount} أصل وماكينة\n\nتحذير: سيتم استبدال البيانات الحالية ببيانات هذا الملف.`;

        if (window.confirm(confirmMsg)) {
          setIsRestoring(true);
          const success = importDataJSON(content);
          if (success) {
            setRestoreMessage({
              type: 'success',
              text: '✓ تم استعادة النسخة الاحتياطية بنجاح وتحديث كافة الحسابات والفواتير!'
            });
            setTimeout(() => {
              setRestoreMessage(null);
              setIsRestoring(false);
              onClose();
            }, 2500);
          } else {
            setIsRestoring(false);
            setRestoreMessage({
              type: 'error',
              text: 'فشلت عملية الاستيراد، يرجى التأكد من سلامة ملف النسخة الاحتياطية.'
            });
          }
        }
      } catch (err) {
        setIsRestoring(false);
        setRestoreMessage({
          type: 'error',
          text: 'حدث خطأ أثناء قراءة الملف، الملف تالف أو غير متوافق.'
        });
        console.error(err);
      }
    };
    reader.readAsText(file);
    // Reset input
    e.target.value = '';
  };

  return (
    <div className="modal-overlay">
      <div className="modal-content modal-lg" style={{ maxWidth: '850px', maxHeight: '92vh', overflowY: 'auto' }}>
        
        {/* Modal Header */}
        <div className="modal-header" style={{ borderBottom: '2px solid #e2e8f0', paddingBottom: '0.85rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <span style={{ fontSize: '1.8rem' }}>💾</span>
            <div>
              <h3 style={{ margin: 0, fontWeight: 900, color: '#0f172a', fontSize: '1.25rem' }}>
                مركز النسخ الاحتياطي وتصدير كامل الحسابات
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                احتفظ بنسخة كاملة من سجلاتك المالية على جهازك، أو قم بتصدير جداول Excel، أو استعد نسخة سابقة في أي وقت
              </p>
            </div>
          </div>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', paddingTop: '1.25rem' }}>
          
          {/* Notification Alert */}
          {downloadSuccess && (
            <div style={{
              padding: '0.85rem 1rem',
              backgroundColor: '#f0fdf4',
              border: '1.5px solid #86efac',
              borderRadius: '8px',
              color: '#15803d',
              fontWeight: 700,
              fontSize: '0.9rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              <span>🎉</span>
              <span>{downloadSuccess}</span>
            </div>
          )}

          {restoreMessage && (
            <div style={{
              padding: '0.85rem 1rem',
              backgroundColor: restoreMessage.type === 'success' ? '#f0fdf4' : '#fef2f2',
              border: `1.5px solid ${restoreMessage.type === 'success' ? '#86efac' : '#fca5a5'}`,
              borderRadius: '8px',
              color: restoreMessage.type === 'success' ? '#15803d' : '#b91c1c',
              fontWeight: 700,
              fontSize: '0.9rem'
            }}>
              {restoreMessage.text}
            </div>
          )}

          {/* Current Database Summary Grid */}
          <div style={{
            padding: '1rem',
            backgroundColor: '#0f172a',
            borderRadius: '10px',
            color: 'white'
          }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#38bdf8', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span>📊</span>
              <span>ملخص البيانات المحفوظة والجاهزة للتنزيل الآن ({companySettings.companyName || 'ABC'}):</span>
            </div>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
              gap: '0.6rem',
              textAlign: 'center'
            }}>
              <div style={{ padding: '0.6rem 0.4rem', backgroundColor: '#1e293b', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>فواتير المبيعات</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#38bdf8' }}>{invoices.length}</div>
              </div>

              <div style={{ padding: '0.6rem 0.4rem', backgroundColor: '#1e293b', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>المصروفات</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#f87171' }}>{expenses.length}</div>
              </div>

              <div style={{ padding: '0.6rem 0.4rem', backgroundColor: '#1e293b', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>أصناف المخزون</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#4ade80' }}>{products.length}</div>
              </div>

              <div style={{ padding: '0.6rem 0.4rem', backgroundColor: '#1e293b', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>الأصول والماكينات</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#fbbf24' }}>{assets.length}</div>
              </div>

              <div style={{ padding: '0.6rem 0.4rem', backgroundColor: '#1e293b', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>العملاء والموردون</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#c084fc' }}>{contacts.length}</div>
              </div>

              <div style={{ padding: '0.6rem 0.4rem', backgroundColor: '#1e293b', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>قيود اليومية</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#e2e8f0' }}>{journalEntries.length}</div>
              </div>

              <div style={{ padding: '0.6rem 0.4rem', backgroundColor: '#1e293b', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>الحسابات المالية</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#93c5fd' }}>{accounts.length}</div>
              </div>

              <div style={{ padding: '0.6rem 0.4rem', backgroundColor: '#1e293b', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.7rem', color: '#94a3b8' }}>المهام والتكليفات</div>
                <div style={{ fontSize: '1.25rem', fontWeight: 900, color: '#f43f5e' }}>{tasks.length}</div>
              </div>
            </div>
          </div>

          {/* Section 1: Full JSON Backup (Primary) */}
          <div style={{
            padding: '1.25rem',
            backgroundColor: '#eff6ff',
            borderRadius: '10px',
            border: '2px solid #3b82f6'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.5rem' }}>📦</span>
                <div>
                  <h4 style={{ margin: 0, fontWeight: 900, color: '#1e3a8a', fontSize: '1.1rem' }}>
                    1. النسخة الاحتياطية الشاملة للبرنامج (Full JSON Backup)
                  </h4>
                  <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#1e40af' }}>
                    ملف واحد متكامل يحتوي على 100% من بيانات المنظومة (المبيعات، المصاريف، المخزون، الحسابات، الأصول، والعملاء)
                  </p>
                </div>
              </div>
            </div>

            <p style={{ fontSize: '0.82rem', color: '#334155', lineHeight: '1.6', margin: '0 0 1rem' }}>
              هذا الملف مخصص للأمان والحفظ الكامل. يمكنك حفظه في Google Drive أو فلاشة أو على جهازك. وفي حال تغيير المتصفح أو الرغبة بنقل الحسابات لجهاز آخر، تستطيع استعادته فوراً بزر الاستعادة بالأسفل.
            </p>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleDownloadJSON}
              style={{
                width: '100%',
                padding: '0.85rem 1.25rem',
                fontSize: '1rem',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.6rem',
                backgroundColor: '#2563eb',
                borderColor: '#2563eb',
                boxShadow: '0 2px 6px rgba(37,99,235,0.25)'
              }}
            >
              <span>📥</span>
              <span>تحميل ملف النسخة الاحتياطية الشاملة (.json) الآن</span>
            </button>
          </div>

          {/* Section 2: Excel / CSV Spreadsheet Downloads */}
          <div style={{
            padding: '1.25rem',
            backgroundColor: '#f8fafc',
            borderRadius: '10px',
            border: '1.5px solid #cbd5e1'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '1.4rem' }}>📊</span>
              <div>
                <h4 style={{ margin: 0, fontWeight: 900, color: '#0f172a', fontSize: '1.05rem' }}>
                  2. تصدير كجداول إكسل (Excel / CSV Files)
                </h4>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  تنزيل ملفات جداول تدعم اللغة العربية في Microsoft Excel مباشرة لقراءة الأرقام أو طباعتها
                </p>
              </div>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '0.65rem',
              marginTop: '0.85rem'
            }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleExportInvoicesCSV}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  padding: '0.6rem 0.5rem',
                  borderColor: '#0284c7',
                  color: '#0369a1'
                }}
              >
                <span>🧾</span>
                <span>تصدير المبيعات والفواتير (Excel)</span>
              </button>

              <button
                type="button"
                className="btn btn-outline"
                onClick={handleExportExpensesCSV}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  padding: '0.6rem 0.5rem',
                  borderColor: '#dc2626',
                  color: '#b91c1c'
                }}
              >
                <span>💳</span>
                <span>تصدير المصروفات والمشتريات (Excel)</span>
              </button>

              <button
                type="button"
                className="btn btn-outline"
                onClick={handleExportProductsCSV}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  padding: '0.6rem 0.5rem',
                  borderColor: '#16a34a',
                  color: '#15803d'
                }}
              >
                <span>📦</span>
                <span>تصدير جرد البضائع والمخزون (Excel)</span>
              </button>

              <button
                type="button"
                className="btn btn-outline"
                onClick={handleExportAssetsCSV}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  padding: '0.6rem 0.5rem',
                  borderColor: '#d97706',
                  color: '#b45309'
                }}
              >
                <span>🖨️</span>
                <span>تصدير سجل الأصول والماكينات (Excel)</span>
              </button>

              <button
                type="button"
                className="btn btn-outline"
                onClick={handleExportContactsCSV}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  padding: '0.6rem 0.5rem',
                  borderColor: '#7c3aed',
                  color: '#6d28d9'
                }}
              >
                <span>👥</span>
                <span>تصدير العملاء والموردين (Excel)</span>
              </button>

              <button
                type="button"
                className="btn btn-outline"
                onClick={handleExportTasksCSV}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  padding: '0.6rem 0.5rem',
                  borderColor: '#f43f5e',
                  color: '#e11d48'
                }}
              >
                <span>📋</span>
                <span>تصدير المهام وتكليفات الموظفين (Excel)</span>
              </button>
            </div>
          </div>

          {/* Section 3: Restore Backup */}
          <div style={{
            padding: '1.15rem',
            backgroundColor: '#fffbeb',
            borderRadius: '10px',
            border: '1.5px solid #fde68a'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.4rem' }}>
              <span style={{ fontSize: '1.3rem' }}>🔄</span>
              <div>
                <h4 style={{ margin: 0, fontWeight: 900, color: '#92400e', fontSize: '1rem' }}>
                  3. استعادة نسخة احتياطية سابقة (Restore Backup)
                </h4>
                <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: '#b45309' }}>
                  إذا أردت استرجاع بياناتك من ملف JSON سبق أن قمت بتحميله على جهازك
                </p>
              </div>
            </div>

            <input 
              type="file" 
              ref={fileInputRef}
              accept=".json" 
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.75rem' }}>
              <button
                type="button"
                className="btn btn-outline"
                disabled={isRestoring}
                onClick={() => fileInputRef.current?.click()}
                style={{
                  padding: '0.6rem 1.25rem',
                  fontSize: '0.88rem',
                  fontWeight: 800,
                  borderColor: '#d97706',
                  color: '#b45309',
                  backgroundColor: 'white'
                }}
              >
                <span>📂</span>
                <span>{isRestoring ? 'جاري الاستيراد...' : 'اختيار ملف نسخة احتياطية (.json) لاستعادته'}</span>
              </button>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                * سيتم التأكيد معك ومراجعة المحتويات قبل تطبيق أي تغيير.
              </span>
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="modal-footer" style={{ borderTop: '2px solid #e2e8f0', padding: '0.85rem 1.25rem' }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            إغلاق
          </button>
        </div>

      </div>
    </div>
  );
};
