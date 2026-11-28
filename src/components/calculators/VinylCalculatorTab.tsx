import React, { useState, useMemo } from 'react';

interface VinylCalculatorTabProps {
  effectiveRate: number;
  onOpenActionModal: (sourceType: 'vinyl', calcData: any, mode: 'invoice' | 'quotation') => void;
  onNavigateToSalesWithSource?: (source: 'external') => void;
}

export const VinylCalculatorTab: React.FC<VinylCalculatorTabProps> = ({
  effectiveRate,
  onOpenActionModal,
  onNavigateToSalesWithSource
}) => {
  // Input Mode
  const [inputMode, setInputMode] = useState<'dimensions' | 'linear'>('dimensions');
  const [rollWidthM, setRollWidthM] = useState<number>(1.27); // 1.06, 1.27, 1.52m
  const [widthCm, setWidthCm] = useState<number>(100);
  const [heightCm, setHeightCm] = useState<number>(100);
  const [quantity, setQuantity] = useState<number>(1);
  const [linearMeters, setLinearMeters] = useState<number>(1);

  // Supplier & Type
  const [supplier, setSupplier] = useState<'مطبعة القاضي' | 'مطبعة الشام' | string>('مطبعة القاضي');
  const [customSupplier, setCustomSupplier] = useState<string>('');
  const [vinylType, setVinylType] = useState<'لميع (Glossy)' | 'مطفي (Matte)' | 'شفاف (Clear)' | 'سيارات (Car Vinyl)'>('لميع (Glossy)');

  // Base Cost & Settings
  const [showPriceSettings, setShowPriceSettings] = useState<boolean>(false);
  const [costPerM2, setCostPerM2] = useState<number>(4.0); // $4.0/m² base print cost

  // Extras & Finishing
  const [hasLamination, setHasLamination] = useState<boolean>(false);
  const [laminationPricePerM2, setLaminationPricePerM2] = useState<number>(1.0); // +$1.0/m²

  const [hasPlotterCut, setHasPlotterCut] = useState<boolean>(false);
  const [plotterCutPricePerM2, setPlotterCutPricePerM2] = useState<number>(0.50); // +$0.50/m²

  const [hasForex, setHasForex] = useState<boolean>(false);
  const [forexPricePerM2, setForexPricePerM2] = useState<number>(6.0); // +$6.0/m²

  const [hasInstallation, setHasInstallation] = useState<boolean>(false);
  const [installationCost, setInstallationCost] = useState<number>(10.0); // +$10 flat

  // Profit
  const [profitPct, setProfitPct] = useState<number>(40);
  const [profitFixed, setProfitFixed] = useState<string>('');
  const [orderDesc, setOrderDesc] = useState<string>('');

  // Calculations
  const calculations = useMemo(() => {
    let areaM2 = 0;
    let perimeterM = 0;
    const qty = Math.max(1, quantity);

    if (inputMode === 'dimensions') {
      const w = (widthCm || 0) / 100;
      const h = (heightCm || 0) / 100;
      areaM2 = w * h * qty;
      perimeterM = (w + h) * 2 * qty;
    } else {
      const lm = Math.max(0, linearMeters || 0);
      areaM2 = lm * rollWidthM;
      perimeterM = (lm + rollWidthM) * 2;
    }

    // Base external printing cost ($4.0 / m²)
    const basePrintingCost = areaM2 * costPerM2;

    // Extras
    const laminationCost = hasLamination ? areaM2 * laminationPricePerM2 : 0;
    const plotterCutCost = hasPlotterCut ? areaM2 * plotterCutPricePerM2 : 0;
    const forexCost = hasForex ? areaM2 * forexPricePerM2 : 0;
    const installCost = hasInstallation ? installationCost : 0;

    const totalCostUsd = basePrintingCost + laminationCost + plotterCutCost + forexCost + installCost;
    const totalCostSyp = totalCostUsd * effectiveRate;
    const costPerM2Calculated = areaM2 > 0 ? totalCostUsd / areaM2 : 0;

    // Selling Price
    let salePriceUsd = 0;
    if (profitFixed !== '' && !isNaN(Number(profitFixed))) {
      salePriceUsd = totalCostUsd + Number(profitFixed);
    } else {
      salePriceUsd = totalCostUsd * (1 + profitPct / 100);
    }

    const salePriceSyp = salePriceUsd * effectiveRate;
    const profitUsd = salePriceUsd - totalCostUsd;
    const profitSyp = profitUsd * effectiveRate;
    const salePerM2 = areaM2 > 0 ? salePriceUsd / areaM2 : 0;

    const finalSupplier = supplier === 'أخرى' ? (customSupplier.trim() || 'مطبعة خارجية') : supplier;

    const desc = orderDesc.trim() || (
      inputMode === 'dimensions'
        ? `فينيل ${vinylType} - مقاس ${widthCm}×${heightCm} سم (عدد ${qty}) - ${finalSupplier}`
        : `فينيل ${vinylType} - طول ${linearMeters} م (عرض الرول ${rollWidthM} م) - ${finalSupplier}`
    );

    return {
      areaM2,
      perimeterM,
      basePrintingCost,
      laminationCost,
      plotterCutCost,
      forexCost,
      installCost,
      totalCostUsd,
      totalCostSyp,
      costPerM2Calculated,
      salePriceUsd,
      salePriceSyp,
      profitUsd,
      profitSyp,
      salePerM2,
      desc,
      supplier: finalSupplier
    };
  }, [
    inputMode, widthCm, heightCm, quantity, linearMeters, rollWidthM,
    supplier, customSupplier, vinylType, costPerM2,
    hasLamination, laminationPricePerM2,
    hasPlotterCut, plotterCutPricePerM2,
    hasForex, forexPricePerM2,
    hasInstallation, installationCost,
    profitPct, profitFixed, orderDesc, effectiveRate
  ]);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '24px', direction: 'rtl' }}>
      {/* LEFT: Inputs & Options */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Banner */}
        <div style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%)', padding: '16px 20px', borderRadius: '12px', color: '#ffffff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.8rem' }}>🏷️</span>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900 }}>طباعة فينيل لاصق (Sticker Vinyl)</h3>
              <p style={{ margin: '4px 0 0', fontSize: '0.82rem', opacity: 0.9 }}>
                تكلفة المتر المعتمدة: <strong>4.0 $ / م²</strong> (مطبعة القاضي والشام) • تشمل خيارات السلفنة وقص البلوتر وألواح الفوراكس
              </p>
            </div>
          </div>
        </div>

        {/* Input Mode Selector */}
        <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
            <button
              type="button"
              onClick={() => setInputMode('dimensions')}
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: '8px',
                border: inputMode === 'dimensions' ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                background: inputMode === 'dimensions' ? '#ede9fe' : '#ffffff',
                color: inputMode === 'dimensions' ? '#6d28d9' : '#475569',
                fontWeight: 800,
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              📐 مقاس مخصص (سم × سم)
            </button>
            <button
              type="button"
              onClick={() => setInputMode('linear')}
              style={{
                flex: 1,
                padding: '8px 12px',
                borderRadius: '8px',
                border: inputMode === 'linear' ? '2px solid #7c3aed' : '1px solid #cbd5e1',
                background: inputMode === 'linear' ? '#ede9fe' : '#ffffff',
                color: inputMode === 'linear' ? '#6d28d9' : '#475569',
                fontWeight: 800,
                fontSize: '0.85rem',
                cursor: 'pointer'
              }}
            >
              📏 أمتار طولية من رول الفينيل
            </button>
          </div>

          {inputMode === 'dimensions' ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', display: 'block', marginBottom: '4px' }}>العرض (سم):</label>
                <input
                  type="number"
                  value={widthCm}
                  min={1}
                  onChange={(e) => setWidthCm(parseFloat(e.target.value) || 0)}
                  style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'center' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', display: 'block', marginBottom: '4px' }}>الارتفاع (سم):</label>
                <input
                  type="number"
                  value={heightCm}
                  min={1}
                  onChange={(e) => setHeightCm(parseFloat(e.target.value) || 0)}
                  style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'center' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', display: 'block', marginBottom: '4px' }}>العدد / الكمية:</label>
                <input
                  type="number"
                  value={quantity}
                  min={1}
                  onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                  style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'center' }}
                />
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '10px' }}>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', display: 'block', marginBottom: '4px' }}>طول الرول المطلوب (متر):</label>
                <input
                  type="number"
                  value={linearMeters}
                  step={0.5}
                  min={0.5}
                  onChange={(e) => setLinearMeters(parseFloat(e.target.value) || 0)}
                  style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'center' }}
                />
              </div>
              <div>
                <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', display: 'block', marginBottom: '4px' }}>عرض الرول المتاح:</label>
                <select
                  value={rollWidthM}
                  onChange={(e) => setRollWidthM(parseFloat(e.target.value))}
                  style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800 }}
                >
                  <option value={1.06}>106 سم (1.06 م)</option>
                  <option value={1.27}>127 سم (1.27 م)</option>
                  <option value={1.52}>152 سم (1.52 م)</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Vinyl Type Selector */}
        <div style={{ marginBottom: '16px' }}>
          <label style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '6px' }}>نوع خامة الفينيل:</label>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
            {(['لميع (Glossy)', 'مطفي (Matte)', 'شفاف (Clear)', 'سيارات (Car Vinyl)'] as const).map(t => (
              <button
                key={t}
                type="button"
                onClick={() => setVinylType(t)}
                style={{
                  padding: '8px 4px',
                  borderRadius: '6px',
                  border: vinylType === t ? '1.5px solid #7c3aed' : '1px solid #cbd5e1',
                  background: vinylType === t ? '#ede9fe' : '#f8fafc',
                  color: vinylType === t ? '#6d28d9' : '#475569',
                  fontWeight: 800,
                  fontSize: '0.76rem',
                  cursor: 'pointer',
                  textAlign: 'center'
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        {/* Supplier Selector */}
        <div style={{ marginBottom: '16px' }}>
          <label style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '6px' }}>المطبعة المنفذة:</label>
          <div style={{ display: 'flex', gap: '8px' }}>
            {['مطبعة القاضي', 'مطبعة الشام', 'أخرى'].map(s => (
              <button
                key={s}
                type="button"
                onClick={() => setSupplier(s)}
                style={{
                  flex: 1,
                  padding: '8px',
                  borderRadius: '6px',
                  border: supplier === s ? '1.5px solid #7c3aed' : '1px solid #cbd5e1',
                  background: supplier === s ? '#ede9fe' : '#f8fafc',
                  color: supplier === s ? '#6d28d9' : '#475569',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                {s}
              </button>
            ))}
          </div>
          {supplier === 'أخرى' && (
            <input
              type="text"
              placeholder="اسم المطبعة أو المورد..."
              value={customSupplier}
              onChange={(e) => setCustomSupplier(e.target.value)}
              style={{ width: '100%', marginTop: '6px', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.85rem' }}
            />
          )}
        </div>

        {/* Finishing & Extras Checkboxes */}
        <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '16px' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#334155', marginBottom: '8px' }}>✨ خيارات التشطيب والتركيب الإضافية:</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#475569', cursor: 'pointer' }}>
              <input type="checkbox" checked={hasLamination} onChange={(e) => setHasLamination(e.target.checked)} style={{ width: '16px', height: '16px', accentColor: '#7c3aed' }} />
              <span>سلفنة حماية لميع/مطفي (+{laminationPricePerM2}$/م²)</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#475569', cursor: 'pointer' }}>
              <input type="checkbox" checked={hasPlotterCut} onChange={(e) => setHasPlotterCut(e.target.checked)} style={{ width: '16px', height: '16px', accentColor: '#7c3aed' }} />
              <span>تفريغ وقص بلوتر (+{plotterCutPricePerM2}$/م²)</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#475569', cursor: 'pointer' }}>
              <input type="checkbox" checked={hasForex} onChange={(e) => setHasForex(e.target.checked)} style={{ width: '16px', height: '16px', accentColor: '#7c3aed' }} />
              <span>تثبيت على لوح فوراكس (+{forexPricePerM2}$/م²)</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.8rem', fontWeight: 700, color: '#475569', cursor: 'pointer' }}>
              <input type="checkbox" checked={hasInstallation} onChange={(e) => setHasInstallation(e.target.checked)} style={{ width: '16px', height: '16px', accentColor: '#7c3aed' }} />
              <span>أجور تركيب ولصق بالورشة (+{installationCost}$)</span>
            </label>
          </div>
        </div>

        {/* Pricing Adjustments Accordion */}
        <div style={{ marginBottom: '16px' }}>
          <button
            type="button"
            onClick={() => setShowPriceSettings(!showPriceSettings)}
            style={{ background: 'none', border: 'none', color: '#6d28d9', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <span>⚙️ تعديل أسعار خامات الفينيل والتشطيب</span>
            <span>{showPriceSettings ? '▲' : '▼'}</span>
          </button>

          {showPriceSettings && (
            <div style={{ marginTop: '8px', padding: '12px', background: '#f5f3ff', borderRadius: '8px', border: '1px solid #ddd6fe', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', fontSize: '0.75rem' }}>
              <div>
                <label style={{ color: '#5b21b6', display: 'block', marginBottom: '2px' }}>سعر طباعة الفينيل ($/م²)</label>
                <input type="number" value={costPerM2} step={0.1} onChange={(e) => setCostPerM2(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#5b21b6', display: 'block', marginBottom: '2px' }}>سعر السلفنة ($/م²)</label>
                <input type="number" value={laminationPricePerM2} step={0.25} onChange={(e) => setLaminationPricePerM2(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#5b21b6', display: 'block', marginBottom: '2px' }}>سعر قص البلوتر ($/م²)</label>
                <input type="number" value={plotterCutPricePerM2} step={0.1} onChange={(e) => setPlotterCutPricePerM2(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#5b21b6', display: 'block', marginBottom: '2px' }}>سعر لوح فوراكس ($/م²)</label>
                <input type="number" value={forexPricePerM2} step={0.5} onChange={(e) => setForexPricePerM2(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#5b21b6', display: 'block', marginBottom: '2px' }}>أجور تركيب مقطوعة ($)</label>
                <input type="number" value={installationCost} step={1} onChange={(e) => setInstallationCost(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
            </div>
          )}
        </div>

        {/* Order Description */}
        <div>
          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
            📝 وصف الطلبية (للفاتورة وعرض السعر):
          </label>
          <input
            type="text"
            value={orderDesc}
            placeholder="مثال: طباعة لاصق فينيل سيارات عالي المتانة مع سلفنة لميع"
            onChange={(e) => setOrderDesc(e.target.value)}
            style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
          />
        </div>
      </div>

      {/* RIGHT: Results & Actions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Cost Summary Box */}
        <div style={{ background: '#f5f3ff', border: '1.5px solid #ddd6fe', borderRadius: '12px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: '#5b21b6', fontWeight: 800, fontSize: '0.88rem' }}>🏭 تكلفة المطبعة الخارجية (رأس المال):</span>
            <span style={{ color: '#6d28d9', fontSize: '1.35rem', fontWeight: 900 }}>$ {calculations.totalCostUsd.toFixed(2)}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '0.8rem', color: '#7c3aed' }}>
            <span>المساحة الكلية: <strong>{calculations.areaM2.toFixed(2)} م²</strong></span>
            <span style={{ fontWeight: 800 }}>{Math.round(calculations.totalCostSyp).toLocaleString()} ل.س</span>
          </div>
          <div style={{ fontSize: '0.74rem', color: '#6d28d9', marginTop: '6px', borderTop: '1px dashed #c4b5fd', paddingTop: '6px' }}>
            تكلفة المتر الصافية مع الإضافات: <strong>$ {calculations.costPerM2Calculated.toFixed(2)} / م²</strong>
          </div>
        </div>

        {/* Profit Margin Controls */}
        <div style={{ background: '#ffffff', borderRadius: '12px', border: '1.5px solid #e2e8f0', padding: '16px' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#1e293b', marginBottom: '8px' }}>📈 تحديد سعر البيع وهامش الربح:</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px' }}>
            <div>
              <label style={{ fontSize: '0.74rem', color: '#64748b', display: 'block', marginBottom: '4px' }}>نسبة الربح (%)</label>
              <input
                type="number"
                value={profitPct}
                min={0}
                onChange={(e) => { setProfitPct(parseFloat(e.target.value) || 0); setProfitFixed(''); }}
                style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'center' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.74rem', color: '#64748b', display: 'block', marginBottom: '4px' }}>أو ربح مقطوع ($)</label>
              <input
                type="number"
                value={profitFixed}
                placeholder="مثال: 15"
                onChange={(e) => { setProfitFixed(e.target.value); setProfitPct(0); }}
                style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'center' }}
              />
            </div>
          </div>

          {/* Customer Sale Highlight */}
          <div style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)', borderRadius: '10px', padding: '16px', color: '#ffffff', textAlign: 'center', marginBottom: '12px' }}>
            <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>سعر البيع المقترح للزبون (شامل الربح)</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 900, margin: '2px 0' }}>$ {calculations.salePriceUsd.toFixed(2)}</div>
            <div style={{ fontSize: '0.85rem', opacity: 0.95 }}>{Math.round(calculations.salePriceSyp).toLocaleString()} ل.س</div>
            <div style={{ fontSize: '0.75rem', opacity: 0.85, marginTop: '4px' }}>
              ما يعادل: $ {calculations.salePerM2.toFixed(2)} / م²
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: '#faf5ff', borderRadius: '8px', color: '#6d28d9', fontSize: '0.82rem', fontWeight: 800 }}>
            <span>صافي الربح المتوقع للورشة:</span>
            <span>+ $ {calculations.profitUsd.toFixed(2)} ({Math.round(calculations.profitSyp).toLocaleString()} ل.س)</span>
          </div>
        </div>

        {/* Action Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button
            type="button"
            onClick={() => onOpenActionModal('vinyl', calculations, 'invoice')}
            style={{
              padding: '12px',
              borderRadius: '8px',
              border: 'none',
              background: '#7c3aed',
              color: '#ffffff',
              fontWeight: 800,
              fontSize: '0.9rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              boxShadow: '0 2px 8px rgba(124,58,237,0.3)'
            }}
          >
            <span>🛒</span>
            <span>إنشاء فاتورة بيع وتسجيل تكلفة الفينيل فوراً</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenActionModal('vinyl', calculations, 'quotation')}
            style={{
              padding: '10px',
              borderRadius: '8px',
              border: '1.5px solid #7c3aed',
              background: '#ffffff',
              color: '#7c3aed',
              fontWeight: 800,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px'
            }}
          >
            <span>📄</span>
            <span>توليد عرض سعر رسمي للزبون (PDF)</span>
          </button>

          {onNavigateToSalesWithSource && (
            <button
              type="button"
              onClick={() => onNavigateToSalesWithSource('external')}
              style={{
                padding: '8px',
                borderRadius: '8px',
                border: '1px dashed #cbd5e1',
                background: '#f8fafc',
                color: '#64748b',
                fontWeight: 700,
                fontSize: '0.78rem',
                cursor: 'pointer'
              }}
            >
              فتح شاشة المبيعات وتعبئة بند فينيل مخصص ↗
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
