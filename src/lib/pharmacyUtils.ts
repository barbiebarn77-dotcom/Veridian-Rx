import {
  AlertAcknowledgment,
  ComputedAlert,
  DailyMetric,
  ExpiryStatus,
  HourlyMetric,
  MedicationTrend,
  Medicine,
  ProductClassification,
  SaleRecord,
  StockStatus,
} from '../types/pharmacy';
import { PH_DRUG_FORMULARY } from './drugFormulary';
import { getReferenceImageOverride } from './referenceImageStore';

export const PRODUCT_CLASSIFICATIONS: ProductClassification[] = [
  'Branded (Rx)',
  'Generic (Rx)',
  'Over-the-Counter (OTC)',
  'Generic (OTC)',
  'Controlled / Regulated (S2)',
  'Vitamins & Supplements',
  'Medical Supply & Devices',
  'Herbal / Traditional',
];

export const PHARMACEUTICAL_MANUFACTURERS: string[] = [
  'Unilab (United Laboratories)',
  'RiteMED Philippines',
  'TGP (The Generics Pharmacy)',
  'Pascual Laboratories',
  'Natrapharm',
  'Sandoz Pharmaceuticals',
  'Pfizer Labs',
  'GSK (GlaxoSmithKline)',
  'AstraZeneca',
  'Merck Healthcare',
  'Johnson & Johnson',
  'Haleon Consumer',
  'Bayer HealthCare',
  'Lupin Pharma',
  'Novartis',
  'Sanofi',
  'NatureMade',
];

export function isPrescriptionClassification(
  classification: ProductClassification
): boolean {
  return (
    classification === 'Branded (Rx)' ||
    classification === 'Generic (Rx)' ||
    classification === 'Controlled / Regulated (S2)'
  );
}

export function getProductClassification(
  med: Pick<Medicine, 'productClassification' | 'requiresPrescription' | 'category'>
): ProductClassification {
  if (
    med.productClassification &&
    PRODUCT_CLASSIFICATIONS.includes(med.productClassification)
  ) {
    return med.productClassification;
  }
  if (med.category === 'Supplements') {
    return 'Vitamins & Supplements';
  }
  return med.requiresPrescription ? 'Branded (Rx)' : 'Over-the-Counter (OTC)';
}

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDateString(baseDate: Date, deltaDays: number): string {
  const next = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + deltaDays);
  return getLocalDateString(next);
}

export function getDaysUntilExpiry(expirationDate: string): number {
  const today = new Date();
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const parts = expirationDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return 999;
  }
  const expUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.round((expUtc - todayUtc) / (1000 * 60 * 60 * 24));
}

export function getExpiryStatus(expirationDate: string): {
  status: ExpiryStatus;
  label: string;
  daysLeft: number;
} {
  const daysLeft = getDaysUntilExpiry(expirationDate);
  if (daysLeft < 0) {
    return { status: 'expired', label: `Expired (${Math.abs(daysLeft)}d ago)`, daysLeft };
  }
  if (daysLeft === 0) {
    return { status: 'critical', label: 'Expires today', daysLeft };
  }
  if (daysLeft <= 14) {
    return { status: 'critical', label: `Expires in ${daysLeft}d`, daysLeft };
  }
  if (daysLeft <= 30) {
    return { status: 'expiring_soon', label: `Expires in ${daysLeft}d`, daysLeft };
  }
  if (daysLeft <= 60) {
    return { status: 'warning', label: `Expires in ${daysLeft}d`, daysLeft };
  }
  return { status: 'nominal', label: `${daysLeft}d remaining`, daysLeft };
}

export function getStockStatus(quantity: number, minStockLevel: number): {
  status: StockStatus;
  label: string;
} {
  if (quantity <= 0) {
    return { status: 'out_of_stock', label: 'Out of Stock' };
  }
  if (quantity <= minStockLevel) {
    return { status: 'low_stock', label: 'Low Stock' };
  }
  return { status: 'in_stock', label: 'In Stock' };
}

