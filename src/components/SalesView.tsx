import React, { useState } from 'react';
import { useAccounting } from '../context/AccountingContext';
import type { Invoice, Currency, ProductionSource } from '../types/accounting';
import { PRODUCTION_SOURCES, getProductionSourceDetails } from '../types/accounting';
import { InvoicePrintModal } from './InvoicePrintModal';
import { PartnerPersonalUseModal } from './PartnerPersonalUseModal';
import {
  calcDtfDirectCostUSD,
  calcDtfMetersFromLogo,
  calcUvDirectCostUSD,
  getInvoiceCostInCurrency,
} from '../utils/printCostCalculator';

interface SalesViewProps {
  onOpenNewInvoiceModal?: () => void;
  initialSource?: ProductionSource;
  modalTrigger?: number;
}

export const SalesView: React.FC<SalesViewProps> = ({ initialSource, modalTrigger }) => {
  const { invoices, contacts, products, addInvoice, updateInvoice, markInvoicePaid, deleteInvoice, addContact, addExpense, accounts, globalExchangeRate } = useAccounting();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSale, setEditingSale] = useState<Invoice | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCurrency, setFilterCurrency] = useState<'all' | 'USD' | 'SYP'>('all');
  const [filterType, setFilterType] = useState<'all' | 'service' | 'product' | 'external'>('all');
  const [filterSource, setFilterSource] = useState<'all' | ProductionSource>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'paid' | 'unpaid'>('all');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [printingInvoice, setPrintingInvoice] = useState<Invoice | null>(null);
  const [isPersonalUseOpen, setIsPersonalUseOpen] = useState(false);

  // New Sale Form
  const [saleType, setSaleType] = useState<'service' | 'product' | 'external'>(initialSource === 'external' ? 'external' : 'service');
  const [productionSource, setProductionSource] = useState<ProductionSource>(initialSource || 'uv');
  const [externalSupplier, setExternalSupplier] = useState('');
  const [externalCost, setExternalCost] = useState('');
  const [externalPaymentMethod, setExternalPaymentMethod] = useState<'cash' | 'bank' | 'sham_cash' | 'credit'>('cash');
  const [autoRecordExpense, setAutoRecordExpense] = useState(true);

  const openNewSaleModal = (type: 'service' | 'product' | 'external', src: ProductionSource) => {
    setEditingSale(null);
    setSaleType(type);
    setSelectedProductId('');
    setProductSearch('');
    setIsProductDropdownOpen(false);
    setProductionSource(src);
    setCustomerName('');
    setItemDescription('');
    setQuantity('1');
    setUnitPrice('');
    setTotalAmountInput('');
    setCostPrice('');
    setTotalCostInput('');
    setPaymentMethod('cash');
    setPaymentStatus('paid');
    setPartialAmount('');
    setNotes('');
    setInternalNotes('');
    setExternalSupplier('');
    setExternalCost('');
    setExternalPaymentMethod('cash');
    setAutoRecordExpense(true);
    setPrintWidthCm('');
    setPrintHeightCm('');
    setPrintMeters('');
    setPrintCostInput('');
    setDtfLogoCount('1');
    setUvWhiteCov(false);
    setUvVarnishCov(false);
    setExchangeRate(String(globalExchangeRate));
    setSaleDate(new Date().toISOString().split('T')[0]);
    setIsModalOpen(true);
  };

  const handleEditSale = (sale: Invoice) => {
    setEditingSale(sale);
    setSaleType(sale.saleType || (sale.productionSource === 'external' ? 'external' : 'service'));
    setProductionSource(sale.productionSource || 'uv');
    setCurrency(sale.currency || 'USD');
    setExchangeRate(sale.exchangeRate ? String(sale.exchangeRate) : String(globalExchangeRate));
    setCustomerName(sale.customerName || '');
    setSaleDate(sale.date || new Date().toISOString().split('T')[0]);
    setPrintWidthCm(sale.printWidthCm ? String(sale.printWidthCm) : '');
    setPrintHeightCm(sale.printHeightCm ? String(sale.printHeightCm) : '');
    setPrintMeters(sale.printMeters ? String(sale.printMeters) : '');
    setPrintCostInput(sale.printCost ? String(sale.printCost) : '');
    setDtfLogoCount('1');
    setUvWhiteCov(false);
    setUvVarnishCov(false);

    const firstItem = sale.items && sale.items[0];
    setItemDescription(firstItem ? firstItem.description : '');
    setQuantity(firstItem ? String(firstItem.quantity) : '1');
    setUnitPrice(firstItem ? String(firstItem.unitPrice) : '');
    setSelectedProductId(firstItem?.productId || '');
    setProductSearch('');
    setIsProductDropdownOpen(false);
    setTotalAmountInput(String(sale.totalAmount || ''));

    const savedCost = sale.costPrice !== undefined ? sale.costPrice : firstItem?.costPrice;
    const savedTotalCost = sale.totalCost !== undefined ? sale.totalCost : (savedCost !== undefined ? savedCost * (firstItem?.quantity || 1) : undefined);
    setCostPrice(savedCost !== undefined ? String(savedCost) : '');
    setTotalCostInput(savedTotalCost !== undefined ? String(savedTotalCost) : '');

    setPaymentMethod(sale.paymentMethod || 'cash');
    setPaymentStatus(sale.status === 'cancelled' ? 'unpaid' : (sale.status || 'paid'));
    setPartialAmount(sale.status === 'partial' ? String(sale.paidAmount) : '');

    setNotes(sale.notes || '');
    setInternalNotes(sale.internalNotes || '');

    setExternalSupplier(sale.externalSupplierName || '');
    setExternalCost(sale.externalCost ? String(sale.externalCost) : '');
    setExternalPaymentMethod(sale.externalPaymentMethod || 'cash');
    setAutoRecordExpense(false);

    setIsModalOpen(true);
  };

  React.useEffect(() => {
    if (initialSource) {
      setProductionSource(initialSource);
      if (initialSource === 'external') {
        setSaleType('external');
      }
    }
  }, [initialSource]);

  React.useEffect(() => {
    if (modalTrigger && modalTrigger > 0) {
      openNewSaleModal(initialSource === 'external' ? 'external' : 'service', initialSource || 'uv');
    }
  }, [modalTrigger]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [productSearch, setProductSearch] = useState<string>('');
  const [isProductDropdownOpen, setIsProductDropdownOpen] = useState<boolean>(false);
  const [currency, setCurrency] = useState<Currency>('USD');
  const [customerName, setCustomerName] = useState('');
  const [itemDescription, setItemDescription] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unitPrice, setUnitPrice] = useState('');
  const [totalAmountInput, setTotalAmountInput] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [totalCostInput, setTotalCostInput] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'sham_cash' | 'cash' | 'bank' | 'credit'>('sham_cash');
  const [paymentStatus, setPaymentStatus] = useState<'paid' | 'unpaid' | 'partial'>('paid');
  const [partialAmount, setPartialAmount] = useState('');
  const [saleDate, setSaleDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [internalNotes, setInternalNotes] = useState('');
  const [exchangeRate, setExchangeRate] = useState<string>(() => String(globalExchangeRate));
  const [printWidthCm, setPrintWidthCm] = useState<string>('');
  const [printHeightCm, setPrintHeightCm] = useState<string>('');
  const [printMeters, setPrintMeters] = useState<string>('');
  const [printCostInput, setPrintCostInput] = useState<string>('');
  const [dtfLogoCount, setDtfLogoCount] = useState<string>('1');
  const [uvWhiteCov, setUvWhiteCov] = useState<boolean>(false);
  const [uvVarnishCov, setUvVarnishCov] = useState<boolean>(false);

  const currSym = currency === 'SYP' ? 'ل.س' : '$';
  const currentRateNum = editingSale ? (parseFloat(exchangeRate) || globalExchangeRate) : globalExchangeRate;

  const handleCurrencySwitch = (nextCurrency: Currency) => {
    if (nextCurrency === currency) return;
    const rate = currentRateNum > 0 ? currentRateNum : globalExchangeRate;
    const convertVal = (raw: string, exactProdVal?: number): string => {
      if (selectedProduct && nextCurrency === (selectedProduct.currency || 'USD') && exactProdVal !== undefined) {
        return formatNumberClean(exactProdVal);
      }
      const n = parseFloat(raw);
      if (isNaN(n) || n === 0) return raw;
      const converted = nextCurrency === 'SYP' ? n * rate : n / rate;
      return formatNumberClean(converted);
    };
    const qtyNum = parseFloat(quantity) || 1;
    setUnitPrice(prev => convertVal(prev, selectedProduct?.sellingPrice));
    setTotalAmountInput(prev => convertVal(prev, selectedProduct ? selectedProduct.sellingPrice * qtyNum : undefined));
    setCostPrice(prev => convertVal(prev, selectedProduct?.costPrice));
    setTotalCostInput(prev => convertVal(prev, selectedProduct ? selectedProduct.costPrice * qtyNum : undefined));
    if (partialAmount) {
      setPartialAmount(prev => convertVal(prev));
    }
    if (printCostInput) {
      setPrintCostInput(prev => convertVal(prev));
    }
    setCurrency(nextCurrency);
  };

  const applyPrintCost = (costInCurrentCurrency: number) => {
    const cleanPrint = costInCurrentCurrency > 0 ? Math.round(costInCurrentCurrency * 100) / 100 : 0;
    setPrintCostInput(cleanPrint > 0 ? String(cleanPrint) : '');
    const qtyNum = parseFloat(quantity) || 1;
    const unitCostNum = parseFloat(costPrice) || 0;
    const combined = Math.round(((unitCostNum * qtyNum) + cleanPrint) * 100) / 100;
    setTotalCostInput(combined > 0 ? String(combined) : '');
  };

  const computeAndApplyDtfCost = (metersVal: number) => {
    const usd = calcDtfDirectCostUSD(metersVal, currentRateNum);
    const inCurr = currency === 'SYP' ? usd * currentRateNum : usd;
    applyPrintCost(inCurr);
  };

  const computeAndApplyUvCost = (wCm: number, hCm: number, white: boolean, varnish: boolean) => {
    const qtyNum = parseFloat(quantity) || 1;
    const usd = calcUvDirectCostUSD(wCm, hCm, qtyNum, currentRateNum, 70, white ? 80 : 0, varnish ? 50 : 0);
    const inCurr = currency === 'SYP' ? usd * currentRateNum : usd;
    applyPrintCost(inCurr);
  };
  const currentTotalNum = parseFloat(totalAmountInput) || ((parseFloat(quantity) || 1) * (parseFloat(unitPrice) || 0));
  const currentUnitCostNum = parseFloat(costPrice) || 0;
  const currentTotalCostNum = parseFloat(totalCostInput) || ((parseFloat(quantity) || 1) * currentUnitCostNum);
  const currentProfitNum = currentTotalNum - currentTotalCostNum;
  const currentProfitMargin = currentTotalNum > 0 ? (currentProfitNum / currentTotalNum) * 100 : 0;

  const selectedProduct = products.find(p => p.id === selectedProductId);

  const filteredSaleProducts = products.filter(p => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      p.name.toLowerCase().includes(q) ||
      (p.code && p.code.toLowerCase().includes(q)) ||
      (p.category && p.category.toLowerCase().includes(q)) ||
      (p.notes && p.notes.toLowerCase().includes(q))
    );
  });

  const handleProductSelect = (id: string) => {
    setSelectedProductId(id);
    if (!id) {
      setCostPrice('');
      setTotalCostInput('');
      return;
    }
    const p = products.find(prod => prod.id === id);
    if (p) {
      setItemDescription(p.name);
      setCurrency(p.currency);
      setUnitPrice(String(p.sellingPrice));
      const q = parseFloat(quantity) || 1;
      setTotalAmountInput(formatNumberClean(p.sellingPrice * q));
      if (p.costPrice !== undefined) {
        setCostPrice(String(p.costPrice));
        setTotalCostInput(formatNumberClean(p.costPrice * q));
      } else {
        setCostPrice('');
        setTotalCostInput('');
      }
    }
  };

  // Smart Bidirectional Calculation:
  // When quantity changes: update total if unitPrice exists, or update unitPrice if total exists
  // When unitPrice changes: update total
  // When total changes: update unitPrice
  // When costPrice changes: update totalCost
  // When totalCost changes: update costPrice
  const formatNumberClean = (num: number): string => {
    if (isNaN(num) || !isFinite(num)) return '';
    const rounded = Math.round(num * 10000) / 10000;
    return String(rounded);
  };

  const handleQuantityChange = (val: string) => {
    setQuantity(val);
    const q = parseFloat(val);
    const p = parseFloat(unitPrice);
    const t = parseFloat(totalAmountInput);
    if (q > 0) {
      if (unitPrice !== '' && !isNaN(p) && p > 0) {
        setTotalAmountInput(formatNumberClean(q * p));
      } else if (totalAmountInput !== '' && !isNaN(t) && t > 0) {
        setUnitPrice(formatNumberClean(t / q));
      }

      const cp = parseFloat(costPrice);
      if (costPrice !== '' && !isNaN(cp) && cp >= 0) {
        setTotalCostInput(formatNumberClean(q * cp));
      }
    }
  };

  const handleUnitPriceChange = (val: string) => {
    setUnitPrice(val);
    const p = parseFloat(val);
    const q = parseFloat(quantity) || 1;
    if (val !== '' && !isNaN(p) && p >= 0 && q > 0) {
      setTotalAmountInput(formatNumberClean(q * p));
    } else if (val === '') {
      setTotalAmountInput('');
    }
  };

  const handleTotalAmountChange = (val: string) => {
    setTotalAmountInput(val);
    const t = parseFloat(val);
    const q = parseFloat(quantity) || 1;
    if (val !== '' && !isNaN(t) && t >= 0 && q > 0) {
      setUnitPrice(formatNumberClean(t / q));
    } else if (val === '') {
      setUnitPrice('');
    }
  };

  const handleCostPriceChange = (val: string) => {
    setCostPrice(val);
    const cp = parseFloat(val);
    const q = parseFloat(quantity) || 1;
    if (val !== '' && !isNaN(cp) && cp >= 0 && q > 0) {
      setTotalCostInput(formatNumberClean(q * cp));
    } else if (val === '') {
      setTotalCostInput('');
    }
  };

  const handleTotalCostChange = (val: string) => {
    setTotalCostInput(val);
    const tc = parseFloat(val);
    const q = parseFloat(quantity) || 1;
    if (val !== '' && !isNaN(tc) && tc >= 0 && q > 0) {
      setCostPrice(formatNumberClean(tc / q));
    } else if (val === '') {
      setCostPrice('');
    }
  };

  // Preset services & products for fast 1-click selection
  const servicePresets = [
    'طباعة ألبسة DTF (بالمتر الجر)',
    'طباعة UV مسطحة أكريليك وخشب',
    'طباعة كتب ومجلات',
    'طباعة بروشورات وفلايرات',
    'كروت عمل شخصية (Business Cards)',
    'تصميم هوية بصرية وشعار',
    'طباعة لافتة رول اب (Rollup)',
    'طباعة ستيكرات وليبل وتغليف',
    'خدمات تصوير وتوثيق'
  ];

  const productPresets = [
    'بودرة ألبسة DTF ناعمة',
    'درع تكريمي فاخر ZX-02',
    'درع كرستال شفاف SJ-40L',
    'سارية علم فضي 3م',
    'قماش أعلام مقام فاخر',
    'قاعدة علم مكتب بورسلان'
  ];

  const externalPresets = [
    'طباعة فلكس وبنر خارجي مع حلقات وتثبيت',
    'طباعة أوفست مجلات وبروشورات كميات',
    'كروت شخصية فاخرة وسلفان سبوت UV',
    'أكياس كرتون وبوكسات هدايا وتغليف مطبوع',
    'تصنيع حروف نافرة مضيئة زنكور وأكريليك',
    'لوحات إعلانية طرقية فلكس بوكس مع إضاءة',
    'أعلام قماش كبيرة مع ساريات وقواعد رخام',
    'طباعة أوفست فواتير وسندات مكربنة'
  ];

  const customers = contacts.filter(c => c.type === 'customer' || c.type === 'both');
  const vendors = contacts.filter(c => c.type === 'vendor' || c.type === 'both');

  const handleSubmit = (e: React.FormEvent, printImmediately = false) => {
    e.preventDefault();
    const custTrimmed = customerName.trim();
    const itemTrimmed = itemDescription.trim();
    const qtyNum = parseFloat(quantity) || 1;
    let priceNum = parseFloat(unitPrice) || 0;
    let totalNum = parseFloat(totalAmountInput) || 0;
    const extCostNum = parseFloat(externalCost) || 0;
    const isExternal = saleType === 'external' || productionSource === 'external';

    if (totalNum <= 0 && priceNum > 0) {
      totalNum = qtyNum * priceNum;
    } else if (priceNum <= 0 && totalNum > 0) {
      priceNum = totalNum / qtyNum;
    }

    if (!custTrimmed) {
      alert('يرجى تحديد أو كتابة اسم العميل');
      return;
    }
    if (!itemTrimmed) {
      alert('يرجى كتابة أو اختيار بيان الخدمة أو المنتج المباع');
      return;
    }
    if (totalNum <= 0) {
      alert('يرجى إدخال السعر الفردي أو المبلغ الإجمالي بشكل صحيح أكبر من الصفر');
      return;
    }

    if (isExternal && !externalSupplier.trim()) {
      alert('يرجى تحديد أو كتابة اسم الورشة أو المطبعة الخارجية المنفذة');
      return;
    }

    // Check stock warning if selling a product
    if (saleType === 'product' && selectedProductId) {
      const prod = products.find(p => p.id === selectedProductId);
      if (prod && qtyNum > prod.quantity) {
        if (!confirm(`تنبيه: الكمية المطلوبة (${qtyNum}) أكبر من المتوفر حالياً بالمخزن (${prod.quantity} ${prod.unit || 'قطعة'}). هل ترغب في متابعة البيع وتخفيض الرصيد؟`)) {
          return;
        }
      }
    }

    // Auto-save customer if new
    const existingCust = contacts.find(c => c.name.trim().toLowerCase() === custTrimmed.toLowerCase());
    const finalCustomerId = existingCust?.id || `cnt_${Date.now()}`;

    if (!existingCust) {
      addContact({
        name: custTrimmed,
        type: 'customer',
        phone: 'غير مسجل',
        balance: 0,
        currency,
        currencySymbol: currSym
      });
    }

    const totalAmount = totalNum;
    let paidAmount = 0;
    let finalStatus: 'paid' | 'partial' | 'unpaid' = 'paid';

    if (paymentMethod === 'credit') {
      finalStatus = 'unpaid';
      paidAmount = 0;
    } else if (paymentStatus === 'paid') {
      finalStatus = 'paid';
      paidAmount = totalAmount;
    } else if (paymentStatus === 'unpaid') {
      finalStatus = 'unpaid';
      paidAmount = 0;
    } else {
      finalStatus = 'partial';
      paidAmount = parseFloat(partialAmount) || 0;
    }

    const costPriceNum = parseFloat(costPrice) || 0;
    const printCostNum = parseFloat(printCostInput) || 0;
    const totalCostNum = parseFloat(totalCostInput) || ((qtyNum * costPriceNum) + printCostNum);
    const totalProfitNum = totalAmount - totalCostNum;
    const productPayer = selectedProduct?.paidBy || editingSale?.productPayer;
    const pWidthNum = parseFloat(printWidthCm) || undefined;
    const pHeightNum = parseFloat(printHeightCm) || undefined;
    const pMetersNum = parseFloat(printMeters) || undefined;

    const invoiceNumber = editingSale ? editingSale.invoiceNumber : `INV-${Date.now().toString().slice(-6)}`;
    const finalRate = editingSale ? (parseFloat(exchangeRate) || globalExchangeRate) : globalExchangeRate;
    const finalEquivalent = currency === 'USD'
      ? totalAmount * finalRate
      : finalRate > 0 ? totalAmount / finalRate : 0;

    const newSaleData: Omit<Invoice, 'id' | 'createdAt'> = {
      invoiceNumber,
      customerId: finalCustomerId,
      customerName: custTrimmed,
      date: saleDate,
      dueDate: saleDate,
      items: [
        {
          id: editingSale && editingSale.items && editingSale.items[0]?.id ? editingSale.items[0].id : `item_${Date.now()}`,
          productId: saleType === 'product' && selectedProductId ? selectedProductId : undefined,
          description: itemTrimmed,
          quantity: qtyNum,
          unitPrice: priceNum,
          costPrice: costPriceNum > 0 ? costPriceNum : undefined,
          taxRate: 0,
          total: totalAmount,
          productionSource: isExternal ? 'external' : productionSource
        }
      ],
      subtotal: totalAmount,
      taxAmount: 0,
      totalAmount,
      currency,
      currencySymbol: currSym,
      exchangeRate: finalRate,
      equivalentAmount: Math.round(finalEquivalent * 100) / 100,
      saleType,
      productionSource: isExternal ? 'external' : productionSource,
      paymentMethod,
      status: finalStatus,
      paidAmount,
      notes: notes.trim(),
      internalNotes: internalNotes.trim(),
      costPrice: costPriceNum > 0 ? costPriceNum : undefined,
      totalCost: totalCostNum > 0 ? totalCostNum : undefined,
      totalProfit: (costPriceNum > 0 || totalCostNum > 0) ? totalProfitNum : undefined,
      productPayer: productPayer,
      externalSupplierName: isExternal ? externalSupplier.trim() : undefined,
      externalCost: isExternal && extCostNum > 0 ? extCostNum : undefined,
      externalPaymentMethod: isExternal ? externalPaymentMethod : undefined,
      externalStatus: isExternal ? (externalPaymentMethod === 'credit' ? 'unpaid' : 'paid') : undefined,
      printWidthCm: pWidthNum,
      printHeightCm: pHeightNum,
      printMeters: pMetersNum,
      printCost: printCostNum > 0 ? printCostNum : undefined
    };

    if (editingSale) {
      const updatedSale: Invoice = {
        ...editingSale,
        ...newSaleData,
        id: editingSale.id,
        invoiceNumber: editingSale.invoiceNumber,
        createdAt: editingSale.createdAt
      };
      updateInvoice(updatedSale);

      if (printImmediately) {
        setPrintingInvoice(updatedSale);
      }
    } else {
      addInvoice(newSaleData);

      // Auto-record expense bill for the external workshop if enabled
      if (isExternal && autoRecordExpense && extCostNum > 0 && externalSupplier.trim()) {
        const extVendTrimmed = externalSupplier.trim();
        let vendorContact = contacts.find(c => c.name.trim().toLowerCase() === extVendTrimmed.toLowerCase());
        if (!vendorContact) {
          addContact({
            name: extVendTrimmed,
            type: 'vendor',
            phone: 'غير مسجل',
            balance: 0,
            currency,
            currencySymbol: currSym
          });
        }

        const outsourceAcc = accounts.find(a => a.id === 'acc_5150' || a.name.includes('خارجية')) || accounts.find(a => a.category === 'expense');
        const accId = outsourceAcc ? outsourceAcc.id : 'acc_5150';
        const billNumber = `EXP-OUT-${Date.now().toString().slice(-6)}`;

        addExpense({
          billNumber,
          vendorId: vendorContact?.id,
          vendorName: extVendTrimmed,
          accountId: accId,
          date: saleDate,
          amount: extCostNum,
          taxAmount: 0,
          currency,
          currencySymbol: currSym,
          exchangeRate: finalRate,
          equivalentAmount: currency === 'USD' ? extCostNum * finalRate : finalRate > 0 ? extCostNum / finalRate : 0,
          paymentMethod: externalPaymentMethod,
          paidBy: 'abc',
          status: externalPaymentMethod === 'credit' ? 'unpaid' : 'paid',
          notes: `تكلفة تنفيذ خارجي للفاتورة ${invoiceNumber} (${itemTrimmed}) لدى ${extVendTrimmed}`
        });
      }

      if (printImmediately) {
        setPrintingInvoice({
          ...newSaleData,
          id: `inv_${Date.now()}`,
          createdAt: new Date().toISOString()
        });
      }
    }

    // Reset Form
    setEditingSale(null);
    setCustomerName('');
    setItemDescription('');
    setSelectedProductId('');
    setProductionSource('uv');
    setQuantity('1');
    setUnitPrice('');
    setTotalAmountInput('');
    setCostPrice('');
    setTotalCostInput('');
    setPartialAmount('');
    setNotes('');
    setInternalNotes('');
    setExternalSupplier('');
    setExternalCost('');
    setExternalPaymentMethod('cash');
    setAutoRecordExpense(true);
    setIsModalOpen(false);
  };

  // Filter Sales list
  const filteredSales = invoices.filter(inv => {
    const matchesSearch = inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          inv.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                          inv.items.some(it => it.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
                          (inv.notes && inv.notes.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesCurrency = filterCurrency === 'all' || (inv.currency || 'USD') === filterCurrency;
    const matchesType = filterType === 'all' || 
      (filterType === 'external' ? (inv.saleType === 'external' || inv.productionSource === 'external') : (inv.saleType || 'service') === filterType);
    const matchesSource = filterSource === 'all' || (inv.productionSource || 'general') === filterSource;
    const matchesStatus = filterStatus === 'all' || 
                          (filterStatus === 'paid' && inv.status === 'paid') ||
                          (filterStatus === 'unpaid' && inv.status !== 'paid');
    const matchesDate = (!filterStartDate || inv.date >= filterStartDate) && (!filterEndDate || inv.date <= filterEndDate);

    return matchesSearch && matchesCurrency && matchesType && matchesSource && matchesStatus && matchesDate;
  });

  // KPI Calculations
  const salesUSD = invoices.filter(i => (i.currency || 'USD') === 'USD');
  const salesSYP = invoices.filter(i => (i.currency || 'USD') === 'SYP');

  const totalUSD = salesUSD.reduce((s, i) => s + i.totalAmount, 0);
  const paidUSD = salesUSD.reduce((s, i) => s + i.paidAmount, 0);
  const unpaidUSD = totalUSD - paidUSD;

  const totalSYP = salesSYP.reduce((s, i) => s + i.totalAmount, 0);
  const paidSYP = salesSYP.reduce((s, i) => s + i.paidAmount, 0);
  const unpaidSYP = totalSYP - paidSYP;

  // Realized profit & capital cost from sales
  const totalCostUSD = salesUSD.reduce((s, i) => s + (i.totalCost || i.externalCost || 0), 0);
  const totalProfitUSD = salesUSD.reduce((s, i) => {
    if (i.totalProfit !== undefined) return s + i.totalProfit;
    if (i.externalCost) return s + (i.totalAmount - i.externalCost);
    return s;
  }, 0);

  return (
    <div>
      {/* Top Header */}
      <div className="top-header">
        <div className="page-title">
          <h2>سجل المبيعات والخدمات (Sales & Services)</h2>
          <p>تسجيل مبيعات الخدمات والمنتجات اليومية بسهولة وسرعة مع إدارة التحصيل الفوري والآجل</p>
        </div>
        <div className="header-actions" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            className="btn btn-outline"
            onClick={() => setIsPersonalUseOpen(true)}
            style={{ padding: '0.65rem 1.05rem', fontSize: '0.88rem', fontWeight: 800, borderColor: '#8b5cf6', color: '#6d28d9', backgroundColor: '#faf5ff' }}
          >
            <span>👤</span> سحب / طباعة شخصية لشريك
          </button>
          <button 
            className="btn" 
            onClick={() => openNewSaleModal('external', 'external')}
            style={{ 
              padding: '0.65rem 1.15rem', 
              fontSize: '0.9rem', 
              fontWeight: 800, 
              backgroundColor: '#ea580c', 
              color: '#ffffff', 
              borderColor: '#ea580c',
              boxShadow: '0 2px 4px rgba(234,88,12,0.2)'
            }}
          >
            <span>🌐</span> تسجيل تنفيذ خارجي
          </button>
          <button 
            className="btn btn-primary" 
            onClick={() => openNewSaleModal('product', 'general')}
            style={{ padding: '0.65rem 1.15rem', fontSize: '0.9rem', fontWeight: 800, backgroundColor: '#059669', borderColor: '#059669' }}
          >
            <span>📦</span> بيع بضاعة من المخزن
          </button>
          <button
            className="btn btn-primary"
            onClick={() => openNewSaleModal('product', 'dtf')}
            style={{ padding: '0.65rem 1.15rem', fontSize: '0.9rem', fontWeight: 800, backgroundColor: '#0d9488', borderColor: '#0d9488' }}
          >
            <span>🖨️</span> بيع بضاعة من المخزن + طباعة
          </button>
          <button 
            className="btn btn-outline" 
            onClick={() => openNewSaleModal('service', 'uv')}
            style={{ padding: '0.65rem 1.15rem', fontSize: '0.9rem', fontWeight: 800 }}
          >
            <span>🛠️</span> بيع خدمة أو طباعة
          </button>
        </div>
      </div>

      {/* Main KPI Stats Row */}
      <div className="stats-grid" style={{ marginBottom: '1rem', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
        <div className="stat-card" style={{ borderRight: '4px solid #2563eb' }}>
          <div className="stat-header">
            <span className="stat-title">إجمالي المبيعات بالدولار</span>
            <span className="badge badge-blue">💵 USD ($)</span>
          </div>
          <div className="stat-value" style={{ color: '#2563eb' }}>
            $ {totalUSD.toLocaleString()}
          </div>
          <div className="stat-footer" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--success-color)' }}>المحصل: $ {paidUSD.toLocaleString()}</span>
            {unpaidUSD > 0 && <span style={{ color: 'var(--danger-color)' }}>آجل: $ {unpaidUSD.toLocaleString()}</span>}
          </div>
        </div>

        <div className="stat-card" style={{ borderRight: '4px solid #16a34a' }}>
          <div className="stat-header">
            <span className="stat-title">إجمالي المبيعات بالليرة السورية</span>
            <span className="badge badge-green">🇸🇾 SYP (ل.س)</span>
          </div>
          <div className="stat-value" style={{ color: '#16a34a' }}>
            {totalSYP.toLocaleString()} <span style={{ fontSize: '1rem' }}>ل.س</span>
          </div>
          <div className="stat-footer" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'var(--success-color)' }}>المحصل: {paidSYP.toLocaleString()} ل.س</span>
            {unpaidSYP > 0 && <span style={{ color: 'var(--danger-color)' }}>آجل: {unpaidSYP.toLocaleString()} ل.س</span>}
          </div>
        </div>

        <div className="stat-card" style={{ borderRight: '4px solid #64748b' }}>
          <div className="stat-header">
            <span className="stat-title">عدد العمليات المسجلة</span>
            <span className="badge badge-gray">{invoices.length} عملية</span>
          </div>
          <div className="stat-value" style={{ color: 'var(--text-dark)' }}>
            {invoices.length} <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>مبيعات</span>
          </div>
          <div className="stat-footer">
            <span>تشمل مبيعات الخدمات والمنتجات للعملاء</span>
          </div>
        </div>

        <div className="stat-card" style={{ borderRight: '4px solid #f59e0b' }}>
          <div className="stat-header">
            <span className="stat-title">صافي أرباح المبيعات المحققة</span>
            <span className="badge badge-orange">📈 أرباح المبيعات</span>
          </div>
          <div className="stat-value" style={{ color: '#d97706' }}>
            $ {totalProfitUSD.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
          </div>
          <div className="stat-footer" style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: '#92400e' }}>رأس المال المسترد: $ {totalCostUSD.toLocaleString()}</span>
            {totalUSD > 0 && <span style={{ color: 'var(--text-muted)' }}>هامش: {Math.round((totalProfitUSD / totalUSD) * 100)}%</span>}
          </div>
        </div>
      </div>

      {/* Production Source Revenue & Profit Breakdown Cards (All Machines / Sources) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.75rem', marginBottom: '1.5rem' }}>
        {PRODUCTION_SOURCES.map(src => {
          const list = invoices.filter(i => (i.productionSource || 'general') === src.id);
          const usdList = list.filter(i => (i.currency || 'USD') === 'USD');
          const sypList = list.filter(i => (i.currency || 'USD') === 'SYP');
          const revUSD = usdList.reduce((s, i) => s + i.totalAmount, 0);
          const revSYP = sypList.reduce((s, i) => s + i.totalAmount, 0);
          const profUSD = usdList.reduce((s, i) => s + (i.totalProfit !== undefined ? i.totalProfit : (i.totalAmount - getInvoiceCostInCurrency(i))), 0);
          const profSYP = sypList.reduce((s, i) => s + (i.totalProfit !== undefined ? i.totalProfit : (i.totalAmount - getInvoiceCostInCurrency(i))), 0);
          const isSelected = filterSource === src.id;
          return (
            <div
              key={src.id}
              onClick={() => setFilterSource(isSelected ? 'all' : src.id)}
              style={{
                padding: '0.75rem 1rem',
                backgroundColor: isSelected ? '#eff6ff' : src.badgeBg,
                border: `2px solid ${isSelected ? src.badgeColor : src.badgeBorder}`,
                borderRadius: '10px',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: isSelected ? '0 3px 8px rgba(0,0,0,0.12)' : 'none'
              }}
              title={`انقر لتصفية مبيعات ${src.label}`}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                <span style={{ fontWeight: 800, color: src.badgeColor, fontSize: '0.88rem' }}>{src.icon} {src.label}</span>
                <span className="badge" style={{ backgroundColor: '#ffffff', color: src.badgeColor, fontSize: '0.72rem', fontWeight: 800, border: `1px solid ${src.badgeBorder}` }}>
                  {list.length} مرة
                </span>
              </div>
              <div style={{ fontSize: '1rem', fontWeight: 900, color: '#0f172a' }}>
                $ {Math.round(revUSD * 100) / 100}
                {revSYP > 0 && <span style={{ fontSize: '0.78rem', fontWeight: 700, color: src.badgeColor }}> + {Math.round(revSYP).toLocaleString()} ل.س</span>}
              </div>
              <div style={{ fontSize: '0.74rem', marginTop: '0.25rem', display: 'flex', justifyContent: 'space-between', color: '#15803d', fontWeight: 800 }}>
                <span>
                  الربح: $ {Math.round(profUSD * 100) / 100}
                  {profSYP !== 0 ? ` + ${Math.round(profSYP).toLocaleString()} ل.س` : ''}
                </span>
                {isSelected && <span>محدد ✓</span>}
              </div>
            </div>
          );
        })}
      </div>

      {/* Filter and Search Panel */}
      <div className="table-card" style={{ padding: '1rem 1.5rem', marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          
          {/* Filters Group */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            {/* Currency Filter */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>العملة:</span>
              <div style={{ display: 'flex', gap: '0.25rem' }}>
                <button 
                  className={`btn btn-sm ${filterCurrency === 'all' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                  onClick={() => setFilterCurrency('all')}
                >
                  الكل
                </button>
                <button 
                  className={`btn btn-sm ${filterCurrency === 'USD' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                  onClick={() => setFilterCurrency('USD')}
                >
                  💵 دولار
                </button>
                <button 
                  className={`btn btn-sm ${filterCurrency === 'SYP' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                  onClick={() => setFilterCurrency('SYP')}
                >
                  🇸🇾 سوري
                </button>
              </div>
            </div>

            {/* Type Filter */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>النوع:</span>
              <div style={{ display: 'flex', gap: '0.25rem' }}>
                <button 
                  className={`btn btn-sm ${filterType === 'all' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                  onClick={() => setFilterType('all')}
                >
                  الكل
                </button>
                <button 
                  className={`btn btn-sm ${filterType === 'service' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                  onClick={() => setFilterType('service')}
                >
                  🛠️ خدمات
                </button>
                <button 
                  className={`btn btn-sm ${filterType === 'external' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ 
                    padding: '0.25rem 0.6rem', 
                    fontSize: '0.75rem',
                    ...(filterType === 'external' ? { backgroundColor: '#ea580c', borderColor: '#ea580c' } : {})
                  }}
                  onClick={() => setFilterType('external')}
                >
                  🌐 تنفيذ خارجي
                </button>
                <button 
                  className={`btn btn-sm ${filterType === 'product' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                  onClick={() => setFilterType('product')}
                >
                  📦 بضائع ومنتجات
                </button>
              </div>
            </div>

            {/* Production Source Filter */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>المصدر:</span>
              <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                <button 
                  className={`btn btn-sm ${filterSource === 'all' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ padding: '0.25rem 0.55rem', fontSize: '0.75rem' }}
                  onClick={() => setFilterSource('all')}
                >
                  الكل
                </button>
                <button 
                  className={`btn btn-sm ${filterSource === 'uv' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ 
                    padding: '0.25rem 0.55rem', 
                    fontSize: '0.75rem',
                    ...(filterSource === 'uv' ? { backgroundColor: '#7c3aed', borderColor: '#7c3aed' } : {})
                  }}
                  onClick={() => setFilterSource('uv')}
                >
                  🖨️ UV
                </button>
                <button 
                  className={`btn btn-sm ${filterSource === 'dtf' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ 
                    padding: '0.25rem 0.55rem', 
                    fontSize: '0.75rem',
                    ...(filterSource === 'dtf' ? { backgroundColor: '#059669', borderColor: '#059669' } : {})
                  }}
                  onClick={() => setFilterSource('dtf')}
                >
                  👕 DTF
                </button>
                <button 
                  className={`btn btn-sm ${filterSource === 'press' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ 
                    padding: '0.25rem 0.55rem', 
                    fontSize: '0.75rem',
                    ...(filterSource === 'press' ? { backgroundColor: '#dc2626', borderColor: '#dc2626' } : {})
                  }}
                  onClick={() => setFilterSource('press')}
                >
                  ♨️ مكبس
                </button>
                <button 
                  className={`btn btn-sm ${filterSource === 'laser' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ 
                    padding: '0.25rem 0.55rem', 
                    fontSize: '0.75rem',
                    ...(filterSource === 'laser' ? { backgroundColor: '#b45309', borderColor: '#b45309' } : {})
                  }}
                  onClick={() => setFilterSource('laser')}
                >
                  ⚡ ليزر
                </button>
                <button 
                  className={`btn btn-sm ${filterSource === 'regular_print' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ 
                    padding: '0.25rem 0.55rem', 
                    fontSize: '0.75rem',
                    ...(filterSource === 'regular_print' ? { backgroundColor: '#0369a1', borderColor: '#0369a1' } : {})
                  }}
                  onClick={() => setFilterSource('regular_print')}
                >
                  📄 عادية
                </button>
                <button 
                  className={`btn btn-sm ${filterSource === 'external' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ 
                    padding: '0.25rem 0.55rem', 
                    fontSize: '0.75rem',
                    ...(filterSource === 'external' ? { backgroundColor: '#c2410c', borderColor: '#c2410c' } : {})
                  }}
                  onClick={() => setFilterSource('external')}
                >
                  🌐 خارجي
                </button>
                <button 
                  className={`btn btn-sm ${filterSource === 'general' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ 
                    padding: '0.25rem 0.55rem', 
                    fontSize: '0.75rem',
                    ...(filterSource === 'general' ? { backgroundColor: '#475569', borderColor: '#475569' } : {})
                  }}
                  onClick={() => setFilterSource('general')}
                >
                  📦 عامة
                </button>
              </div>
            </div>

            {/* Status Filter */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>السداد:</span>
              <div style={{ display: 'flex', gap: '0.25rem' }}>
                <button 
                  className={`btn btn-sm ${filterStatus === 'all' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                  onClick={() => setFilterStatus('all')}
                >
                  الكل
                </button>
                <button 
                  className={`btn btn-sm ${filterStatus === 'paid' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                  onClick={() => setFilterStatus('paid')}
                >
                  مسدد ✓
                </button>
                <button 
                  className={`btn btn-sm ${filterStatus === 'unpaid' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
                  onClick={() => setFilterStatus('unpaid')}
                >
                  آجل (ديون)
                </button>
              </div>
            </div>

            {/* Date Range */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>من:</span>
              <input 
                type="date" 
                className="form-input" 
                style={{ width: '130px', padding: '0.25rem 0.4rem', fontSize: '0.8rem' }}
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
              />
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-muted)' }}>إلى:</span>
              <input 
                type="date" 
                className="form-input" 
                style={{ width: '130px', padding: '0.25rem 0.4rem', fontSize: '0.8rem' }}
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
              />
              {(filterStartDate || filterEndDate || filterCurrency !== 'all' || filterType !== 'all' || filterSource !== 'all' || filterStatus !== 'all') && (
                <button 
                  className="btn btn-sm btn-outline" 
                  style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}
                  onClick={() => {
                    setFilterStartDate('');
                    setFilterEndDate('');
                    setFilterCurrency('all');
                    setFilterType('all');
                    setFilterSource('all');
                    setFilterStatus('all');
                  }}
                >
                  ✕ مسح الفلتر
                </button>
              )}
            </div>
          </div>

          {/* Search Box */}
          <div style={{ width: '260px' }}>
            <input 
              type="text" 
              className="form-input" 
              placeholder="بحث بالعميل، الخدمة، المنتج..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Sales Records Table */}
      <div className="table-card">
        <div className="table-header">
          <h3>سجل المبيعات والخدمات ({filteredSales.length})</h3>
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            يتم تحديث الأرصدة والحسابات المحاسبية تلقائياً مع كل عملية بيع
          </span>
        </div>
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th style={{ width: '120px' }}>رقم العملية</th>
                <th style={{ width: '95px' }}>التاريخ</th>
                <th style={{ width: '120px', textAlign: 'center' }}>بند التنفيذ</th>
                <th style={{ width: '85px', textAlign: 'center' }}>النوع</th>
                <th>الخدمة / المنتج المباع</th>
                <th>العميل</th>
                <th>طريقة الدفع</th>
                <th style={{ textAlign: 'center', width: '90px' }}>العملة</th>
                <th style={{ textAlign: 'left', width: '125px' }}>المبلغ الإجمالي</th>
                <th style={{ textAlign: 'center', width: '105px' }}>حالة السداد</th>
                <th style={{ textAlign: 'center', width: '190px' }}>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                    لا توجد عمليات مبيعات مطابقة لمعايير البحث. انقر على "+ تسجيل بيع خدمة أو منتج جديد" لإضافة مبيعات جديدة.
                  </td>
                </tr>
              ) : (
                filteredSales.map(sale => {
                  const saleSym = sale.currencySymbol || (sale.currency === 'SYP' ? 'ل.س' : '$');
                  const isSyp = sale.currency === 'SYP';
                  const remaining = sale.totalAmount - sale.paidAmount;
                  const firstItem = sale.items[0]?.description || sale.notes || 'خدمة مبيعات';
                  const srcInfo = getProductionSourceDetails(sale.productionSource);

                  return (
                    <tr key={sale.id}>
                      <td style={{ fontWeight: 800, color: 'var(--primary-color)' }}>
                        {sale.invoiceNumber}
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>{sale.date}</td>
                      <td style={{ textAlign: 'center' }}>
                        <span 
                          className="badge" 
                          style={{ 
                            backgroundColor: srcInfo.badgeBg, 
                            color: srcInfo.badgeColor, 
                            border: `1px solid ${srcInfo.badgeBorder}`,
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {srcInfo.icon} {srcInfo.label}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        {sale.saleType === 'external' || sale.productionSource === 'external' ? (
                          <span className="badge" style={{ backgroundColor: '#fff7ed', color: '#c2410c', border: '1px solid #fed7aa', fontSize: '0.75rem', fontWeight: 800 }}>
                            🌐 خارجي
                          </span>
                        ) : (
                          <span className={`badge ${sale.saleType === 'product' ? 'badge-blue' : 'badge-green'}`} style={{ fontSize: '0.75rem' }}>
                            {sale.saleType === 'product' ? '📦 منتج' : '🛠️ خدمة'}
                          </span>
                        )}
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {firstItem}
                        {sale.items.length > 1 && <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginRight: '0.3rem' }}>+{sale.items.length - 1} بنود</span>}
                        {sale.externalSupplierName && (
                          <div style={{ fontSize: '0.72rem', color: '#c2410c', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                            <span>🏭 ورشة: <strong>{sale.externalSupplierName}</strong></span>
                            {sale.externalCost ? <span style={{ color: '#9a3412', fontWeight: 700 }}>(تكلفة: {saleSym} {sale.externalCost.toLocaleString()})</span> : null}
                          </div>
                        )}
                        {sale.internalNotes && (
                          <div style={{ fontSize: '0.73rem', color: '#92400e', backgroundColor: '#fef3c7', border: '1px solid #fde68a', padding: '0.15rem 0.45rem', borderRadius: '4px', marginTop: '0.25rem', display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                            <span>🔒 خاص:</span>
                            <span style={{ fontWeight: 600 }}>{sale.internalNotes}</span>
                          </div>
                        )}
                      </td>
                      <td style={{ fontWeight: 600 }}>{sale.customerName}</td>
                      <td>
                        <span style={{ fontSize: '0.85rem' }}>
                          {sale.paymentMethod === 'sham_cash' ? '📱 شام كاش' :
                           sale.paymentMethod === 'cash' ? '💵 كاش (صندوق)' :
                           sale.paymentMethod === 'bank' ? '🏦 تحويل بنكي' : '📋 آجل (دين)'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className="badge" style={{ backgroundColor: isSyp ? '#f0fdf4' : '#eff6ff', color: isSyp ? '#166534' : '#1e40af', border: `1px solid ${isSyp ? '#bbf7d0' : '#bfdbfe'}`, fontSize: '0.75rem', fontWeight: 700 }}>
                          {isSyp ? '🇸🇾 سوري' : '💵 دولار'}
                        </span>
                        {sale.exchangeRate ? (
                          <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                            1$ = {Number(sale.exchangeRate).toLocaleString()} ل.س
                          </div>
                        ) : null}
                      </td>
                      <td style={{ textAlign: 'left', fontWeight: 800 }}>
                        <div>{saleSym} {sale.totalAmount.toLocaleString()}</div>
                        {sale.exchangeRate ? (
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: '0.1rem' }}>
                            {isSyp 
                              ? `≈ $ ${(sale.totalAmount / sale.exchangeRate).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 })}`
                              : `≈ ${Math.round(sale.totalAmount * sale.exchangeRate).toLocaleString()} ل.س`
                            }
                          </div>
                        ) : null}
                        {sale.externalCost && sale.externalCost > 0 ? (
                          <div style={{ fontSize: '0.72rem', color: '#16a34a', fontWeight: 800, marginTop: '0.15rem' }}>
                            صافي ربح: {saleSym} {(sale.totalAmount - sale.externalCost).toLocaleString()}
                          </div>
                        ) : (sale.totalCost && sale.totalCost > 0) ? (
                          <div style={{ fontSize: '0.72rem', marginTop: '0.15rem' }}>
                            <span style={{ color: '#92400e', fontWeight: 700 }}>رأس المال: {saleSym} {sale.totalCost.toLocaleString()}</span>
                            <span style={{ color: '#16a34a', fontWeight: 800, marginRight: '0.3rem' }}>
                              | ربح: +{saleSym} {((sale.totalProfit !== undefined ? sale.totalProfit : (sale.totalAmount - sale.totalCost))).toLocaleString()}
                            </span>
                            {sale.productPayer && (
                              <span style={{ display: 'block', fontSize: '0.67rem', color: '#64748b', fontWeight: 600 }}>
                                تمويل: {sale.productPayer === 'amjad' ? 'أمجد' : sale.productPayer === 'nour' ? 'نور' : 'صندوق الشركة'}
                              </span>
                            )}
                          </div>
                        ) : null}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span className={`badge ${sale.status === 'paid' ? 'badge-green' : sale.status === 'partial' ? 'badge-orange' : 'badge-red'}`}>
                          {sale.status === 'paid' ? 'مسددة ✓' : sale.status === 'partial' ? 'مسدد جزئياً' : 'معلقة (آجل)'}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'center', alignItems: 'center' }}>
                          <button 
                            className="btn btn-sm btn-outline" 
                            title="تعديل عملية البيع"
                            style={{ 
                              padding: '0.22rem 0.55rem', 
                              fontSize: '0.76rem', 
                              fontWeight: 800, 
                              color: '#1d4ed8', 
                              borderColor: '#bfdbfe', 
                              backgroundColor: '#eff6ff' 
                            }}
                            onClick={() => handleEditSale(sale)}
                          >
                            ✏️ تعديل
                          </button>
                          <button 
                            className="btn btn-sm btn-outline" 
                            title="طباعة إيصال / فاتورة"
                            style={{ padding: '0.22rem 0.45rem' }}
                            onClick={() => setPrintingInvoice(sale)}
                          >
                            🖨️
                          </button>
                          {remaining > 0 && (
                            <button 
                              className="btn btn-sm btn-primary" 
                              title="تسجيل سداد وتحصيل"
                              style={{ padding: '0.22rem 0.5rem', fontSize: '0.75rem' }}
                              onClick={() => {
                                if (confirm(`هل تريد تأكيد سداد المبلغ المتبقي (${saleSym} ${remaining.toLocaleString()}) للعميل ${sale.customerName}؟`)) {
                                  markInvoicePaid(sale.id);
                                }
                              }}
                            >
                              سداد
                            </button>
                          )}
                          <button 
                            className="btn btn-sm btn-outline" 
                            style={{ color: 'var(--danger-color)', borderColor: '#fecaca', padding: '0.22rem 0.45rem' }}
                            title="حذف"
                            onClick={() => {
                              if (confirm(`هل أنت متأكد من حذف عملية البيع ${sale.invoiceNumber}؟`)) {
                                deleteInvoice(sale.id);
                              }
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Sale Registration Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content modal-lg" style={{ maxWidth: '780px' }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontSize: '1.4rem' }}>{editingSale ? '✏️' : '🛒'}</span>
                <div>
                  <h3 style={{ margin: 0 }}>
                    {editingSale ? `تعديل عملية البيع (${editingSale.invoiceNumber})` : 'تسجيل عملية بيع جديدة (خدمة، تنفيذ خارجي، أو منتج)'}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {editingSale ? 'تعديل البيانات والأسعار وطريقة السداد مع تحديث الحسابات تلقائياً' : 'إدخال سريع وسلس مع الحفظ الفوري للعميل والحسابات'}
                  </p>
                </div>
              </div>
              <button className="modal-close" onClick={() => { setIsModalOpen(false); setEditingSale(null); }}>×</button>
            </div>

            <form onSubmit={(e) => handleSubmit(e, false)}>
              <div className="modal-body">
                
                {/* 1. Currency & Today's Exchange Rate */}
                <div style={{ 
                  marginBottom: '1.25rem', 
                  padding: '1rem 1.15rem', 
                  backgroundColor: '#f8fafc', 
                  borderRadius: 'var(--radius-md)', 
                  border: '1.5px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem'
                }}>
                  {/* Top row: Currency selector */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div>
                      <span style={{ fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-dark)', display: 'block' }}>
                        عملة البيع والتحصيل:
                      </span>
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        حدد عملة تسعير هذه العملية (دولار أمريكي أو ليرة سورية)
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${currency === 'USD' ? 'btn-primary' : 'btn-outline'}`}
                        style={{ padding: '0.5rem 1.25rem', fontWeight: 800, fontSize: '0.9rem' }}
                        onClick={() => handleCurrencySwitch('USD')}
                      >
                        💵 دولار أمريكي ($)
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${currency === 'SYP' ? 'btn-primary' : 'btn-outline'}`}
                        style={{ padding: '0.5rem 1.25rem', fontWeight: 800, fontSize: '0.9rem' }}
                        onClick={() => handleCurrencySwitch('SYP')}
                      >
                        🇸🇾 ليرة سورية (ل.س)
                      </button>
                    </div>
                  </div>

                  {selectedProduct && selectedProduct.currency !== currency && (
                    <div style={{
                      marginTop: '0.65rem',
                      padding: '0.5rem 0.85rem',
                      backgroundColor: '#fef3c7',
                      color: '#92400e',
                      border: '1px solid #fcd34d',
                      borderRadius: '6px',
                      fontSize: '0.82rem',
                      fontWeight: 700
                    }}>
                      ⚠️ تنبيه: عملة البضاعة في المخزون ({selectedProduct.currency === 'SYP' ? 'ليرة سورية' : 'دولار أمريكي'}) تختلف عن عملة الفاتورة المختارة ({currency === 'SYP' ? 'ل.س' : '$'}). سيتم ترحيل تكلفة البضاعة المباعة بعملة المخزون تلقائياً.
                    </div>
                  )}

                  {/* Second row: Exchange rate input field */}
                  {/* Live Conversion Preview (uses global exchange rate from top bar for new entries) */}
                  {currentTotalNum > 0 && (
                    <div style={{
                      padding: '0.5rem 0.85rem',
                      backgroundColor: 'white',
                      borderRadius: '6px',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.85rem',
                      fontWeight: 700
                    }}>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {currency === 'USD' ? '🇸🇾 المعادل التقديري بالليرة السورية:' : '💵 المعادل التقديري بالدولار الأمريكي:'}
                      </span>
                      <span style={{ color: '#0369a1', fontSize: '0.95rem', fontWeight: 800 }}>
                        {currency === 'USD' 
                          ? `${Math.round(currentTotalNum * currentRateNum).toLocaleString()} ل.س`
                          : `$ ${(currentRateNum > 0 ? currentTotalNum / currentRateNum : 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                        }
                      </span>
                    </div>
                  )}
                </div>

                {/* 2. Sale Type Toggle */}
                <div style={{ marginBottom: '1.25rem' }}>
                  <label className="form-label" style={{ fontWeight: 800 }}>نوع البيع والتنفيذ:</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.65rem' }}>
                    <button
                      type="button"
                      className={`btn ${saleType === 'service' ? 'btn-primary' : 'btn-outline'}`}
                      style={{ padding: '0.6rem 0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', fontSize: '0.85rem' }}
                      onClick={() => { 
                        setSaleType('service'); 
                        if (productionSource === 'general' || productionSource === 'external') setProductionSource('uv'); 
                      }}
                    >
                      <span>🛠️</span> تقديم خدمة داخلية (UV / DTF...)
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ 
                        padding: '0.6rem 0.75rem', 
                        fontWeight: 800, 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center', 
                        gap: '0.4rem', 
                        fontSize: '0.85rem',
                        backgroundColor: saleType === 'external' ? '#ea580c' : '#ffffff',
                        color: saleType === 'external' ? '#ffffff' : '#ea580c',
                        border: '2px solid #ea580c',
                        boxShadow: saleType === 'external' ? '0 2px 6px rgba(234,88,12,0.25)' : 'none'
                      }}
                      onClick={() => { 
                        setSaleType('external'); 
                        setProductionSource('external'); 
                      }}
                    >
                      <span>🌐</span> تنفيذ خارجي (أوت سورس / ورش ومطابع)
                    </button>
                    <button
                      type="button"
                      className={`btn ${saleType === 'product' && productionSource === 'general' ? 'btn-primary' : 'btn-outline'}`}
                      style={{ padding: '0.6rem 0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', fontSize: '0.85rem' }}
                      onClick={() => { 
                        setSaleType('product'); 
                        setProductionSource('general'); 
                      }}
                    >
                      <span>📦</span> بيع منتج جاهز (مخزن / بضاعة)
                    </button>
                    <button
                      type="button"
                      className={`btn ${saleType === 'product' && productionSource !== 'general' ? 'btn-primary' : 'btn-outline'}`}
                      style={{ padding: '0.6rem 0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', fontSize: '0.85rem' }}
                      onClick={() => { 
                        setSaleType('product'); 
                        if (productionSource === 'general' || productionSource === 'external') setProductionSource('dtf'); 
                      }}
                    >
                      <span>🖨️</span> بيع بضاعة من المخزن + طباعة
                    </button>
                  </div>
                </div>

                {/* 2.5 Production Source Selection */}
                <div style={{ marginBottom: '1.25rem' }}>
                  <label className="form-label" style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem' }}>
                    <span>🏭 بند ومصدر تنفيذ المبيعات *</span>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                      (حدد الماكينة أو المصدر المنفذ للعملية)
                    </span>
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.65rem' }}>
                    {PRODUCTION_SOURCES.map(src => {
                      const isSelected = productionSource === src.id;
                      return (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() => {
                            setProductionSource(src.id);
                            if (src.id === 'external') {
                              setSaleType('external');
                            } else if (saleType === 'external') {
                              setSaleType('service');
                            }
                          }}
                          style={{
                            padding: '0.7rem 0.85rem',
                            borderRadius: '8px',
                            textAlign: 'right',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.25rem',
                            transition: 'all 0.15s ease-in-out',
                            backgroundColor: isSelected ? src.badgeBg : '#ffffff',
                            color: isSelected ? src.badgeColor : 'var(--text-dark)',
                            border: `2px solid ${isSelected ? src.badgeColor : '#e2e8f0'}`,
                            boxShadow: isSelected ? '0 2px 6px rgba(0,0,0,0.06)' : 'none'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                            <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>
                              {src.icon} {src.label}
                            </span>
                            {isSelected && <span style={{ fontSize: '0.9rem', fontWeight: 900 }}>✓</span>}
                          </div>
                          <span style={{ fontSize: '0.72rem', color: isSelected ? src.badgeColor : 'var(--text-muted)', lineHeight: 1.3 }}>
                            {src.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Customer & Date Row */}
                <div className="form-row">
                  <div className="form-group" style={{ flex: 2 }}>
                    <label className="form-label">العميل المستفيد (اكتب الاسم أو اختره) *</label>
                    <input 
                      type="text" 
                      list="sales-customers-datalist" 
                      className="form-input" 
                      required 
                      placeholder="اكتب اسم العميل (يُحفظ تلقائياً في دليل العملاء)..." 
                      value={customerName} 
                      onChange={(e) => setCustomerName(e.target.value)} 
                    />
                    <datalist id="sales-customers-datalist">
                      {customers.map(c => (
                        <option key={c.id} value={c.name} />
                      ))}
                    </datalist>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      ✨ اكتب أي اسم عميل جديد وسيتم حفظه فوراً في قائمة العملاء.
                    </span>
                  </div>

                  <div className="form-group" style={{ flex: 1 }}>
                    <label className="form-label">تاريخ العملية *</label>
                    <input 
                      type="date" 
                      className="form-input" 
                      required 
                      value={saleDate} 
                      onChange={(e) => setSaleDate(e.target.value)} 
                    />
                  </div>
                </div>

                {/* 4. Product Selection or Service Description */}
                {saleType === 'product' && (
                  <div className="form-group" style={{ marginBottom: '1rem', padding: '0.85rem 1rem', backgroundColor: '#f0fdf4', border: '1.5px solid #bbf7d0', borderRadius: 'var(--radius-md)' }}>
                    <label className="form-label" style={{ fontWeight: 800, color: '#166534', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.35rem' }}>
                      <span>📦 البحث واختيار البضاعة من المخزن</span>
                      <span style={{ fontSize: '0.75rem', fontWeight: 600, color: '#15803d' }}>
                        (يتم تعبئة تكلفة رأس المال وسعر البيع وخصم الكمية تلقائياً)
                      </span>
                    </label>

                    {/* Searchable Product Input Bar */}
                    <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', position: 'relative' }}>
                      <div style={{ position: 'relative', flex: 1 }}>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="🔍 ابحث عن البضاعة بالاسم أو الكود أو التصنيف..."
                          value={productSearch}
                          onFocus={() => setIsProductDropdownOpen(true)}
                          onChange={(e) => {
                            setProductSearch(e.target.value);
                            setIsProductDropdownOpen(true);
                          }}
                          style={{
                            fontWeight: 700,
                            backgroundColor: '#ffffff',
                            borderColor: '#86efac',
                            paddingLeft: productSearch ? '2.1rem' : undefined
                          }}
                        />
                        {productSearch && (
                          <button
                            type="button"
                            onClick={() => {
                              setProductSearch('');
                              setIsProductDropdownOpen(true);
                            }}
                            title="مسح البحث"
                            style={{
                              position: 'absolute',
                              left: '0.5rem',
                              top: '50%',
                              transform: 'translateY(-50%)',
                              border: 'none',
                              background: '#e2e8f0',
                              color: '#334155',
                              borderRadius: '50%',
                              width: '22px',
                              height: '22px',
                              cursor: 'pointer',
                              fontWeight: 800,
                              fontSize: '0.8rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center'
                            }}
                          >
                            ×
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => setIsProductDropdownOpen(prev => !prev)}
                        style={{
                          backgroundColor: '#ffffff',
                          borderColor: '#86efac',
                          color: '#166534',
                          fontWeight: 700,
                          fontSize: '0.8rem',
                          whiteSpace: 'nowrap',
                          padding: '0.5rem 0.75rem'
                        }}
                      >
                        {isProductDropdownOpen ? 'إخفاء القائمة ▲' : `عرض القائمة (${products.length}) ▼`}
                      </button>

                      {selectedProductId && (
                        <button
                          type="button"
                          className="btn btn-outline"
                          onClick={() => {
                            handleProductSelect('');
                            setProductSearch('');
                            setIsProductDropdownOpen(true);
                          }}
                          title="إلغاء اختيار البضاعة"
                          style={{
                            backgroundColor: '#fef2f2',
                            borderColor: '#fca5a5',
                            color: '#b91c1c',
                            fontWeight: 700,
                            fontSize: '0.78rem',
                            whiteSpace: 'nowrap',
                            padding: '0.5rem 0.65rem'
                          }}
                        >
                          تغيير ✕
                        </button>
                      )}
                    </div>

                    {/* Searchable Results Dropdown List */}
                    {(isProductDropdownOpen || productSearch.trim().length > 0) && (
                      <div style={{
                        marginTop: '0.5rem',
                        backgroundColor: '#ffffff',
                        border: '1.5px solid #86efac',
                        borderRadius: '8px',
                        boxShadow: '0 8px 20px rgba(0,0,0,0.1)',
                        overflow: 'hidden'
                      }}>
                        <div style={{
                          padding: '0.35rem 0.75rem',
                          backgroundColor: '#f8fafc',
                          borderBottom: '1px solid #e2e8f0',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          fontSize: '0.74rem',
                          color: '#475569',
                          fontWeight: 700
                        }}>
                          <span>
                            {productSearch.trim()
                              ? `نتائج البحث: ${filteredSaleProducts.length} من أصل ${products.length} صنف`
                              : `جميع أصناف المخزن (${products.length})`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setIsProductDropdownOpen(false)}
                            style={{ border: 'none', background: 'none', color: '#64748b', cursor: 'pointer', fontWeight: 800, fontSize: '0.75rem' }}
                          >
                            إغلاق ✕
                          </button>
                        </div>

                        <div style={{ maxHeight: '240px', overflowY: 'auto' }}>
                          {filteredSaleProducts.length === 0 ? (
                            <div style={{ padding: '1rem', textAlign: 'center', color: '#64748b', fontSize: '0.85rem' }}>
                              لا توجد بضاعة مطابقة للبحث "{productSearch}"
                            </div>
                          ) : (
                            filteredSaleProducts.map(p => {
                              const sym = p.currencySymbol || (p.currency === 'SYP' ? 'ل.س' : '$');
                              const unitProfit = p.sellingPrice - p.costPrice;
                              const payerLabel = p.paidBy === 'amjad' ? 'أمجد' : p.paidBy === 'nour' ? 'نور' : 'صندوق الشركة';
                              const isSelected = p.id === selectedProductId;
                              return (
                                <button
                                  key={p.id}
                                  type="button"
                                  onClick={() => {
                                    handleProductSelect(p.id);
                                    setIsProductDropdownOpen(false);
                                    setProductSearch('');
                                  }}
                                  style={{
                                    width: '100%',
                                    textAlign: 'right',
                                    padding: '0.55rem 0.85rem',
                                    border: 'none',
                                    borderBottom: '1px solid #f1f5f9',
                                    backgroundColor: isSelected ? '#dcfce7' : '#ffffff',
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: '0.2rem',
                                    transition: 'background-color 0.12s'
                                  }}
                                  onMouseEnter={(e) => {
                                    if (!isSelected) e.currentTarget.style.backgroundColor = '#f0fdf4';
                                  }}
                                  onMouseLeave={(e) => {
                                    if (!isSelected) e.currentTarget.style.backgroundColor = '#ffffff';
                                  }}
                                >
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                                    <span style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.86rem' }}>
                                      {isSelected ? '✅ ' : '📦 '}
                                      {p.name}
                                      {p.code ? <span style={{ color: '#64748b', fontWeight: 600, fontSize: '0.75rem', marginRight: '0.35rem' }}>[{p.code}]</span> : null}
                                    </span>
                                    <span style={{
                                      fontSize: '0.74rem',
                                      fontWeight: 800,
                                      padding: '1px 6px',
                                      borderRadius: '4px',
                                      backgroundColor: p.quantity > (p.minQuantityAlert || 5) ? '#dcfce7' : p.quantity > 0 ? '#fef3c7' : '#fee2e2',
                                      color: p.quantity > (p.minQuantityAlert || 5) ? '#15803d' : p.quantity > 0 ? '#b45309' : '#b91c1c'
                                    }}>
                                      المتوفر: {p.quantity} {p.unit || 'قطعة'}
                                    </span>
                                  </div>
                                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', fontSize: '0.75rem', color: '#475569' }}>
                                    <span>رأس المال: <strong style={{ color: '#92400e' }}>{sym}{p.costPrice.toLocaleString()}</strong></span>
                                    <span>سعر البيع: <strong style={{ color: '#2563eb' }}>{sym}{p.sellingPrice.toLocaleString()}</strong></span>
                                    <span>الربح: <strong style={{ color: '#16a34a' }}>+{sym}{unitProfit.toFixed(2)}</strong></span>
                                    <span style={{ color: '#64748b' }}>[{payerLabel}]</span>
                                  </div>
                                </button>
                              );
                            })
                          )}
                        </div>
                      </div>
                    )}

                    {selectedProduct && (
                      <div style={{
                        marginTop: '0.75rem',
                        padding: '0.75rem 1rem',
                        backgroundColor: '#ffffff',
                        borderRadius: '8px',
                        border: '1.5px solid #86efac',
                        boxShadow: '0 1px 3px rgba(22,163,74,0.08)'
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.55rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 800, color: '#166534', fontSize: '0.95rem' }}>
                              📦 {selectedProduct.name}
                            </span>
                            {selectedProduct.category && (
                              <span className="badge" style={{ backgroundColor: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', fontSize: '0.75rem' }}>
                                {selectedProduct.category}
                              </span>
                            )}
                          </div>
                          <div>
                            الرصيد المتوفر بالمخزن: <strong style={{ color: selectedProduct.quantity > (selectedProduct.minQuantityAlert || 5) ? '#16a34a' : '#d97706', fontSize: '1rem' }}>{selectedProduct.quantity} {selectedProduct.unit || 'قطعة'}</strong>
                          </div>
                        </div>

                        {/* Financial breakdown of this product */}
                        <div style={{
                          display: 'grid',
                          gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))',
                          gap: '0.5rem',
                          padding: '0.55rem 0.75rem',
                          backgroundColor: '#f0fdf4',
                          borderRadius: '6px',
                          border: '1px solid #dcfce7',
                          fontSize: '0.8rem'
                        }}>
                          <div>
                            <span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem' }}>💼 تكلفة رأس المال للقطعة:</span>
                            <strong style={{ color: '#92400e', fontSize: '0.95rem' }}>{selectedProduct.currencySymbol || (selectedProduct.currency === 'SYP' ? 'ل.س' : '$')} {selectedProduct.costPrice.toLocaleString()}</strong>
                          </div>
                          <div>
                            <span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem' }}>🏷️ سعر البيع الافتراضي:</span>
                            <strong style={{ color: '#2563eb', fontSize: '0.95rem' }}>{selectedProduct.currencySymbol || (selectedProduct.currency === 'SYP' ? 'ل.س' : '$')} {selectedProduct.sellingPrice.toLocaleString()}</strong>
                          </div>
                          <div>
                            <span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem' }}>📈 صافي ربح القطعة:</span>
                            <strong style={{ color: '#16a34a', fontSize: '0.95rem' }}>
                              + {selectedProduct.currencySymbol || (selectedProduct.currency === 'SYP' ? 'ل.س' : '$')} {(selectedProduct.sellingPrice - selectedProduct.costPrice).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 })}
                            </strong>
                          </div>
                          <div>
                            <span style={{ color: '#64748b', display: 'block', fontSize: '0.72rem' }}>👤 دافع رأس المال:</span>
                            <span className="badge" style={{
                              backgroundColor: selectedProduct.paidBy === 'amjad' ? '#eff6ff' : selectedProduct.paidBy === 'nour' ? '#fdf2f8' : '#f8fafc',
                              color: selectedProduct.paidBy === 'amjad' ? '#1d4ed8' : selectedProduct.paidBy === 'nour' ? '#be185d' : '#475569',
                              border: `1px solid ${selectedProduct.paidBy === 'amjad' ? '#bfdbfe' : selectedProduct.paidBy === 'nour' ? '#fbcfe8' : '#cbd5e1'}`,
                              fontWeight: 800,
                              fontSize: '0.75rem',
                              padding: '0.2rem 0.5rem'
                            }}>
                              {selectedProduct.paidBy === 'amjad' ? 'أمجد (رسلان)' : selectedProduct.paidBy === 'nour' ? 'نور' : 'صندوق الشركة'}
                            </span>
                          </div>
                        </div>

                        {parseFloat(quantity) > selectedProduct.quantity && (
                          <div style={{ color: '#dc2626', fontWeight: 800, fontSize: '0.8rem', marginTop: '0.45rem' }}>
                            ⚠️ الكمية المطلوبة ({quantity}) أكبر من المتوفر حالياً بالمخزن ({selectedProduct.quantity})!
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="form-group">
                  <label className="form-label">
                    {saleType === 'external' ? 'بيان العمل المطلوب تنفيذه خارجياً *' : saleType === 'service' ? 'بيان الخدمة المقدمة للعميل *' : 'بيان الصنف أو المنتج المباع *'}
                  </label>
                  <input 
                    type="text" 
                    className="form-input" 
                    required 
                    placeholder={saleType === 'external' ? 'مثال: طباعة لوحة فلكس 4*3م مع شاسيه، طباعة 5000 بروشور أوفست...' : saleType === 'service' ? 'مثال: طباعة 1000 بروشور مطوي وجهين، تصميم شعار...' : 'مثال: 5 كراتين ورق تصوير A4، رول بنر 80 جرام...'}
                    value={itemDescription} 
                    onChange={(e) => setItemDescription(e.target.value)} 
                  />

                  {/* Fast 1-Click Preset Buttons */}
                  <div style={{ marginTop: '0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>اختيارات سريعة:</span>
                    {(saleType === 'external' ? externalPresets : saleType === 'service' ? servicePresets : productPresets).map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className="btn btn-sm btn-outline"
                        style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', borderRadius: '15px' }}
                        onClick={() => {
                          setItemDescription(preset);
                          const matchingP = products.find(p => p.name.includes(preset) || preset.includes(p.name));
                          if (matchingP) handleProductSelect(matchingP.id);
                        }}
                      >
                        + {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 4.5 External Outsourcing Execution Card */}
                {(saleType === 'external' || productionSource === 'external') && (
                  <div style={{
                    padding: '1.1rem',
                    backgroundColor: '#fff7ed',
                    borderRadius: 'var(--radius-md)',
                    border: '1.5px solid #fed7aa',
                    marginBottom: '1.25rem',
                    boxShadow: '0 2px 6px rgba(194,65,12,0.06)'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#c2410c', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span>🌐</span> بيانات وتكاليف التنفيذ الخارجي (Outsource)
                      </span>
                      <span className="badge" style={{ backgroundColor: '#ffedd5', color: '#9a3412', fontWeight: 700, fontSize: '0.75rem', border: '1px solid #fdba74' }}>
                        💡 حساب صافي ربح الوساطة تلقائياً
                      </span>
                    </div>

                    <div className="form-row">
                      {/* External Supplier / Workshop */}
                      <div className="form-group" style={{ flex: 1.5 }}>
                        <label className="form-label" style={{ fontWeight: 700, color: '#9a3412' }}>
                          اسم الورشة / المطبعة الخارجية *
                        </label>
                        <input 
                          type="text"
                          list="external-vendors-datalist"
                          className="form-input"
                          required={saleType === 'external'}
                          placeholder="اكتب أو اختر اسم الورشة / المطبعة..."
                          value={externalSupplier}
                          onChange={(e) => setExternalSupplier(e.target.value)}
                          style={{ borderColor: '#fdba74', backgroundColor: '#ffffff' }}
                        />
                        <datalist id="external-vendors-datalist">
                          {vendors.map(v => (
                            <option key={v.id} value={v.name} />
                          ))}
                        </datalist>
                        <span style={{ fontSize: '0.72rem', color: '#c2410c', marginTop: '0.25rem', display: 'block' }}>
                          الورشة أو المطبعة المنفذة (تُحفظ في دليل الموردين)
                        </span>
                      </div>

                      {/* External Workshop Cost */}
                      <div className="form-group" style={{ flex: 1 }}>
                        <label className="form-label" style={{ fontWeight: 700, color: '#9a3412' }}>
                          تكلفة الورشة الخارجية ({currSym}) *
                        </label>
                        <input 
                          type="number"
                          step="any"
                          min="0"
                          className="form-input"
                          placeholder="0.00"
                          value={externalCost}
                          onChange={(e) => setExternalCost(e.target.value)}
                          style={{ borderColor: '#fdba74', fontWeight: 800, fontSize: '1rem', backgroundColor: '#ffffff' }}
                        />
                        <span style={{ fontSize: '0.72rem', color: '#c2410c', marginTop: '0.25rem', display: 'block' }}>
                          كم حساب الورشة الصافي عليك؟
                        </span>
                      </div>

                      {/* Workshop Payment Method */}
                      <div className="form-group" style={{ flex: 1 }}>
                        <label className="form-label" style={{ fontWeight: 700, color: '#9a3412' }}>
                          طريقة دفع الورشة
                        </label>
                        <select
                          className="form-select"
                          value={externalPaymentMethod}
                          onChange={(e) => setExternalPaymentMethod(e.target.value as any)}
                          style={{ borderColor: '#fdba74', backgroundColor: '#ffffff' }}
                        >
                          <option value="cash">💵 نقداً كاش</option>
                          <option value="sham_cash">📱 محفظة شام كاش</option>
                          <option value="bank">🏦 تحويل بنكي</option>
                          <option value="credit">⏳ ذمة / آجل للورشة</option>
                        </select>
                        <span style={{ fontSize: '0.72rem', color: '#c2410c', marginTop: '0.25rem', display: 'block' }}>
                          حالة السداد للمطبعة الخارجية
                        </span>
                      </div>
                    </div>

                    {/* Live Brokerage Margin Banner */}
                    <div style={{
                      marginTop: '0.75rem',
                      padding: '0.75rem 1rem',
                      backgroundColor: '#ffffff',
                      borderRadius: '8px',
                      border: '1.5px solid #fed7aa',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem'
                    }}>
                      <div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          سعر البيع للزبون: <strong>{currSym} {(parseFloat(totalAmountInput) || 0).toLocaleString()}</strong> | تكلفة الورشة: <strong>{currSym} {(parseFloat(externalCost) || 0).toLocaleString()}</strong>
                        </div>
                        <div style={{ fontSize: '1rem', fontWeight: 900, color: ((parseFloat(totalAmountInput) || 0) - (parseFloat(externalCost) || 0)) >= 0 ? '#15803d' : '#dc2626', marginTop: '0.15rem' }}>
                          صافي ربح الوساطة والتنفيذ: {currSym} {((parseFloat(totalAmountInput) || 0) - (parseFloat(externalCost) || 0)).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                          {parseFloat(totalAmountInput) > 0 && (
                            <span style={{ fontSize: '0.8rem', fontWeight: 700, marginRight: '0.5rem', color: '#4b5563' }}>
                              (نسبة الربح: {Math.round((((parseFloat(totalAmountInput) || 0) - (parseFloat(externalCost) || 0)) / (parseFloat(totalAmountInput) || 1)) * 100)}%)
                            </span>
                          )}
                        </div>
                      </div>

                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 700, color: '#9a3412', backgroundColor: '#fff7ed', padding: '0.45rem 0.8rem', borderRadius: '6px', border: '1px solid #ffedd5' }}>
                        <input 
                          type="checkbox"
                          checked={autoRecordExpense}
                          onChange={(e) => setAutoRecordExpense(e.target.checked)}
                          style={{ accentColor: '#ea580c', cursor: 'pointer', width: '16px', height: '16px' }}
                        />
                        تسجيل فاتورة مصروف للورشة تلقائياً في المصاريف
                      </label>
                    </div>
                  </div>
                )}

                {/* 4.7 Print Dimensions / DTF Meters & Auto Print Cost */}
                {(productionSource === 'dtf' || productionSource === 'uv' || productionSource === 'laser' || productionSource === 'press' || productionSource === 'regular_print') && (
                  <div style={{
                    padding: '1rem',
                    backgroundColor: productionSource === 'dtf' ? '#f0fdf4' : productionSource === 'uv' ? '#faf5ff' : '#f8fafc',
                    borderRadius: 'var(--radius-md)',
                    border: `1.5px solid ${productionSource === 'dtf' ? '#86efac' : productionSource === 'uv' ? '#ddd6fe' : '#cbd5e1'}`,
                    marginBottom: '1.25rem',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.92rem', color: productionSource === 'dtf' ? '#166534' : productionSource === 'uv' ? '#6d28d9' : '#334155' }}>
                        📐 {productionSource === 'dtf' ? 'أمتار وأبعاد طباعة DTF (حساب التكلفة آلياً)' : productionSource === 'uv' ? 'أبعاد طباعة UV (حساب التكلفة آلياً)' : 'أبعاد وتكلفة الطباعة / التنفيذ (اختياري)'}
                      </span>
                      {parseFloat(printCostInput) > 0 && (
                        <span className="badge" style={{ backgroundColor: '#ffffff', color: '#0f172a', fontWeight: 800, border: '1px solid #cbd5e1' }}>
                          تكلفة الطباعة المحسوبة: {currSym} {parseFloat(printCostInput).toLocaleString()}
                        </span>
                      )}
                    </div>

                    {productionSource === 'dtf' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.65rem' }}>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 800 }}>عدد أمتار DTF (رول 60سم)</label>
                            <input
                              type="number"
                              step="0.05"
                              min="0"
                              className="form-input"
                              placeholder="مثال: 0.5 أو 1"
                              value={printMeters}
                              onChange={(e) => {
                                const val = e.target.value;
                                setPrintMeters(val);
                                const m = parseFloat(val);
                                if (!isNaN(m) && m > 0) computeAndApplyDtfCost(m);
                                else applyPrintCost(0);
                              }}
                              style={{ fontWeight: 800, backgroundColor: '#ffffff' }}
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.78rem' }}>أو عرض التصميم (سم)</label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              className="form-input"
                              placeholder="مثال: 25"
                              value={printWidthCm}
                              onChange={(e) => {
                                setPrintWidthCm(e.target.value);
                                const w = parseFloat(e.target.value);
                                const h = parseFloat(printHeightCm);
                                const cnt = parseFloat(dtfLogoCount) || 1;
                                if (w > 0 && h > 0) {
                                  const m = calcDtfMetersFromLogo(w, h, cnt);
                                  setPrintMeters(String(m));
                                  computeAndApplyDtfCost(m);
                                }
                              }}
                              style={{ backgroundColor: '#ffffff' }}
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.78rem' }}>ارتفاع التصميم (سم)</label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              className="form-input"
                              placeholder="مثال: 30"
                              value={printHeightCm}
                              onChange={(e) => {
                                setPrintHeightCm(e.target.value);
                                const w = parseFloat(printWidthCm);
                                const h = parseFloat(e.target.value);
                                const cnt = parseFloat(dtfLogoCount) || 1;
                                if (w > 0 && h > 0) {
                                  const m = calcDtfMetersFromLogo(w, h, cnt);
                                  setPrintMeters(String(m));
                                  computeAndApplyDtfCost(m);
                                }
                              }}
                              style={{ backgroundColor: '#ffffff' }}
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.78rem' }}>عدد الطبعات</label>
                            <input
                              type="number"
                              step="1"
                              min="1"
                              className="form-input"
                              value={dtfLogoCount}
                              onChange={(e) => {
                                setDtfLogoCount(e.target.value);
                                const w = parseFloat(printWidthCm);
                                const h = parseFloat(printHeightCm);
                                const cnt = parseFloat(e.target.value) || 1;
                                if (w > 0 && h > 0) {
                                  const m = calcDtfMetersFromLogo(w, h, cnt);
                                  setPrintMeters(String(m));
                                  computeAndApplyDtfCost(m);
                                }
                              }}
                              style={{ backgroundColor: '#ffffff' }}
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {productionSource === 'uv' && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.65rem', alignItems: 'end' }}>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 800 }}>العرض (سم)</label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              className="form-input"
                              placeholder="مثال: 30"
                              value={printWidthCm}
                              onChange={(e) => {
                                setPrintWidthCm(e.target.value);
                                const w = parseFloat(e.target.value);
                                const h = parseFloat(printHeightCm);
                                if (w > 0 && h > 0) computeAndApplyUvCost(w, h, uvWhiteCov, uvVarnishCov);
                                else applyPrintCost(0);
                              }}
                              style={{ fontWeight: 800, backgroundColor: '#ffffff' }}
                            />
                          </div>
                          <div className="form-group" style={{ marginBottom: 0 }}>
                            <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 800 }}>الارتفاع (سم)</label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              className="form-input"
                              placeholder="مثال: 40"
                              value={printHeightCm}
                              onChange={(e) => {
                                setPrintHeightCm(e.target.value);
                                const w = parseFloat(printWidthCm);
                                const h = parseFloat(e.target.value);
                                if (w > 0 && h > 0) computeAndApplyUvCost(w, h, uvWhiteCov, uvVarnishCov);
                                else applyPrintCost(0);
                              }}
                              style={{ fontWeight: 800, backgroundColor: '#ffffff' }}
                            />
                          </div>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', paddingBottom: '0.45rem' }}>
                            <input
                              type="checkbox"
                              checked={uvWhiteCov}
                              onChange={(e) => {
                                setUvWhiteCov(e.target.checked);
                                const w = parseFloat(printWidthCm);
                                const h = parseFloat(printHeightCm);
                                if (w > 0 && h > 0) computeAndApplyUvCost(w, h, e.target.checked, uvVarnishCov);
                              }}
                            />
                            أبيض (White)
                          </label>
                          <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', paddingBottom: '0.45rem' }}>
                            <input
                              type="checkbox"
                              checked={uvVarnishCov}
                              onChange={(e) => {
                                setUvVarnishCov(e.target.checked);
                                const w = parseFloat(printWidthCm);
                                const h = parseFloat(printHeightCm);
                                if (w > 0 && h > 0) computeAndApplyUvCost(w, h, uvWhiteCov, e.target.checked);
                              }}
                            />
                            لمعة (Varnish)
                          </label>
                        </div>
                      </div>
                    )}

                    {(productionSource === 'laser' || productionSource === 'press' || productionSource === 'regular_print') && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.65rem' }}>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem' }}>العرض (سم) - اختياري</label>
                          <input type="number" step="any" min="0" className="form-input" value={printWidthCm} onChange={e => setPrintWidthCm(e.target.value)} style={{ backgroundColor: '#ffffff' }} />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem' }}>الارتفاع (سم) - اختياري</label>
                          <input type="number" step="any" min="0" className="form-input" value={printHeightCm} onChange={e => setPrintHeightCm(e.target.value)} style={{ backgroundColor: '#ffffff' }} />
                        </div>
                        <div className="form-group" style={{ marginBottom: 0 }}>
                          <label className="form-label" style={{ fontSize: '0.78rem', fontWeight: 800 }}>تكلفة التنفيذ / الطباعة ({currSym})</label>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            className="form-input"
                            placeholder="0.00"
                            value={printCostInput}
                            onChange={(e) => {
                              const v = parseFloat(e.target.value) || 0;
                              applyPrintCost(v);
                            }}
                            style={{ fontWeight: 800, backgroundColor: '#ffffff' }}
                          />
                        </div>
                      </div>
                    )}

                    {selectedProduct && parseFloat(printCostInput) > 0 && (
                      <div style={{ marginTop: '0.6rem', fontSize: '0.78rem', fontWeight: 700, color: '#0f172a', backgroundColor: '#ffffff', padding: '0.45rem 0.7rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                        💡 إجمالي التكلفة = تكلفة البضاعة ({currSym} {((parseFloat(costPrice) || 0) * (parseFloat(quantity) || 1)).toLocaleString()}) + تكلفة الطباعة ({currSym} {parseFloat(printCostInput).toLocaleString()}) = <strong>{currSym} {currentTotalCostNum.toLocaleString()}</strong>
                      </div>
                    )}
                  </div>
                )}

                {/* 5. Quantity, Price, Capital Cost, & Profit Calculation (Bidirectional Smart Calculation) */}
                <div style={{ padding: '1.15rem', backgroundColor: '#f8fafc', borderRadius: 'var(--radius-md)', border: '1.5px solid var(--border-color)', marginBottom: '1.25rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#1e293b', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span>💰</span> تسعير العملية وتكلفة رأس المال والأرباح:
                    </span>
                    {selectedProduct && (
                      <span className="badge" style={{ backgroundColor: '#ecfdf5', color: '#047857', border: '1px solid #a7f3d0', fontSize: '0.75rem', fontWeight: 700 }}>
                        ✨ تم تعبئة تكلفة رأس المال وسعر البيع من المخزن تلقائياً
                      </span>
                    )}
                  </div>

                  {/* Section A: Customer Sale Pricing */}
                  <div style={{
                    padding: '0.85rem',
                    backgroundColor: '#ffffff',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    marginBottom: '0.75rem'
                  }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#2563eb', marginBottom: '0.55rem' }}>
                      🏷️ بيانات سعر البيع للزبون:
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.85rem', alignItems: 'flex-start' }}>
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontWeight: 800 }}>الكمية (العدد) *</label>
                        <input 
                          type="number" 
                          min="0.001" 
                          step="any"
                          className="form-input" 
                          required 
                          value={quantity} 
                          onChange={(e) => handleQuantityChange(e.target.value)}
                          style={{ textAlign: 'center', fontWeight: 800, fontSize: '1.05rem' }}
                        />
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.25rem', display: 'block' }}>
                          عدد القطع أو الوحدات
                        </span>
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontWeight: 800 }}>سعر البيع الفردي ({currSym}) *</label>
                        <input 
                          type="number" 
                          step="any" 
                          min="0"
                          className="form-input" 
                          placeholder="0.00"
                          value={unitPrice} 
                          onChange={(e) => handleUnitPriceChange(e.target.value)}
                          style={{ fontWeight: 800, fontSize: '1.05rem' }}
                        />
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.25rem', display: 'block' }}>
                          سعر بيع القطعة للزبون
                        </span>
                      </div>

                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontWeight: 800, color: 'var(--primary-color)' }}>
                          المبلغ الإجمالي النهائي ({currSym}) *
                        </label>
                        <input 
                          type="number" 
                          step="any" 
                          min="0"
                          className="form-input" 
                          placeholder="0.00"
                          value={totalAmountInput} 
                          onChange={(e) => handleTotalAmountChange(e.target.value)}
                          style={{ 
                            fontWeight: 900, 
                            color: 'var(--primary-color)', 
                            fontSize: '1.15rem', 
                            backgroundColor: '#eff6ff', 
                            borderColor: '#93c5fd',
                            boxShadow: '0 1px 3px rgba(37,99,235,0.08)'
                          }}
                        />
                        <span style={{ fontSize: '0.72rem', color: '#1d4ed8', fontWeight: 700, marginTop: '0.25rem', display: 'block' }}>
                          إجمالي قيمة البيع المحصلة
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Section B: Capital Cost & Profit Breakdown */}
                  <div style={{
                    padding: '0.85rem',
                    backgroundColor: '#fffbeb',
                    borderRadius: '8px',
                    border: '1.5px solid #fef3c7',
                    marginBottom: '0.75rem'
                  }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#92400e', marginBottom: '0.55rem' }}>
                      💼 تكلفة رأس المال وصافي الأرباح:
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '0.85rem', alignItems: 'flex-start' }}>
                      {/* Cost per unit */}
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontWeight: 800, color: '#92400e', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <span>💼 تكلفة رأس المال للقطعة ({currSym})</span>
                        </label>
                        <input 
                          type="number" 
                          step="any" 
                          min="0"
                          className="form-input" 
                          placeholder="0.00"
                          value={costPrice} 
                          onChange={(e) => handleCostPriceChange(e.target.value)}
                          style={{ fontWeight: 800, fontSize: '1.05rem', color: '#92400e', backgroundColor: '#ffffff', borderColor: '#fde68a' }}
                        />
                        <span style={{ fontSize: '0.72rem', color: '#b45309', marginTop: '0.25rem', display: 'block' }}>
                          سعر الشراء / التكلفة الأصلية للوحدة
                        </span>
                      </div>

                      {/* Total capital cost */}
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontWeight: 800, color: '#92400e', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <span>💼 إجمالي تكلفة رأس المال ({currSym})</span>
                        </label>
                        <input 
                          type="number" 
                          step="any" 
                          min="0"
                          className="form-input" 
                          placeholder="0.00"
                          value={totalCostInput} 
                          onChange={(e) => handleTotalCostChange(e.target.value)}
                          style={{ 
                            fontWeight: 900, 
                            color: '#92400e', 
                            fontSize: '1.05rem', 
                            backgroundColor: '#fef3c7', 
                            borderColor: '#fcd34d' 
                          }}
                        />
                        <span style={{ fontSize: '0.72rem', color: '#b45309', fontWeight: 700, marginTop: '0.25rem', display: 'block' }}>
                          مجموع رأس المال المستثمر بالكمية
                        </span>
                      </div>

                      {/* Net Profit Display */}
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontWeight: 800, color: currentProfitNum >= 0 ? '#15803d' : '#b91c1c', display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                          <span>📈 صافي الربح المتوقع ({currSym})</span>
                        </label>
                        <div style={{
                          padding: '0.55rem 0.75rem',
                          backgroundColor: currentProfitNum >= 0 ? '#f0fdf4' : '#fef2f2',
                          border: `1.5px solid ${currentProfitNum >= 0 ? '#86efac' : '#fca5a5'}`,
                          borderRadius: 'var(--radius-sm)',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'center',
                          minHeight: '44px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <span style={{ fontWeight: 900, fontSize: '1.15rem', color: currentProfitNum >= 0 ? '#15803d' : '#dc2626' }}>
                              {currentProfitNum >= 0 ? '+' : ''}{currSym} {currentProfitNum.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 2 })}
                            </span>
                            {currentTotalNum > 0 && currentTotalCostNum > 0 && (
                              <span className="badge" style={{
                                backgroundColor: currentProfitNum >= 0 ? '#dcfce7' : '#fee2e2',
                                color: currentProfitNum >= 0 ? '#166534' : '#991b1b',
                                fontWeight: 800,
                                fontSize: '0.75rem'
                              }}>
                                {Math.round(currentProfitMargin)}% ربح
                              </span>
                            )}
                          </div>
                        </div>
                        <span style={{ fontSize: '0.72rem', color: currentProfitNum >= 0 ? '#15803d' : '#b91c1c', fontWeight: 700, marginTop: '0.25rem', display: 'block' }}>
                          {currentProfitNum >= 0 ? 'صافي الربح بعد استرداد رأس المال' : '⚠️ خسارة: البيع أقل من رأس المال!'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Section C: Live Financial Synthesis & Payer Attribution */}
                  <div style={{
                    padding: '0.75rem 1rem',
                    backgroundColor: '#ffffff',
                    borderRadius: '8px',
                    border: '1.5px solid #cbd5e1',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', flexWrap: 'wrap', fontSize: '0.85rem' }}>
                      <div>
                        <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>إجمالي الإيراد (البيع):</span>
                        <strong style={{ color: '#2563eb', fontSize: '0.95rem' }}>{currSym} {currentTotalNum.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</strong>
                      </div>
                      <div style={{ borderRight: '1px solid #e2e8f0', paddingRight: '1.25rem' }}>
                        <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>تكلفة رأس المال المسترد:</span>
                        <strong style={{ color: '#92400e', fontSize: '0.95rem' }}>{currSym} {currentTotalCostNum.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</strong>
                      </div>
                      <div style={{ borderRight: '1px solid #e2e8f0', paddingRight: '1.25rem' }}>
                        <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.72rem' }}>صافي الأرباح:</span>
                        <strong style={{ color: currentProfitNum >= 0 ? '#15803d' : '#dc2626', fontSize: '1rem', fontWeight: 900 }}>
                          {currentProfitNum >= 0 ? '+' : ''}{currSym} {currentProfitNum.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                        </strong>
                      </div>
                    </div>

                    {selectedProduct && selectedProduct.paidBy && (
                      <div style={{ fontSize: '0.8rem', color: '#475569', display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#f8fafc', padding: '0.35rem 0.65rem', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
                        <span>👤 ممول رأس المال:</span>
                        <strong style={{ color: selectedProduct.paidBy === 'amjad' ? '#1d4ed8' : selectedProduct.paidBy === 'nour' ? '#be185d' : '#047857' }}>
                          {selectedProduct.paidBy === 'amjad' ? 'أمجد (رسلان ليزر)' : selectedProduct.paidBy === 'nour' ? 'نور' : 'صندوق الشركة'}
                        </strong>
                      </div>
                    )}
                  </div>

                  {/* Smart helper banner */}
                  <div style={{ marginTop: '0.75rem', padding: '0.5rem 0.75rem', backgroundColor: '#f0fdf4', borderRadius: 'var(--radius-sm)', border: '1px solid #bbf7d0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.78rem' }}>
                    <span style={{ color: '#166534', fontWeight: 600 }}>
                      💡 <strong>حساب ذكي وتلقائي:</strong> يتم احتساب تكلفة رأس المال وصافي الربح ونسبة الهامش تلقائياً وفورياً مع تغيير الكمية أو الأسعار.
                    </span>
                    {currentTotalNum > 0 && (
                      <span style={{ fontWeight: 900, color: '#15803d', fontSize: '0.9rem' }}>
                        إجمالي الفاتورة: {currSym} {currentTotalNum.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
                      </span>
                    )}
                  </div>
                </div>

                {/* 6. Payment Method & Status */}
                <div className="form-row">
                  <div className="form-group">
                    <label className="form-label">طريقة استلام المبلغ (التحصيل) *</label>
                    <select 
                      className="form-select" 
                      value={paymentMethod} 
                      onChange={(e) => {
                        const val = e.target.value as any;
                        setPaymentMethod(val);
                        if (val === 'credit') {
                          setPaymentStatus('unpaid');
                        } else if (paymentStatus === 'unpaid') {
                          setPaymentStatus('paid');
                        }
                      }}
                    >
                      <option value="sham_cash">📱 محفظة شام كاش (Sham Cash)</option>
                      <option value="cash">💵 نقداً كاش (صندوق الخزينة)</option>
                      <option value="bank">🏦 تحويل بنكي (حساب جاري)</option>
                      <option value="credit">📋 بيع آجل (دين على ذمة العميل)</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label className="form-label">حالة استلام الدفعة *</label>
                    <select 
                      className="form-select" 
                      value={paymentStatus} 
                      onChange={(e) => setPaymentStatus(e.target.value as any)}
                      disabled={paymentMethod === 'credit'}
                    >
                      <option value="paid">✓ تم استلام المبلغ بالكامل فوراً</option>
                      <option value="partial">⚖️ تم استلام دفعة جزئية (مقدمة)</option>
                      <option value="unpaid">⏳ لم يُستلم بعد (آجل بالكامل)</option>
                    </select>
                  </div>

                  {paymentStatus === 'partial' && paymentMethod !== 'credit' && (
                    <div className="form-group">
                      <label className="form-label">المبلغ المستلم فعلياً ({currSym}) *</label>
                      <input 
                        type="number" 
                        step="any"
                        className="form-input" 
                        required 
                        placeholder="0.00"
                        value={partialAmount} 
                        onChange={(e) => setPartialAmount(e.target.value)}
                      />
                    </div>
                  )}
                </div>

                {/* 7. Notes: Private Internal Notes & Customer Notes */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.85rem' }}>
                  {/* Private Internal Notes */}
                  <div className="form-group" style={{ 
                    padding: '0.85rem 1rem', 
                    backgroundColor: '#fffbeb', 
                    borderRadius: '8px', 
                    border: '1.5px solid #fde68a',
                    margin: 0
                  }}>
                    <label className="form-label" style={{ fontWeight: 800, color: '#92400e', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span>🔒</span>
                        <span>ملاحظات خاصة بي (سرية للإدارة)</span>
                      </span>
                      <span style={{ fontSize: '0.72rem', backgroundColor: '#fef3c7', color: '#b45309', padding: '0.15rem 0.45rem', borderRadius: '4px', border: '1px solid #fde68a' }}>
                        لا تظهر للعميل
                      </span>
                    </label>
                    <textarea 
                      className="form-textarea" 
                      rows={2} 
                      placeholder="أي ملاحظة أو تذكير خاص بك (تكلفة داخلية، اسم الفني، اتفاق خاص...) لن تظهر في الفاتورة المطبوعة نهائياً..."
                      value={internalNotes} 
                      onChange={(e) => setInternalNotes(e.target.value)} 
                      style={{ backgroundColor: '#ffffff', borderColor: '#fcd34d' }}
                    />
                  </div>

                  {/* Customer Notes */}
                  <div className="form-group" style={{ 
                    padding: '0.85rem 1rem', 
                    backgroundColor: '#f8fafc', 
                    borderRadius: '8px', 
                    border: '1.5px solid var(--border-color)',
                    margin: 0
                  }}>
                    <label className="form-label" style={{ fontWeight: 700, color: 'var(--text-dark)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                        <span>📄</span>
                        <span>ملاحظات وشروط تظهر للعميل</span>
                      </span>
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        (تطبع بالفاتورة)
                      </span>
                    </label>
                    <textarea 
                      className="form-textarea" 
                      rows={2} 
                      placeholder="شروط تسليم، موعد الجاهزية، فحص البضاعة، مواعيد الاستلام... (اختياري)"
                      value={notes} 
                      onChange={(e) => setNotes(e.target.value)} 
                    />
                  </div>
                </div>
              </div>

              <div className="modal-footer" style={{ justifyContent: 'space-between' }}>
                <button type="button" className="btn btn-outline" onClick={() => { setIsModalOpen(false); setEditingSale(null); }}>
                  إلغاء
                </button>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button 
                    type="button" 
                    className="btn btn-outline"
                    onClick={(e) => handleSubmit(e, true)}
                    style={{ fontWeight: 700 }}
                  >
                    🖨️ {editingSale ? 'حفظ وطباعة التعديلات' : 'حفظ وطباعة الفاتورة'}
                  </button>
                  <button type="submit" className="btn btn-primary" style={{ padding: '0.6rem 1.5rem', fontWeight: 800 }}>
                    {editingSale ? '💾 حفظ التعديلات' : '💾 حفظ عملية البيع فورا'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Invoice Print Modal */}
      {printingInvoice && (
        <InvoicePrintModal 
          invoice={printingInvoice} 
          onClose={() => setPrintingInvoice(null)} 
        />
      )}
      <PartnerPersonalUseModal
        isOpen={isPersonalUseOpen}
        onClose={() => setIsPersonalUseOpen(false)}
      />
    </div>
  );
};
