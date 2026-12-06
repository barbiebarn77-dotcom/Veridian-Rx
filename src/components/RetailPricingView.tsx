import React, { useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  Globe,
  Loader2,
  Package,
  RotateCcw,
  Save,
  Search,
  Tag,
  X,
} from 'lucide-react';
import { DrugReferenceEntry, PH_DRUG_FORMULARY } from '../lib/drugFormulary';
import {
  PHARMACY_DEPARTMENTS,
  PharmacyDepartmentId,
  resolveProductTaxonomy,
} from '../lib/pharmacyCatalogTaxonomy';
import {
  formatCurrency,
  getProductClassification,
  getStockPackagingBreakdown,
  resolveMedicineImageUrl,
} from '../lib/pharmacyUtils';
import {
  bulkUpdateMedicinePrices,
  updateMedicine,
} from '../services/pharmacyService';
import {
  fetchOnlinePriceSuggestion,
  OnlinePriceSuggestion,
} from '../services/priceSuggestionService';
import { Medicine } from '../types/pharmacy';
import { OnlinePricePanel } from './OnlinePricePanel';

interface RetailPricingViewProps {
  medicines: Medicine[];
}

type PricingStatusFilter =
  | 'all'
  | 'below_memo'
  | 'matches_memo'
  | 'above_memo'
  | 'low_margin'
  | 'unsaved';

const FORMULARY_BY_SKU = new Map<string, DrugReferenceEntry>();
const FORMULARY_BY_NAME_STRENGTH = new Map<string, DrugReferenceEntry>();
const FORMULARY_BY_NAME = new Map<string, DrugReferenceEntry>();

for (const entry of PH_DRUG_FORMULARY) {
  FORMULARY_BY_SKU.set(entry.sku.trim().toUpperCase(), entry);
  FORMULARY_BY_NAME_STRENGTH.set(
    `${entry.name.trim().toLowerCase()}|${entry.strength.trim().toLowerCase()}`,
    entry
  );
  if (!FORMULARY_BY_NAME.has(entry.name.trim().toLowerCase())) {
    FORMULARY_BY_NAME.set(entry.name.trim().toLowerCase(), entry);
  }
}

function getMemoSrpLabel(departmentId: Exclude<PharmacyDepartmentId, 'all'>): string {
  switch (departmentId) {
    case 'rx':
      return 'PH Rx Memo SRP';
    case 'otc':
      return 'PH OTC SRP';
    case 'vitamins':
      return 'PH Vitamin SRP';
    case 'medical_supplies':
    case 'medical_devices':
    case 'first_aid':
    case 'health_diagnostics':
      return 'PH Device/Care SRP';
    case 'baby_mother':
    case 'nutrition_drinks':
      return 'PH Nutrition/Care SRP';
    case 'personal_care':
    case 'skin_care':
    case 'oral_dental':
    case 'family_planning':
      return 'PH Care SRP';
    case 'herbal_traditional':
    case 'eye_ear':
    default:
      return 'PH Specialty SRP';
  }
}

function resolveMemoSrp(med: Medicine): { memoSrp: number; memoLabel: string } {
  const taxonomy = resolveProductTaxonomy(med);
  const memoLabel = getMemoSrpLabel(taxonomy.departmentId);

  const bySku = FORMULARY_BY_SKU.get(med.sku.trim().toUpperCase());
  if (bySku && bySku.sellingPrice > 0) {
    return { memoSrp: bySku.sellingPrice, memoLabel };
  }

  const byNameStrength = FORMULARY_BY_NAME_STRENGTH.get(
    `${med.name.trim().toLowerCase()}|${med.strength.trim().toLowerCase()}`
  );
  if (byNameStrength && byNameStrength.sellingPrice > 0) {
    return { memoSrp: byNameStrength.sellingPrice, memoLabel };
  }

  const byName = FORMULARY_BY_NAME.get(med.name.trim().toLowerCase());
  if (byName && byName.sellingPrice > 0) {
    return { memoSrp: byName.sellingPrice, memoLabel };
  }

  if (med.costPrice > 0) {
    const computed = Math.round(med.costPrice * 1.35 * 100) / 100;
    return { memoSrp: computed, memoLabel };
  }

  return { memoSrp: med.sellingPrice, memoLabel };
}

