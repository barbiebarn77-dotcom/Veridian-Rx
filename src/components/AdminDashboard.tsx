import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Building2,
  Camera,
  Database,
  Edit3,
  Globe,
  ImagePlus,
  LayoutGrid,
  Link2,
  Maximize2,
  Package,
  PackagePlus,
  Plus,
  Receipt,
  RotateCcw,
  Search,
  Table2,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { DrugReferenceEntry } from '../lib/drugFormulary';
import {
  DEPARTMENT_BY_ID,
  PHARMACY_DEPARTMENTS,
  PharmacyDepartmentId,
  resolveProductTaxonomy,
} from '../lib/pharmacyCatalogTaxonomy';
import { compressImageFileToDataUrl } from '../lib/referenceImageStore';
import { getStarter150Catalog } from '../lib/seedData';
import {
  formatCurrency,
  getExpiryStatus,
  getProductClassification,
  getStockPackagingBreakdown,
  getStockStatus,
  PRODUCT_CLASSIFICATIONS,
  resolveMedicineImageUrl,
} from '../lib/pharmacyUtils';
import { validateEmailFormat } from '../lib/authSecurityUtils';
import {
  addMedicine,
  deleteMedicine,
  deleteStaffInvite,
  inviteStaffMember,
  seedSampleData,
  seedStarterCatalog150,
  updateMedicine,
  updateStaffMember,
  voidSale,
} from '../services/pharmacyService';
import {
  fetchOnlinePriceSuggestion,
  OnlinePriceSuggestion,
} from '../services/priceSuggestionService';
import {
  Medicine,
  MedicineFormValues,
  SaleRecord,
  StaffInvite,
  StaffMember,
  UserRole,
} from '../types/pharmacy';
import { ExpiryTrackerView } from './ExpiryTrackerView';
import { MedicineModal } from './MedicineModal';
import { OnlinePricePanel } from './OnlinePricePanel';
import { ProductReferenceView } from './ProductReferenceView';
import { RetailPricingView } from './RetailPricingView';
import { SalesAnalyticsView } from './SalesAnalyticsView';

export type AdminSection =
  | 'inventory'
  | 'product_reference'
  | 'retail_pricing'
  | 'expiry_tracker'
  | 'analytics'
  | 'sales_history'
  | 'staff';

interface AdminDashboardProps {
  section: AdminSection;
  medicines: Medicine[];
  sales: SaleRecord[];
  staffList: StaffMember[];
  staffInvites: StaffInvite[];
  currentUser: StaffMember;
  focusedMedicineId: string | null;
  onClearFocusedMedicine: () => void;
  openAddModalSignal: number;
}

type InventoryFilter =
  | 'all'
  | 'expired'
  | 'expiring_soon'
  | 'expiring_12m'
  | 'low_stock'
  | 'healthy';

