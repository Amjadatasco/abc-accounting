import React, { useState, useMemo } from 'react';

interface DTFCalculatorTabProps {
  effectiveRate: number;
  onOpenActionModal: (sourceType: 'dtf', calcData: any, mode: 'invoice' | 'quotation') => void;
  onNavigateToSalesWithSource?: (source: any) => void;
}

export const DTFCalculatorTab: React.FC<DTFCalculatorTabProps> = ({
  effectiveRate,
  onOpenActionModal
}) => {
  // Main Inputs
  const [meters, setMeters] = useState<number>(1);
  const [cmykCov, setCmykCov] = useState<number>(70);
  const [whiteCov, setWhiteCov] = useState<number>(85);
  const [profitPct, setProfitPct] = useState<number>(40);
  const [profitFixed, setProfitFixed] = useState<string>('');
  const [orderDesc, setOrderDesc] = useState<string>('');

  // Logo to Meters Helper
  const [showLogoHelper, setShowLogoHelper] = useState<boolean>(false);
  const [logoW, setLogoW] = useState<number>(10);
  const [logoH, setLogoH] = useState<number>(10);
  const [logoCount, setLogoCount] = useState<number>(30);

  // Advanced Workshop Specs (Preset with Aleppo Confirmed Prices)
  const [showSpecs, setShowSpecs] = useState<boolean>(false);
  const [filmPrice, setFilmPrice] = useState<number>(0.60); // $0.60 / meter (100m roll = $60)
  const [powderPrice, setPowderPrice] = useState<number>(10); // $10 / kg
  const [powderCons, setPowderCons] = useState<number>(50); // 50 g/m²
  const [inkPriceCMYK, setInkPriceCMYK] = useState<number>(20); // $20 / L
  const [inkPriceWhite, setInkPriceWhite] = useState<number>(20); // $20 / L
  const [speed, setSpeed] = useState<number>(7); // 7 m²/h
  const [prepTimeMin, setPrepTimeMin] = useState<number>(5); // 5 min
  const [printerWatts, setPrinterWatts] = useState<number>(1400); // 1400W
  const [ovenWatts, setOvenWatts] = useState<number>(4000); // 4000W
  const [headPrice, setHeadPrice] = useState<number>(500); // 2x XP600 = $500
  const [headLife, setHeadLife] = useState<number>(1200); // 1200 m²

  // Logo Helper calculation
  const logoHelperResult = useMemo(() => {
    if (logoW <= 0 || logoH <= 0 || logoCount <= 0) return null;
    const printableWidth = 58; // 58-60cm on 60cm roll
    const logosPerRow = Math.max(1, Math.floor(printableWidth / logoW));
    const rows = Math.ceil(logoCount / logosPerRow);
    const neededMeters = Number(((rows * logoH) / 100).toFixed(2));
    const finalMeters = Math.max(0.5, neededMeters);
    return { logosPerRow, rows, finalMeters };
  }, [logoW, logoH, logoCount]);

  // Main Calculations
  const calculations = useMemo(() => {
    const rollWidthM = 0.60;
    const currentMeters = Math.max(0.1, meters);
    const totalM2 = currentMeters * rollWidthM;

    // 1. Film Cost
    const filmCost = currentMeters * filmPrice;

    // 2. Powder Cost
    const powderGrams = totalM2 * powderCons;
    const powderCost = (powderGrams / 1000) * powderPrice;

    // 3. Inks (CMYK 7ml/m² per color at 100%, White 12ml/m² at 100%, 15% waste margin)
    const calcInk = (m2: number, cov: number, pricePerL: number, consML: number) => {
      return (m2 * (cov / 100) * consML / 1000) * pricePerL * 1.15;
    };
    const inkCMYK = 4 * calcInk(totalM2, cmykCov, inkPriceCMYK, 7);
    const inkWhite = calcInk(totalM2, whiteCov, inkPriceWhite, 12);

    // 4. Printing & Curing Speed & Times
    const printH = totalM2 / speed;
    const ovenH = printH;
    const prepH = prepTimeMin / 60;
    const totalShopH = prepH + printH;

    // 5. Electricity (170 SYP / kWh)
    const elecUSD = 170 / effectiveRate;
    const elecPrinter = ((printerWatts / 1000 * printH) + (300 / 1000 * prepH * 0.5)) * elecUSD;
    const elecOven = ((ovenWatts / 1000 * ovenH) + (300 / 1000 * prepH * 0.5)) * elecUSD;
    const elecTotal = elecPrinter + elecOven;

    // 6. Heads Wear & Maintenance (2x XP600)
    const headWear = (totalM2 / headLife) * headPrice;
    const headCost = Math.max(0.05, headWear);

    // 7. Direct Raw Materials (Cash Capital)
    const directMaterials = filmCost + powderCost + inkCMYK + inkWhite + elecTotal + headCost;
    const directCostPerLinearM = directMaterials / currentMeters;

    // 8. Shop Overhead (Rent $300 + Employee $200 + Other $50 / 60h = $9.17/hr)
    const hourlyRate = (300 + 200 + 50) / 60;
    const overhead = hourlyRate * totalShopH;

    // 9. Total Net Cost
    const rawTotal = directMaterials + overhead;
    const minFee = 1.5;
    const totalCostUsd = Math.max(minFee, rawTotal);
    const costPerLinearM = totalCostUsd / currentMeters;
    const costPerM2 = totalCostUsd / totalM2;
    const totalCostSyp = totalCostUsd * effectiveRate;

    // 10. Sale Price
    let salePriceUsd = 0;
    const fixedNum = parseFloat(profitFixed);
    if (!isNaN(fixedNum) && fixedNum > 0) {
      salePriceUsd = (costPerLinearM + fixedNum) * currentMeters;
    } else {
      salePriceUsd = totalCostUsd * (1 + (profitPct || 40) / 100);
    }
    const saleLinearM = salePriceUsd / currentMeters;
    const saleM2 = totalM2 > 0 ? (salePriceUsd / totalM2) : (saleLinearM / 0.60);
    const salePriceSyp = salePriceUsd * effectiveRate;
    const netProfitUsd = salePriceUsd - totalCostUsd;
    const netProfitSyp = netProfitUsd * effectiveRate;

    const desc = orderDesc.trim() || `طباعة رول DTF حراري (${currentMeters} متر طولي - عرض 60 سم ثابت)`;

    return {
      meters: currentMeters,
      totalM2,
      filmCost,
      powderGrams,
      powderCost,
      inkCMYK,
      inkWhite,
      printH,
      ovenH,
      prepTimeMin,
      totalShopH,
      elecTotal,
      headCost,
      directMaterials,
      directCostPerLinearM,
      overhead,
      totalCostUsd,
      costPerLinearM,
      costPerM2,
      totalCostSyp,
      salePriceUsd,
      saleLinearM,
      saleM2,
      salePriceSyp,
      netProfitUsd,
      netProfitSyp,
      desc
    };
  }, [
    meters, cmykCov, whiteCov, profitPct, profitFixed, orderDesc,
    filmPrice, powderPrice, powderCons, inkPriceCMYK, inkPriceWhite,
    speed, prepTimeMin, printerWatts, ovenWatts, headPrice, headLife,
    effectiveRate
  ]);

  return (
    <div className="dtf-calculator-tab" style={{ display: 'grid', gridTemplateColumns: 'minmax(340px, 1.2fr) minmax(320px, 0.8fr)', gap: '20px', alignItems: 'start' }}>
      {/* LEFT: Inputs & Controls */}
      <div style={{ background: '#ffffff', borderRadius: '14px', border: '1.5px solid #e2e8f0', padding: '20px', boxShadow: '0 2px 10px rgba(0,0,0,0.02)' }}>
        {/* Machine Badge */}
        <div style={{ background: 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)', border: '1.5px solid #10b981', borderRadius: '10px', padding: '12px 16px', marginBottom: '18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '1.6rem' }}>🎨</span>
            <div>
              <div style={{ fontWeight: 900, color: '#047857', fontSize: '1rem' }}>WorldColor W2070-X5 + فرن DF-700</div>
              <div style={{ fontSize: '0.78rem', color: '#065f46', marginTop: '2px' }}>طابعة 1400W &nbsp;•&nbsp; فرن شيكر 4000W &nbsp;•&nbsp; 2× رؤوس XP600 &nbsp;•&nbsp; رول عرض 60 سم ثابت</div>
            </div>
          </div>
          <span style={{ background: '#059669', color: '#fff', padding: '4px 10px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 800 }}>حلب 2026 ✓</span>
        </div>

        {/* Meters Input */}
        <div style={{ marginBottom: '18px' }}>
          <label style={{ display: 'block', fontSize: '0.9rem', fontWeight: 800, color: '#1e293b', marginBottom: '8px' }}>
            📏 إجمالي الأمتار الطولية المطلوبة (متر جر):
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <input
              type="number"
              value={meters || ''}
              min={0.1}
              step={0.5}
              onChange={(e) => setMeters(parseFloat(e.target.value) || 0)}
              style={{
                flex: 1,
                padding: '12px 16px',
                fontSize: '1.4rem',
                fontWeight: 900,
                color: '#047857',
                border: '2px solid #10b981',
                borderRadius: '8px',
                textAlign: 'center',
                background: '#f0fdf4'
              }}
            />
            <span style={{ fontSize: '1rem', fontWeight: 800, color: '#047857' }}>متر طولي</span>
          </div>

          {/* Quick Presets */}
          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '10px' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b', alignSelf: 'center', marginLeft: '4px' }}>⚡ أمتار سريعة:</span>
            {[1, 2, 3, 5, 10, 20, 50].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMeters(m)}
                style={{
                  padding: '5px 12px',
                  borderRadius: '6px',
                  border: meters === m ? '1.5px solid #059669' : '1px solid #cbd5e1',
                  background: meters === m ? '#ecfdf5' : '#f8fafc',
                  color: meters === m ? '#047857' : '#475569',
                  fontWeight: 800,
                  fontSize: '0.82rem',
                  cursor: 'pointer'
                }}
              >
                {m} م
              </button>
            ))}
          </div>
        </div>

        {/* Logo to Meters Helper Toggle Button */}
        <div style={{ marginBottom: '18px' }}>
          <button
            type="button"
            onClick={() => setShowLogoHelper(!showLogoHelper)}
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: '8px',
              border: '1.5px dashed #0284c7',
              background: showLogoHelper ? '#e0f2fe' : '#f0f9ff',
              color: '#0369a1',
              fontWeight: 800,
              fontSize: '0.85rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <span>💡 حاسبة تحويل مقاسات اللوغوهات وعدد القطع إلى أمتار DTF</span>
            <span>{showLogoHelper ? '▲ إخفاء' : '▼ فتح الحاسبة'}</span>
          </button>

          {showLogoHelper && (
            <div style={{ marginTop: '10px', padding: '14px', background: '#f0f9ff', borderRadius: '10px', border: '1px solid #bae6fd' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', marginBottom: '12px' }}>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0369a1', display: 'block', marginBottom: '4px' }}>عرض اللوغو (سم)</label>
                  <input
                    type="number"
                    value={logoW}
                    min={1}
                    onChange={(e) => setLogoW(parseFloat(e.target.value) || 0)}
                    style={{ width: '100%', padding: '6px 8px', borderRadius: '6px', border: '1px solid #7dd3fc', fontWeight: 800, textAlign: 'center' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0369a1', display: 'block', marginBottom: '4px' }}>طول اللوغو (سم)</label>
                  <input
                    type="number"
                    value={logoH}
                    min={1}
                    onChange={(e) => setLogoH(parseFloat(e.target.value) || 0)}
                    style={{ width: '100%', padding: '6px 8px', borderRadius: '6px', border: '1px solid #7dd3fc', fontWeight: 800, textAlign: 'center' }}
                  />
                </div>
                <div>
                  <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0369a1', display: 'block', marginBottom: '4px' }}>عدد القطع (حبة)</label>
                  <input
                    type="number"
                    value={logoCount}
                    min={1}
                    onChange={(e) => setLogoCount(parseFloat(e.target.value) || 0)}
                    style={{ width: '100%', padding: '6px 8px', borderRadius: '6px', border: '1px solid #7dd3fc', fontWeight: 800, textAlign: 'center' }}
                  />
                </div>
              </div>

              {logoHelperResult && (
                <div style={{ background: '#ffffff', borderRadius: '8px', padding: '10px 14px', border: '1px solid #7dd3fc', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ fontSize: '0.82rem', color: '#0369a1' }}>
                    يتسع العرض لـ <strong>{logoHelperResult.logosPerRow} لوغوهات</strong> بالعرض &nbsp;|&nbsp; <strong>{logoHelperResult.rows} صفاً</strong> طولي = <strong style={{ color: '#0284c7', fontSize: '0.95rem' }}>{logoHelperResult.finalMeters} متر جر</strong>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setMeters(logoHelperResult.finalMeters); setShowLogoHelper(false); }}
                    style={{ padding: '6px 14px', borderRadius: '6px', background: '#0284c7', color: '#fff', border: 'none', fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer' }}
                  >
                    تطبيق {logoHelperResult.finalMeters} متر ✓
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Coverage Sliders */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '18px' }}>
          <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 800, color: '#475569', marginBottom: '6px' }}>
              <span>🎨 تغطية CMYK</span>
              <span>{cmykCov}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={cmykCov}
              onChange={(e) => setCmykCov(parseInt(e.target.value))}
              style={{ width: '100%', accentColor: '#10b981' }}
            />
          </div>

          <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 800, color: '#475569', marginBottom: '6px' }}>
              <span>⬜ أرضية أبيض White</span>
              <span>{whiteCov}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={whiteCov}
              onChange={(e) => setWhiteCov(parseInt(e.target.value))}
              style={{ width: '100%', accentColor: '#64748b' }}
            />
          </div>
        </div>

        {/* Order Description */}
        <div style={{ marginBottom: '18px' }}>
          <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>
            📝 وصف الطلبية أو اسم الزبون (للفاتورة والسجل):
          </label>
          <input
            type="text"
            value={orderDesc}
            placeholder="مثال: طباعة شعارات تيشرتات نادي رياضي 5 متر"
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
            <span>⚙️ إعدادات أسعار الخامات والماكينة</span>
            <span>{showSpecs ? '▲' : '▼'}</span>
          </button>

          {showSpecs && (
            <div style={{ marginTop: '10px', padding: '14px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '10px', fontSize: '0.75rem' }}>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>سعر الرول ($/م)</label>
                <input type="number" value={filmPrice} step={0.05} onChange={(e) => setFilmPrice(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>سعر البودرة ($/كغ)</label>
                <input type="number" value={powderPrice} step={1} onChange={(e) => setPowderPrice(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>سعر لتر الحبر ($)</label>
                <input type="number" value={inkPriceCMYK} step={1} onChange={(e) => { setInkPriceCMYK(parseFloat(e.target.value) || 0); setInkPriceWhite(parseFloat(e.target.value) || 0); }} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>سرعة الماكينة (م²/س)</label>
                <input type="number" value={speed} step={0.5} onChange={(e) => setSpeed(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>استهلاك البودرة (غ/م²)</label>
                <input type="number" value={powderCons} step={5} onChange={(e) => setPowderCons(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>طاقة الماكينة (وات)</label>
                <input type="number" value={printerWatts} step={100} onChange={(e) => setPrinterWatts(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>طاقة الفرن (وات)</label>
                <input type="number" value={ovenWatts} step={500} onChange={(e) => setOvenWatts(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '4px', borderRadius: '4px', border: '1px solid #cbd5e1', fontWeight: 800 }} />
              </div>
              <div>
                <label style={{ color: '#64748b', display: 'block', marginBottom: '2px' }}>سعر الرؤوس ($)</label>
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
        {/* Level 1: Pure Direct Materials */}
        <div style={{ background: '#ecfdf5', border: '1.5px solid #10b981', borderRadius: '12px', padding: '16px', boxShadow: '0 2px 8px rgba(16,185,129,0.08)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: '#047857', fontWeight: 800, fontSize: '0.88rem' }}>🧪 رأس مال الخامات المباشرة فقط:</span>
            <span style={{ color: '#065f46', fontSize: '1.25rem', fontWeight: 900 }}>$ {calculations.directCostPerLinearM.toFixed(2)} / م جر</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '0.78rem', color: '#059669' }}>
            <span>إجمالي خامات الطلبية ({calculations.meters} متر):</span>
            <span style={{ fontWeight: 800 }}>$ {calculations.directMaterials.toFixed(2)} ({Math.round(calculations.directMaterials * effectiveRate).toLocaleString()} ل.س)</span>
          </div>
          <div style={{ fontSize: '0.72rem', color: '#059669', marginTop: '4px', borderTop: '1px dashed #6ee7b7', paddingTop: '4px' }}>
            يشمل: فيلم 0.60$ + بودرة + أحبار CMYK وأبيض + كهرباء + استهلاك الرؤوس
          </div>
        </div>

        {/* Level 2: Total Cost with Overhead */}
        <div style={{ background: '#fff7ed', border: '1.5px solid #fed7aa', borderRadius: '12px', padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ color: '#c2410c', fontWeight: 900, fontSize: '0.88rem' }}>🏢 التكلفة الكلية الشاملة (عليك):</span>
            <span style={{ color: '#c2410c', fontSize: '1.25rem', fontWeight: 900 }}>$ {calculations.costPerLinearM.toFixed(2)} / م جر</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '0.78rem', color: '#9a3412' }}>
            <span>إجمالي تكلفة الطلبية شاملة إيجار المحل والموظف:</span>
            <span style={{ fontWeight: 800 }}>$ {calculations.totalCostUsd.toFixed(2)} ({Math.round(calculations.totalCostSyp).toLocaleString()} ل.س)</span>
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
              <label style={{ fontSize: '0.74rem', color: '#64748b', display: 'block', marginBottom: '4px' }}>أو ربح مقطوع / متر ($)</label>
              <input
                type="number"
                value={profitFixed}
                placeholder="مثال: 1.0"
                step={0.1}
                onChange={(e) => { setProfitFixed(e.target.value); setProfitPct(0); }}
                style={{ width: '100%', padding: '8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontWeight: 800, textAlign: 'center' }}
              />
            </div>
          </div>

          {/* Customer Sale Highlight */}
          <div style={{ background: 'linear-gradient(135deg, #047857 0%, #065f46 100%)', borderRadius: '10px', padding: '16px', color: '#ffffff', textAlign: 'center', marginBottom: '12px' }}>
            <div style={{ fontSize: '0.8rem', opacity: 0.9 }}>سعر بيع المتر الجر المقترح للزبون</div>
            <div style={{ fontSize: '1.8rem', fontWeight: 900, margin: '2px 0' }}>$ {calculations.saleLinearM.toFixed(2)} / م</div>
            <div style={{ fontSize: '0.85rem', opacity: 0.95 }}>{Math.round(calculations.saleLinearM * effectiveRate).toLocaleString()} ل.س / متر جر</div>
          </div>

          {/* Grand Total & Net Profit Pill */}
          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '10px 14px', marginBottom: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem' }}>
              <span style={{ fontWeight: 800, color: '#166534' }}>🧾 إجمالي فاتورة الزبون:</span>
              <strong style={{ fontSize: '1.05rem', color: '#166534' }}>$ {calculations.salePriceUsd.toFixed(2)}</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem', marginTop: '4px' }}>
              <span style={{ color: '#15803d', fontWeight: 700 }}>💰 صافي ربحك في الطلبية:</span>
              <strong style={{ color: '#16a34a', fontSize: '0.95rem' }}>+ $ {calculations.netProfitUsd.toFixed(2)} ({Math.round(calculations.netProfitSyp).toLocaleString()} ل.س)</strong>
            </div>
          </div>

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => onOpenActionModal('dtf', calculations, 'invoice')}
              style={{
                flex: 1,
                padding: '12px',
                borderRadius: '8px',
                border: 'none',
                background: '#059669',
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
              onClick={() => onOpenActionModal('dtf', calculations, 'quotation')}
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