export function getStockPackagingBreakdown(
  quantity: number,
  banigPerBox?: number,
  pcsPerBanig?: number
): {
  banigPerBox: number;
  pcsPerBanig: number;
  pcsPerBox: number;
  boxes: number;
  banigRemainder: number;
  loosePcs: number;
  totalBanig: number;
  hasPackaging: boolean;
  summaryLabel: string;
} {
  const safeBanigPerBox = Math.max(1, Math.round(Number(banigPerBox) || 1));
  const safePcsPerBanig = Math.max(1, Math.round(Number(pcsPerBanig) || 1));
  const pcsPerBox = safeBanigPerBox * safePcsPerBanig;
  const safeQty = Math.max(0, Math.round(Number(quantity) || 0));
  const hasPackaging = safeBanigPerBox > 1 || safePcsPerBanig > 1;

  if (!hasPackaging) {
    return {
      banigPerBox: safeBanigPerBox,
      pcsPerBanig: safePcsPerBanig,
      pcsPerBox,
      boxes: safeQty,
      banigRemainder: 0,
      loosePcs: 0,
      totalBanig: 0,
      hasPackaging: false,
      summaryLabel: '',
    };
  }

  const boxes = Math.floor(safeQty / pcsPerBox);
  const remAfterBoxes = safeQty % pcsPerBox;
  const banigRemainder = Math.floor(remAfterBoxes / safePcsPerBanig);
  const loosePcs = remAfterBoxes % safePcsPerBanig;
  const totalBanig = Math.floor(safeQty / safePcsPerBanig);

  const parts: string[] = [];
  if (boxes > 0) parts.push(`${boxes} box`);
  if (safeBanigPerBox > 1 && banigRemainder > 0) parts.push(`${banigRemainder} banig`);
  if (loosePcs > 0 || parts.length === 0) parts.push(`${loosePcs} pcs`);

  return {
    banigPerBox: safeBanigPerBox,
    pcsPerBanig: safePcsPerBanig,
    pcsPerBox,
    boxes,
    banigRemainder,
    loosePcs,
    totalBanig,
    hasPackaging: true,
    summaryLabel: parts.join(' · '),
  };
}

export function computeAlerts(
  medicines: Medicine[],
  acknowledgments: AlertAcknowledgment[],
  expiryWindowDays = 30
): ComputedAlert[] {
  const ackMap = new Map<string, AlertAcknowledgment>();
  for (const ack of acknowledgments) {
    const key = `${ack.medicineId}_${ack.alertType}`;
    if (!ackMap.has(key)) {
      ackMap.set(key, ack);
    }
  }

  const alerts: ComputedAlert[] = [];

  for (const med of medicines) {
    const expiry = getExpiryStatus(med.expirationDate);
    if (expiry.daysLeft < 0 && med.quantity > 0) {
      const key = `${med.id}_expired`;
      alerts.push({
        key,
        medicine: med,
        alertType: 'expired',
        severity: 'critical',
        title: `${med.name} (${med.batchNumber}) has expired`,
        detail: `${med.quantity} units on shelf ${med.storageLocation} expired ${Math.abs(expiry.daysLeft)} day(s) ago (${med.expirationDate}). Quarantine immediately.`,
        daysUntilExpiry: expiry.daysLeft,
        acknowledgedBy: ackMap.get(key),
      });
    } else if (expiry.daysLeft >= 0 && expiry.daysLeft <= expiryWindowDays && med.quantity > 0) {
      const key = `${med.id}_expiring_soon`;
      alerts.push({
        key,
        medicine: med,
        alertType: 'expiring_soon',
        severity: expiry.daysLeft <= 14 ? 'critical' : 'warning',
        title: `${med.name} expires in ${expiry.daysLeft} day${expiry.daysLeft === 1 ? '' : 's'}`,
        detail: `Batch ${med.batchNumber} (${med.quantity} units) expires on ${med.expirationDate}. Prioritize dispensing or plan supplier return.`,
        daysUntilExpiry: expiry.daysLeft,
        acknowledgedBy: ackMap.get(key),
      });
    }

    if (med.quantity <= 0) {
      const key = `${med.id}_out_of_stock`;
      alerts.push({
        key,
        medicine: med,
        alertType: 'out_of_stock',
        severity: 'critical',
        title: `${med.name} is out of stock`,
        detail: `SKU ${med.sku} has 0 units available (minimum threshold: ${med.minStockLevel}).`,
        daysUntilExpiry: expiry.daysLeft,
        acknowledgedBy: ackMap.get(key),
      });
    } else if (med.quantity <= med.minStockLevel) {
      const key = `${med.id}_low_stock`;
      alerts.push({
        key,
        medicine: med,
        alertType: 'low_stock',
        severity: 'warning',
        title: `${med.name} stock below minimum`,
        detail: `Only ${med.quantity} units remaining on ${med.storageLocation} (reorder threshold: ${med.minStockLevel}).`,
        daysUntilExpiry: expiry.daysLeft,
        acknowledgedBy: ackMap.get(key),
      });
    }
  }

  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === 'critical' ? -1 : 1;
    }
    return a.daysUntilExpiry - b.daysUntilExpiry;
  });
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export function createEntityId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return sanitizeId(`${prefix}_${Date.now()}_${rand}`);
}

