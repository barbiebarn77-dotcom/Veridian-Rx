import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Maximize2,
  Package,
  PackagePlus,
  Search,
  X,
} from 'lucide-react';
import { DrugReferenceEntry, PH_DRUG_FORMULARY } from '../lib/drugFormulary';
import { formatCurrency } from '../lib/pharmacyUtils';
import { Medicine } from '../types/pharmacy';

interface ProductReferenceViewProps {
  medicines: Medicine[];
  onAddFromReference: (item: DrugReferenceEntry) => void;
}

type ReferenceGroupFilter = 'all' | 'rx' | 'otc' | 'vitamins';

export function ProductReferenceView({
  medicines,
  onAddFromReference,
}: ProductReferenceViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [groupFilter, setGroupFilter] = useState<ReferenceGroupFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [onlyWithImages, setOnlyWithImages] = useState(false);
  const [previewItem, setPreviewItem] = useState<DrugReferenceEntry | null>(null);

  const stats = useMemo(() => {
    let rxCount = 0;
    let otcCount = 0;
    let vitaminCount = 0;

    for (const entry of PH_DRUG_FORMULARY) {
      if (
        entry.productClassification === 'Vitamins & Supplements' ||
        entry.category === 'Supplements'
      ) {
        vitaminCount += 1;
      } else if (entry.requiresPrescription) {
        rxCount += 1;
      } else {
        otcCount += 1;
      }
    }

    return {
      total: PH_DRUG_FORMULARY.length,
      rxCount,
      otcCount,
      vitaminCount,
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set(PH_DRUG_FORMULARY.map((item) => item.category));
    return ['All', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, []);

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

    return PH_DRUG_FORMULARY.filter((entry) => {
      if (groupFilter === 'rx' && !entry.requiresPrescription) return false;
      if (
        groupFilter === 'otc' &&
        (entry.requiresPrescription ||
          entry.productClassification === 'Vitamins & Supplements' ||
          entry.category === 'Supplements')
      ) {
        return false;
      }
      if (
        groupFilter === 'vitamins' &&
        entry.productClassification !== 'Vitamins & Supplements' &&
        entry.category !== 'Supplements'
      ) {
        return false;
      }

      if (categoryFilter !== 'All' && entry.category !== categoryFilter) {
        return false;
      }

      if (onlyWithImages && !entry.imageUrl) {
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
        entry.productClassification,
        entry.manufacturer,
        entry.brandLine ?? '',
        entry.indication ?? '',
        entry.summary,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    }).sort((a, b) => a.name.localeCompare(b.name));
  }, [searchTerm, groupFilter, categoryFilter, onlyWithImages]);

  const getStockQty = (entry: DrugReferenceEntry): number | null => {
    const skuQty = stockLookup.bySku.get(entry.sku.trim().toLowerCase());
    if (skuQty !== undefined) return skuQty;
    const nsKey = `${entry.name.trim().toLowerCase()}|${entry.strength.trim().toLowerCase()}`;
    const nsQty = stockLookup.byNameStrength.get(nsKey);
    return nsQty !== undefined ? nsQty : null;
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
            Built-in Philippine pharmacy reference ({stats.total} Rx drugs, OTC medications, and vitamins) ready to auto-fill into inventory.
          </p>
        </div>
      </div>

      {/* Category Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => setGroupFilter('all')}
          className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
            groupFilter === 'all'
              ? 'bg-emerald-50 border-emerald-300 ring-1 ring-emerald-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">All Reference Items</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.total}</p>
          <p className="text-[11px] text-emerald-700 font-medium mt-1">
            Complete built-in catalog
          </p>
        </button>

        <button
          type="button"
          onClick={() => setGroupFilter('rx')}
          className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
            groupFilter === 'rx'
              ? 'bg-emerald-50 border-emerald-300 ring-1 ring-emerald-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">Rx Prescription Drugs</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.rxCount}</p>
          <p className="text-[11px] text-slate-500 mt-1">Antibiotics, maintenance &amp; Rx</p>
        </button>

        <button
          type="button"
          onClick={() => setGroupFilter('otc')}
          className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
            groupFilter === 'otc'
              ? 'bg-emerald-50 border-emerald-300 ring-1 ring-emerald-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">Over-the-Counter (OTC)</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.otcCount}</p>
          <p className="text-[11px] text-slate-500 mt-1">Pain, cough, allergy &amp; care</p>
        </button>

        <button
          type="button"
          onClick={() => setGroupFilter('vitamins')}
          className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
            groupFilter === 'vitamins'
              ? 'bg-emerald-50 border-emerald-300 ring-1 ring-emerald-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <p className="text-xs font-medium text-slate-500">Vitamins &amp; Supplements</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{stats.vitaminCount}</p>
          <p className="text-[11px] text-slate-500 mt-1">Immunity, kids &amp; multivitamins</p>
        </button>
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
              placeholder="Search brand, generic name, SKU, strength, indication, or maker..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat === 'All' ? 'All Categories' : cat}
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
            {stats.total} reference items
          </span>
          {(searchTerm || groupFilter !== 'all' || categoryFilter !== 'All' || onlyWithImages) && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setGroupFilter('all');
                setCategoryFilter('All');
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
            Try clearing your search or switching category filters.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const stockQty = getStockQty(item);
            const hasPackagingBreakdown = item.banigPerBox > 1 || item.pcsPerBanig > 1;
            const pcsPerBox = item.banigPerBox * item.pcsPerBanig;

            return (
              <div
                key={item.sku}
                className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3.5 hover:border-slate-300 transition-colors"
              >
                <div className="flex items-start gap-3.5">
                  {item.imageUrl ? (
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="relative group w-16 h-16 rounded-lg bg-white border border-slate-200 p-1 shrink-0 flex items-center justify-center overflow-hidden cursor-pointer hover:border-emerald-400 transition-colors"
                      title="View packaging image"
                    >
                      <img
                        src={item.imageUrl}
                        alt={`${item.name} packaging`}
                        className="w-full h-full object-contain"
                      />
                      <span className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/20 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Maximize2 className="w-3.5 h-3.5 text-white drop-shadow" />
                      </span>
                    </button>
                  ) : (
                    <div className="w-16 h-16 rounded-lg bg-slate-50 border border-slate-200 p-1 shrink-0 flex items-center justify-center">
                      <Package className="w-6 h-6 text-slate-300" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-semibold text-slate-900 leading-snug">
                        {item.name}
                      </h2>
                      <span
                        className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                          item.requiresPrescription
                            ? 'bg-red-50 text-red-700 border border-red-200'
                            : item.productClassification === 'Vitamins & Supplements'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-sky-50 text-sky-700 border border-sky-200'
                        }`}
                      >
                        {item.requiresPrescription
                          ? 'Rx'
                          : item.productClassification === 'Vitamins & Supplements'
                          ? 'Vitamin'
                          : 'OTC'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {item.genericName} · <span className="font-medium">{item.strength}</span>{' '}
                      {item.dosageForm}
                    </p>
                    <p className="text-[11px] font-medium text-emerald-800 mt-1 truncate">
                      {item.brandLine || item.manufacturer}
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
                  <div className="tabular-nums">
                    <p className="text-sm font-mono font-bold text-slate-900">
                      {formatCurrency(item.sellingPrice)}
                      <span className="text-[11px] font-normal text-slate-500"> / pc</span>
                    </p>
                    <p className="text-[11px] text-slate-500">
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
                      onClick={() => onAddFromReference(item)}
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
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
              <div>
                <span className="text-xs text-slate-500 block">Suggested Retail Price</span>
                <span className="font-mono font-bold text-base text-emerald-800 tabular-nums">
                  {formatCurrency(previewItem.sellingPrice)} / pc
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const chosen = previewItem;
                  setPreviewItem(null);
                  onAddFromReference(chosen);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
              >
                <PackagePlus className="w-3.5 h-3.5" />
                Add to Inventory
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
