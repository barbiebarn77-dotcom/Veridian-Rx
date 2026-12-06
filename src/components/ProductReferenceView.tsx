import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  CheckCircle2,
  Globe,
  ImagePlus,
  Link2,
  Maximize2,
  Package,
  PackagePlus,
  RotateCcw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { DrugReferenceEntry, PH_DRUG_FORMULARY } from '../lib/drugFormulary';
import {
  DEPARTMENT_BY_ID,
  PHARMACY_DEPARTMENTS,
  PharmacyDepartmentId,
  resolveProductTaxonomy,
} from '../lib/pharmacyCatalogTaxonomy';
import { formatCurrency } from '../lib/pharmacyUtils';
import {
  compressImageFileToDataUrl,
  getReferenceImageOverrides,
  removeReferenceImageOverride,
  saveReferenceImageOverride,
} from '../lib/referenceImageStore';
import {
  fetchOnlinePriceSuggestion,
  OnlinePriceSuggestion,
} from '../services/priceSuggestionService';
import { Medicine } from '../types/pharmacy';
import { OnlinePricePanel } from './OnlinePricePanel';

interface ProductReferenceViewProps {
  medicines: Medicine[];
  onAddFromReference: (item: DrugReferenceEntry) => void;
}

export function ProductReferenceView({
  medicines,
  onAddFromReference,
}: ProductReferenceViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<PharmacyDepartmentId>('all');
  const [subcategoryFilter, setSubcategoryFilter] = useState('All');
  const [onlyWithImages, setOnlyWithImages] = useState(false);

  const [imageOverrides, setImageOverrides] = useState<Record<string, string>>(() =>
    getReferenceImageOverrides()
  );
  const [previewItem, setPreviewItem] = useState<DrugReferenceEntry | null>(null);
  const [editingImageItem, setEditingImageItem] = useState<DrugReferenceEntry | null>(
    null
  );
  const [draftImageUrl, setDraftImageUrl] = useState('');
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [processingImage, setProcessingImage] = useState(false);
  const [priceCheckItem, setPriceCheckItem] = useState<DrugReferenceEntry | null>(null);
  const [priceSuggestion, setPriceSuggestion] = useState<OnlinePriceSuggestion | null>(null);
  const [checkingPrice, setCheckingPrice] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const getEffectiveImage = (entry: DrugReferenceEntry): string | undefined => {
    const custom = imageOverrides[entry.sku.trim().toUpperCase()];
    return custom || entry.imageUrl;
  };

  const withEffectiveImage = (entry: DrugReferenceEntry): DrugReferenceEntry => {
    const effective = getEffectiveImage(entry);
    return effective === entry.imageUrl ? entry : { ...entry, imageUrl: effective };
  };

  const formularyWithTaxonomy = useMemo(
    () =>
      PH_DRUG_FORMULARY.map((entry) => ({
        entry,
        taxonomy: resolveProductTaxonomy(entry),
      })),
    []
  );

  const departmentStats = useMemo(() => {
    const deptCounts = new Map<Exclude<PharmacyDepartmentId, 'all'>, number>();
    const subCounts = new Map<string, number>();

    for (const dept of PHARMACY_DEPARTMENTS) {
      deptCounts.set(dept.id, 0);
    }

    for (const { taxonomy } of formularyWithTaxonomy) {
      deptCounts.set(
        taxonomy.departmentId,
        (deptCounts.get(taxonomy.departmentId) ?? 0) + 1
      );
      const subKey = `${taxonomy.departmentId}::${taxonomy.subcategory}`;
      subCounts.set(subKey, (subCounts.get(subKey) ?? 0) + 1);
    }

    return {
      total: PH_DRUG_FORMULARY.length,
      deptCounts,
      subCounts,
    };
  }, [formularyWithTaxonomy]);

  const activeDepartment =
    departmentFilter === 'all' ? null : DEPARTMENT_BY_ID.get(departmentFilter) ?? null;

  const stockLookup = useMemo(() => {
    const bySku = new Map<string, number>();
    const byNameStrength = new Map<string, number>();

    for (const med of medicines) {
      const skuKey = med.sku.trim().toLowerCase();
      bySku.set(skuKey, (bySku.get(skuKey) ?? 0) + med.quantity);

      const nsKey = `${med.name.trim().toLowerCase()}|${med.strength.trim().toLowerCase()}`;
      byNameStrength.set(nsKey, (byNameStrength.get(nsKey) ?? 0) + med.quantity);
    }

    return { bySku, byNameStrength };
  }, [medicines]);

  const filteredItems = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return formularyWithTaxonomy
      .filter(({ entry, taxonomy }) => {
        if (departmentFilter !== 'all' && taxonomy.departmentId !== departmentFilter) {
          return false;
        }

        if (subcategoryFilter !== 'All' && taxonomy.subcategory !== subcategoryFilter) {
          return false;
        }

        const effectiveImg =
          imageOverrides[entry.sku.trim().toUpperCase()] || entry.imageUrl;
        if (onlyWithImages && !effectiveImg) {
          return false;
        }

        if (!q) return true;

        const haystack = [
          entry.name,
          entry.genericName,
          entry.sku,
          entry.strength,
          entry.dosageForm,
          entry.category,
          taxonomy.departmentLabel,
          taxonomy.subcategory,
          entry.productClassification,
          entry.manufacturer,
          entry.brandLine ?? '',
          entry.indication ?? '',
          entry.summary,
        ]
          .join(' ')
          .toLowerCase();

        return haystack.includes(q);
      })
      .sort((a, b) => a.entry.name.localeCompare(b.entry.name));
  }, [
    formularyWithTaxonomy,
    searchTerm,
    departmentFilter,
    subcategoryFilter,
    onlyWithImages,
    imageOverrides,
  ]);

  const getStockQty = (entry: DrugReferenceEntry): number | null => {
    const skuQty = stockLookup.bySku.get(entry.sku.trim().toLowerCase());
    if (skuQty !== undefined) return skuQty;
    const nsKey = `${entry.name.trim().toLowerCase()}|${entry.strength.trim().toLowerCase()}`;
    const nsQty = stockLookup.byNameStrength.get(nsKey);
    return nsQty !== undefined ? nsQty : null;
  };

  const openImageEditor = (entry: DrugReferenceEntry) => {
    setEditingImageItem(entry);
    setDraftImageUrl(getEffectiveImage(entry) || '');
    setImageUploadError(null);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setImageUploadError('Please select an image file (PNG, JPG, WebP, or SVG).');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setImageUploadError('Image file is too large. Please choose an image under 10 MB.');
      return;
    }

    setProcessingImage(true);
    setImageUploadError(null);
    try {
      const compressed = await compressImageFileToDataUrl(file, 420);
      setDraftImageUrl(compressed);
    } catch (err) {
      setImageUploadError(
        err instanceof Error ? err.message : 'Unable to process the selected image.'
      );
    } finally {
      setProcessingImage(false);
    }
  };

  const handleSavePicture = () => {
    if (!editingImageItem) return;
    const clean = draftImageUrl.trim();
    if (!clean) {
      setImageUploadError('Please upload an image file or paste a valid image URL.');
      return;
    }

    const updated = saveReferenceImageOverride(editingImageItem.sku, clean);
    setImageOverrides(updated);
    setEditingImageItem(null);
    setImageUploadError(null);
  };

  const handleResetPicture = () => {
    if (!editingImageItem) return;
    const updated = removeReferenceImageOverride(editingImageItem.sku);
    setImageOverrides(updated);
    setDraftImageUrl(editingImageItem.imageUrl || '');
    setImageUploadError(null);
  };

  const handleSelectDepartment = (deptId: PharmacyDepartmentId) => {
    setDepartmentFilter(deptId);
    setSubcategoryFilter('All');
  };

  const handleOpenPriceCheck = async (
    entry: DrugReferenceEntry,
    forceRefresh = false
  ) => {
    setPriceCheckItem(entry);
    setPriceError(null);
    if (forceRefresh) {
      setPriceSuggestion(null);
    } else if (priceCheckItem?.sku !== entry.sku) {
      setPriceSuggestion(null);
    }

    setCheckingPrice(true);
    try {
      const result = await fetchOnlinePriceSuggestion(
        {
          name: entry.name,
          genericName: entry.genericName,
          strength: entry.strength,
          dosageForm: entry.dosageForm,
          manufacturer: entry.manufacturer,
          packagingLabel: entry.packagingLabel,
          banigPerBox: entry.banigPerBox,
          pcsPerBanig: entry.pcsPerBanig,
          costPrice: entry.costPrice,
          currentSellingPrice: entry.sellingPrice,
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-emerald-700 shrink-0" />
            Product Reference Catalog
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Complete {PHARMACY_DEPARTMENTS.length}-department Philippine pharmacy reference ({departmentStats.total} Rx, OTC, vitamins, milk, medical supplies, devices &amp; care items). Upload or change photos anytime before adding to stock.
          </p>
        </div>
      </div>

      {/* 15 Pharmacy Departments Filter Grid */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Browse by Pharmacy Department ({PHARMACY_DEPARTMENTS.length} Categories)
          </p>
          <button
            type="button"
            onClick={() => handleSelectDepartment('all')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
              departmentFilter === 'all'
                ? 'bg-emerald-700 text-white border-emerald-700'
                : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
            }`}
          >
            <span>All Departments</span>
            <span className="font-mono tabular-nums opacity-90">({departmentStats.total})</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {PHARMACY_DEPARTMENTS.map((dept) => {
            const count = departmentStats.deptCounts.get(dept.id) ?? 0;
            const isSelected = departmentFilter === dept.id;
            return (
              <button
                key={dept.id}
                type="button"
                onClick={() =>
                  handleSelectDepartment(isSelected ? 'all' : dept.id)
                }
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
                      isSelected ? 'text-emerald-800' : 'text-slate-700'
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

        {/* Subcategory Pills when a Department is Selected */}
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
                All ({departmentStats.deptCounts.get(activeDepartment.id) ?? 0})
              </button>
              {activeDepartment.subcategories.map((sub) => {
                const subCount =
                  departmentStats.subCounts.get(`${activeDepartment.id}::${sub}`) ?? 0;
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

      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search brand, generic name, SKU, subcategory, indication, or maker..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={departmentFilter}
              onChange={(e) =>
                handleSelectDepartment(e.target.value as PharmacyDepartmentId)
              }
              className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            >
              <option value="all">All 15 Departments</option>
              {PHARMACY_DEPARTMENTS.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.number}. {dept.label}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyWithImages}
                onChange={(e) => setOnlyWithImages(e.target.checked)}
                className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              With Photo Only
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            Showing <strong className="text-slate-900">{filteredItems.length}</strong> of{' '}
            {departmentStats.total} reference items
          </span>
          {(searchTerm ||
            departmentFilter !== 'all' ||
            subcategoryFilter !== 'All' ||
            onlyWithImages) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setDepartmentFilter('all');
                setSubcategoryFilter('All');
                setOnlyWithImages(false);
              }}
              className="text-emerald-700 font-semibold hover:underline cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Reference Catalog Grid */}
      {filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <BookOpen className="w-8 h-8 text-slate-300 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-900">
            No matching reference products found
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Try clearing your search or switching department filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredItems.map(({ entry: item, taxonomy }) => {
            const stockQty = getStockQty(item);
            const hasPackagingBreakdown = item.banigPerBox > 1 || item.pcsPerBanig > 1;
            const pcsPerBox = item.banigPerBox * item.pcsPerBanig;
            const effectiveImg = getEffectiveImage(item);
            const hasCustomPic = Boolean(imageOverrides[item.sku.trim().toUpperCase()]);

            return (
              <div
                key={item.sku}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3.5 hover:border-slate-300 transition-colors"
              >
                <div className="flex items-start gap-3.5">
                  <div className="shrink-0 flex flex-col items-center gap-1.5">
                    {effectiveImg ? (
                      <button
                        type="button"
                        onClick={() => setPreviewItem(withEffectiveImage(item))}
                        className="relative group w-16 h-16 rounded-lg bg-white border border-slate-200 p-1 flex items-center justify-center overflow-hidden cursor-pointer hover:border-emerald-400 transition-colors"
                        title="View packaging image"
                      >
                        <img
                          src={effectiveImg}
                          alt={`${item.name} packaging`}
                          className="w-full h-full object-contain"
                        />
                        <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Maximize2 className="w-3.5 h-3.5 text-white drop-shadow" />
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => openImageEditor(item)}
                        className="w-16 h-16 rounded-lg bg-slate-50 border border-dashed border-slate-300 hover:border-emerald-400 hover:bg-emerald-50/40 p-1 flex flex-col items-center justify-center cursor-pointer transition-colors"
                        title="Upload product image"
                      >
                        <Package className="w-5 h-5 text-slate-300" />
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openImageEditor(item)}
                      className={`w-16 inline-flex items-center justify-center gap-1 py-1 text-[10px] font-semibold rounded-md border transition-colors cursor-pointer ${
                        hasCustomPic
                          ? 'text-emerald-800 bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                          : 'text-slate-600 bg-slate-50 border-slate-200 hover:text-emerald-800 hover:bg-emerald-50 hover:border-emerald-200'
                      }`}
                      title="Change or upload product picture"
                    >
                      <Camera className="w-3 h-3 shrink-0" />
                      <span>{effectiveImg ? 'Change' : 'Upload'}</span>
                    </button>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-semibold text-slate-900 leading-snug">
                        {item.name}
                      </h2>
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${taxonomy.badgeClass}`}
                      >
                        {taxonomy.badgeLabel}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {item.genericName} · <span className="font-medium">{item.strength}</span>{' '}
                      {item.dosageForm}
                    </p>
                    <p className="text-[11px] font-medium text-emerald-800 mt-1 truncate">
                      {item.brandLine || item.manufacturer} · {taxonomy.subcategory}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-xs text-slate-600">
                  <p className="line-clamp-2 leading-relaxed">
                    {item.indication || item.summary}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                    <span className="font-mono text-slate-500">
                      SKU: <strong className="text-slate-700">{item.sku}</strong>
                    </span>
                    <span className="text-slate-500">
                      {hasPackagingBreakdown
                        ? `${item.banigPerBox} banig × ${item.pcsPerBanig} pcs (${pcsPerBox}/box)`
                        : item.packagingLabel || 'Per unit / bottle'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                  <div className="tabular-nums min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-mono font-bold text-slate-900">
                        {formatCurrency(item.sellingPrice)}
                        <span className="text-[11px] font-normal text-slate-500"> / pc</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => handleOpenPriceCheck(item)}
                        title="Check online suggested price"
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded transition-colors cursor-pointer shrink-0"
                      >
                        <Globe className="w-2.5 h-2.5" />
                        Online SRP
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-500 truncate">
                      Cost {formatCurrency(item.costPrice)} · Bay {item.storageLocation}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {stockQty !== null && (
                      <span
                        className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-1 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 tabular-nums"
                        title="Currently in inventory"
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        {stockQty} pcs
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onAddFromReference(withEffectiveImage(item))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
                    >
                      <PackagePlus className="w-3.5 h-3.5" />
                      Add to Stock
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Change / Upload Picture Modal */}
      {editingImageItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setEditingImageItem(null)}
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
                  {editingImageItem.name} · {editingImageItem.strength} ({editingImageItem.sku})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingImageItem(null)}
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
                    alt={`${editingImageItem.name} preview`}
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
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={processingImage}
                  onClick={() => fileInputRef.current?.click()}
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
                      setImageUploadError(null);
                    }}
                    placeholder="https://... or /assets/vitamins/..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                  />
                </div>
                {draftImageUrl.startsWith('data:') && (
                  <p className="text-[11px] text-emerald-700 mt-1">
                    Uploaded image ready to save.
                  </p>
                )}
              </div>

              {imageUploadError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {imageUploadError}
                </p>
              )}
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              {imageOverrides[editingImageItem.sku.trim().toUpperCase()] ? (
                <button
                  type="button"
                  onClick={handleResetPicture}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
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
                  onClick={() => setEditingImageItem(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={processingImage || !draftImageUrl.trim()}
                  onClick={handleSavePicture}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  Save Picture
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* High-Resolution Packaging Preview Modal */}
      {previewItem && previewItem.imageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewItem(null)}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 cursor-default"
          >
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">{previewItem.name}</h3>
                <p className="text-xs text-slate-500">
                  {previewItem.genericName} · {previewItem.strength} {previewItem.dosageForm}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex items-center justify-center bg-white min-h-[260px] max-h-[420px]">
              <img
                src={previewItem.imageUrl}
                alt={previewItem.name}
                className="max-h-[340px] max-w-full object-contain drop-shadow-md"
              />
            </div>
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-500 block">Suggested Retail Price</span>
                <span className="font-mono font-bold text-base text-emerald-800 tabular-nums">
                  {formatCurrency(previewItem.sellingPrice)} / pc
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = previewItem;
                    setPreviewItem(null);
                    handleOpenPriceCheck(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  Online SRP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = previewItem;
                    setPreviewItem(null);
                    openImageEditor(target);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Change / Upload Pic
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const chosen = previewItem;
                    setPreviewItem(null);
                    onAddFromReference(withEffectiveImage(chosen));
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
                >
                  <PackagePlus className="w-3.5 h-3.5" />
                  Add to Stock
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Online Suggested Price Check Modal */}
      {priceCheckItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPriceCheckItem(null)}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 cursor-default"
          >
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 truncate">
                  {priceCheckItem.name} · {priceCheckItem.strength}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {priceCheckItem.genericName} · Reference Price{' '}
                  {formatCurrency(priceCheckItem.sellingPrice)} / pc
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPriceCheckItem(null)}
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
                currentSellingPrice={priceCheckItem.sellingPrice}
                currentCostPrice={priceCheckItem.costPrice}
                onRefresh={() => handleOpenPriceCheck(priceCheckItem, true)}
                applySellingLabel={
                  priceSuggestion
                    ? `Add to Stock at ${formatCurrency(priceSuggestion.suggestedSellingPrice)}`
                    : undefined
                }
                onApplySellingPrice={(suggestedPrice) => {
                  const chosen = withEffectiveImage(priceCheckItem);
                  setPriceCheckItem(null);
                  onAddFromReference({
                    ...chosen,
                    sellingPrice: suggestedPrice,
                    ...(priceSuggestion?.suggestedCostPrice
                      ? { costPrice: priceSuggestion.suggestedCostPrice }
                      : {}),
                  });
                }}
              />
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setPriceCheckItem(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosen = withEffectiveImage(priceCheckItem);
                  setPriceCheckItem(null);
                  onAddFromReference(chosen);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                Add with Reference Price ({formatCurrency(priceCheckItem.sellingPrice)})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
