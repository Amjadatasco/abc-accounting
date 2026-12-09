import React, { useState, useMemo } from 'react';

interface UVCalculatorTabProps {
  effectiveRate: number;
  onOpenActionModal: (sourceType: 'uv', calcData: any, mode: 'invoice' | 'quotation') => void;
  onNavigateToSalesWithSource?: (source: any) => void;
}

export const UVCalculatorTab: React.FC<UVCalculatorTabProps> = ({
  effectiveRate,
  onOpenActionModal
}) => {
  // Main Dimensions & Quantity
  const [widthCm, setWidthCm] = useState<number>(60);
  const [heightCm, setHeightCm] = useState<number>(90);
  const [quantity, setQuantity] = useState<number>(1);
  const [blankPricePerPc, setBlankPricePerPc] = useState<number>(0); // Optional: 0 if customer provides item
  const [cmykCov, setCmykCov] = useState<number>(70);
  const [whiteCov, setWhiteCov] = useState<number>(0);
  const [varnishCov, setVarnishCov] = useState<number>(0);
  const [profitPct, setProfitPct] = useState<number>(40);
  const [profitFixed, setProfitFixed] = useState<string>('');
  const [orderDesc, setOrderDesc] = useState<string>('لوح أكريليك 60×90 سم');

  // Advanced Specs
  const [showSpecs, setShowSpecs] = useState<boolean>(false);
  const [inkPriceCMYK, setInkPriceCMYK] = useState<number>(40); // $40 / L
  const [inkPriceWhite, setInkPriceWhite] = useState<number>(50); // $50 / L
  const [inkPriceVarnish, setInkPriceVarnish] = useState<number>(45); // $45 / L
  const [speed, setSpeed] = useState<number>(3); // 3 m²/h
  const [prepTimeMin, setPrepTimeMin] = useState<number>(5); // 5 min
  const [watts, setWatts] = useState<number>(2450); // 2450W
  const [headPrice, setHeadPrice] = useState<number>(750); // 3x XP600 = $750
  const [headLife, setHeadLife] = useState<number>(1000); // 1000 m² (safe UV head life)

  // Quick Presets
  const applyPreset = (w: number, h: number, qty: number, desc: string, white: number = 0, varnish: number = 0) => {
    setWidthCm(w);
    setHeightCm(h);
    setQuantity(qty);
    setOrderDesc(desc);
    setWhiteCov(white);
    setVarnishCov(varnish);
  };

  // Calculations
  const calculations = useMemo(() => {
    const w = (widthCm || 60) / 100;
    const h = (heightCm || 90) / 100;
    const qty = Math.max(1, quantity || 1);
    const areaPerPcM2 = w * h;
    const totalM2 = areaPerPcM2 * qty;

    // Inks (CMYK 2.5ml per channel = 10ml/m² total, White 10ml/m², Varnish 5ml/m², 15% waste)
    const calcInk = (m2: number, cov: number, pricePerL: number, consML: number) => {
      return (m2 * (cov / 100) * consML / 1000) * pricePerL * 1.15;
    };
    const inkCMYK = 4 * calcInk(totalM2, cmykCov, inkPriceCMYK, 2.5);
    const inkWhite = calcInk(totalM2, whiteCov, inkPriceWhite, 10);
    const inkVarnish = calcInk(totalM2, varnishCov, inkPriceVarnish, 5);

    // Printing Speed & Machine Times
    const printH = totalM2 / speed;
    const prepH = prepTimeMin / 60;
    const totalShopH = prepH + printH;

    // Electricity (Homs: 1.7 New SYP / kWh)
    const elecUSD = 1.7 / effectiveRate;
    const elecTotal = ((watts / 1000 * printH) + (300 / 1000 * prepH)) * elecUSD;

    // Heads wear & maintenance (3x XP600)
    const headWear = (totalM2 / headLife) * headPrice;
    const headCost = Math.max(0.05, headWear);

    // Optional blank item cost (0 if customer provides item)
    const blankTotal = Math.max(0, blankPricePerPc || 0) * qty;

    // Direct Raw Materials
    const directMaterials = inkCMYK + inkWhite + inkVarnish + elecTotal + headCost + blankTotal;
    const directPerPc = directMaterials / qty;
    const directPerM2 = totalM2 > 0 ? (directMaterials / totalM2) : 0;

    // Overhead (Rent $300 + Employee $200 + Other $50 / 60h = $9.17/hr)
    const hourlyRate = (300 + 200 + 50) / 60;
    const overhead = hourlyRate * totalShopH;

    // Total Net Cost
    const rawTotal = directMaterials + overhead;
    const minFee = 1.5;
    const totalCostUsd = Math.max(minFee, rawTotal);
    const costPerPc = totalCostUsd / qty;
    const costPerM2 = totalM2 > 0 ? (totalCostUsd / totalM2) : 0;
    const totalCostSyp = totalCostUsd * effectiveRate;

    // Sale Price
    let salePriceUsd = 0;
    const fixedNum = parseFloat(profitFixed);
    if (!isNaN(fixedNum) && fixedNum > 0) {
      salePriceUsd = (costPerPc + fixedNum) * qty;
    } else {
      salePriceUsd = totalCostUsd * (1 + (profitPct || 40) / 100);
    }
    const salePerPc = salePriceUsd / qty;
    const saleM2 = totalM2 > 0 ? (salePriceUsd / totalM2) : 0;
    const salePriceSyp = salePriceUsd * effectiveRate;
    const netProfitUsd = salePriceUsd - totalCostUsd;
    const netProfitSyp = netProfitUsd * effectiveRate;

    const desc = orderDesc.trim() || `طباعة UV مسطحة (${widthCm}×${heightCm} سم - ${qty} قطعة)`;

    return {
      widthCm,
      heightCm,
      quantity: qty,
      areaPerPcM2,
      totalM2,
      inkCMYK,
      inkWhite,
      inkVarnish,
      printH,
      prepTimeMin,
      totalShopH,
      elecTotal,
      headCost,
      directMaterials,
      directPerPc,
      directPerM2,
      overhead,
      totalCostUsd,
      costPerPc,
      costPerM2,
      totalCostSyp,
      salePriceUsd,
      salePerPc,
      saleM2,
      salePriceSyp,
      netProfitUsd,
      netProfitSyp,
      desc
    };
  }, [
    widthCm, heightCm, quantity, cmykCov, whiteCov, varnishCov,
    profitPct, profitFixed, orderDesc, inkPriceCMYK, inkPriceWhite, inkPriceVarnish,
    speed, prepTimeMin, watts, headPrice, headLife, effectiveRate, blankPricePerPc
  ]);

  return (
    <div className="uv-calculator-tab" style={{ display: 'grid', gridTemplateColumns: 'minmax(340px, 1.2fr) minmax(320px, 0.8fr)', gap: '20px', alignItems: 'start' }}>
      {/* LEFT: Inputs & Controls */}
      <div style={{ background: '#ffffff', borderRadius: '14px', border: '1.5px solid #e2e8f0', padding: '20px', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}>
        {/* Machine Badge */}
        <div style={{ background: 'linear-gradient(135deg, #ede9fe 0%, #ddd6fe 100%)', border: '1.5px solid #8b5cf6', borderRadius: '10px', padding: '12px 16px', marginBottom: '18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.6rem' }}>🔆</span>
            <div>
              <div style={{ fontWeight: 900, color: '#6d28d9', fontSize: '1rem' }}>UV Flatbed Yindu 9060 (3× XP600)</div>
              <div style={{ fontSize: '0.78rem', color: '#5b21b6', marginTop: '2px' }}>طاقة 2450W &nbsp;•&nbsp; طاولة 60×90 سم &nbsp;•&nbsp; ألوان CMYK + أبيض + فرنيش بارز 3D</div>
            </div>
          </div>
          <span style={{ background: '#7c3aed', color: '#fff', padding: '4px 10px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 800 }}>حسابات مدققة ✓</span>
        </div>

        {/* Quick Product Presets */}
        <div style={{ marginBottom: '16px' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b', display: 'block', marginBottom: '6px' }}>⚡ نماذج منتجات شائعة:</span>
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => applyPreset(10, 15, 1, 'كفر جوال 10×15 سم')}
              style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#475569', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}
            >
              📱 كفر جوال (10×15)
            </button>
            <button
              type="button"
              onClick={() => applyPreset(10, 15, 50, 'طاولة كفرات جوال 50 حبة')}
              style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#475569', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}
            >
              📱 50 كفر (طاولة)
            </button>
            <button
              type="button"
              onClick={() => applyPreset(15, 20, 1, 'درع تكريم أكريليك 15×20 سم', 50, 30)}
              style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#475569', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}
            >
              🏆 درع تكريم (15×20)
            </button>
            <button
              type="button"
              onClick={() => applyPreset(60, 90, 1, 'طاولة كاملة 60×90 سم')}
              style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#475569', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}
            >
              🪵 طاولة كاملة (60×90)
            </button>
            <button
              type="button"
              onClick={() => applyPreset(100, 100, 1, 'طباعة متر مربع UV مسطحة')}
              style={{ padding: '6px 10px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#475569', fontWeight: 800, fontSize: '0.78rem', cursor: 'pointer' }}
            >
              📐 1 م² (100×100)
            </button>
          </div>
        </div>

        {/* Dimensions & Quantity */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '18px' }}>
          <div>
            <label style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '4px' }}>العرض (سم)</label>
            <input
              type="number"
              value={widthCm || ''}
              min={1}
              onChange={(e) => setWidthCm(parseFloat(e.target.value) || 0)}
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontWeight: 900, textAlign: 'center', fontSize: '1.1rem' }}
            />
          </div>
          <div>
            <label style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '4px' }}>الطول (سم)</label>
            <input
              type="number"
              value={heightCm || ''}
              min={1}
              onChange={(e) => setHeightCm(parseFloat(e.target.value) || 0)}
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1.5px solid #cbd5e1', fontWeight: 900, textAlign: 'center', fontSize: '1.1rem' }}
            />
          </div>
          <div>
            <label style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '4px' }}>عدد القطع (حبة)</label>
            <input
              type="number"
              value={quantity || ''}
              min={1}
              onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
              style={{ width: '100%', padding: '10px', borderRadius: '8px', border: '1.5px solid #8b5cf6', background: '#f5f3ff', color: '#6d28d9', fontWeight: 900, textAlign: 'center', fontSize: '1.1rem' }}
            />
          </div>
        </div>

        <div style={{ background: '#f8fafc', padding: '8px 12px', borderRadius: '6px', fontSize: '0.76rem', color: '#475569', marginBottom: '12px', display: 'flex', justifyContent: 'space-between' }}>
          <span>مساحة القطعة: <strong>{((widthCm * heightCm) / 10000).toFixed(4)} م²</strong></span>
          <span>إجمالي المساحة ({quantity} قطعة): <strong style={{ color: '#7c3aed' }}>{calculations.totalM2.toFixed(4)} م²</strong></span>
        </div>

        {/* Optional Blank Item Cost */}
        <div style={{ background: '#f5f3ff', padding: '10px 12px', borderRadius: '8px', border: '1px dashed #c4b5fd', marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '180px' }}>
            <label style={{ fontSize: '0.78rem', fontWeight: 800, color: '#5b21b6', display: 'block' }}>
              📦 سعر القطعة الخام ($ - اختياري)
            </label>
            <span style={{ fontSize: '0.7rem', color: '#6d28d9' }}>
              أكريليك / كفر / درع (اتركه 0 إذا كانت القطعة من عند الزبون)
            </span>
          </div>
          <input
            type="number"
            value={blankPricePerPc || ''}
            placeholder="0"
            min={0}
            step={0.1}
            onChange={(e) => setBlankPricePerPc(parseFloat(e.target.value) || 0)}
            style={{ width: '110px', padding: '8px', borderRadius: '6px', border: '1.5px solid #8b5cf6', background: '#ffffff', color: '#5b21b6', fontWeight: 900, textAlign: 'center', fontSize: '0.95rem' }}
          />
        </div>

        {/* Coverage Sliders */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '18px' }}>
          <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: 800, color: '#475569', marginBottom: '4px' }}>
              <span>🎨 ملون CMYK</span>
              <span>{cmykCov}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={cmykCov}
              onChange={(e) => setCmykCov(parseInt(e.target.value))}
              style={{ width: '100%', accentColor: '#7c3aed' }}
            />
          </div>

          <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: 800, color: '#475569', marginBottom: '4px' }}>
              <span>⬜ أبيض White</span>
              <span>{whiteCov}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={whiteCov}
              onChange={(e) => setWhiteCov(parseInt(e.target.value))}
              style={{ width: '100%', accentColor: '#64748b' }}
            />
          </div>

          <div style={{ background: '#f8fafc', padding: '10px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', fontWeight: 800, color: '#475569', marginBottom: '4px' }}>
              <span>🌟 فرنيش Varnish</span>
              <span>{varnishCov}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={varnishCov}
              onChange={(e) => setVarnishCov(parseInt(e.target.value))}
              style={{ width: '100%', accentColor: '#eab308' }}
            />
          </div>
        </div>

        {/* Order Description */}
        <div style={{ marginBottom: '18px' }}>
          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
            📝 وصف الطلبية أو اسم الزبون:
          </label>
          <input
            type="text"
            value={orderDesc}
            placeholder="مثال: طباعة دروع تكريم 15×20 سم مع فرنيش بارز"
            onChange={(e) => setOrderDesc(e.target.value)}
            style={{ width: '100%', padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
          />
        </div>

        {/* Advanced Specs Accordion */}
        <div>
          <button
            type="button"
            onClick={() => setShowSpecs(!showSpecs)}
            style={{ background: 'none', border: 'none', color: '#64748b', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}
          >
            <span>⚙️ إعدادات أسعار حبر UV والرؤوس والماكينة</span>
            <span>{showSpecs ? '▲' : '▼'}</span>
          </button>

          {showSpecs && (
            <div style={{ marginTop: '10px', padding: '14px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', fontSize: '0.75rem' }}>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>حبر CMYK ($/ل)</label>
                <input type="number" value={inkPriceCMYK} step={1} onChange={(e) => setInkPriceCMYK(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>حبر أبيض ($/ل)</label>
                <input type="number" value={inkPriceWhite} step={1} onChange={(e) => setInkPriceWhite(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>فرنيش ($/ل)</label>
                <input type="number" value={inkPriceVarnish} step={1} onChange={(e) => setInkPriceVarnish(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>سرعة الماكينة (م²/س)</label>
                <input type="number" value={speed} step={0.5} onChange={(e) => setSpeed(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>استهلاك الطاقة (وات)</label>
                <input type="number" value={watts} step={50} onChange={(e) => setWatts(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>سعر 3 رؤوس طباعة ($)</label>
                <input type="number" value={headPrice} step={50} onChange={(e) => setHeadPrice(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>عمر الرؤوس (م²)</label>
                <input type="number" value={headLife} step={100} onChange={(e) => setHeadLife(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>وقت التجهيز (دقيقة)</label>
                <input type="number" value={prepTimeMin} step={1} onChange={(e) => setPrepTimeMin(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Results & Actions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Single Unified Total Capital Box (All-Inclusive) */}
        <div style={{ background: '#ecfdf5', border: '2px solid #10b981', borderRadius: '12px', padding: '18px', boxShadow: '0 2px 10px rgba(16,185,129,0.12)', textAlign: 'center' }}>
          <div style={{ color: '#047857', fontWeight: 800, fontSize: '0.92rem', marginBottom: '4px' }}>
            💰 إجمالي رأس المال ({calculations.quantity} قطعة - محسوب فيه كل شيء)
          </div>
          <div style={{ color: '#065f46', fontSize: '1.85rem', fontWeight: 900, lineHeight: 1.15 }}>
            $ {calculations.totalCostUsd.toFixed(2)}
          </div>
          <div style={{ color: '#059669', fontSize: '1rem', fontWeight: 800, marginTop: '4px' }}>
            {calculations.totalCostSyp.toLocaleString(undefined, { maximumFractionDigits: 1 })} ل.س جديدة
          </div>
          <div style={{ marginTop: '12px', borderTop: '1.5px dashed #6ee7b7', paddingTop: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.88rem', color: '#047857' }}>
            <span style={{ fontWeight: 800 }}>📌 رأس مال القطعة الواحدة:</span>
            <div style={{ textAlign: 'left' }}>
              <strong style={{ fontSize: '1.05rem', color: '#065f46' }}>$ {calculations.costPerPc.toFixed(3)}</strong>
              <span style={{ fontSize: '0.8rem', color: '#059669', marginRight: '8px', fontWeight: 700 }}>
                ({(calculations.costPerPc * effectiveRate).toLocaleString(undefined, { maximumFractionDigits: 1 })} ل.س جديدة)
              </span>
            </div>
          </div>
        </div>

        {/* Profit Margin Controls */}
        <div style={{ background: '#ffffff', borderRadius: '12px', border: '1.5px solid #e2e8f0', padding: '16px' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#1e293b', marginBottom: '8px' }}>📈 تحديد سعر البيع وهامش الربح:</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px' }}>
            <div>
              <label style={{ fontSize: '0.74rem', color: '#64748b', display: 'block', marginBottom: '4px' }}>نسبة مئوية (%)</label>
              <input
                type="number"
                value={profitPct}
                min={0}
                onChange={(e) => { setProfitPct(parseFloat(e.target.value) || 0); setProfitFixed(''); }}
                style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'center' }}
              />
            </div>
            <div>
              <label style={{ fontSize: '0.74rem', color: '#64748b', display: 'block', marginBottom: '4px' }}>أو ربح مقطوع / قطعة ($)</label>
              <input
                type="number"
                value={profitFixed}
                placeholder="مثال: 0.50"
                step={0.1}
                onChange={(e) => { setProfitFixed(e.target.value); setProfitPct(0); }}
                style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'center' }}
              />
            </div>
          </div>

          {/* Customer Sale Highlight */}
          <div style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)', borderRadius: '10px', padding: '16px', color: '#ffffff', textAlign: 'center', marginBottom: '12px' }}>
            <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>سعر بيع القطعة الواحدة للزبون</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 900, margin: '2px 0' }}>$ {calculations.salePerPc.toFixed(2)} / قطعة</div>
            <div style={{ fontSize: '0.85rem', opacity: 0.95 }}>{Math.round(calculations.salePerPc * effectiveRate).toLocaleString()} ل.س للقطعة</div>
          </div>

          {/* Grand Total & Net Profit Pill */}
          <div style={{ background: '#f5f3ff', border: '1px solid #ddd6fe', borderRadius: '8px', padding: '10px 14px', marginBottom: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem' }}>
              <span style={{ fontWeight: 800, color: '#5b21b6' }}>🧾 إجمالي فاتورة الزبون ({calculations.quantity} قطعة):</span>
              <strong style={{ fontSize: '1.05rem', color: '#5b21b6' }}>$ {calculations.salePriceUsd.toFixed(2)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', marginTop: '4px' }}>
              <span style={{ color: '#6d28d9', fontWeight: 700 }}>💰 صافي ربحك في الطلبية:</span>
              <strong style={{ color: '#7c3aed', fontSize: '0.95rem' }}>+ $ {calculations.netProfitUsd.toFixed(2)} ({Math.round(calculations.netProfitSyp).toLocaleString()} ل.س)</strong>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => onOpenActionModal('uv', calculations, 'invoice')}
              style={{
                flex: 1,
                padding: '12px',
                borderRadius: '8px',
                border: 'none',
                background: '#7c3aed',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: '0.88rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              <span>🧾</span>
              <span>إصدار فاتورة مبيعات</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenActionModal('uv', calculations, 'quotation')}
              style={{
                flex: 1,
                padding: '12px',
                borderRadius: '8px',
                border: '1.5px solid #cbd5e1',
                background: '#f8fafc',
                color: '#334155',
                fontWeight: 800,
                fontSize: '0.88rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
              }}
            >
              <span>📄</span>
              <span>إصدار عرض سعر</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