export function AdminDashboard({
  section,
  medicines,
  sales,
  staffList,
  staffInvites,
  currentUser,
  focusedMedicineId,
  onClearFocusedMedicine,
  openAddModalSignal,
}: AdminDashboardProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<PharmacyDepartmentId>('all');
  const [subcategoryFilter, setSubcategoryFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState<InventoryFilter>('all');
  const [classificationFilter, setClassificationFilter] = useState('All');
  const [manufacturerFilter, setManufacturerFilter] = useState('All');
  const [onlyWithImages, setOnlyWithImages] = useState(false);
  const [inventoryViewMode, setInventoryViewMode] = useState<
    'cards' | 'batches' | 'by_manufacturer'
  >('cards');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState<Medicine | null>(null);
  const [selectedReferenceItem, setSelectedReferenceItem] =
    useState<DrugReferenceEntry | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [restockBusyId, setRestockBusyId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [seedingCatalog150, setSeedingCatalog150] = useState(false);
  const [catalogNotice, setCatalogNotice] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<{
    src: string;
    title: string;
    subtitle: string;
    price: number;
    medicine?: Medicine;
  } | null>(null);
  const [editingImageMed, setEditingImageMed] = useState<Medicine | null>(null);
  const [draftImageUrl, setDraftImageUrl] = useState('');
  const [imageError, setImageError] = useState<string | null>(null);
  const [processingImage, setProcessingImage] = useState(false);
  const [savingImage, setSavingImage] = useState(false);
  const imageFileInputRef = useRef<HTMLInputElement | null>(null);
  const [priceCheckMed, setPriceCheckMed] = useState<Medicine | null>(null);
  const [priceSuggestion, setPriceSuggestion] = useState<OnlinePriceSuggestion | null>(null);
  const [checkingPrice, setCheckingPrice] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [applyingPrice, setApplyingPrice] = useState(false);

  const [salesSearch, setSalesSearch] = useState('');
  const [salesDateFilter, setSalesDateFilter] = useState('');
  const [expandedSaleId, setExpandedSaleId] = useState<string | null>(null);
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('seller');
  const [inviting, setInviting] = useState(false);
  const [inviteMessage, setInviteMessage] = useState<string | null>(null);

  useEffect(() => {
    if (openAddModalSignal > 0) {
      setEditingMed(null);
      setSelectedReferenceItem(null);
      setModalOpen(true);
    }
  }, [openAddModalSignal]);

  useEffect(() => {
    if (focusedMedicineId) {
      const med = medicines.find((m) => m.id === focusedMedicineId);
      if (med) {
        setSearchTerm(med.sku);
        setDepartmentFilter('all');
        setSubcategoryFilter('All');
        setStatusFilter('all');
        setClassificationFilter('All');
        setManufacturerFilter('All');
        setOnlyWithImages(false);
      }
      onClearFocusedMedicine();
    }
  }, [focusedMedicineId, medicines, onClearFocusedMedicine]);

  const manufacturers = useMemo(() => {
    const set = new Set(medicines.map((m) => m.manufacturer.trim()).filter(Boolean));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [medicines]);

  const starter150Catalog = useMemo(() => getStarter150Catalog(), []);

  const missing150Count = useMemo(() => {
    const existingSkus = new Set(medicines.map((m) => m.sku.trim().toUpperCase()));
    const existingIds = new Set(medicines.map((m) => m.id));
    return starter150Catalog.filter(
      (item) =>
        !existingSkus.has(item.sku.trim().toUpperCase()) && !existingIds.has(item.id)
    ).length;
  }, [medicines, starter150Catalog]);

  const medicinesWithTaxonomy = useMemo(
    () =>
      medicines.map((med) => ({
        med,
        taxonomy: resolveProductTaxonomy(med),
      })),
    [medicines]
  );

  const inventoryStats = useMemo(() => {
    let totalUnits = 0;
    let expiredCount = 0;
    let expiringSoonCount = 0;
    let lowStockCount = 0;
    let inventoryCostValue = 0;
    const deptCounts = new Map<Exclude<PharmacyDepartmentId, 'all'>, number>();
    const subCounts = new Map<string, number>();

    for (const dept of PHARMACY_DEPARTMENTS) {
      deptCounts.set(dept.id, 0);
    }

    for (const { med: m, taxonomy } of medicinesWithTaxonomy) {
      totalUnits += m.quantity;
      inventoryCostValue += m.quantity * m.costPrice;
      const exp = getExpiryStatus(m.expirationDate);
      if (exp.daysLeft < 0 && m.quantity > 0) expiredCount += 1;
      else if (exp.daysLeft >= 0 && exp.daysLeft <= 30 && m.quantity > 0) expiringSoonCount += 1;
      if (m.quantity <= m.minStockLevel) lowStockCount += 1;

      deptCounts.set(
        taxonomy.departmentId,
        (deptCounts.get(taxonomy.departmentId) ?? 0) + 1
      );
      const subKey = `${taxonomy.departmentId}::${taxonomy.subcategory}`;
      subCounts.set(subKey, (subCounts.get(subKey) ?? 0) + 1);
    }

    return {
      totalSkus: medicines.length,
      totalUnits,
      expiredCount,
      expiringSoonCount,
      lowStockCount,
      inventoryCostValue,
      deptCounts,
      subCounts,
    };
  }, [medicines.length, medicinesWithTaxonomy]);

  const activeDepartment =
    departmentFilter === 'all' ? null : DEPARTMENT_BY_ID.get(departmentFilter) ?? null;

  const filteredMedicines = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const matched = medicinesWithTaxonomy
      .filter(({ med: m, taxonomy }) => {
        const classification = getProductClassification(m);

        if (departmentFilter !== 'all' && taxonomy.departmentId !== departmentFilter) {
          return false;
        }
        if (subcategoryFilter !== 'All' && taxonomy.subcategory !== subcategoryFilter) {
          return false;
        }
        if (classificationFilter !== 'All' && classification !== classificationFilter) return false;
        if (manufacturerFilter !== 'All' && m.manufacturer !== manufacturerFilter) return false;

        if (onlyWithImages && !resolveMedicineImageUrl(m)) return false;

        const exp = getExpiryStatus(m.expirationDate);
        if (statusFilter === 'expired' && !(exp.daysLeft < 0 && m.quantity > 0)) return false;
        if (
          statusFilter === 'expiring_soon' &&
          !(exp.daysLeft >= 0 && exp.daysLeft <= 30 && m.quantity > 0)
        ) {
          return false;
        }
        if (
          statusFilter === 'expiring_12m' &&
          !(exp.daysLeft <= 365)
        ) {
          return false;
        }
        if (statusFilter === 'low_stock' && m.quantity > m.minStockLevel) return false;
        if (
          statusFilter === 'healthy' &&
          (exp.daysLeft <= 30 || m.quantity <= m.minStockLevel)
        ) {
          return false;
        }

        if (!q) return true;
        return (
          m.name.toLowerCase().includes(q) ||
          m.genericName.toLowerCase().includes(q) ||
          m.sku.toLowerCase().includes(q) ||
          m.batchNumber.toLowerCase().includes(q) ||
          m.manufacturer.toLowerCase().includes(q) ||
          m.category.toLowerCase().includes(q) ||
          taxonomy.departmentLabel.toLowerCase().includes(q) ||
          taxonomy.subcategory.toLowerCase().includes(q) ||
          classification.toLowerCase().includes(q)
        );
      })
      .map(({ med }) => med);

    if (
      statusFilter === 'expired' ||
      statusFilter === 'expiring_soon' ||
      statusFilter === 'expiring_12m'
    ) {
      return [...matched].sort(
        (a, b) =>
          getExpiryStatus(a.expirationDate).daysLeft -
          getExpiryStatus(b.expirationDate).daysLeft
      );
    }

    return matched;
  }, [
    medicinesWithTaxonomy,
    searchTerm,
    departmentFilter,
    subcategoryFilter,
    statusFilter,
    classificationFilter,
    manufacturerFilter,
    onlyWithImages,
  ]);

  const manufacturerGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        manufacturer: string;
        items: Medicine[];
        totalPcs: number;
        totalCostValue: number;
        totalRetailValue: number;
      }
    >();

    for (const med of filteredMedicines) {
      const mfr = med.manufacturer.trim() || 'Unspecified Manufacturer';
      const existing = map.get(mfr);
      if (existing) {
        existing.items.push(med);
        existing.totalPcs += med.quantity;
        existing.totalCostValue += med.quantity * med.costPrice;
        existing.totalRetailValue += med.quantity * med.sellingPrice;
      } else {
        map.set(mfr, {
          manufacturer: mfr,
          items: [med],
          totalPcs: med.quantity,
          totalCostValue: med.quantity * med.costPrice,
          totalRetailValue: med.quantity * med.sellingPrice,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.manufacturer.localeCompare(b.manufacturer)
    );
  }, [filteredMedicines]);

  const filteredSales = useMemo(() => {
    const q = salesSearch.trim().toLowerCase();
    return sales.filter((s) => {
      if (salesDateFilter && s.saleDate !== salesDateFilter) return false;
      if (!q) return true;
      return (
        s.receiptNumber.toLowerCase().includes(q) ||
        s.sellerName.toLowerCase().includes(q) ||
        s.customerLabel.toLowerCase().includes(q) ||
        s.items.some((i) => i.medicineName.toLowerCase().includes(q))
      );
    });
  }, [sales, salesSearch, salesDateFilter]);

  const handleSaveMedicine = async (values: MedicineFormValues) => {
    if (editingMed) {
      await updateMedicine(editingMed.id, values);
    } else {
      await addMedicine(values, currentUser.uid);
    }
  };

  const handleQuickRestock = async (med: Medicine, delta: number) => {
    setRestockBusyId(med.id);
    try {
      await updateMedicine(med.id, { quantity: med.quantity + delta });
    } finally {
      setRestockBusyId(null);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedSampleData(currentUser.uid, currentUser.displayName);
    } finally {
      setSeeding(false);
    }
  };

  const handleLoad150Catalog = async () => {
    setSeedingCatalog150(true);
    setCatalogNotice(null);
    try {
      const added = await seedStarterCatalog150(currentUser.uid, medicines);
      if (added > 0) {
        setCatalogNotice(
          `Added ${added} products across all 15 pharmacy categories to live inventory.`
        );
      } else {
        setCatalogNotice('All 150 starter products are already in your inventory.');
      }
    } finally {
      setSeedingCatalog150(false);
    }
  };

  const openInventoryImageEditor = (med: Medicine) => {
    setEditingImageMed(med);
    setDraftImageUrl(resolveMedicineImageUrl(med) || '');
    setImageError(null);
  };

  const handleInventoryImageFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setImageError('Please select a valid image file (PNG, JPG, WebP, or SVG).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setImageError('Image file is too large. Please pick an image under 10 MB.');
      return;
    }

    setProcessingImage(true);
    setImageError(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, 420);
      if (compressed.length > 500_000) {
        setImageError('Compressed image is still too large. Please choose a smaller photo.');
        return;
      }
      setDraftImageUrl(compressed);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Unable to process the selected image.'
      );
    } finally {
      setProcessingImage(false);
    }
  };

  const handleSaveInventoryImage = async () => {
    if (!editingImageMed) return;
    const clean = draftImageUrl.trim();
    if (!clean) {
      setImageError('Please upload an image file or paste a valid image URL.');
      return;
    }

    setSavingImage(true);
    setImageError(null);
    try {
      await updateMedicine(editingImageMed.id, { imageUrl: clean });
      setEditingImageMed(null);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Failed to save product photo.'
      );
    } finally {
      setSavingImage(false);
    }
  };

  const handleClearInventoryImage = async () => {
    if (!editingImageMed) return;
    setSavingImage(true);
    setImageError(null);
    try {
      await updateMedicine(editingImageMed.id, { imageUrl: '' });
      setEditingImageMed(null);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Failed to reset product photo.'
      );
    } finally {
      setSavingImage(false);
    }
  };

  const handleOpenInventoryPriceCheck = async (
    med: Medicine,
    forceRefresh = false
  ) => {
    setPriceCheckMed(med);
    setPriceError(null);
    if (forceRefresh || priceCheckMed?.id !== med.id) {
      setPriceSuggestion(null);
    }

    setCheckingPrice(true);
    try {
      const result = await fetchOnlinePriceSuggestion(
        {
          name: med.name,
          genericName: med.genericName,
          strength: med.strength,
          dosageForm: med.dosageForm,
          manufacturer: med.manufacturer,
          banigPerBox: med.banigPerBox,
          pcsPerBanig: med.pcsPerBanig,
          costPrice: med.costPrice,
          currentSellingPrice: med.sellingPrice,
        },
        { forceRefresh }
      );
      setPriceSuggestion(result);
    } catch (err) {
      setPriceError(
        err instanceof Error ? err.message : 'Unable to check online pharmacy prices.'
      );
    } finally {
      setCheckingPrice(false);
    }
  };

  const handleApplyInventoryOnlinePrice = async (newSellingPrice: number) => {
    if (!priceCheckMed) return;
    setApplyingPrice(true);
    setPriceError(null);
    try {
      await updateMedicine(priceCheckMed.id, { sellingPrice: newSellingPrice });
      setCatalogNotice(
        `Updated retail price of ${priceCheckMed.name} (${priceCheckMed.strength}) to ${formatCurrency(newSellingPrice)} / pc based on online SRP.`
      );
      setPriceCheckMed((prev) =>
        prev ? { ...prev, sellingPrice: newSellingPrice } : null
      );
    } catch (err) {
      setPriceError(
        err instanceof Error ? err.message : 'Failed to update retail price.'
      );
    } finally {
      setApplyingPrice(false);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailCheck = validateEmailFormat(inviteEmail);
    if (!emailCheck.isValid) {
      setInviteMessage(emailCheck.message);
      return;
    }
    setInviting(true);
    setInviteMessage(null);
    try {
      await inviteStaffMember({
        email: emailCheck.normalizedEmail,
        displayName: inviteName.trim() || emailCheck.normalizedEmail.split('@')[0],
        role: inviteRole,
        adminUid: currentUser.uid,
      });
      setInviteEmail('');
      setInviteName('');
      setInviteMessage(`Staff pre-authorization saved for ${emailCheck.normalizedEmail}.`);
    } finally {
      setInviting(false);
    }
  };

  if (section === 'product_reference') {
    return (
      <>
        <ProductReferenceView
          medicines={medicines}
          onAddFromReference={(item) => {
            setEditingMed(null);
            setSelectedReferenceItem(item);
            setModalOpen(true);
          }}
        />
        <MedicineModal
          key={
            editingMed
              ? editingMed.id
              : selectedReferenceItem
              ? `ref_${selectedReferenceItem.sku}_${modalOpen}`
              : modalOpen
              ? 'new_med_open'
              : 'new_med_closed'
          }
          open={modalOpen}
          editingMedicine={editingMed}
          initialReferenceItem={selectedReferenceItem}
          existingManufacturers={manufacturers}
          onClose={() => {
            setModalOpen(false);
            setEditingMed(null);
            setSelectedReferenceItem(null);
          }}
          onSubmit={handleSaveMedicine}
        />
      </>
    );
  }

  if (section === 'retail_pricing') {
    return <RetailPricingView medicines={medicines} />;
  }

  if (section === 'expiry_tracker') {
    return (
      <>
        <ExpiryTrackerView
          medicines={medicines}
          onEditMedicine={(med) => {
            setEditingMed(med);
            setSelectedReferenceItem(null);
            setModalOpen(true);
          }}
        />
        <MedicineModal
          key={editingMed ? editingMed.id : modalOpen ? 'new_med_open' : 'new_med_closed'}
          open={modalOpen}
          editingMedicine={editingMed}
          existingManufacturers={manufacturers}
          onClose={() => {
            setModalOpen(false);
            setEditingMed(null);
            setSelectedReferenceItem(null);
          }}
          onSubmit={handleSaveMedicine}
        />
      </>
    );
  }

  if (section === 'analytics') {
    return <SalesAnalyticsView sales={sales} medicines={medicines} />;
  }

  if (section === 'sales_history') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">All Sales History</h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Immutable pharmacy checkout ledger across all seller counters with line-item profit attribution.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input
              type="date"
              value={salesDateFilter}
              onChange={(e) => setSalesDateFilter(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
            {salesDateFilter && (
              <button
                type="button"
                onClick={() => setSalesDateFilter('')}
                className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Clear Date
              </button>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
            <div className="relative flex-1 sm:max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={salesSearch}
                onChange={(e) => setSalesSearch(e.target.value)}
                placeholder="Search receipt #, medication, seller, or customer..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
            <span className="text-xs text-slate-500 tabular-nums shrink-0">
              {filteredSales.length} receipt(s)
            </span>
          </div>

          {filteredSales.length === 0 ? (
            <div className="p-12 text-center">
              <Receipt className="w-8 h-8 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-medium text-slate-900">No sales records found</p>
              <p className="text-xs text-slate-500 mt-1">
                Completed checkouts from Seller POS will appear here in real time.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Sales Cards (< md) */}
              <div className="md:hidden divide-y divide-slate-200">
                {filteredSales.map((sale) => {
                  const expanded = expandedSaleId === sale.id;
                  const confirmingVoid = confirmVoidId === sale.id;

                  return (
                    <div key={sale.id} className="p-4 space-y-2.5">
                      <div
                        onClick={() => setExpandedSaleId(expanded ? null : sale.id)}
                        className="flex items-start justify-between gap-3 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-sm font-semibold text-slate-900 truncate">
                            {sale.receiptNumber}
                          </p>
                          <p className="text-xs font-mono text-slate-500 tabular-nums mt-0.5">
                            {sale.saleDate} · {String(sale.saleHour).padStart(2, '0')}:00
                          </p>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <p className="font-mono text-sm font-semibold text-slate-900">
                            {formatCurrency(sale.totalRevenue)}
                          </p>
                          <p className="font-mono text-xs font-semibold text-emerald-700">
                            +{formatCurrency(sale.totalProfit)} profit
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                        <span className="truncate">
                          {sale.sellerName} · {sale.customerLabel} ({sale.paymentMethod})
                        </span>
                        <span className="font-mono tabular-nums">{sale.itemCount} unit(s)</span>
                      </div>

                      {expanded && (
                        <div className="pt-2 border-t border-slate-200 space-y-1 text-xs text-slate-600">
                          {sale.items.map((item, idx) => (
                            <p key={`${sale.id}_mi_${idx}`} className="tabular-nums">
                              {item.medicineName} ({item.batchNumber}) × {item.quantity} — Rev{' '}
                              {formatCurrency(item.lineRevenue)} · Profit{' '}
                              {formatCurrency(item.lineProfit)}
                            </p>
                          ))}
                          {sale.amountTendered !== undefined && (
                            <p className="pt-1 text-slate-500 tabular-nums">
                              Buyer Paid {formatCurrency(sale.amountTendered)} · Change{' '}
                              {formatCurrency(sale.changeDue ?? 0)}
                            </p>
                          )}
                        </div>
                      )}

                      <div className="pt-1 flex items-center justify-between gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => setExpandedSaleId(expanded ? null : sale.id)}
                          className="text-slate-600 font-medium underline cursor-pointer"
                        >
                          {expanded ? 'Hide line items' : `View ${sale.items.length} item(s)`}
                        </button>

                        {sale.status === 'voided' ? (
                          <span className="font-medium text-red-700">Voided</span>
                        ) : confirmingVoid ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await voidSale(sale.id);
                                setConfirmVoidId(null);
                              }}
                              className="px-2.5 py-1 bg-red-600 text-white rounded font-medium cursor-pointer"
                            >
                              Confirm Void
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmVoidId(null)}
                              className="text-slate-600 hover:text-slate-900 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-3">
                            <span className="font-medium text-emerald-700">Completed</span>
                            <button
                              type="button"
                              onClick={() => setConfirmVoidId(sale.id)}
                              className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600 cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" />
                              Void
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop & Tablet Table (md+) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <th className="py-2.5 px-4">Receipt</th>
                      <th className="py-2.5 px-3">Date &amp; Hour</th>
                      <th className="py-2.5 px-3">Seller</th>
                      <th className="py-2.5 px-3">Payment / Ref</th>
                      <th className="py-2.5 px-3 text-right">Units</th>
                      <th className="py-2.5 px-3 text-right">Revenue</th>
                      <th className="py-2.5 px-3 text-right">Profit</th>
                      <th className="py-2.5 px-4 text-right">Status / Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {filteredSales.map((sale) => {
                      const expanded = expandedSaleId === sale.id;
                      const confirmingVoid = confirmVoidId === sale.id;

                      return (
                        <tr
                          key={sale.id}
                          className="hover:bg-slate-50/80 transition-colors"
                        >
                          <td
                            onClick={() => setExpandedSaleId(expanded ? null : sale.id)}
                            className="py-3 px-4 align-top cursor-pointer"
                          >
                            <p className="font-mono font-medium text-slate-900">
                              {sale.receiptNumber}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {expanded ? 'Hide line items' : `${sale.items.length} line item(s)`}
                            </p>
                            {expanded && (
                              <div className="mt-2 pt-2 border-t border-slate-200 space-y-1 text-xs text-slate-600">
                                {sale.items.map((item, idx) => (
                                  <p key={`${sale.id}_i_${idx}`} className="tabular-nums">
                                    {item.medicineName} ({item.batchNumber}) × {item.quantity} — Rev{' '}
                                    {formatCurrency(item.lineRevenue)} · Profit{' '}
                                    {formatCurrency(item.lineProfit)}
                                  </p>
                                ))}
                                {sale.amountTendered !== undefined && (
                                  <p className="pt-1 text-slate-500 tabular-nums">
                                    Buyer Paid {formatCurrency(sale.amountTendered)} · Change{' '}
                                    {formatCurrency(sale.changeDue ?? 0)}
                                  </p>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 align-top text-xs font-mono text-slate-700 tabular-nums">
                            {sale.saleDate} · {String(sale.saleHour).padStart(2, '0')}:00
                          </td>
                          <td className="py-3 px-3 align-top text-xs text-slate-700">
                            {sale.sellerName}
                          </td>
                          <td className="py-3 px-3 align-top text-xs text-slate-600">
                            <p className="text-slate-800">{sale.customerLabel}</p>
                            <p className="text-slate-500">{sale.paymentMethod}</p>
                          </td>
                          <td className="py-3 px-3 align-top text-right font-mono tabular-nums text-slate-700">
                            {sale.itemCount}
                          </td>
                          <td className="py-3 px-3 align-top text-right font-mono tabular-nums text-slate-900">
                            {formatCurrency(sale.totalRevenue)}
                          </td>
                          <td className="py-3 px-3 align-top text-right font-mono font-semibold tabular-nums text-emerald-700">
                            {formatCurrency(sale.totalProfit)}
                          </td>
                          <td className="py-3 px-4 align-top text-right text-xs">
                            {sale.status === 'voided' ? (
                              <span className="font-medium text-red-700">Voided</span>
                            ) : confirmingVoid ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await voidSale(sale.id);
                                    setConfirmVoidId(null);
                                  }}
                                  className="px-2 py-1 bg-red-600 text-white rounded font-medium cursor-pointer"
                                >
                                  Confirm Void
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmVoidId(null)}
                                  className="text-slate-600 hover:text-slate-900 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-3">
                                <span className="font-medium text-emerald-700">Completed</span>
                                <button
                                  type="button"
                                  onClick={() => setConfirmVoidId(sale.id)}
                                  title="Void transaction"
                                  className="text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                                >
                                  <Ban className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  if (section === 'staff') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Staff &amp; Role Access</h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Assign Admin or Seller roles. Sellers can search inventory and run POS checkout only; Admins manage stock, pricing, and profit analytics.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Registered Pharmacy Staff ({staffList.length})
                </h2>
              </div>
            </div>

            {/* Mobile Staff Cards (< md) */}
            <div className="md:hidden divide-y divide-slate-200">
              {staffList.map((member) => {
                const isSelf = member.uid === currentUser.uid;
                return (
                  <div key={member.uid} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-slate-900 truncate">
                          {member.displayName} {isSelf ? '(You)' : ''}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{member.email}</p>
                      </div>
                      <span
                        className={`text-xs font-medium shrink-0 ${
                          member.active ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {member.active ? 'Active' : 'Suspended'}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <select
                        value={member.role}
                        disabled={isSelf}
                        onChange={(e) =>
                          updateStaffMember(member.uid, {
                            role: e.target.value as UserRole,
                          })
                        }
                        className="flex-1 min-h-[38px] px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-md bg-white disabled:opacity-60"
                      >
                        <option value="admin">Admin</option>
                        <option value="seller">Seller (POS Only)</option>
                      </select>
                      <button
                        type="button"
                        disabled={isSelf}
                        onClick={() =>
                          updateStaffMember(member.uid, { active: !member.active })
                        }
                        className="min-h-[38px] px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-100 disabled:opacity-40 cursor-pointer shrink-0"
                      >
                        {member.active ? 'Suspend' : 'Reactivate'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop & Tablet Staff Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Staff Member</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Access Status</th>
                    <th className="py-2.5 px-4 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {staffList.map((member) => {
                    const isSelf = member.uid === currentUser.uid;
                    return (
                      <tr key={member.uid} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">
                            {member.displayName} {isSelf ? '(You)' : ''}
                          </p>
                          <p className="text-xs text-slate-500">{member.email}</p>
                        </td>
                        <td className="py-3 px-3">
                          <select
                            value={member.role}
                            disabled={isSelf}
                            onChange={(e) =>
                              updateStaffMember(member.uid, {
                                role: e.target.value as UserRole,
                              })
                            }
                            className="px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-md bg-white disabled:opacity-60"
                          >
                            <option value="admin">Admin</option>
                            <option value="seller">Seller (POS Only)</option>
                          </select>
                        </td>
                        <td className="py-3 px-3 text-xs font-medium">
                          <span
                            className={
                              member.active ? 'text-emerald-700' : 'text-red-700'
                            }
                          >
                            {member.active ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() =>
                              updateStaffMember(member.uid, { active: !member.active })
                            }
                            className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-md hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                          >
                            {member.active ? 'Suspend' : 'Reactivate'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <form
              onSubmit={handleInviteSubmit}
              className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
            >
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-emerald-700" />
                <h2 className="text-sm font-semibold text-slate-900">
                  Pre-Authorize Staff Email
                </h2>
              </div>

              {inviteMessage && (
                <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
                  {inviteMessage}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Staff Email Address
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="pharmacist@clinic.org"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
                {inviteEmail.trim().length > 0 && (
                  <p className="text-[11px] mt-1 font-medium">
                    {validateEmailFormat(inviteEmail).isValid ? (
                      <span className="text-emerald-700">✓ Valid email format</span>
                    ) : (
                      <span className="text-amber-700">{validateEmailFormat(inviteEmail).message}</span>
                    )}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Staff Display Name
                </label>
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Dr. Elena Vance"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Assigned Role
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
                >
                  <option value="seller">Seller (POS Counter Only)</option>
                  <option value="admin">Admin (Full Console)</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={inviting}
                className="w-full py-2 px-4 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {inviting ? 'Saving...' : 'Authorize Email'}
              </button>
            </form>

            {staffInvites.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-200">
                  <h3 className="text-xs font-semibold text-slate-900">
                    Pending Pre-Authorizations ({staffInvites.length})
                  </h3>
                </div>
                <div className="divide-y divide-slate-200">
                  {staffInvites.map((inv) => (
                    <div
                      key={inv.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">
                          {inv.displayName}
                        </p>
                        <p className="text-slate-500 truncate">
                          {inv.email} · {inv.role}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteStaffInvite(inv.id)}
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label="Remove invite"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Default: Inventory & Batches Section (Admin-only product management)
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Inventory &amp; Batch Expiration Control
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Add products, monitor live stock deductions from Seller POS, and manage expiring batches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {missing150Count > 0 && (
            <button
              type="button"
              onClick={handleLoad150Catalog}
              disabled={seedingCatalog150 || seeding}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5" />
              {seedingCatalog150
                ? 'Adding 150 Products...'
                : missing150Count === 150
                ? 'Load 150 Products (15 Categories)'
                : `Load +${missing150Count} Missing Catalog Products`}
            </button>
          )}
          {medicines.length === 0 && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding || seedingCatalog150}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Loading Sample Data...' : 'Load Sample (12) + Sales'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingMed(null);
              setSelectedReferenceItem(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <PackagePlus className="w-4 h-4" />
            Add Medicine
          </button>
        </div>
      </div>

      {catalogNotice && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs text-emerald-900">
          <span className="font-medium">{catalogNotice}</span>
          <button
            type="button"
            onClick={() => setCatalogNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 font-semibold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 15 Pharmacy Departments Filter Grid (matches Product Reference) */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Browse Inventory by Pharmacy Department ({PHARMACY_DEPARTMENTS.length} Categories)
          </p>
          <button
            type="button"
            onClick={() => {
              setDepartmentFilter('all');
              setSubcategoryFilter('All');
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              departmentFilter === 'all'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
            }`}
          >
            <span>All Inventory</span>
            <span className="font-mono tabular-nums">({inventoryStats.totalSkus})</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {PHARMACY_DEPARTMENTS.map((dept) => {
            const count = inventoryStats.deptCounts.get(dept.id) ?? 0;
            const isSelected = departmentFilter === dept.id;
            return (
              <button
                key={dept.id}
                type="button"
                onClick={() => {
                  setDepartmentFilter(isSelected ? 'all' : dept.id);
                  setSubcategoryFilter('All');
                }}
                className={`text-left px-3.5 py-3 rounded-xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-500/20'
                    : 'bg-white border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    <span className="text-slate-400 font-mono mr-1">{dept.number}.</span>
                    {dept.shortLabel}
                  </p>
                  <span
                    className={`text-xs font-mono font-bold tabular-nums shrink-0 ${
                      isSelected
                        ? 'text-emerald-800'
                        : count > 0
                        ? 'text-slate-800'
                        : 'text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1 truncate">
                  {dept.description}
                </p>
              </button>
            );
          })}
        </div>

        {activeDepartment && (
          <div className="bg-emerald-50/50 border border-emerald-200 rounded-xl p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold text-emerald-950">
                {activeDepartment.number}. {activeDepartment.label} — Subcategories
              </p>
              {subcategoryFilter !== 'All' && (
                <button
                  type="button"
                  onClick={() => setSubcategoryFilter('All')}
                  className="text-[11px] font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  Show All Subcategories
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSubcategoryFilter('All')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                  subcategoryFilter === 'All'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                }`}
              >
                All ({inventoryStats.deptCounts.get(activeDepartment.id) ?? 0})
              </button>
              {activeDepartment.subcategories.map((sub) => {
                const subCount =
                  inventoryStats.subCounts.get(`${activeDepartment.id}::${sub}`) ?? 0;
                const active = subcategoryFilter === sub;
                return (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSubcategoryFilter(active ? 'All' : sub)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-emerald-300'
                    }`}
                  >
                    {sub}{' '}
                    <span className="font-mono text-[11px] opacity-80">({subCount})</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Compact Stock & Expiry Health Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Inventory Cost Value</p>
            <p className="text-base font-bold text-slate-900 font-mono tabular-nums mt-0.5">
              {formatCurrency(inventoryStats.inventoryCostValue)}
            </p>
          </div>
          <span className="text-[11px] text-slate-500 tabular-nums">
            {inventoryStats.totalUnits.toLocaleString()} pcs total
          </span>
        </div>

        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === 'expiring_soon' ? 'all' : 'expiring_soon')
          }
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors"
        >
          <div>
            <p className="text-xs font-medium text-slate-500">Expiry Alerts (&le;30d)</p>
            <p
              className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                inventoryStats.expiredCount > 0
                  ? 'text-red-700'
                  : inventoryStats.expiringSoonCount > 0
                  ? 'text-amber-700'
                  : 'text-emerald-700'
              }`}
            >
              {inventoryStats.expiredCount + inventoryStats.expiringSoonCount}
            </p>
          </div>
          <span className="text-[11px] text-slate-500 tabular-nums">
            {inventoryStats.expiredCount} exp · {inventoryStats.expiringSoonCount} soon
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            setStatusFilter(statusFilter === 'low_stock' ? 'all' : 'low_stock')
          }
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors"
        >
          <div>
            <p className="text-xs font-medium text-slate-500">Low / Out of Stock</p>
            <p
              className={`text-base font-bold font-mono tabular-nums mt-0.5 ${
                inventoryStats.lowStockCount > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {inventoryStats.lowStockCount}
            </p>
          </div>
          <span className="text-[11px] text-slate-500">At or below min level</span>
        </button>
      </div>

      {/* Inventory Browser */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="relative flex-1 lg:max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search milk, vitamins, OTC, Rx, generic, SKU, batch, or maker..."
                className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={onlyWithImages}
                  onChange={(e) => setOnlyWithImages(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                />
                With Photo Only
              </label>

              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setInventoryViewMode('cards')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    inventoryViewMode === 'cards'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Card Grid
                </button>
                <button
                  type="button"
                  onClick={() => setInventoryViewMode('batches')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    inventoryViewMode === 'batches'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  Table View
                </button>
                <button
                  type="button"
                  onClick={() => setInventoryViewMode('by_manufacturer')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    inventoryViewMode === 'by_manufacturer'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5" />
                  By Manufacturer ({manufacturerGroups.length})
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
              <select
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value as PharmacyDepartmentId);
                  setSubcategoryFilter('All');
                }}
                className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="all">All 15 Departments</option>
                {PHARMACY_DEPARTMENTS.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.number}. {dept.label}
                  </option>
                ))}
              </select>

              <select
                value={classificationFilter}
                onChange={(e) => setClassificationFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="All">All Product Classifications</option>
                {PRODUCT_CLASSIFICATIONS.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>

              <select
                value={manufacturerFilter}
                onChange={(e) => setManufacturerFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg"
              >
                <option value="All">All Drug Manufacturers ({manufacturers.length})</option>
                {manufacturers.map((mfr) => (
                  <option key={mfr} value={mfr}>
                    {mfr}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {(
                [
                  ['all', 'All'],
                  ['expired', 'Expired'],
                  ['expiring_soon', 'Expiring ≤30d'],
                  ['expiring_12m', 'Expiring ≤12M'],
                  ['low_stock', 'Low Stock'],
                  ['healthy', 'Healthy'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="tabular-nums">
              Showing <strong className="text-slate-900">{filteredMedicines.length}</strong> of{' '}
              {inventoryStats.totalSkus} inventory items
            </span>
            {(searchTerm ||
              departmentFilter !== 'all' ||
              subcategoryFilter !== 'All' ||
              statusFilter !== 'all' ||
              classificationFilter !== 'All' ||
              manufacturerFilter !== 'All' ||
              onlyWithImages) && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setDepartmentFilter('all');
                  setSubcategoryFilter('All');
                  setStatusFilter('all');
                  setClassificationFilter('All');
                  setManufacturerFilter('All');
                  setOnlyWithImages(false);
                }}
                className="text-emerald-700 font-semibold hover:underline cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>

        {medicines.length === 0 ? (
          <div className="p-12 text-center">
            <PackagePlus className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-900">
              No products in inventory yet
            </p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              Load the 150-product starter catalog covering all 15 pharmacy departments or add your first medication batch manually.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleLoad150Catalog}
                disabled={seedingCatalog150 || seeding}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg cursor-pointer disabled:opacity-50"
              >
                <Database className="w-4 h-4" />
                {seedingCatalog150
                  ? 'Loading 150 Products...'
                  : 'Load 150 Products (15 Categories)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingMed(null);
                  setSelectedReferenceItem(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                <PackagePlus className="w-4 h-4" />
                Add Manually
              </button>
              <button
                type="button"
                onClick={handleSeed}
                disabled={seeding || seedingCatalog150}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer disabled:opacity-50"
              >
                <Database className="w-4 h-4" />
                {seeding ? 'Seeding Database...' : 'Load Sample (12) + Sales'}
              </button>
            </div>
          </div>
        ) : filteredMedicines.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">No products match this filter</p>
            <p className="text-xs text-slate-500 mt-1">
              Clear your search or reset filters to view full inventory.
            </p>
          </div>
        ) : inventoryViewMode === 'cards' ? (
          <div className="p-4 sm:p-5 bg-slate-50/50 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredMedicines.map((med) => {
              const expiry = getExpiryStatus(med.expirationDate);
              const stock = getStockStatus(med.quantity, med.minStockLevel);
              const classification = getProductClassification(med);
              const packaging = getStockPackagingBreakdown(
                med.quantity,
                med.banigPerBox,
                med.pcsPerBanig
              );
              const restockDelta = packaging.hasPackaging ? packaging.pcsPerBox : 25;
              const confirmingDelete = confirmDeleteId === med.id;
              const productImg = resolveMedicineImageUrl(med);
              const taxonomy = resolveProductTaxonomy(med);

              return (
                <div
                  key={med.id}
                  className={`bg-white border rounded-xl p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                    expiry.status === 'expired'
                      ? 'border-red-200 bg-red-50/20'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-3.5">
                    <div className="shrink-0 flex flex-col items-center gap-1.5">
                      {productImg ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewImage({
                              src: productImg,
                              title: med.name,
                              subtitle: `${med.genericName} · ${med.strength} ${med.dosageForm} (${med.manufacturer})`,
                              price: med.sellingPrice,
                              medicine: med,
                            })
                          }
                          className="relative group w-16 h-16 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center overflow-hidden cursor-pointer hover:border-emerald-400 transition-colors"
                          title="Click to zoom packaging photo"
                        >
                          <img
                            src={productImg}
                            alt={`${med.name} packaging`}
                            className="w-full h-full object-contain"
                          />
                          <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <Maximize2 className="w-3.5 h-3.5 text-white drop-shadow" />
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openInventoryImageEditor(med)}
                          className="w-16 h-16 rounded-lg bg-slate-50 border border-dashed border-slate-300 hover:border-emerald-400 hover:bg-emerald-50/40 p-1 flex items-center justify-center cursor-pointer transition-colors"
                          title="Upload product image"
                        >
                          <Package className="w-5 h-5 text-slate-300" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openInventoryImageEditor(med)}
                        className={`w-16 inline-flex items-center justify-center gap-1 py-1 text-[10px] font-semibold rounded-md border transition-colors cursor-pointer ${
                          med.imageUrl
                            ? 'text-emerald-800 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                            : 'text-slate-600 bg-slate-50 border-slate-200 hover:text-emerald-800 hover:bg-emerald-50 hover:border-emerald-200'
                        }`}
                        title="Change or upload product picture"
                      >
                        <Camera className="w-3 h-3 shrink-0" />
                        <span>{productImg ? 'Change' : 'Upload'}</span>
                      </button>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                          {med.name}
                        </h3>
                        <span
                          className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${taxonomy.badgeClass}`}
                        >
                          {taxonomy.badgeLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {med.genericName} · <span className="font-medium">{med.strength}</span>{' '}
                        {med.dosageForm}
                      </p>
                      <p className="text-[11px] font-medium text-emerald-800 mt-1 truncate">
                        {med.manufacturer} · {taxonomy.subcategory}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums">
                      <span
                        className={`font-mono font-semibold ${
                          stock.status === 'out_of_stock'
                            ? 'text-red-700'
                            : stock.status === 'low_stock'
                            ? 'text-amber-700'
                            : 'text-slate-900'
                        }`}
                      >
                        {med.quantity.toLocaleString()} / {med.minStockLevel.toLocaleString()} pcs
                      </span>
                      <span
                        className={`text-[11px] font-medium ${
                          expiry.status === 'expired' || expiry.status === 'critical'
                            ? 'text-red-700'
                            : expiry.status === 'expiring_soon' || expiry.status === 'warning'
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        Exp {med.expirationDate} · {expiry.label}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                      <span className="font-mono text-slate-500 truncate">
                        SKU: <strong className="text-slate-700">{med.sku}</strong> · {med.batchNumber}
                      </span>
                      <span className="text-slate-500 shrink-0">
                        {packaging.hasPackaging
                          ? packaging.summaryLabel
                          : 'Single-unit / bottle'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                    <div className="tabular-nums min-w-0">
                      <p className="text-sm font-mono font-bold text-slate-900">
                        {formatCurrency(med.sellingPrice)}
                        <span className="text-[11px] font-normal text-slate-500"> / pc</span>
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        Cost {formatCurrency(med.costPrice)} · {med.storageLocation}
                      </p>
                    </div>

                    {confirmingDelete ? (
                      <div className="inline-flex items-center gap-1.5 text-xs shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteMedicine(med.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2.5 py-1.5 bg-red-600 text-white rounded-md font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleQuickRestock(med, restockDelta)}
                          disabled={restockBusyId === med.id}
                          title={
                            packaging.hasPackaging
                              ? `Quick restock +1 box (+${restockDelta} pcs)`
                              : 'Quick restock +25 units'
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {packaging.hasPackaging ? '1 Box' : '25'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenInventoryPriceCheck(med)}
                          title="Check online suggested price"
                          aria-label="Check online suggested price"
                          className="p-1.5 text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                        >
                          <Globe className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMed(med);
                            setSelectedReferenceItem(null);
                            setModalOpen(true);
                          }}
                          title="Edit batch"
                          aria-label="Edit batch"
                          className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(med.id)}
                          title="Delete batch"
                          aria-label="Delete batch"
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : inventoryViewMode === 'by_manufacturer' ? (
          <div className="divide-y divide-slate-200">
            {manufacturerGroups.map((group) => (
              <div key={group.manufacturer} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {group.manufacturer}
                      </h3>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {group.items.length} drug batch{group.items.length === 1 ? '' : 'es'} ·{' '}
                        {group.totalPcs.toLocaleString()} total pcs on shelf
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs tabular-nums sm:text-right">
                    <div>
                      <span className="text-slate-400">Cost Val: </span>
                      <span className="font-mono font-semibold text-slate-800">
                        {formatCurrency(group.totalCostValue)}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400">Retail Val: </span>
                      <span className="font-mono font-semibold text-emerald-700">
                        {formatCurrency(group.totalRetailValue)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {group.items.map((med) => {
                    const expiry = getExpiryStatus(med.expirationDate);
                    const stock = getStockStatus(med.quantity, med.minStockLevel);
                    const classification = getProductClassification(med);
                    const packaging = getStockPackagingBreakdown(
                      med.quantity,
                      med.banigPerBox,
                      med.pcsPerBanig
                    );
                    const restockDelta = packaging.hasPackaging ? packaging.pcsPerBox : 25;
                    const productImg = resolveMedicineImageUrl(med);

                    return (
                      <div
                        key={med.id}
                        className={`p-3.5 rounded-lg border border-slate-200 flex items-start justify-between gap-3 ${
                          expiry.status === 'expired' ? 'bg-red-50/40' : 'bg-slate-50/50'
                        }`}
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewImage(
                                productImg
                                  ? {
                                      src: productImg,
                                      title: med.name,
                                      subtitle: `${med.genericName} · ${med.strength} ${med.dosageForm} (${med.manufacturer})`,
                                      price: med.sellingPrice,
                                    }
                                  : null
                              )
                            }
                            className="w-12 h-12 rounded-lg bg-white border border-slate-200 p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs hover:border-emerald-500 cursor-pointer"
                            title="Click to zoom packaging photo"
                          >
                            {productImg ? (
                              <img src={productImg} alt={med.name} className="w-full h-full object-contain" />
                            ) : (
                              <Package className="w-5 h-5 text-slate-300" />
                            )}
                          </button>
                          <div className="min-w-0 space-y-1">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {med.name}
                            </p>
                            <p className="text-xs text-slate-600 truncate">
                              {med.genericName} · {med.strength} {med.dosageForm}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              <span className="font-medium text-emerald-800">{classification}</span>{' '}
                              · {med.category} · <span className="font-mono">{med.sku}</span>
                            </p>
                          <p className="text-xs tabular-nums">
                            <span
                              className={`font-mono font-semibold ${
                                stock.status === 'out_of_stock'
                                  ? 'text-red-700'
                                  : stock.status === 'low_stock'
                                  ? 'text-amber-700'
                                  : 'text-slate-900'
                              }`}
                            >
                              {med.quantity} pcs
                            </span>
                            {packaging.hasPackaging && (
                              <span className="text-slate-500"> · {packaging.summaryLabel}</span>
                            )}
                            <span className="text-slate-400"> · Exp {med.expirationDate}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                          <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                            {formatCurrency(med.sellingPrice)}
                          </span>
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleQuickRestock(med, restockDelta)}
                              disabled={restockBusyId === med.id}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md cursor-pointer disabled:opacity-50"
                            >
                              <Plus className="w-3 h-3" />
                              {packaging.hasPackaging ? '1 Box' : '25'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMed(med);
                                setModalOpen(true);
                              }}
                              aria-label="Edit batch"
                              className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-white border border-slate-200 rounded-md cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* Mobile Inventory Cards (< md) */}
            <div className="md:hidden divide-y divide-slate-200">
              {filteredMedicines.map((med) => {
                const expiry = getExpiryStatus(med.expirationDate);
                const stock = getStockStatus(med.quantity, med.minStockLevel);
                const packaging = getStockPackagingBreakdown(
                  med.quantity,
                  med.banigPerBox,
                  med.pcsPerBanig
                );
                const restockDelta = packaging.hasPackaging ? packaging.pcsPerBox : 25;
                const marginPct =
                  med.sellingPrice > 0
                    ? ((med.sellingPrice - med.costPrice) / med.sellingPrice) * 100
                    : 0;
                const classification = getProductClassification(med);
                const confirmingDelete = confirmDeleteId === med.id;
                const productImg = resolveMedicineImageUrl(med);

                return (
                  <div
                    key={med.id}
                    className={`p-4 space-y-3 ${
                      expiry.status === 'expired' ? 'bg-red-50/40' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewImage(
                              productImg
                                ? {
                                    src: productImg,
                                    title: med.name,
                                    subtitle: `${med.genericName} · ${med.strength} ${med.dosageForm} (${med.manufacturer})`,
                                    price: med.sellingPrice,
                                  }
                                : null
                            )
                          }
                          className="w-14 h-14 rounded-lg bg-white border border-slate-200 p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-2xs hover:border-emerald-500 cursor-pointer"
                          title="Click to zoom packaging photo"
                        >
                          {productImg ? (
                            <img src={productImg} alt={med.name} className="w-full h-full object-contain" />
                          ) : (
                            <Package className="w-6 h-6 text-slate-300" />
                          )}
                        </button>
                        <div className="min-w-0">
                          <p className="font-semibold text-sm text-slate-900">{med.name}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {med.genericName} · {med.strength} {med.dosageForm} · {med.category}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            <span className="font-medium text-emerald-800">{classification}</span> ·{' '}
                            {med.manufacturer}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="font-mono text-sm font-semibold text-slate-900">
                          {formatCurrency(med.sellingPrice)}
                        </p>
                        <p className="text-xs font-mono text-emerald-700">
                          {marginPct.toFixed(0)}% margin
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                      <div>
                        <p className="text-slate-400">SKU / Batch</p>
                        <p className="font-mono text-slate-900 truncate">{med.sku}</p>
                        <p className="text-slate-500 truncate">{med.batchNumber}</p>
                      </div>
                      <div>
                        <p className="text-slate-400">Stock / Min</p>
                        <p
                          className={`font-mono font-semibold ${
                            stock.status === 'out_of_stock'
                              ? 'text-red-700'
                              : stock.status === 'low_stock'
                              ? 'text-amber-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {med.quantity} / {med.minStockLevel} pcs
                        </p>
                        <p className="text-slate-500">
                          {packaging.hasPackaging ? packaging.summaryLabel : stock.label}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-slate-400">Expiration</p>
                        <p className="font-mono text-slate-900">{med.expirationDate}</p>
                        <p
                          className={`font-medium ${
                            expiry.status === 'expired' || expiry.status === 'critical'
                              ? 'text-red-700'
                              : expiry.status === 'expiring_soon' || expiry.status === 'warning'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {expiry.label}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-xs text-slate-500 truncate">
                        {med.storageLocation} · Cost {formatCurrency(med.costPrice)}
                      </span>

                      {confirmingDelete ? (
                        <div className="inline-flex items-center gap-2 text-xs shrink-0">
                          <button
                            type="button"
                            onClick={async () => {
                              await deleteMedicine(med.id);
                              setConfirmDeleteId(null);
                            }}
                            className="min-h-[36px] px-3 py-1 bg-red-600 text-white rounded-md font-medium cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="min-h-[36px] px-2 text-slate-600 hover:text-slate-900 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleQuickRestock(med, restockDelta)}
                            disabled={restockBusyId === med.id}
                            title={
                              packaging.hasPackaging
                                ? `Quick restock +1 box (+${restockDelta} pcs)`
                                : 'Quick restock +25 units'
                            }
                            className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <Plus className="w-3 h-3" />
                            {packaging.hasPackaging ? '1 Box' : '25'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMed(med);
                              setModalOpen(true);
                            }}
                            aria-label="Edit batch"
                            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 rounded-md transition-colors cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(med.id)}
                            aria-label="Delete batch"
                            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-500 hover:text-red-600 hover:bg-red-50 border border-slate-200 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop & Tablet Inventory Table (md+) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Medication &amp; Packaging</th>
                    <th className="py-2.5 px-3">Manufacturer / Batch / Shelf</th>
                    <th className="py-2.5 px-3 text-right">Stock / Min</th>
                    <th className="py-2.5 px-3 text-right">Cost / Retail</th>
                    <th className="py-2.5 px-3">Expiration</th>
                    <th className="py-2.5 px-4 text-right">Admin Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredMedicines.map((med) => {
                    const expiry = getExpiryStatus(med.expirationDate);
                    const stock = getStockStatus(med.quantity, med.minStockLevel);
                    const classification = getProductClassification(med);
                    const packaging = getStockPackagingBreakdown(
                      med.quantity,
                      med.banigPerBox,
                      med.pcsPerBanig
                    );
                    const restockDelta = packaging.hasPackaging ? packaging.pcsPerBox : 25;
                    const marginPct =
                      med.sellingPrice > 0
                        ? ((med.sellingPrice - med.costPrice) / med.sellingPrice) * 100
                        : 0;
                    const confirmingDelete = confirmDeleteId === med.id;
                    const productImg = resolveMedicineImageUrl(med);

                    return (
                      <tr
                        key={med.id}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          expiry.status === 'expired' ? 'bg-red-50/40' : ''
                        }`}
                      >
                        <td className="py-3 px-4 align-top">
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewImage(
                                  productImg
                                    ? {
                                        src: productImg,
                                        title: med.name,
                                        subtitle: `${med.genericName} · ${med.strength} ${med.dosageForm} (${med.manufacturer})`,
                                        price: med.sellingPrice,
                                      }
                                    : null
                                )
                              }
                              className="w-13 h-13 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center shrink-0 cursor-pointer overflow-hidden shadow-2xs hover:border-emerald-500 hover:shadow-xs transition-all group relative"
                              title="Click to zoom packaging photo"
                            >
                              {productImg ? (
                                <>
                                  <img
                                    src={productImg}
                                    alt={med.name}
                                    className="w-full h-full object-contain transition-transform group-hover:scale-105"
                                  />
                                  <div className="absolute inset-0 bg-slate-900/10 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <Maximize2 className="w-3.5 h-3.5 text-slate-800 bg-white/90 rounded p-0.5" />
                                  </div>
                                </>
                              ) : (
                                <Package className="w-6 h-6 text-slate-300" />
                              )}
                            </button>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <p className="font-semibold text-slate-900">{med.name}</p>
                                {med.requiresPrescription && (
                                  <span className="text-[10px] font-semibold text-red-700 bg-red-50 border border-red-200 px-1 py-0.2 rounded leading-none shrink-0">
                                    Rx
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {med.genericName} · {med.strength} {med.dosageForm} · {med.category}
                              </p>
                              <p className="text-xs font-medium text-emerald-800 mt-0.5">
                                {classification}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top text-xs tabular-nums">
                          <p className="font-medium text-slate-900">{med.manufacturer}</p>
                          <p className="font-mono text-slate-600 mt-0.5">
                            {med.sku} · {med.batchNumber}
                          </p>
                          <p className="text-slate-500 mt-0.5">{med.storageLocation}</p>
                        </td>
                        <td className="py-3 px-3 align-top text-right tabular-nums">
                          <p
                            className={`font-mono font-semibold ${
                              stock.status === 'out_of_stock'
                                ? 'text-red-700'
                                : stock.status === 'low_stock'
                                ? 'text-amber-700'
                                : 'text-slate-900'
                            }`}
                          >
                            {med.quantity} / {med.minStockLevel} pcs
                          </p>
                          <p className="text-xs text-slate-500">
                            {packaging.hasPackaging ? packaging.summaryLabel : stock.label}
                          </p>
                        </td>
                        <td className="py-3 px-3 align-top text-right tabular-nums">
                          <p className="font-mono text-slate-900">
                            {formatCurrency(med.costPrice)} /{' '}
                            <span className="font-semibold">
                              {formatCurrency(med.sellingPrice)}
                            </span>
                          </p>
                          <p className="text-xs text-emerald-700 font-mono">
                            {marginPct.toFixed(0)}% margin
                          </p>
                        </td>
                        <td className="py-3 px-3 align-top text-xs tabular-nums">
                          <p className="font-mono text-slate-900">{med.expirationDate}</p>
                          <p
                            className={`font-medium mt-0.5 ${
                              expiry.status === 'expired' || expiry.status === 'critical'
                                ? 'text-red-700'
                                : expiry.status === 'expiring_soon' || expiry.status === 'warning'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {expiry.label}
                          </p>
                        </td>
                        <td className="py-3 px-4 align-top text-right">
                          {confirmingDelete ? (
                            <div className="inline-flex items-center gap-2 text-xs">
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteMedicine(med.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2.5 py-1 bg-red-600 text-white rounded font-medium cursor-pointer"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-slate-600 hover:text-slate-900 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleQuickRestock(med, restockDelta)}
                                disabled={restockBusyId === med.id}
                                title={
                                  packaging.hasPackaging
                                    ? `Quick restock +1 box (+${restockDelta} pcs)`
                                    : 'Quick restock +25 units'
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <Plus className="w-3 h-3" />
                                {packaging.hasPackaging ? '1 Box' : '25'}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenInventoryPriceCheck(med)}
                                title="Check online suggested price"
                                className="p-1.5 text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50 rounded-md transition-colors cursor-pointer"
                              >
                                <Globe className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMed(med);
                                  setModalOpen(true);
                                }}
                                title="Edit batch"
                                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(med.id)}
                                title="Delete batch"
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      <MedicineModal
        key={
          editingMed
            ? editingMed.id
            : selectedReferenceItem
            ? `ref_${selectedReferenceItem.sku}_${modalOpen}`
            : modalOpen
            ? 'new_med_open'
            : 'new_med_closed'
        }
        open={modalOpen}
        editingMedicine={editingMed}
        initialReferenceItem={selectedReferenceItem}
        existingManufacturers={manufacturers}
        onClose={() => {
          setModalOpen(false);
          setEditingMed(null);
          setSelectedReferenceItem(null);
        }}
        onSubmit={handleSaveMedicine}
      />

      {/* Change / Upload Inventory Photo Modal */}
      {editingImageMed && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => !savingImage && setEditingImageMed(null)}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 cursor-default"
          >
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                  <ImagePlus className="w-4 h-4 text-emerald-700" />
                  Change / Upload Product Picture
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingImageMed.name} · {editingImageMed.strength} ({editingImageMed.sku})
                </p>
              </div>
              <button
                type="button"
                disabled={savingImage}
                onClick={() => setEditingImageMed(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-center bg-slate-50 border border-slate-200 rounded-xl h-44 p-3 overflow-hidden">
                {draftImageUrl ? (
                  <img
                    src={draftImageUrl}
                    alt={`${editingImageMed.name} preview`}
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <div className="text-center text-slate-400 space-y-1.5">
                    <Package className="w-9 h-9 mx-auto text-slate-300" />
                    <p className="text-xs">No picture selected yet</p>
                  </div>
                )}
              </div>

              <div>
                <input
                  ref={imageFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleInventoryImageFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={processingImage || savingImage}
                  onClick={() => imageFileInputRef.current?.click()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  {processingImage ? 'Processing Image...' : 'Upload Image from Device'}
                </button>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Or Paste Image URL
                </label>
                <div className="relative">
                  <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={draftImageUrl.startsWith('data:') ? '' : draftImageUrl}
                    onChange={(e) => {
                      setDraftImageUrl(e.target.value);
                      setImageError(null);
                    }}
                    placeholder="https://... or /assets/rx/..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
                {draftImageUrl.startsWith('data:') && (
                  <p className="text-[11px] text-emerald-700 mt-1">
                    Uploaded image ready to save.
                  </p>
                )}
              </div>

              {imageError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {imageError}
                </p>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              {editingImageMed.imageUrl ? (
                <button
                  type="button"
                  disabled={savingImage}
                  onClick={handleClearInventoryImage}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset Default
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={savingImage}
                  onClick={() => setEditingImageMed(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={processingImage || savingImage || !draftImageUrl.trim()}
                  onClick={handleSaveInventoryImage}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingImage ? 'Saving...' : 'Save Picture'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* High-Resolution Packaging Preview Modal */}
      {previewImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 cursor-default animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{previewImage.title}</h3>
                <p className="text-xs text-slate-500">{previewImage.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex items-center justify-center bg-white min-h-[260px] max-h-[420px]">
              <img
                src={previewImage.src}
                alt={previewImage.title}
                className="max-h-[360px] max-w-full object-contain drop-shadow-md"
              />
            </div>
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-500 block">Retail Price</span>
                <span className="font-mono font-bold text-base text-emerald-800 tabular-nums">
                  {formatCurrency(previewImage.price)}
                </span>
              </div>
              {previewImage.medicine && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewImage.medicine!;
                      setPreviewImage(null);
                      handleOpenInventoryPriceCheck(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    Online Price
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = previewImage.medicine!;
                      setPreviewImage(null);
                      openInventoryImageEditor(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Change / Upload Pic
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Online Suggested Price Check Modal */}
      {priceCheckMed && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => !applyingPrice && setPriceCheckMed(null)}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 cursor-default"
          >
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 truncate">
                  {priceCheckMed.name} · {priceCheckMed.strength}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {priceCheckMed.genericName} · Current Retail{' '}
                  {formatCurrency(priceCheckMed.sellingPrice)} / pc · SKU {priceCheckMed.sku}
                </p>
              </div>
              <button
                type="button"
                disabled={applyingPrice}
                onClick={() => setPriceCheckMed(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <OnlinePricePanel
                suggestion={priceSuggestion}
                loading={checkingPrice}
                error={priceError}
                currentSellingPrice={priceCheckMed.sellingPrice}
                currentCostPrice={priceCheckMed.costPrice}
                onRefresh={() => handleOpenInventoryPriceCheck(priceCheckMed, true)}
                onApplySellingPrice={handleApplyInventoryOnlinePrice}
                applySellingLabel={
                  priceSuggestion
                    ? `Update Retail Price to ${formatCurrency(priceSuggestion.suggestedSellingPrice)}`
                    : undefined
                }
                applying={applyingPrice}
              />
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={applyingPrice}
                onClick={() => setPriceCheckMed(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                Close
              </button>
              <button
                type="button"
                disabled={applyingPrice}
                onClick={() => {
                  const target = priceCheckMed;
                  setPriceCheckMed(null);
                  setEditingMed(target);
                  setSelectedReferenceItem(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Open Full Batch Edit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