export function buildDailyMetrics(sales: SaleRecord[], daysCount: number): DailyMetric[] {
  const activeSales = sales.filter((s) => s.status === 'completed');
  const byDate = new Map<string, DailyMetric>();
  const today = new Date();

  for (let i = daysCount - 1; i >= 0; i--) {
    const dateStr = addDaysToDateString(today, -i);
    const dt = new Date(`${dateStr}T12:00:00`);
    const label = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    byDate.set(dateStr, {
      date: dateStr,
      label,
      transactions: 0,
      unitsSold: 0,
      revenue: 0,
      cost: 0,
      profit: 0,
      marginPct: 0,
    });
  }

  for (const sale of activeSales) {
    const bucket = byDate.get(sale.saleDate);
    if (!bucket) continue;
    bucket.transactions += 1;
    bucket.unitsSold += sale.itemCount;
    bucket.revenue += sale.totalRevenue;
    bucket.cost += sale.totalCost;
    bucket.profit += sale.totalProfit;
  }

  return Array.from(byDate.values()).map((row) => ({
    ...row,
    revenue: Number(row.revenue.toFixed(2)),
    cost: Number(row.cost.toFixed(2)),
    profit: Number(row.profit.toFixed(2)),
    marginPct: row.revenue > 0 ? Number(((row.profit / row.revenue) * 100).toFixed(1)) : 0,
  }));
}

