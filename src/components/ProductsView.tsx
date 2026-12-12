import React, { useState } from 'react';
import { useAccounting } from '../context/AccountingContext';
import type { Product, Currency, ExpensePayer } from '../types/accounting';
import { LandedCostCalculatorModal } from './LandedCostCalculatorModal';
import { BatchProductModal } from './BatchProductModal';
import { PartnerPersonalUseModal } from './PartnerPersonalUseModal';

export const ProductsView: React.FC = () => {
  const { products, contacts, addProduct, addBatchProducts, updateProduct, updateProductPayer, deleteProduct, adjustProductStock, addContact } = useAccounting();

  // Search & Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | 'in_stock' | 'low_stock' | 'out_of_stock'>('all');
  const [selectedCurrency, setSelectedCurrency] = useState<'all' | 'USD' | 'SYP'>('all');
  const [selectedPayer, setSelectedPayer] = useState<'all' | 'amjad' | 'nour' | 'abc'>('all');

  // Modals state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [adjustingProduct, setAdjustingProduct] = useState<Product | null>(null);
  const [adjustType, setAdjustType] = useState<'add' | 'subtract'>('add');
  const [adjustQuantity, setAdjustQuantity] = useState('');
  const [adjustReason, setAdjustReason] = useState('');
  const [personalUseProductId, setPersonalUseProductId] = useState<string | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [unit, setUnit] = useState('قطعة');
  const [currency, setCurrency] = useState<Currency>('USD');
  const [costPrice, setCostPrice] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [quantity, setQuantity] = useState('0');
  const [minQuantityAlert, setMinQuantityAlert] = useState('0');
  const [paidBy, setPaidBy] = useState<ExpensePayer>('abc');
  const [supplier, setSupplier] = useState('');
  const [notes, setNotes] = useState('');

  // Saved suppliers from contacts (vendors) + existing products
  const allSupplierOptions = Array.from(
    new Set([
      ...contacts.filter(c => c.type === 'vendor' || c.type === 'both').map(c => c.name.trim()).filter(Boolean),
      ...products.map(p => (p.supplier || '').trim()).filter(Boolean),
    ])
  );

  // Normalize Arabic text for category deduplication (e.g. "أقلام" & "اقلام")
  const normalizeArabicCategoryKey = (str: string) =>
    str
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .toLowerCase();

  // Extract unique categories
  const categories = products.map(p => p.category).filter(Boolean);

  // Preset categories
  const defaultCategories = ['ألواح بلكسي وروماك ومواد خام', 'مواد طباعة وبودرة', 'أعلام وسواري', 'دروع تكريمية وكرستال', 'ستاندات وإعلانات', 'دفاتر ومطبوعات', 'بضائع عامة'];
  const allCategoryOptions = Array.from(
    [...defaultCategories, ...categories].reduce((map, raw) => {
      const clean = raw.trim().replace(/\s+/g, ' ');
      if (!clean) return map;
      const key = normalizeArabicCategoryKey(clean);
      if (!map.has(key)) {
        map.set(key, clean);
      }
      return map;
    }, new Map<string, string>()).values()
  );

  // Landed Cost & Pricing Assistant Modal State
  const [isCalculatorOpen, setIsCalculatorOpen] = useState(false);

  // Batch Multi-Product Invoice Purchase Modal State
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);

  // Single Product Modal Landed Cost Helper State
  const [showLandedCostHelper, setShowLandedCostHelper] = useState(false);
  const [helperPackageUnits, setHelperPackageUnits] = useState('');
  const [helperPackageCost, setHelperPackageCost] = useState('');
  const [helperShippingCost, setHelperShippingCost] = useState('');

  // Quick Inline Edit Mode in Table
  const [isQuickEditMode, setIsQuickEditMode] = useState(false);
  const [inlineEdits, setInlineEdits] = useState<{ [id: string]: { costPrice: string; sellingPrice: string; quantity: string } }>({});

  // KPI Computations
  const totalItemsCount = products.length;
  const totalStockUnits = products.reduce((sum, p) => sum + (Number(p.quantity) || 0), 0);

  const totalCostUSD = products
    .filter(p => p.currency === 'USD')
    .reduce((sum, p) => sum + ((Number(p.quantity) || 0) * (Number(p.costPrice) || 0)), 0);

  const totalCostSYP = products
    .filter(p => p.currency === 'SYP')
    .reduce((sum, p) => sum + ((Number(p.quantity) || 0) * (Number(p.costPrice) || 0)), 0);

  // Total potential selling value & profit
  const totalPotentialRevenueUSD = products
    .filter(p => p.currency === 'USD')
    .reduce((sum, p) => sum + ((Number(p.quantity) || 0) * (Number(p.sellingPrice) || 0)), 0);

  const totalPotentialProfitUSD = totalPotentialRevenueUSD - totalCostUSD;

  // Payer specific stock computations
  const amjadProductsUSD = products
    .filter(p => p.currency === 'USD' && p.paidBy === 'amjad')
    .reduce((sum, p) => sum + ((Number(p.quantity) || 0) * (Number(p.costPrice) || 0)), 0);
  const amjadProductsCount = products.filter(p => p.paidBy === 'amjad').length;

  const nourProductsUSD = products
    .filter(p => p.currency === 'USD' && p.paidBy === 'nour')
    .reduce((sum, p) => sum + ((Number(p.quantity) || 0) * (Number(p.costPrice) || 0)), 0);
  const nourProductsCount = products.filter(p => p.paidBy === 'nour').length;

  const abcProductsUSD = products
    .filter(p => p.currency === 'USD' && (p.paidBy || 'abc') === 'abc')
    .reduce((sum, p) => sum + ((Number(p.quantity) || 0) * (Number(p.costPrice) || 0)), 0);
  const abcProductsCount = products.filter(p => (p.paidBy || 'abc') === 'abc').length;

  const lowStockProducts = products.filter(p => {
    const q = Number(p.quantity) || 0;
    const min = p.minQuantityAlert !== undefined ? p.minQuantityAlert : 5;
    return q > 0 && q <= min;
  });

  const outOfStockProducts = products.filter(p => (Number(p.quantity) || 0) <= 0);

  // Filter products list
  const filteredProducts = products.filter(p => {
    const q = Number(p.quantity) || 0;
    const min = p.minQuantityAlert !== undefined ? p.minQuantityAlert : 5;

    const matchesSearch = 
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (p.code && p.code.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (p.category && p.category.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (p.supplier && p.supplier.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (p.notes && p.notes.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCategory = selectedCategory === 'all' || (p.category && normalizeArabicCategoryKey(p.category) === normalizeArabicCategoryKey(selectedCategory));
    const matchesCurrency = selectedCurrency === 'all' || p.currency === selectedCurrency;
    const matchesPayer = selectedPayer === 'all' || (p.paidBy || 'abc') === selectedPayer;

    let matchesStatus = true;
    if (selectedStatus === 'in_stock') matchesStatus = q > min;
    else if (selectedStatus === 'low_stock') matchesStatus = q > 0 && q <= min;
    else if (selectedStatus === 'out_of_stock') matchesStatus = q <= 0;

    return matchesSearch && matchesCategory && matchesCurrency && matchesStatus && matchesPayer;
  });

  // Open modal for new product
  const handleOpenAddModal = () => {
    setEditingProduct(null);
    setName('');
    setCode(`PRD-${Math.floor(100 + Math.random() * 900)}`);
    setCategory('');
    setIsCustomCategory(false);
    setUnit('قطعة');
    setCurrency('USD');
    setCostPrice('');
    setSellingPrice('');
    setQuantity('10');
    setMinQuantityAlert('0');
    setPaidBy('abc');
    setSupplier('');
    setNotes('');
    setIsProductModalOpen(true);
  };

  // Open modal for editing
  const handleOpenEditModal = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setCode(p.code || '');
    const existingCat = p.category || 'بضائع عامة';
    const matchedCanonicalCat = allCategoryOptions.find(
      c => normalizeArabicCategoryKey(c) === normalizeArabicCategoryKey(existingCat)
    );
    setCategory(matchedCanonicalCat || existingCat);
    setIsCustomCategory(!matchedCanonicalCat);
    setUnit(p.unit || 'قطعة');
    setCurrency(p.currency);
    setCostPrice(String(p.costPrice || ''));
    setSellingPrice(String(p.sellingPrice || ''));
    setQuantity(String(p.quantity || '0'));
    setMinQuantityAlert(String(p.minQuantityAlert !== undefined ? p.minQuantityAlert : 0));
    setPaidBy(p.paidBy || 'abc');
    setSupplier(p.supplier || '');
    setNotes(p.notes || '');
    setIsProductModalOpen(true);
  };

  // Submit product (add or update)
  const handleSubmitProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const nameTrimmed = name.trim();
    if (!nameTrimmed) {
      alert('يرجى إدخال اسم البضاعة / المنتج');
      return;
    }

    const costNum = parseFloat(costPrice) || 0;
    const sellNum = parseFloat(sellingPrice) || 0;
    const qtyNum = parseFloat(quantity) || 0;
    const minAlertNum = parseFloat(minQuantityAlert) || 0;
    const sym = currency === 'SYP' ? 'ل.س' : '$';
    const rawCat = category.trim().replace(/\s+/g, ' ');
    const matchedCat = rawCat
      ? allCategoryOptions.find(c => normalizeArabicCategoryKey(c) === normalizeArabicCategoryKey(rawCat))
      : undefined;
    const finalCategory = matchedCat || rawCat || 'عام';
    const supplierTrimmed = supplier.trim();

    // Auto-save new supplier in contacts (vendors) if not already registered
    if (supplierTrimmed) {
      const existingVendor = contacts.find(
        c => c.name.trim().toLowerCase() === supplierTrimmed.toLowerCase()
      );
      if (!existingVendor) {
        addContact({
          name: supplierTrimmed,
          type: 'vendor',
          phone: 'غير مسجل',
          balance: 0,
          currency,
          currencySymbol: sym,
        });
      }
    }

    if (editingProduct) {
      updateProduct({
        ...editingProduct,
        name: nameTrimmed,
        code: code.trim() || undefined,
        category: finalCategory,
        unit: unit.trim() || 'قطعة',
        currency,
        currencySymbol: sym,
        costPrice: costNum,
        sellingPrice: sellNum,
        quantity: qtyNum,
        minQuantityAlert: minAlertNum,
        paidBy,
        supplier: supplierTrimmed || undefined,
        notes: notes.trim() || undefined,
      });
    } else {
      addProduct({
        name: nameTrimmed,
        code: code.trim() || undefined,
        category: finalCategory,
        unit: unit.trim() || 'قطعة',
        currency,
        currencySymbol: sym,
        costPrice: costNum,
        sellingPrice: sellNum,
        quantity: qtyNum,
        minQuantityAlert: minAlertNum,
        paidBy,
        supplier: supplierTrimmed || undefined,
        notes: notes.trim() || undefined,
      });
    }

    setIsProductModalOpen(false);
  };

  // Handle Quick Stock Adjust
  const handleOpenAdjustModal = (p: Product) => {
    setAdjustingProduct(p);
    setAdjustType('add');
    setAdjustQuantity('');
    setAdjustReason('استلام بضاعة جديدة (وارد)');
    setIsAdjustModalOpen(true);
  };

  const handleSubmitAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingProduct) return;
    const qty = parseFloat(adjustQuantity);
    if (isNaN(qty) || qty <= 0) {
      alert('يرجى إدخال كمية صحيحة أكبر من الصفر');
      return;
    }

    const delta = adjustType === 'add' ? qty : -qty;
    adjustProductStock(adjustingProduct.id, delta, adjustReason || 'تسوية مخزون يدوية');
    setIsAdjustModalOpen(false);
  };

  const handleDelete = (id: string, prodName: string) => {
    if (confirm(`هل أنت متأكد من حذف البضاعة "${prodName}" من قائمة المنتجات؟`)) {
      deleteProduct(id);
    }
  };

  // --- Quick Inline Table Editing Handlers ---
  const handleInlineFieldChange = (id: string, field: 'costPrice' | 'sellingPrice' | 'quantity', val: string, p: Product) => {
    setInlineEdits(prev => ({
      ...prev,
      [id]: {
        costPrice: field === 'costPrice' ? val : (prev[id]?.costPrice ?? String(p.costPrice)),
        sellingPrice: field === 'sellingPrice' ? val : (prev[id]?.sellingPrice ?? String(p.sellingPrice)),
        quantity: field === 'quantity' ? val : (prev[id]?.quantity ?? String(p.quantity)),
      }
    }));
  };

  const handleSaveInlineEdit = (p: Product) => {
    const edit = inlineEdits[p.id];
    if (!edit) return;
    const cost = parseFloat(edit.costPrice);
    const sell = parseFloat(edit.sellingPrice);
    const qty = parseFloat(edit.quantity);
    updateProduct({
      ...p,
      costPrice: !isNaN(cost) && cost >= 0 ? cost : p.costPrice,
      sellingPrice: !isNaN(sell) && sell >= 0 ? sell : p.sellingPrice,
      quantity: !isNaN(qty) && qty >= 0 ? qty : p.quantity,
    });
    setInlineEdits(prev => {
      const next = { ...prev };
      delete next[p.id];
      return next;
    });
  };

  return (
    <div>
      {/* Top Header */}
      <div className="top-header">
        <div className="page-title">
          <h2>📦 إدارة البضائع والمنتجات (المخزون)</h2>
          <p>سجل البضائع والمواد المتوفرة بالمخزن مع التتبع التلقائي للكميات والمبيعات</p>
        </div>
        <div className="header-actions" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button 
            className="btn" 
            onClick={() => setIsCalculatorOpen(true)}
            style={{ 
              backgroundColor: '#eff6ff', 
              color: '#1d4ed8', 
              border: '1.5px solid #bfdbfe', 
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              boxShadow: '0 1px 3px rgba(37,99,235,0.08)'
            }}
          >
            <span>🧮</span> حاسبة التكلفة الواقفة والتسعير
          </button>
          <button 
            className="btn" 
            onClick={() => setIsBatchModalOpen(true)}
            style={{ 
              backgroundColor: '#ecfdf5', 
              color: '#047857', 
              border: '1.5px solid #a7f3d0', 
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              boxShadow: '0 1px 3px rgba(4,120,87,0.08)'
            }}
          >
            <span>📑</span> تسجيل فاتورة بضاعة جديدة (إدخال متعدد)
          </button>
          <button className="btn btn-primary" onClick={handleOpenAddModal} style={{ fontWeight: 800 }}>
            <span>+</span> إضافة صنف فردي
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        <div className="stat-card" style={{ borderRight: '4px solid #3b82f6' }}>
          <div className="stat-header">
            <span className="stat-title">إجمالي أصناف البضائع</span>
            <span className="badge badge-blue">سجل المواد</span>
          </div>
          <div className="stat-value" style={{ color: '#2563eb' }}>
            {totalItemsCount} <span style={{ fontSize: '1rem', fontWeight: 600 }}>صنف</span>
          </div>
          <div className="stat-footer">
            <span>إجمالي الكميات: <strong>{totalStockUnits.toLocaleString()}</strong> وحدة</span>
          </div>
        </div>

        <div className="stat-card" style={{ borderRight: '4px solid #10b981' }}>
          <div className="stat-header">
            <span className="stat-title">القيمة الإجمالية للمخزون (تكلفة)</span>
            <span className="badge badge-green">رأس مال البضاعة</span>
          </div>
          <div className="stat-value" style={{ color: '#059669', fontSize: '1.45rem', display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.4rem' }}>
            <span>$ {Math.round(totalCostUSD).toLocaleString()}</span>
            {totalCostSYP > 0 && (
              <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#16a34a' }}>
                + {Math.round(totalCostSYP).toLocaleString()} ل.س
              </span>
            )}
          </div>
          <div className="stat-footer">
            <span>قيمة البضاعة المخزنة بناءً على سعر الشراء</span>
          </div>
        </div>

        <div className="stat-card" style={{ borderRight: '4px solid #8b5cf6' }}>
          <div className="stat-header">
            <span className="stat-title">الأرباح الكامنة بالمخزن</span>
            <span className="badge" style={{ backgroundColor: '#f3e8ff', color: '#7e22ce', border: '1px solid #d8b4fe' }}>صافي الأرباح المتوقعة</span>
          </div>
          <div className="stat-value" style={{ color: '#7c3aed' }}>
            $ {Math.round(totalPotentialProfitUSD).toLocaleString()}
          </div>
          <div className="stat-footer">
            <span>عند بيع كامل المخزون الحالي (+{totalCostUSD > 0 ? Math.round((totalPotentialProfitUSD / totalCostUSD) * 100) : 0}% عائد)</span>
          </div>
        </div>

        <div className="stat-card" style={{ borderRight: '4px solid #f59e0b' }}>
          <div className="stat-header">
            <span className="stat-title">تنبيهات نقص المخزون</span>
            <span className={`badge ${lowStockProducts.length > 0 ? 'badge-orange' : 'badge-green'}`}>
              {lowStockProducts.length > 0 ? 'أوشكت على النفاد' : 'المخزون آمن'}
            </span>
          </div>
          <div className="stat-value" style={{ color: lowStockProducts.length > 0 ? '#d97706' : '#10b981' }}>
            {lowStockProducts.length} <span style={{ fontSize: '1rem', fontWeight: 600 }}>أصناف</span>
          </div>
          <div className="stat-footer">
            <span>أصناف وصلت للحد الأدنى وتتطلب إعادة طلب</span>
          </div>
        </div>

        <div className="stat-card" style={{ borderRight: '4px solid #ef4444' }}>
          <div className="stat-header">
            <span className="stat-title">بضائع نافدة (رصيد صفر)</span>
            <span className={`badge ${outOfStockProducts.length > 0 ? 'badge-red' : 'badge-green'}`}>
              {outOfStockProducts.length > 0 ? 'تحتاج توريد' : 'لا يوجد نافد'}
            </span>
          </div>
          <div className="stat-value" style={{ color: outOfStockProducts.length > 0 ? '#dc2626' : '#6b7280' }}>
            {outOfStockProducts.length} <span style={{ fontSize: '1rem', fontWeight: 600 }}>أصناف</span>
          </div>
          <div className="stat-footer">
            <span>أصناف رصيدها 0 لا يمكن بيعها حتى وصول كمية</span>
          </div>
        </div>
      </div>

      {/* Payer Breakdown Section (من دفع للبضاعة؟) */}
      <div className="table-card" style={{ padding: '1.25rem', marginBottom: '1.5rem', border: '1px solid #bfdbfe', backgroundColor: '#f8fafc' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div>
            <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#1e3a8a', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <span>💳</span> مساهمات وتمويل شراء البضاعة (حساب كل طرف):
            </h4>
            <p style={{ margin: '4px 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              تتبع مساهمة كل شريك وصندوق الشركة في تمويل شراء بضائع المخزن — مدمجة مباشرة مع كشوفات وتسوية الشركاء
            </p>
          </div>
          {/* Filter buttons by payer */}
          <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
            <button 
              type="button"
              className={`btn btn-sm ${selectedPayer === 'all' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}
              onClick={() => setSelectedPayer('all')}
            >
              كافة البضائع ({products.length})
            </button>
            <button 
              type="button"
              className={`btn btn-sm ${selectedPayer === 'amjad' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem', borderColor: '#3b82f6', color: selectedPayer === 'amjad' ? 'white' : '#1d4ed8' }}
              onClick={() => setSelectedPayer('amjad')}
            >
              👤 دفعها أمجد ({amjadProductsCount})
            </button>
            <button 
              type="button"
              className={`btn btn-sm ${selectedPayer === 'nour' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem', borderColor: '#22c55e', color: selectedPayer === 'nour' ? 'white' : '#15803d' }}
              onClick={() => setSelectedPayer('nour')}
            >
              👤 دفعها نور ({nourProductsCount})
            </button>
            <button 
              type="button"
              className={`btn btn-sm ${selectedPayer === 'abc' ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem', borderColor: '#64748b', color: selectedPayer === 'abc' ? 'white' : '#334155' }}
              onClick={() => setSelectedPayer('abc')}
            >
              🏢 صندوق الشركة ({abcProductsCount})
            </button>
          </div>
        </div>

        {/* 3 Interactive Cards for Payers */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '1rem' }}>
          {/* Amjad */}
          <div 
            onClick={() => setSelectedPayer(selectedPayer === 'amjad' ? 'all' : 'amjad')}
            style={{ 
              padding: '1rem', 
              borderRadius: 'var(--radius-md)', 
              border: selectedPayer === 'amjad' ? '2px solid #2563eb' : '1px solid #bfdbfe', 
              backgroundColor: selectedPayer === 'amjad' ? '#eff6ff' : 'white',
              cursor: 'pointer',
              transition: 'all 0.2s',
              boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
              <span style={{ fontWeight: 800, color: '#1d4ed8', fontSize: '0.9rem' }}>👤 بضاعة دفعها أمجد</span>
              <span className="badge badge-blue">{amjadProductsCount} صنف</span>
            </div>
            <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#1e40af' }}>
              $ {amjadProductsUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#2563eb', marginTop: '4px', fontWeight: 600 }}>
              {totalCostUSD > 0 ? ((amjadProductsUSD / totalCostUSD) * 100).toFixed(1) : 0}% من إجمالي بضائع المخزن
            </div>
          </div>

          {/* Nour */}
          <div 
            onClick={() => setSelectedPayer(selectedPayer === 'nour' ? 'all' : 'nour')}
            style={{ 
              padding: '1rem', 
              borderRadius: 'var(--radius-md)', 
              border: selectedPayer === 'nour' ? '2px solid #16a34a' : '1px solid #bbf7d0', 
              backgroundColor: selectedPayer === 'nour' ? '#f0fdf4' : 'white',
              cursor: 'pointer',
              transition: 'all 0.2s',
              boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
              <span style={{ fontWeight: 800, color: '#15803d', fontSize: '0.9rem' }}>👤 بضاعة دفعها نور</span>
              <span className="badge badge-green">{nourProductsCount} صنف</span>
            </div>
            <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#166534' }}>
              $ {nourProductsUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#16a34a', marginTop: '4px', fontWeight: 600 }}>
              {totalCostUSD > 0 ? ((nourProductsUSD / totalCostUSD) * 100).toFixed(1) : 0}% من إجمالي بضائع المخزن
            </div>
          </div>

          {/* ABC Company Fund */}
          <div 
            onClick={() => setSelectedPayer(selectedPayer === 'abc' ? 'all' : 'abc')}
            style={{ 
              padding: '1rem', 
              borderRadius: 'var(--radius-md)', 
              border: selectedPayer === 'abc' ? '2px solid #475569' : '1px solid #cbd5e1', 
              backgroundColor: selectedPayer === 'abc' ? '#f1f5f9' : 'white',
              cursor: 'pointer',
              transition: 'all 0.2s',
              boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
              <span style={{ fontWeight: 800, color: '#334155', fontSize: '0.9rem' }}>🏢 صندوق الشركة المباشر</span>
              <span className="badge" style={{ backgroundColor: '#e2e8f0', color: '#475569' }}>{abcProductsCount} صنف</span>
            </div>
            <div style={{ fontSize: '1.45rem', fontWeight: 900, color: '#1e293b' }}>
              $ {abcProductsUSD.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px', fontWeight: 600 }}>
              {totalCostUSD > 0 ? ((abcProductsUSD / totalCostUSD) * 100).toFixed(1) : 0}% من إجمالي بضائع المخزن
            </div>
          </div>
        </div>

        {/* Visual ratio bar */}
        {totalCostUSD > 0 && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '0.3rem', color: 'var(--text-muted)', fontWeight: 700 }}>
              <span>نسب تمويل المخزون:</span>
              <span>
                أمجد: {((amjadProductsUSD / totalCostUSD) * 100).toFixed(1)}% | نور: {((nourProductsUSD / totalCostUSD) * 100).toFixed(1)}% | صندوق الشركة: {((abcProductsUSD / totalCostUSD) * 100).toFixed(1)}%
              </span>
            </div>
            <div style={{ display: 'flex', height: '10px', borderRadius: '5px', overflow: 'hidden', backgroundColor: '#e2e8f0' }}>
              <div style={{ width: `${(amjadProductsUSD / totalCostUSD) * 100}%`, backgroundColor: '#2563eb' }} title={`أمجد: $${amjadProductsUSD.toFixed(1)}`} />
              <div style={{ width: `${(nourProductsUSD / totalCostUSD) * 100}%`, backgroundColor: '#16a34a' }} title={`نور: $${nourProductsUSD.toFixed(1)}`} />
              <div style={{ width: `${(abcProductsUSD / totalCostUSD) * 100}%`, backgroundColor: '#64748b' }} title={`صندوق الشركة: $${abcProductsUSD.toFixed(1)}`} />
            </div>
          </div>
        )}
      </div>

      {/* Filter and Search Bar */}
      <div className="table-card" style={{ padding: '1.25rem', marginBottom: '1.5rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem', alignItems: 'center' }}>
          
          {/* Search Input */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 700 }}>🔍 بحث في البضائع</label>
            <input 
              type="text" 
              className="form-input" 
              placeholder="اسم البضاعة، الكود، التصنيف..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          {/* Category Filter */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 700 }}>📁 التصنيف</label>
            <select 
              className="form-select"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              <option value="all">كافة التصنيفات ({products.length})</option>
              {allCategoryOptions.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* Payer Filter */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 700 }}>💳 من دفع للبضاعة؟</label>
            <select 
              className="form-select"
              value={selectedPayer}
              onChange={(e) => setSelectedPayer(e.target.value as any)}
            >
              <option value="all">كافة الممولين</option>
              <option value="amjad">👤 دفعها أمجد ({amjadProductsCount})</option>
              <option value="nour">👤 دفعها نور ({nourProductsCount})</option>
              <option value="abc">🏢 صندوق الشركة ({abcProductsCount})</option>
            </select>
          </div>

          {/* Status Filter */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 700 }}>📊 حالة الرصيد</label>
            <select 
              className="form-select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value as any)}
            >
              <option value="all">كافة الحالات</option>
              <option value="in_stock">متوفر بوفرة</option>
              <option value="low_stock">⚠️ أوشك على النفاد ({lowStockProducts.length})</option>
              <option value="out_of_stock">❌ نافد من المخزن ({outOfStockProducts.length})</option>
            </select>
          </div>

          {/* Currency Filter */}
          <div className="form-group" style={{ margin: 0 }}>
            <label className="form-label" style={{ fontSize: '0.8rem', fontWeight: 700 }}>💵 العملة</label>
            <select 
              className="form-select"
              value={selectedCurrency}
              onChange={(e) => setSelectedCurrency(e.target.value as any)}
            >
              <option value="all">كافة العملات</option>
              <option value="USD">دولار أمريكي ($)</option>
              <option value="SYP">ليرة سورية (ل.س)</option>
            </select>
          </div>

        </div>
      </div>

      {/* Products Table Card */}
      <div className="table-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0 }}>
              قائمة البضائع وتكاليفها المخزنة ({filteredProducts.length})
            </h3>
            <button
              type="button"
              className={`btn btn-sm ${isQuickEditMode ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setIsQuickEditMode(!isQuickEditMode)}
              style={{ fontSize: '0.78rem', fontWeight: 800, padding: '0.3rem 0.75rem', borderRadius: '6px' }}
            >
              {isQuickEditMode ? '✓ إنهاء وضع التعديل السريع' : '⚡ وضع التعديل السريع للأسعار'}
            </button>
          </div>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            💡 عند بيع أي بضاعة من شاشة المبيعات، ستنقص الكمية وتُحسب أرباحها وتكاليفها فورياً!
          </span>
        </div>

        {filteredProducts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--text-muted)' }}>
            <span style={{ fontSize: '3rem', display: 'block', marginBottom: '1rem' }}>📦</span>
            <h4>لا توجد بضائع مطابقة للبحث أو التصفية</h4>
            <p style={{ fontSize: '0.85rem', marginTop: '0.5rem' }}>
              يمكنك إضافة أول بضاعة عبر النقر على زر "+ إضافة صنف فردي" أو "تسجيل فاتورة بضاعة جديدة" بالأعلى.
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>كود البضاعة</th>
                  <th>اسم البضاعة / الصنف</th>
                  <th>التصنيف</th>
                  <th>من دفع للبضاعة؟</th>
                  <th>الكمية بالمخزن</th>
                  <th>الكلفة الواقفة (التكلفة)</th>
                  <th>سعر البيع المقترح</th>
                  <th>صافي الربح / الهامش</th>
                  <th>إجمالي رأس المال المجمد</th>
                  <th style={{ textAlign: 'center' }}>إجراءات</th>
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map(p => {
                  const q = Number(p.quantity) || 0;
                  const min = p.minQuantityAlert !== undefined ? p.minQuantityAlert : 5;
                  const cost = Number(p.costPrice) || 0;
                  const sell = Number(p.sellingPrice) || 0;
                  const sym = p.currencySymbol || (p.currency === 'SYP' ? 'ل.س' : '$');
                  const profitUnit = sell - cost;
                  const profitMargin = cost > 0 ? Math.round((profitUnit / cost) * 100) : 0;
                  const totalVal = q * cost;

                  const isOut = q <= 0;
                  const isLow = q > 0 && q <= min;
                  const hasInlineEdit = !!inlineEdits[p.id];

                  return (
                    <tr key={p.id} style={{ backgroundColor: hasInlineEdit ? '#fefce8' : undefined }}>
                      <td style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        {p.code || '—'}
                      </td>
                      <td>
                        <div style={{ fontWeight: 800, color: 'var(--text-dark)' }}>{p.name}</div>
                        {p.notes && (
                          <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                            {p.notes}
                          </div>
                        )}
                        {p.supplier && (
                          <div style={{ fontSize: '0.7rem', color: '#0369a1', marginTop: '2px' }}>
                            المورد: <strong>{p.supplier}</strong>
                          </div>
                        )}
                      </td>
                      <td>
                        <span className="badge" style={{ backgroundColor: '#f1f5f9', color: '#475569', border: '1px solid #cbd5e1' }}>
                          {p.category}
                        </span>
                      </td>
                      <td>
                        <select
                          className="form-select"
                          style={{
                            padding: '0.2rem 0.45rem',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            borderRadius: '6px',
                            width: 'auto',
                            minWidth: '115px',
                            border: `1.5px solid ${(p.paidBy || 'abc') === 'amjad' ? '#93c5fd' : (p.paidBy || 'abc') === 'nour' ? '#86efac' : '#cbd5e1'}`,
                            backgroundColor: (p.paidBy || 'abc') === 'amjad' ? '#eff6ff' : (p.paidBy || 'abc') === 'nour' ? '#f0fdf4' : '#f8fafc',
                            color: (p.paidBy || 'abc') === 'amjad' ? '#1d4ed8' : (p.paidBy || 'abc') === 'nour' ? '#15803d' : '#334155',
                            cursor: 'pointer'
                          }}
                          value={p.paidBy || 'abc'}
                          onChange={(e) => updateProductPayer(p.id, e.target.value as ExpensePayer)}
                          title="تغيير الجهة التي دفعت ثمن هذه البضاعة فورياً"
                        >
                          <option value="abc">🏢 صندوق الشركة</option>
                          <option value="amjad">👤 الشريك أمجد</option>
                          <option value="nour">👤 الشريك نور</option>
                        </select>
                      </td>
                      <td>
                        {isQuickEditMode ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              style={{ width: '70px', padding: '0.2rem 0.35rem', textAlign: 'center', fontWeight: 800, borderRadius: '4px', border: '1.5px solid #93c5fd' }}
                              value={inlineEdits[p.id]?.quantity ?? p.quantity}
                              onChange={(e) => handleInlineFieldChange(p.id, 'quantity', e.target.value, p)}
                            />
                            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{p.unit || 'قطعة'}</span>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{ 
                              fontSize: '1rem', 
                              fontWeight: 900, 
                              color: isOut ? '#dc2626' : isLow ? '#d97706' : '#16a34a' 
                            }}>
                              {q.toLocaleString()}
                            </span>
                            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                              {p.unit || 'قطعة'}
                            </span>
                            {isOut ? (
                              <span className="badge badge-red" style={{ fontSize: '0.7rem' }}>نافد</span>
                            ) : isLow ? (
                              <span className="badge badge-orange" style={{ fontSize: '0.7rem' }}>منخفض</span>
                            ) : null}
                          </div>
                        )}
                      </td>
                      <td>
                        {isQuickEditMode ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>{sym}</span>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              style={{ width: '75px', padding: '0.2rem 0.35rem', fontWeight: 800, borderRadius: '4px', border: '1.5px solid #fcd34d', backgroundColor: '#fffbeb' }}
                              value={inlineEdits[p.id]?.costPrice ?? p.costPrice}
                              onChange={(e) => handleInlineFieldChange(p.id, 'costPrice', e.target.value, p)}
                            />
                          </div>
                        ) : (
                          <div>
                            <div style={{ fontWeight: 800, color: '#92400e' }}>
                              {sym} {cost.toLocaleString()}
                            </div>
                            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                              للوحدة الواحدة
                            </span>
                          </div>
                        )}
                      </td>
                      <td>
                        {isQuickEditMode ? (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>{sym}</span>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              style={{ width: '75px', padding: '0.2rem 0.35rem', fontWeight: 800, borderRadius: '4px', border: '1.5px solid #93c5fd', color: '#1d4ed8' }}
                              value={inlineEdits[p.id]?.sellingPrice ?? p.sellingPrice}
                              onChange={(e) => handleInlineFieldChange(p.id, 'sellingPrice', e.target.value, p)}
                            />
                          </div>
                        ) : (
                          <div>
                            <div style={{ fontWeight: 800, color: 'var(--primary-color)' }}>
                              {sym} {sell.toLocaleString()}
                            </div>
                            <span style={{ fontSize: '0.68rem', color: '#16a34a', fontWeight: 700 }}>
                              ربح: +{sym} {profitUnit.toFixed(2)}
                            </span>
                          </div>
                        )}
                      </td>
                      <td>
                        {profitUnit > 0 ? (
                          <div>
                            <span style={{ color: '#16a34a', fontWeight: 800, fontSize: '0.85rem' }}>
                              +{profitMargin}%
                            </span>
                            <div style={{ width: '100%', height: '4px', backgroundColor: '#e2e8f0', borderRadius: '2px', marginTop: '3px', overflow: 'hidden' }}>
                              <div style={{ width: `${Math.min(100, profitMargin)}%`, height: '100%', backgroundColor: '#16a34a' }} />
                            </div>
                          </div>
                        ) : profitUnit < 0 ? (
                          <span style={{ color: '#dc2626', fontWeight: 800, fontSize: '0.85rem' }}>
                            خسارة ({sym} {profitUnit.toLocaleString()})
                          </span>
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>0%</span>
                        )}
                      </td>
                      <td>
                        <div style={{ fontWeight: 800, color: '#334155' }}>
                          {sym} {totalVal.toLocaleString()}
                        </div>
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          رأس مال مجمد
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'center', alignItems: 'center' }}>
                          {hasInlineEdit && (
                            <button
                              className="btn btn-sm btn-primary"
                              onClick={() => handleSaveInlineEdit(p)}
                              title="حفظ التعديل المباشر"
                              style={{ padding: '0.25rem 0.55rem', fontSize: '0.75rem', fontWeight: 900, backgroundColor: '#16a34a', borderColor: '#16a34a' }}
                            >
                              ✓ حفظ
                            </button>
                          )}

                          {/* Quick Adjust Button */}
                          <button 
                            className="btn btn-sm btn-outline" 
                            onClick={() => handleOpenAdjustModal(p)}
                            title="تعديل سريع للرصيد (+ / - وارد أو صادر)"
                            style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', fontWeight: 800, backgroundColor: '#f0fdf4', borderColor: '#bbf7d0', color: '#166534' }}
                          >
                            ➕/➖ وارد
                          </button>

                          {/* Personal Use by Partner Button */}
                          <button
                            className="btn btn-sm btn-outline"
                            onClick={() => setPersonalUseProductId(p.id)}
                            title="سحب شخصي للشريك (أمجد / نور) بسعر رأس المال من الديون"
                            style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', fontWeight: 700, borderColor: '#c4b5fd', color: '#6d28d9', backgroundColor: '#faf5ff' }}
                          >
                            👤 سحب شخصي
                          </button>

                          {/* Edit Button */}
                          <button 
                            className="btn btn-sm btn-outline" 
                            onClick={() => handleOpenEditModal(p)}
                            title="تعديل بيانات البضاعة"
                            style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', fontWeight: 700 }}
                          >
                            ✏️ تعديل
                          </button>

                          {/* Delete Button */}
                          <button 
                            className="btn btn-sm btn-outline" 
                            onClick={() => handleDelete(p.id, p.name)}
                            title="حذف البضاعة"
                            style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem', color: 'var(--danger-color)' }}
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {isProductModalOpen && (
        <div className="modal-overlay" style={{ zIndex: 10000 }}>
          <div className="modal-content modal-md" style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>
                {editingProduct ? '✏️ تعديل بيانات البضاعة' : '📦 إضافة صنف بضاعة جديد إلى المخزن'}
              </h3>
              <button className="modal-close" onClick={() => setIsProductModalOpen(false)}>×</button>
            </div>
            
            <form onSubmit={handleSubmitProduct} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
              <div className="modal-body" style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
                
                <div className="form-group">
                  <label className="form-label">اسم البضاعة أو الصنف *</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    required 
                    placeholder="مثال: رول ورق كوشيه 150 جرام، كرتون تغليف وسط..."
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">كود / باركود البضاعة (اختياري)</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      placeholder="PRD-101"
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">التصنيف *</label>
                    <select
                      className="form-select"
                      required={!isCustomCategory}
                      value={isCustomCategory ? '__other__' : category}
                      onChange={(e) => {
                        if (e.target.value === '__other__') {
                          setIsCustomCategory(true);
                          setCategory('');
                        } else {
                          setIsCustomCategory(false);
                          setCategory(e.target.value);
                        }
                      }}
                    >
                      <option value="">-- اختر التصنيف --</option>
                      {allCategoryOptions.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                      <option value="__other__">➕ أخرى (كتابة تصنيف جديد)...</option>
                    </select>
                    {isCustomCategory && (
                      <input
                        type="text"
                        className="form-input"
                        required
                        autoFocus
                        placeholder="اكتب اسم التصنيف الجديد..."
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        style={{ marginTop: '0.45rem' }}
                      />
                    )}
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">وحدة القياس</label>
                    <select 
                      className="form-select"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                    >
                      <option value="قطعة">قطعة (Pcs)</option>
                      <option value="كرتونة">كرتونة (Box)</option>
                      <option value="رول">رول (Roll)</option>
                      <option value="علبة">علبة (Pack)</option>
                      <option value="دفتر">دفتر (Booklet)</option>
                      <option value="متر">متر (Meter)</option>
                      <option value="كيلوغرام">كيلوغرام (Kg)</option>
                      <option value="طرد">طرد / شوال</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">عملة التسعير *</label>
                    <select 
                      className="form-select"
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as Currency)}
                    >
                      <option value="USD">دولار أمريكي ($)</option>
                      <option value="SYP">ليرة سورية (ل.س)</option>
                    </select>
                  </div>
                </div>

                {/* Landed Cost Helper Toggle */}
                <div style={{ marginBottom: '0.75rem' }}>
                  <button
                    type="button"
                    onClick={() => setShowLandedCostHelper(!showLandedCostHelper)}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#2563eb',
                      fontWeight: 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: 0
                    }}
                  >
                    <span>🧮</span>
                    <span>{showLandedCostHelper ? 'إخفاء مساعد حساب الكلفة بالكرتونة والشحن ▲' : 'مساعد حساب الكلفة الواقفة بالكرتونة والشحن (Landed Cost) ▼'}</span>
                  </button>

                  {showLandedCostHelper && (
                    <div style={{
                      marginTop: '0.5rem',
                      padding: '0.75rem',
                      backgroundColor: '#eff6ff',
                      borderRadius: '8px',
                      border: '1px solid #bfdbfe'
                    }}>
                      <div style={{ fontSize: '0.78rem', color: '#1e40af', fontWeight: 700, marginBottom: '0.5rem' }}>
                        💡 أدخل بيانات الكرتونة / الشروة لحساب كلفة القطعة الواحدة بدقة:
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', marginBottom: '0.5rem' }}>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#1e40af' }}>عدد القطع بالكرتونة</label>
                          <input 
                            type="number" 
                            step="any"
                            placeholder="50" 
                            className="form-input" 
                            style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}
                            value={helperPackageUnits}
                            onChange={(e) => setHelperPackageUnits(e.target.value)}
                          />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#1e40af' }}>سعر شراء الكرتونة ({currency === 'SYP' ? 'ل.س' : '$'})</label>
                          <input 
                            type="number" 
                            step="any"
                            placeholder="100" 
                            className="form-input" 
                            style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}
                            value={helperPackageCost}
                            onChange={(e) => setHelperPackageCost(e.target.value)}
                          />
                        </div>
                        <div>
                          <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, color: '#b45309' }}>نصيبها من الشحن</label>
                          <input 
                            type="number" 
                            step="any"
                            placeholder="10" 
                            className="form-input" 
                            style={{ padding: '0.3rem 0.5rem', fontSize: '0.8rem' }}
                            value={helperShippingCost}
                            onChange={(e) => setHelperShippingCost(e.target.value)}
                          />
                        </div>
                      </div>

                      {(() => {
                        const units = parseFloat(helperPackageUnits) || 0;
                        const pkgCost = parseFloat(helperPackageCost) || 0;
                        const ship = parseFloat(helperShippingCost) || 0;
                        const landedUnit = units > 0 ? ((pkgCost + ship) / units) : 0;
                        return (
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0369a1' }}>
                              الكلفة الواقفة للقطعة = {currency === 'SYP' ? 'ل.س' : '$'} {landedUnit > 0 ? landedUnit.toFixed(2) : '0.00'}
                            </div>
                            <button
                              type="button"
                              disabled={landedUnit <= 0}
                              onClick={() => {
                                setCostPrice(String(Math.round(landedUnit * 100) / 100));
                                if (units > 0 && (!quantity || quantity === '0')) {
                                  setQuantity(String(units));
                                }
                              }}
                              className="btn btn-outline"
                              style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem', fontWeight: 800, borderColor: '#3b82f6', color: '#1d4ed8' }}
                            >
                              ✓ اعتماد كتكلفة للقطعة
                            </button>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">سعر التكلفة (سعر الشراء / الواقفة) *</label>
                    <input 
                      type="number" 
                      step="any"
                      min="0"
                      className="form-input" 
                      required
                      placeholder="0.00"
                      value={costPrice}
                      onChange={(e) => setCostPrice(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="form-label" style={{ marginBottom: 0 }}>سعر البيع الافتراضي للزبون *</label>
                      {parseFloat(costPrice) > 0 && parseFloat(sellingPrice) > 0 && (
                        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#16a34a' }}>
                          هامش: +{Math.round(((parseFloat(sellingPrice) - parseFloat(costPrice)) / parseFloat(costPrice)) * 100)}%
                        </span>
                      )}
                    </div>
                    <input 
                      type="number" 
                      step="any"
                      min="0"
                      className="form-input" 
                      required
                      placeholder="0.00"
                      value={sellingPrice}
                      onChange={(e) => setSellingPrice(e.target.value)}
                    />
                    
                    {/* Instant Markup Presets */}
                    {parseFloat(costPrice) > 0 && (
                      <div style={{ display: 'flex', gap: '0.25rem', marginTop: '0.35rem', alignItems: 'center', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 700 }}>تسعير سريع:</span>
                        {[20, 30, 40, 50, 75, 100].map(m => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              const cost = parseFloat(costPrice) || 0;
                              setSellingPrice(String(Math.round(cost * (1 + m / 100) * 100) / 100));
                            }}
                            style={{
                              padding: '1px 5px',
                              fontSize: '0.72rem',
                              borderRadius: '4px',
                              border: '1px solid #cbd5e1',
                              backgroundColor: '#f8fafc',
                              color: '#334155',
                              cursor: 'pointer',
                              fontWeight: 700
                            }}
                          >
                            +{m}%
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">الكمية المتوفرة حالياً بالمخزن *</label>
                    <input 
                      type="number" 
                      step="any"
                      min="0"
                      className="form-input" 
                      required
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">تنبيه عند انخفاض الكمية عن</label>
                    <input 
                      type="number" 
                      min="0"
                      className="form-input" 
                      value={minQuantityAlert}
                      onChange={(e) => setMinQuantityAlert(e.target.value)}
                    />
                  </div>
                </div>

                {/* Who paid for this product */}
                <div className="form-group" style={{ marginBottom: '1.25rem' }}>
                  <label className="form-label" style={{ fontWeight: 800 }}>💳 من دفع تكلفة شراء هذه البضاعة؟ *</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.75rem' }}>
                    {/* Option ABC */}
                    <div 
                      onClick={() => setPaidBy('abc')}
                      style={{
                        padding: '0.65rem 0.5rem',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        border: paidBy === 'abc' ? '2px solid #475569' : '1px solid var(--border-color)',
                        backgroundColor: paidBy === 'abc' ? '#f1f5f9' : 'white',
                        textAlign: 'center',
                        transition: 'all 0.15s'
                      }}
                    >
                      <div style={{ fontSize: '1.2rem', marginBottom: '2px' }}>🏢</div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#334155' }}>صندوق الشركة</div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>خزينة ABC المباشرة</div>
                    </div>

                    {/* Option Amjad */}
                    <div 
                      onClick={() => setPaidBy('amjad')}
                      style={{
                        padding: '0.65rem 0.5rem',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        border: paidBy === 'amjad' ? '2px solid #2563eb' : '1px solid var(--border-color)',
                        backgroundColor: paidBy === 'amjad' ? '#eff6ff' : 'white',
                        textAlign: 'center',
                        transition: 'all 0.15s'
                      }}
                    >
                      <div style={{ fontSize: '1.2rem', marginBottom: '2px' }}>👤</div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#1d4ed8' }}>الشريك أمجد</div>
                      <div style={{ fontSize: '0.7rem', color: '#2563eb' }}>دفعه من حسابه الخاص</div>
                    </div>

                    {/* Option Nour */}
                    <div 
                      onClick={() => setPaidBy('nour')}
                      style={{
                        padding: '0.65rem 0.5rem',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        border: paidBy === 'nour' ? '2px solid #16a34a' : '1px solid var(--border-color)',
                        backgroundColor: paidBy === 'nour' ? '#f0fdf4' : 'white',
                        textAlign: 'center',
                        transition: 'all 0.15s'
                      }}
                    >
                      <div style={{ fontSize: '1.2rem', marginBottom: '2px' }}>👤</div>
                      <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#15803d' }}>الشريك نور</div>
                      <div style={{ fontSize: '0.7rem', color: '#16a34a' }}>دفعه من حسابه الخاص</div>
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">🏢 اسم المورد / التاجر (اختياري)</label>
                  <input
                    type="text"
                    list="product-suppliers-datalist"
                    className="form-input"
                    placeholder="اكتب اسم المورد أو اختره (يُحفظ تلقائياً في دليل الموردين)..."
                    value={supplier}
                    onChange={(e) => setSupplier(e.target.value)}
                  />
                  <datalist id="product-suppliers-datalist">
                    {allSupplierOptions.map(sup => (
                      <option key={sup} value={sup} />
                    ))}
                  </datalist>
                </div>

                <div className="form-group">
                  <label className="form-label">ملاحظات ومواصفات إضافية</label>
                  <textarea 
                    className="form-textarea" 
                    rows={2}
                    placeholder="أي تفاصيل خاصة بالمقاس، المورد، أو مكان التخزين..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>

              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setIsProductModalOpen(false)}>
                  إلغاء
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingProduct ? 'حفظ التعديلات' : 'إضافة البضاعة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Stock Adjustment Modal */}
      {isAdjustModalOpen && adjustingProduct && (
        <div className="modal-overlay" style={{ zIndex: 10000 }}>
          <div className="modal-content modal-sm" style={{ maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>
                ➕/➖ تعديل رصيد: {adjustingProduct.name}
              </h3>
              <button className="modal-close" onClick={() => setIsAdjustModalOpen(false)}>×</button>
            </div>
            
            <form onSubmit={handleSubmitAdjust} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
              <div className="modal-body" style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
                <div style={{ padding: '0.75rem', backgroundColor: '#f8fafc', borderRadius: '6px', border: '1px solid var(--border-color)', marginBottom: '1rem', fontSize: '0.85rem' }}>
                  الرصيد الحالي بالمخزن: <strong style={{ color: 'var(--primary-color)', fontSize: '1.1rem' }}>{adjustingProduct.quantity}</strong> {adjustingProduct.unit || 'قطعة'}
                </div>

                <div className="form-group">
                  <label className="form-label">نوع العملية *</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                    <button 
                      type="button" 
                      className={`btn ${adjustType === 'add' ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => { setAdjustType('add'); setAdjustReason('استلام بضاعة جديدة (وارد)'); }}
                      style={{ fontSize: '0.85rem' }}
                    >
                      ➕ إضافة وارد (زيادة)
                    </button>
                    <button 
                      type="button" 
                      className={`btn ${adjustType === 'subtract' ? 'btn-danger' : 'btn-outline'}`}
                      onClick={() => { setAdjustType('subtract'); setAdjustReason('سحب بضاعة / تسوية جرد أو تلف'); }}
                      style={{ fontSize: '0.85rem' }}
                    >
                      ➖ سحب / تسوية (نقصان)
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">الكمية المراد {adjustType === 'add' ? 'إضافتها' : 'خصمها'} *</label>
                  <input 
                    type="number" 
                    step="any"
                    min="1"
                    className="form-input" 
                    required 
                    placeholder="أدخل الكمية..."
                    value={adjustQuantity}
                    onChange={(e) => setAdjustQuantity(e.target.value)}
                    autoFocus
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">سبب التعديل</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={adjustReason}
                    onChange={(e) => setAdjustReason(e.target.value)}
                  />
                </div>

                {adjustQuantity && (
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#16a34a', marginTop: '0.5rem' }}>
                    الرصيد الجديد سيصبح: {adjustType === 'add' ? (adjustingProduct.quantity + (parseFloat(adjustQuantity) || 0)) : Math.max(0, adjustingProduct.quantity - (parseFloat(adjustQuantity) || 0))} {adjustingProduct.unit || 'قطعة'}
                  </div>
                )}
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setIsAdjustModalOpen(false)}>
                  إلغاء
                </button>
                <button type="submit" className="btn btn-primary">
                  تأكيد تحديث الرصيد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Standalone Landed Cost & Pricing Assistant Modal */}
      <LandedCostCalculatorModal
        isOpen={isCalculatorOpen}
        onClose={() => setIsCalculatorOpen(false)}
        categories={allCategoryOptions}
        defaultCurrency={selectedCurrency !== 'all' ? selectedCurrency : 'USD'}
        onSaveProduct={(productData) => {
          addProduct(productData);
        }}
      />

      {/* Multi-Item Batch Purchase Invoice Modal */}
      <BatchProductModal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        categories={allCategoryOptions}
        defaultCurrency={selectedCurrency !== 'all' ? selectedCurrency : 'USD'}
        onSaveBatch={(items) => {
          addBatchProducts(items);
        }}
      />

      <PartnerPersonalUseModal
        isOpen={Boolean(personalUseProductId)}
        onClose={() => setPersonalUseProductId(null)}
        initialProductId={personalUseProductId || ''}
        initialItemType="product"
      />

    </div>
  );
};