function roundPeso(value: number): number {
  return Math.max(0, Math.round(value * 100) / 100);
}

export function RetailPricingView({ medicines }: RetailPricingViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState<PharmacyDepartmentId>('all');
  const [pricingFilter, setPricingFilter] = useState<PricingStatusFilter>('all');

  const [draftPrices, setDraftPrices] = useState<Record<string, number>>({});
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [justSavedIds, setJustSavedIds] = useState<Record<string, boolean>>({});
  const [bulkSaving, setBulkSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Online Google Price Check Modal State
  const [googleCheckMed, setGoogleCheckMed] = useState<Medicine | null>(null);
  const [onlineSuggestion, setOnlineSuggestion] = useState<OnlinePriceSuggestion | null>(
    null
  );
  const [checkingOnline, setCheckingOnline] = useState(false);
  const [onlineError, setOnlineError] = useState<string | null>(null);

  const enrichedRows = useMemo(() => {
    return medicines.map((med) => {
      const taxonomy = resolveProductTaxonomy(med);
      const classification = getProductClassification(med);
      const { memoSrp, memoLabel } = resolveMemoSrp(med);
      const packaging = getStockPackagingBreakdown(
        med.quantity,
        med.banigPerBox,
        med.pcsPerBanig
      );
      const draftPrice =
        draftPrices[med.id] !== undefined ? draftPrices[med.id] : med.sellingPrice;
      const isDirty = Math.abs(draftPrice - med.sellingPrice) >= 0.005;
      const unitProfit = roundPeso(draftPrice - med.costPrice);
      const marginPct =
        draftPrice > 0 ? Math.round(((draftPrice - med.costPrice) / draftPrice) * 100) : 0;
      const itemTotalProfit = roundPeso(unitProfit * med.quantity);
      const diffVsMemo = roundPeso(draftPrice - memoSrp);
      const rawDiffVsMemo = draftPrice - memoSrp;

      return {
        med,
        taxonomy,
        classification,
        memoSrp,
        memoLabel,
        packaging,
        draftPrice,
        isDirty,
        unitProfit,
        marginPct,
        itemTotalProfit,
        diffVsMemo,
        rawDiffVsMemo,
      };
    });
  }, [medicines, draftPrices]);

  const summaryStats = useMemo(() => {
    let matchesMemo = 0;
    let belowMemo = 0;
    let aboveMemo = 0;
    let dirtyCount = 0;
    let totalProjectedProfit = 0;

    for (const row of enrichedRows) {
      if (Math.abs(row.rawDiffVsMemo) < 0.01) matchesMemo += 1;
      else if (row.rawDiffVsMemo < 0) belowMemo += 1;
      else aboveMemo += 1;

      if (row.isDirty) dirtyCount += 1;
      totalProjectedProfit += (row.draftPrice - row.med.costPrice) * row.med.quantity;
    }

    return {
      total: enrichedRows.length,
      matchesMemo,
      belowMemo,
      aboveMemo,
      dirtyCount,
      totalProjectedProfit,
    };
  }, [enrichedRows]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();

    return enrichedRows
      .filter((row) => {
        if (departmentFilter !== 'all' && row.taxonomy.departmentId !== departmentFilter) {
          return false;
        }

        if (pricingFilter === 'below_memo' && !(row.rawDiffVsMemo <= -0.01)) {
          return false;
        }
        if (pricingFilter === 'above_memo' && !(row.rawDiffVsMemo >= 0.01)) {
          return false;
        }
        if (pricingFilter === 'matches_memo' && Math.abs(row.rawDiffVsMemo) >= 0.01) {
          return false;
        }
        if (pricingFilter === 'low_margin' && row.marginPct >= 20) {
          return false;
        }
        if (pricingFilter === 'unsaved' && !row.isDirty) {
          return false;
        }

        if (!q) return true;

        const haystack = [
          row.med.name,
          row.med.genericName,
          row.med.sku,
          row.med.batchNumber,
          row.med.manufacturer,
          row.med.category,
          row.taxonomy.departmentLabel,
          row.taxonomy.subcategory,
          row.classification,
        ]
          .join(' ')
          .toLowerCase();

        return haystack.includes(q);
      })
      .sort((a, b) => a.med.name.localeCompare(b.med.name));
  }, [enrichedRows, searchTerm, departmentFilter, pricingFilter]);

  const selectedFilteredRows = useMemo(
    () => filteredRows.filter((row) => selectedIds[row.med.id]),
    [filteredRows, selectedIds]
  );

  const allFilteredSelected =
    filteredRows.length > 0 && selectedFilteredRows.length === filteredRows.length;

  const setDraftPrice = (medId: string, nextPrice: number) => {
    const clean = Number.isFinite(nextPrice) ? Math.max(0, Math.round(nextPrice * 100) / 100) : 0;
    setDraftPrices((prev) => ({
      ...prev,
      [medId]: clean,
    }));
  };

  const handleToggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      setSelectedIds((prev) => {
        const next = { ...prev };
        for (const row of filteredRows) {
          delete next[row.med.id];
        }
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = { ...prev };
        for (const row of filteredRows) {
          next[row.med.id] = true;
        }
        return next;
      });
    }
  };

  const handleSaveRow = async (med: Medicine, nextPrice: number) => {
    setSavingId(med.id);
    setNotice(null);
    try {
      await updateMedicine(med.id, { sellingPrice: nextPrice });
      setDraftPrices((prev) => {
        const copy = { ...prev };
        delete copy[med.id];
        return copy;
      });
      setJustSavedIds((prev) => ({ ...prev, [med.id]: true }));
      setTimeout(() => {
        setJustSavedIds((prev) => {
          const copy = { ...prev };
          delete copy[med.id];
          return copy;
        });
      }, 2000);
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save price change.',
      });
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveAllDirty = async (onlySelected = false) => {
    const targets = (onlySelected ? selectedFilteredRows : enrichedRows).filter(
      (r) => r.isDirty
    );
    if (targets.length === 0) return;

    setBulkSaving(true);
    setNotice(null);
    try {
      const count = await bulkUpdateMedicinePrices(
        targets.map((r) => ({ id: r.med.id, sellingPrice: r.draftPrice }))
      );
      setDraftPrices((prev) => {
        const copy = { ...prev };
        for (const r of targets) {
          delete copy[r.med.id];
        }
        return copy;
      });
      setNotice({
        type: 'success',
        text: `Saved updated retail prices for ${count} product${count === 1 ? '' : 's'} to database.`,
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save bulk price changes.',
      });
    } finally {
      setBulkSaving(false);
    }
  };

  const handleBulkSetMemo = () => {
    const targets = selectedFilteredRows.length > 0 ? selectedFilteredRows : filteredRows;
    setDraftPrices((prev) => {
      const next = { ...prev };
      for (const row of targets) {
        next[row.med.id] = row.memoSrp;
      }
      return next;
    });
  };

  const handleBulkMarkup35 = () => {
    const targets = selectedFilteredRows.length > 0 ? selectedFilteredRows : filteredRows;
    setDraftPrices((prev) => {
      const next = { ...prev };
      for (const row of targets) {
        if (row.med.costPrice > 0) {
          next[row.med.id] = roundPeso(row.med.costPrice * 1.35);
        }
      }
      return next;
    });
  };

  const handleDiscardAllDrafts = () => {
    setDraftPrices({});
    setNotice(null);
  };

  const handleOpenGooglePrice = async (med: Medicine, forceRefresh = false) => {
    setGoogleCheckMed(med);
    setOnlineError(null);
    if (forceRefresh || googleCheckMed?.id !== med.id) {
      setOnlineSuggestion(null);
    }

    setCheckingOnline(true);
    try {
      const res = await fetchOnlinePriceSuggestion(
        {
          name: med.name,
          genericName: med.genericName,
          strength: med.strength,
          dosageForm: med.dosageForm,
          manufacturer: med.manufacturer,
          banigPerBox: med.banigPerBox,
          pcsPerBanig: med.pcsPerBanig,
          costPrice: med.costPrice,
          currentSellingPrice:
            draftPrices[med.id] !== undefined ? draftPrices[med.id] : med.sellingPrice,
        },
        { forceRefresh }
      );
      setOnlineSuggestion(res);
    } catch (err) {
      setOnlineError(
        err instanceof Error ? err.message : 'Unable to check online Google prices.'
      );
    } finally {
      setCheckingOnline(false);
    }
  };

  const googleSearchExternalUrl = googleCheckMed
    ? `https://www.google.com/search?q=${encodeURIComponent(
        `${googleCheckMed.name} ${googleCheckMed.strength} ${googleCheckMed.dosageForm} price philippines`
      )}`
    : '#';

  return (
    <div className="space-y-5">
      {/* Page Title & Action Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Tag className="w-5 h-5 text-emerald-700 shrink-0" />
            Retail Pricing
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Compare every product against Philippine Memo SRP, adjust owner retail prices with live profit margins, or check Google prices.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {summaryStats.dirtyCount > 0 && (
            <>
              <button
                type="button"
                disabled={bulkSaving}
                onClick={handleDiscardAllDrafts}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Discard ({summaryStats.dirtyCount})
              </button>
              <button
                type="button"
                disabled={bulkSaving}
                onClick={() => handleSaveAllDirty(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                {bulkSaving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                {bulkSaving
                  ? 'Saving All...'
                  : `Save All Edited (${summaryStats.dirtyCount})`}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Summary Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-xs font-medium text-slate-500">All Catalog Products</p>
          <p className="text-lg font-bold font-mono text-slate-900 tabular-nums mt-0.5">
            {summaryStats.total}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            {summaryStats.matchesMemo} matching PH Memo SRP
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-xs font-medium text-slate-500">Below / Above Memo SRP</p>
          <p className="text-lg font-bold font-mono text-slate-900 tabular-nums mt-0.5">
            {summaryStats.belowMemo}{' '}
            <span className="text-xs font-normal text-slate-500">below</span> ·{' '}
            {summaryStats.aboveMemo}{' '}
            <span className="text-xs font-normal text-slate-500">above</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Click filter pills below to review
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-xs font-medium text-slate-500">Projected Stock Profit</p>
          <p className="text-lg font-bold font-mono text-emerald-700 tabular-nums mt-0.5">
            {formatCurrency(summaryStats.totalProjectedProfit)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Total margin across current stock
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-xs font-medium text-slate-500">Unsaved Price Edits</p>
          <p
            className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
              summaryStats.dirtyCount > 0 ? 'text-amber-700' : 'text-slate-900'
            }`}
          >
            {summaryStats.dirtyCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {selectedFilteredRows.length > 0
              ? `${selectedFilteredRows.length} row(s) selected`
              : 'Select rows for bulk markup'}
          </p>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-xs ${
            notice.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <span className="font-medium">{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-semibold hover:underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search, Filter & Bulk Pricing Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search all products by name, generic, SKU, batch, category, or manufacturer..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value as PharmacyDepartmentId)}
            className="px-3 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
          >
            <option value="all">All 15 Departments</option>
            {PHARMACY_DEPARTMENTS.map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.number}. {dept.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `All (${summaryStats.total})`],
                ['below_memo', `Below Memo (${summaryStats.belowMemo})`],
                ['matches_memo', `Matches Memo (${summaryStats.matchesMemo})`],
                ['above_memo', `Above Memo (${summaryStats.aboveMemo})`],
                ['low_margin', 'Low Margin (<20%)'],
                ['unsaved', `Edited (${summaryStats.dirtyCount})`],
              ] as Array<[PricingStatusFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPricingFilter(key)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  pricingFilter === key
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-slate-500">
              {selectedFilteredRows.length > 0
                ? `Bulk (${selectedFilteredRows.length} selected):`
                : `Bulk (${filteredRows.length} shown):`}
            </span>
            <button
              type="button"
              disabled={filteredRows.length === 0}
              onClick={handleBulkSetMemo}
              className="px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
            >
              = Memo SRP
            </button>
            <button
              type="button"
              disabled={filteredRows.length === 0}
              onClick={handleBulkMarkup35}
              className="px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg transition-colors cursor-pointer disabled:opacity-40"
            >
              +35% Markup
            </button>
            {selectedFilteredRows.some((r) => r.isDirty) && (
              <button
                type="button"
                disabled={bulkSaving}
                onClick={() => handleSaveAllDirty(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                Save Selected ({selectedFilteredRows.filter((r) => r.isDirty).length})
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            Showing <strong className="text-slate-900">{filteredRows.length}</strong> of{' '}
            {medicines.length} products
          </span>
          {(searchTerm || departmentFilter !== 'all' || pricingFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchTerm('');
                setDepartmentFilter('all');
                setPricingFilter('all');
              }}
              className="text-emerald-700 font-semibold hover:underline cursor-pointer"
            >
              Reset Search &amp; Filters
            </button>
          )}
        </div>
      </div>

      {/* Pricing Table / Mobile Cards */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredRows.length === 0 ? (
          <div className="p-12 text-center">
            <Tag className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-900">
              {medicines.length === 0
                ? 'No inventory products yet'
                : 'No products match your search'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {medicines.length === 0
                ? 'Add products in Inventory & Stock or Product Reference first to manage retail pricing.'
                : 'Try another product name, SKU, or clear your pricing filters.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Cards (< lg) */}
            <div className="lg:hidden divide-y divide-slate-200">
              {filteredRows.map((row) => {
                const { med, taxonomy, classification, memoSrp, memoLabel, packaging } = row;
                const productImg = resolveMedicineImageUrl(med);
                const isSelected = Boolean(selectedIds[med.id]);
                const isSaving = savingId === med.id;
                const isSavedFlash = Boolean(justSavedIds[med.id]);
                const unitWord = packaging.hasPackaging ? 'pc' : 'unit';
                const stockUnitLabel = packaging.hasPackaging
                  ? `${med.quantity} pcs`
                  : `${med.quantity} ${med.quantity === 1 ? 'box/unit' : 'boxes'}`;

                return (
                  <div key={med.id} className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={(e) =>
                          setSelectedIds((prev) => ({
                            ...prev,
                            [med.id]: e.target.checked,
                          }))
                        }
                        className="mt-1 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 cursor-pointer"
                        aria-label={`Select ${med.name}`}
                      />
                      <div className="w-12 h-12 rounded-lg bg-white border border-slate-200 p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                        {productImg ? (
                          <img
                            src={productImg}
                            alt={med.name}
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <Package className="w-5 h-5 text-slate-300" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 leading-snug">
                          {med.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {med.genericName} {med.strength} · {taxonomy.departmentLabel} ·{' '}
                          {classification}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                          {med.sku} · {med.batchNumber} · {stockUnitLabel}
                        </p>
                        <button
                          type="button"
                          onClick={() => handleOpenGooglePrice(med)}
                          className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-blue-700 bg-white hover:bg-blue-50 border border-slate-200 rounded-md transition-colors cursor-pointer"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Google Price
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs tabular-nums bg-slate-50 rounded-lg p-2.5 border border-slate-200/70">
                      <div>
                        <span className="text-slate-500 block">Unit Cost</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {formatCurrency(med.costPrice)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 block">{memoLabel}</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {formatCurrency(memoSrp)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-medium text-slate-700">
                        Owner Price (₱)
                      </label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="relative w-28">
                          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                            ₱
                          </span>
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            value={row.draftPrice}
                            onChange={(e) => setDraftPrice(med.id, Number(e.target.value))}
                            className="w-full pl-6 pr-2 py-1.5 text-sm font-mono font-semibold text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setDraftPrice(med.id, memoSrp)}
                          className="px-2 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md cursor-pointer"
                        >
                          = Memo
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraftPrice(med.id, row.draftPrice - 0.5)}
                          className="px-2 py-1.5 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md cursor-pointer"
                        >
                          -₱0.50
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraftPrice(med.id, row.draftPrice + 0.5)}
                          className="px-2 py-1.5 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md cursor-pointer"
                        >
                          +₱0.50
                        </button>
                        <button
                          type="button"
                          disabled={med.costPrice <= 0}
                          onClick={() => setDraftPrice(med.id, med.costPrice * 1.35)}
                          className="px-2 py-1.5 text-xs font-mono font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md cursor-pointer disabled:opacity-40"
                        >
                          +35%
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="text-xs tabular-nums">
                        <p
                          className={`font-semibold ${
                            Math.abs(row.rawDiffVsMemo) < 0.01
                              ? 'text-emerald-700'
                              : row.rawDiffVsMemo > 0
                              ? 'text-sky-700'
                              : 'text-amber-700'
                          }`}
                        >
                          {Math.abs(row.rawDiffVsMemo) < 0.01
                            ? 'Matches Memo SRP'
                            : row.rawDiffVsMemo > 0
                            ? `+${formatCurrency(row.rawDiffVsMemo)} above Memo`
                            : `${formatCurrency(row.rawDiffVsMemo)} below Memo`}
                        </p>
                        <p className="text-emerald-700 font-mono">
                          Profit/{unitWord}: {row.unitProfit >= 0 ? '+' : ''}
                          {formatCurrency(row.unitProfit)} ({row.marginPct}%)
                        </p>
                      </div>

                      <button
                        type="button"
                        disabled={!row.isDirty || isSaving}
                        onClick={() => handleSaveRow(med, row.draftPrice)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer disabled:cursor-not-allowed ${
                          row.isDirty
                            ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700'
                            : isSavedFlash
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-100 text-slate-400 border-slate-200'
                        }`}
                      >
                        {isSaving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : isSavedFlash ? (
                          <Check className="w-3.5 h-3.5" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        {isSaving ? 'Saving' : isSavedFlash ? 'Saved' : 'Save'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table (lg+) matching reference screenshot */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-500">
                    <th className="py-3 pl-4 pr-2 w-10">
                      <input
                        type="checkbox"
                        checked={allFilteredSelected}
                        onChange={handleToggleSelectAllFiltered}
                        className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 cursor-pointer"
                        aria-label="Select all visible products"
                      />
                    </th>
                    <th className="py-3 px-3">Product &amp; SKU</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Unit Cost</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">
                      PH Memo
                      <br />
                      SRP
                    </th>
                    <th className="py-3 px-3 whitespace-nowrap">Owner Price (₱)</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">
                      Owner vs Memo &amp; Profit
                    </th>
                    <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filteredRows.map((row) => {
                    const { med, taxonomy, classification, memoSrp, memoLabel, packaging } =
                      row;
                    const productImg = resolveMedicineImageUrl(med);
                    const isSelected = Boolean(selectedIds[med.id]);
                    const isSaving = savingId === med.id;
                    const isSavedFlash = Boolean(justSavedIds[med.id]);
                    const unitWord = packaging.hasPackaging ? 'pc' : 'box';
                    const stockSummaryLabel = packaging.hasPackaging
                      ? `${med.quantity.toLocaleString()} pcs`
                      : `${med.quantity.toLocaleString()} ${
                          med.quantity === 1 ? 'box' : 'boxes'
                        }`;

                    return (
                      <tr
                        key={med.id}
                        className={`transition-colors ${
                          row.isDirty
                            ? 'bg-amber-50/30 hover:bg-amber-50/50'
                            : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <td className="py-3.5 pl-4 pr-2 align-middle">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) =>
                              setSelectedIds((prev) => ({
                                ...prev,
                                [med.id]: e.target.checked,
                              }))
                            }
                            className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600 cursor-pointer"
                            aria-label={`Select ${med.name}`}
                          />
                        </td>

                        <td className="py-3.5 px-3 align-top">
                          <div className="flex items-start gap-3">
                            <div className="w-11 h-11 rounded-lg bg-white border border-slate-200 p-0.5 flex items-center justify-center shrink-0 overflow-hidden mt-0.5">
                              {productImg ? (
                                <img
                                  src={productImg}
                                  alt={med.name}
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                <Package className="w-5 h-5 text-slate-300" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 leading-snug">
                                {med.name}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                                {med.genericName} {med.strength} · {taxonomy.departmentLabel} ·{' '}
                                {classification}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
                                {med.sku} · {med.batchNumber} · {stockSummaryLabel}
                              </p>
                              <button
                                type="button"
                                onClick={() => handleOpenGooglePrice(med)}
                                className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-blue-700 bg-white hover:bg-blue-50 border border-slate-200 rounded-md transition-colors cursor-pointer"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Google Price
                              </button>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 align-middle text-right font-mono text-slate-800 tabular-nums whitespace-nowrap">
                          {formatCurrency(med.costPrice)}
                        </td>

                        <td className="py-3.5 px-3 align-middle text-right tabular-nums whitespace-nowrap">
                          <p className="font-mono font-bold text-slate-900">
                            {formatCurrency(memoSrp)}
                          </p>
                          <p className="text-[11px] text-slate-500 leading-tight mt-0.5">
                            {memoLabel}
                          </p>
                        </td>

                        <td className="py-3.5 px-3 align-middle">
                          <div className="flex items-center gap-1.5">
                            <div className="relative w-24">
                              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                                ₱
                              </span>
                              <input
                                type="number"
                                min={0}
                                step="0.01"
                                value={row.draftPrice}
                                onChange={(e) =>
                                  setDraftPrice(med.id, Number(e.target.value))
                                }
                                className="w-full pl-6 pr-2 py-1.5 text-sm font-mono font-medium text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 tabular-nums"
                              />
                            </div>

                            <button
                              type="button"
                              onClick={() => setDraftPrice(med.id, memoSrp)}
                              title={`Set to ${memoLabel} (${formatCurrency(memoSrp)})`}
                              className="px-2 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                            >
                              = Memo
                            </button>
                            <button
                              type="button"
                              onClick={() => setDraftPrice(med.id, row.draftPrice - 0.5)}
                              title="Decrease by ₱0.50"
                              className="px-2 py-1.5 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                            >
                              -₱0.50
                            </button>
                            <button
                              type="button"
                              onClick={() => setDraftPrice(med.id, row.draftPrice + 0.5)}
                              title="Increase by ₱0.50"
                              className="px-2 py-1.5 text-xs font-mono text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                            >
                              +₱0.50
                            </button>
                            <button
                              type="button"
                              disabled={med.costPrice <= 0}
                              onClick={() => setDraftPrice(med.id, med.costPrice * 1.35)}
                              title="Set +35% markup over Unit Cost"
                              className="px-2 py-1.5 text-xs font-mono font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-40"
                            >
                              +35%
                            </button>
                          </div>
                        </td>

                        <td className="py-3.5 px-3 align-middle text-right text-xs tabular-nums">
                          <p
                            className={`font-semibold ${
                              Math.abs(row.rawDiffVsMemo) < 0.01
                                ? 'text-emerald-700'
                                : row.rawDiffVsMemo > 0
                                ? 'text-sky-700'
                                : 'text-amber-700'
                            }`}
                          >
                            {Math.abs(row.rawDiffVsMemo) < 0.01
                              ? 'Matches Memo SRP'
                              : row.rawDiffVsMemo > 0
                              ? `+${formatCurrency(row.rawDiffVsMemo)} vs Memo`
                              : `${formatCurrency(row.rawDiffVsMemo)} vs Memo`}
                          </p>
                          <p
                            className={`font-mono mt-0.5 ${
                              row.unitProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            Profit/{unitWord}: {row.unitProfit >= 0 ? '+' : ''}
                            {formatCurrency(row.unitProfit)} ({row.marginPct}%)
                          </p>
                          <p
                            className={`font-mono font-semibold mt-0.5 ${
                              row.itemTotalProfit >= 0
                                ? 'text-emerald-700'
                                : 'text-red-700'
                            }`}
                          >
                            Item Profit ({stockSummaryLabel}):{' '}
                            {row.itemTotalProfit >= 0 ? '+' : ''}
                            {formatCurrency(row.itemTotalProfit)}
                          </p>
                        </td>

                        <td className="py-3.5 pl-3 pr-4 align-middle text-right">
                          <button
                            type="button"
                            disabled={!row.isDirty || isSaving}
                            onClick={() => handleSaveRow(med, row.draftPrice)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer disabled:cursor-not-allowed ${
                              row.isDirty
                                ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700'
                                : isSavedFlash
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-slate-100 text-slate-400 border-slate-200'
                            }`}
                          >
                            {isSaving ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : isSavedFlash ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            {isSaving ? 'Saving...' : isSavedFlash ? 'Saved' : 'Save'}
                          </button>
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

      {/* Google Price / Online SRP Check Modal */}
      {googleCheckMed && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setGoogleCheckMed(null)}
          className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 cursor-pointer"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 cursor-default"
          >
            <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-slate-900 truncate flex items-center gap-1.5">
                  <Globe className="w-4 h-4 text-emerald-700 shrink-0" />
                  <span className="truncate">
                    {googleCheckMed.name} · {googleCheckMed.strength}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 truncate">
                  {googleCheckMed.genericName} · Current Owner Price{' '}
                  {formatCurrency(
                    draftPrices[googleCheckMed.id] ?? googleCheckMed.sellingPrice
                  )}{' '}
                  · SKU {googleCheckMed.sku}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGoogleCheckMed(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg cursor-pointer transition-colors"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <OnlinePricePanel
                suggestion={onlineSuggestion}
                loading={checkingOnline}
                error={onlineError}
                currentSellingPrice={
                  draftPrices[googleCheckMed.id] ?? googleCheckMed.sellingPrice
                }
                currentCostPrice={googleCheckMed.costPrice}
                onRefresh={() => handleOpenGooglePrice(googleCheckMed, true)}
                applySellingLabel={
                  onlineSuggestion
                    ? `Apply ${formatCurrency(onlineSuggestion.suggestedSellingPrice)} to Owner Price`
                    : undefined
                }
                onApplySellingPrice={(suggestedPrice) => {
                  setDraftPrice(googleCheckMed.id, suggestedPrice);
                  setGoogleCheckMed(null);
                }}
              />
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
              <a
                href={googleSearchExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-white hover:bg-blue-50 border border-slate-200 rounded-lg transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Search directly on Google
              </a>
              <button
                type="button"
                onClick={() => setGoogleCheckMed(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