export function buildHourlyMetrics(sales: SaleRecord[], targetDate: string): HourlyMetric[] {
  const activeSales = sales.filter((s) => s.status === 'completed' && s.saleDate === targetDate);
  const hours: HourlyMetric[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, '0')}:00`,
    transactions: 0,
    unitsSold: 0,
    revenue: 0,
    cost: 0,
    profit: 0,
  }));

  for (const sale of activeSales) {
    const h = Math.max(0, Math.min(23, Math.floor(sale.saleHour)));
    const bucket = hours[h];
    bucket.transactions += 1;
    bucket.unitsSold += sale.itemCount;
    bucket.revenue += sale.totalRevenue;
    bucket.cost += sale.totalCost;
    bucket.profit += sale.totalProfit;
  }

  return hours.map((row) => ({
    ...row,
    revenue: Number(row.revenue.toFixed(2)),
    cost: Number(row.cost.toFixed(2)),
    profit: Number(row.profit.toFixed(2)),
  }));
}

export function buildMedicationTrends(
  sales: SaleRecord[],
  medicines: Medicine[]
): MedicationTrend[] {
  const medMap = new Map(medicines.map((m) => [m.id, m]));
  const trendMap = new Map<string, MedicationTrend>();

  for (const sale of sales) {
    if (sale.status !== 'completed') continue;
    for (const item of sale.items) {
      const existing = trendMap.get(item.medicineId);
      const med = medMap.get(item.medicineId);
      if (existing) {
        existing.unitsSold += item.quantity;
        existing.revenue += item.lineRevenue;
        existing.profit += item.lineProfit;
        existing.transactions += 1;
      } else {
        trendMap.set(item.medicineId, {
          medicineId: item.medicineId,
          medicineName: item.medicineName,
          sku: item.sku,
          unitsSold: item.quantity,
          revenue: item.lineRevenue,
          profit: item.lineProfit,
          transactions: 1,
          currentStock: med ? med.quantity : 0,
          expirationDate: med ? med.expirationDate : '—',
        });
      }
    }
  }

  return Array.from(trendMap.values())
    .map((t) => ({
      ...t,
      revenue: Number(t.revenue.toFixed(2)),
      profit: Number(t.profit.toFixed(2)),
    }))
    .sort((a, b) => b.unitsSold - a.unitsSold);
}

export function exportSalesCsv(sales: SaleRecord[], filename: string): void {
  const headers = [
    'Receipt Number',
    'Date',
    'Hour',
    'Seller',
    'Payment Method',
    'Customer',
    'Items Count',
    'Revenue',
    'Cost',
    'Profit',
    'Status',
    'Medications',
  ];

  const rows = sales.map((s) => {
    const medsSummary = s.items.map((i) => `${i.medicineName} x${i.quantity}`).join('; ');
    return [
      s.receiptNumber,
      s.saleDate,
      `${String(s.saleHour).padStart(2, '0')}:00`,
      s.sellerName,
      s.paymentMethod,
      s.customerLabel,
      String(s.itemCount),
      s.totalRevenue.toFixed(2),
      s.totalCost.toFixed(2),
      s.totalProfit.toFixed(2),
      s.status,
      `"${medsSummary.replace(/"/g, '""')}"`,
    ].join(',');
  });

  const csvContent = [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function resolveMedicineImageUrl(medicine?: {
  imageUrl?: string;
  name?: string;
  genericName?: string;
  sku?: string;
  category?: string;
}): string {
  if (medicine?.imageUrl && medicine.imageUrl.trim() !== '') {
    return medicine.imageUrl.trim();
  }
  const customOverride = getReferenceImageOverride(medicine?.sku);
  if (customOverride) {
    return customOverride;
  }
  if (!medicine?.name) {
    return '';
  }

  const nameLower = medicine.name.toLowerCase();
  const genericLower = (medicine.genericName || '').toLowerCase();
  const skuLower = (medicine.sku || '').toLowerCase();

  // 1. Direct match in formulary
  const found = PH_DRUG_FORMULARY.find((item) => {
    if (item.imageUrl) {
      if (item.name.toLowerCase() === nameLower) return true;
      if (item.genericName.toLowerCase() === genericLower && genericLower.length > 3) return true;
      if (skuLower && item.sku.toLowerCase() === skuLower) return true;
    }
    return false;
  });

  if (found?.imageUrl) {
    return found.imageUrl;
  }

  // 2. Keyword matching for common Philippine medications & vitamins
  if (nameLower.includes('poten-cee') || nameLower.includes('potencee')) {
    return nameLower.includes('zinc')
      ? '/assets/aistudio/Screenshot_2026-12-04_121428_4cb8f05c.png'
      : '/assets/aistudio/image_633cc979.png';
  }
  if (nameLower.includes('centramed')) {
    return '/assets/aistudio/image_2942bfd0.png';
  }
  if (nameLower.includes('bewell')) {
    return '/assets/aistudio/image_c64cf76f.png';
  }
  if (nameLower.includes('clusivol')) {
    return '/assets/aistudio/image_85417a68.png';
  }
  if (nameLower.includes('immunpro')) {
    return '/assets/aistudio/image_2630c539.png';
  }
  if (nameLower.includes('pro-iron') || nameLower.includes('pro iron')) {
    return '/assets/aistudio/image_fc19d710.png';
  }
  if (nameLower.includes('calprem')) {
    return '/assets/aistudio/image_69659ab9.png';
  }
  if (nameLower.includes('ritemed') && (nameLower.includes('ascorbic') || nameLower.includes('vit'))) {
    return '/assets/aistudio/image_67a33b90.png';
  }
  if (nameLower.includes('pure-c') || nameLower.includes('pure c')) {
    return '/assets/aistudio/Screenshot_2026-12-04_121314_0d38a5f5.png';
  }
  if (nameLower.includes('ceelin')) {
    if (nameLower.includes('chew')) return '/assets/aistudio/Screenshot_2026-12-04_121400_6ed2f5c4.png';
    if (nameLower.includes('drop')) return '/assets/aistudio/Screenshot_2026-12-04_121407_1911d3e7.png';
    return '/assets/aistudio/Screenshot_2026-12-04_121330_5ea2940f.png';
  }
  if (nameLower.includes('advil') || (genericLower.includes('ibuprofen') && !nameLower.includes('alaxan'))) {
    return '/assets/rx/advil.svg';
  }
  if (nameLower.includes('d3') || nameLower.includes('vitamin d') || genericLower.includes('cholecalciferol')) {
    return '/assets/vitamins/naturemade_d3.svg';
  }
  if (nameLower.includes('solmux')) {
    return '/assets/aistudio/solmux_advance_tablet_40_tablets_164798_x_10_10_b9e6a945.webp';
  }
  if (nameLower.includes('biogesic')) {
    return nameLower.includes('kid') || nameLower.includes('syr')
      ? '/assets/aistudio/images_e567a952.jfif'
      : '/assets/aistudio/11_c3786be4-9b75-48dd-b38d-0b4732681a5c_38e15b55.webp';
  }
  if (nameLower.includes('bioflu')) {
    return '/assets/aistudio/images__1__463f2f19.jfif';
  }
  if (nameLower.includes('amoxil') || (genericLower.includes('amoxicillin') && nameLower.includes('ritemed'))) {
    return '/assets/rx/ritemed_amoxicillin_real.png';
  }
  if (genericLower.includes('amoxicillin')) {
    return '/assets/rx/amoxil.svg';
  }
  if (nameLower.includes('lipitor') || genericLower.includes('atorvastatin')) {
    return '/assets/rx/lipitor.svg';
  }
  if (nameLower.includes('glucophage') || genericLower.includes('metformin')) {
    return '/assets/rx/glucophage.svg';
  }
  if (nameLower.includes('ventolin') || genericLower.includes('salbutamol') || genericLower.includes('albuterol')) {
    return '/assets/rx/ventolin.svg';
  }
  if (nameLower.includes('omeprazole') || nameLower.includes('omepron') || nameLower.includes('prilosec')) {
    return '/assets/rx/omeprazole.svg';
  }
  if (nameLower.includes('zyrtec') || genericLower.includes('cetirizine')) {
    return '/assets/aistudio/Screenshot_2026-12-04_122016_44423b8a.png';
  }
  if (nameLower.includes('zithromax') || genericLower.includes('azithromycin')) {
    return '/assets/rx/zithromax.svg';
  }
  if (nameLower.includes('calpol')) {
    return '/assets/aistudio/images_e567a952.jfif';
  }
  if (nameLower.includes('cortaid') || genericLower.includes('hydrocortisone')) {
    return '/assets/aistudio/Screenshot_2026-12-04_122039_24e52be6.png';
  }
  if (nameLower.includes('enervon')) {
    return nameLower.includes('activ') ? '/assets/vitamins/enervon_activ.svg' : '/assets/vitamins/enervon_c.svg';
  }
  if (nameLower.includes('conzace')) {
    return '/assets/vitamins/conzace_real.png';
  }
  if (nameLower.includes('myra')) {
    return '/assets/vitamins/myra_e.svg';
  }
  if (nameLower.includes('neurobion')) {
    return '/assets/vitamins/neurobion.svg';
  }
  if (nameLower.includes('centrum')) {
    return nameLower.includes('silver') ? '/assets/vitamins/centrum_silver.svg' : '/assets/vitamins/centrum_advance.svg';
  }

  // 3. Fallback partial scan in formulary
  const partial = PH_DRUG_FORMULARY.find((item) => {
    if (!item.imageUrl) return false;
    const itemWords = item.name.toLowerCase().split(/\s+/);
    return itemWords.some((w) => w.length > 3 && nameLower.includes(w));
  });

  return partial?.imageUrl || '';
}

