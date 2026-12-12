import React, { useState, useEffect } from 'react';
import { useAccounting } from '../context/AccountingContext';
import type { Currency, ProductionSource } from '../types/accounting';

interface PartnerPersonalUseModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialProductId?: string;
  initialItemType?: 'product' | 'print';
  onSuccess?: (message: string) => void;
}

export const PartnerPersonalUseModal: React.FC<PartnerPersonalUseModalProps> = ({
  isOpen,
  onClose,
  initialProductId = '',
  initialItemType = 'product',
  onSuccess,
}) => {
  const { products, companySettings, recordPartnerPersonalUse } = useAccounting();
  const partners = companySettings.partners || [
    { id: 'amjad' as const, name: 'أمجد', profitSharePercent: 70, capitalAccountCode: '3110', payableAccountCode: '2141', drawingsAccountCode: '3310' },
    { id: 'nour' as const, name: 'نور', profitSharePercent: 30, capitalAccountCode: '3120', payableAccountCode: '2142', drawingsAccountCode: '3320' },
  ];

  const [partnerId, setPartnerId] = useState<'amjad' | 'nour'>('amjad');
  const [itemType, setItemType] = useState<'product' | 'print'>(initialItemType);
  const [productId, setProductId] = useState(initialProductId);
  const [productSearch, setProductSearch] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [printSource, setPrintSource] = useState<ProductionSource>('dtf');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setItemType(initialProductId ? 'product' : initialItemType);
      setProductId(initialProductId);
      setProductSearch('');
      setQuantity('1');
      setAmount('');
      setNotes('');
      setErrorMsg('');
      setDate(new Date().toISOString().split('T')[0]);
    }
  }, [isOpen, initialProductId, initialItemType]);

  if (!isOpen) return null;

  const selectedProduct = products.find(p => p.id === productId);
  const qtyNum = parseFloat(quantity) || 0;
  const autoProductCost = selectedProduct
    ? Math.round((Number(selectedProduct.costPrice) || 0) * qtyNum * 100) / 100
    : 0;
  const effCurrency: Currency = itemType === 'product' && selectedProduct ? (selectedProduct.currency || 'USD') : currency;
  const currSym = effCurrency === 'SYP' ? 'ل.س' : '$';
  const partnerName = partners.find(p => p.id === partnerId)?.name || partnerId;

  const filteredProducts = products.filter(p => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return p.quantity > 0 || p.id === productId;
    return (p.quantity > 0 || p.id === productId) && (p.name.toLowerCase().includes(q) || (p.code || '').toLowerCase().includes(q));
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const finalAmt = itemType === 'product' ? autoProductCost : (parseFloat(amount) || 0);
    const res = recordPartnerPersonalUse({
      partnerId,
      itemType,
      productId: itemType === 'product' ? productId : undefined,
      quantity: qtyNum,
      amount: finalAmt,
      currency: effCurrency,
      productionSource: printSource,
      date,
      notes,
    });
    if (!res.success) {
      setErrorMsg(res.error || 'تعذر تنفيذ العملية');
      return;
    }
    const msg = itemType === 'product'
      ? `تم تسجيل سحب شخصي لـ ${partnerName}: ${selectedProduct?.name} × ${qtyNum} وخصم ${currSym} ${finalAmt.toLocaleString()} من ديونه مباشرة ✓`
      : `تم تسجيل طباعة شخصية لـ ${partnerName} وخصم ${currSym} ${finalAmt.toLocaleString()} من ديونه مباشرة ✓`;
    onSuccess?.(msg);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '520px' }} onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3>👤 سحب بضاعة أو طباعة شخصية (خصم من الديون)</h3>
          <button className="btn-close" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {errorMsg && (
              <div style={{ padding: '0.6rem 0.85rem', borderRadius: '6px', backgroundColor: '#fef2f2', border: '1px solid #fca5a5', color: '#b91c1c', fontWeight: 700, fontSize: '0.84rem' }}>
                {errorMsg}
              </div>
            )}

            <div className="form-group">
              <label className="form-label">الشريك المستفيد *</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {partners.map(p => (
                  <button
                    key={p.id}
                    type="button"
                    className={`btn btn-sm ${partnerId === p.id ? 'btn-primary' : 'btn-outline'}`}
                    style={{ flex: 1, fontWeight: 800 }}
                    onClick={() => setPartnerId(p.id)}
                  >
                    👤 {p.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">نوع الاستخدام الشخصي</label>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  type="button"
                  className={`btn btn-sm ${itemType === 'product' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ flex: 1, fontWeight: 700 }}
                  onClick={() => setItemType('product')}
                >
                  📦 سحب بضاعة من المحل
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${itemType === 'print' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ flex: 1, fontWeight: 700 }}
                  onClick={() => setItemType('print')}
                >
                  🖨️ طباعة / عمل شخصي
                </button>
              </div>
            </div>

            {itemType === 'product' ? (
              <>
                <div className="form-group">
                  <label className="form-label">اختر البضاعة (يُحتسب بسعر رأس المال) *</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="ابحث بالاسم أو الكود (مثل: بروش)..."
                    value={productSearch}
                    onChange={e => setProductSearch(e.target.value)}
                    style={{ marginBottom: '0.4rem' }}
                  />
                  <select
                    className="form-select"
                    value={productId}
                    onChange={e => setProductId(e.target.value)}
                    required
                  >
                    <option value="">-- اختر صنفاً من المخزون --</option>
                    {filteredProducts.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} | المتوفر: {p.quantity} | رأس المال: {p.costPrice} {p.currency === 'SYP' ? 'ل.س' : '$'}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label">الكمية المسحوبة *</label>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      className="form-input"
                      value={quantity}
                      onChange={e => setQuantity(e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">التكلفة المخصومة من الديون</label>
                    <div style={{ padding: '0.55rem 0.75rem', borderRadius: '6px', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', fontWeight: 900, color: '#1d4ed8', fontSize: '0.95rem' }}>
                      {currSym} {autoProductCost.toLocaleString()}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="form-grid-2">
                  <div className="form-group">
                    <label className="form-label">قسم / ماكينة الطباعة</label>
                    <select className="form-select" value={printSource} onChange={e => setPrintSource(e.target.value as ProductionSource)}>
                      <option value="dtf">👕 طابعة DTF</option>
                      <option value="uv">🖨️ ماكينة UV</option>
                      <option value="laser">⚡ ماكينة ليزر</option>
                      <option value="press">♨️ مكبس حراري</option>
                      <option value="regular_print">📄 طباعة ورقية</option>
                      <option value="general">⚙️ أخرى / عام</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">العملة</label>
                    <select className="form-select" value={currency} onChange={e => setCurrency(e.target.value as Currency)}>
                      <option value="USD">دولار ($)</option>
                      <option value="SYP">ليرة سورية (ل.س)</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">قيمة التكلفة المخصومة من ديون {partnerName} ({currSym}) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    className="form-input"
                    placeholder="أدخل التكلفة..."
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    required
                  />
                </div>
              </>
            )}

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label">التاريخ</label>
                <input type="date" className="form-input" value={date} onChange={e => setDate(e.target.value)} required />
              </div>
              <div className="form-group">
                <label className="form-label">ملاحظات / البيان</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder={itemType === 'product' ? 'مثال: بروش شخصي' : 'مثال: طباعة تيشيرت شخصي'}
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                />
              </div>
            </div>

            <div style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', backgroundColor: '#fffbeb', border: '1px solid #fde68a', fontSize: '0.82rem', color: '#92400e', fontWeight: 700 }}>
              💡 سيقوم البرنامج تلقائياً بـ:
              {itemType === 'product' ? ' خصم الكمية من المخزون وتخفيض رصيد المخزون (1140)، و' : ' '}
              وضع القيمة كخصم مباشر على ديون **{partnerName}** (`2141`/`2142`).
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline" onClick={onClose}>إلغاء</button>
            <button type="submit" className="btn btn-primary" style={{ fontWeight: 800 }}>
              ✓ تأكيد وخصم من ديون {partnerName}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
