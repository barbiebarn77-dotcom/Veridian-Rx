import React from 'react';
import {
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { formatCurrency } from '../lib/pharmacyUtils';
import { OnlinePriceSuggestion } from '../services/priceSuggestionService';

interface OnlinePricePanelProps {
  suggestion: OnlinePriceSuggestion | null;
  loading: boolean;
  error: string | null;
  currentSellingPrice?: number;
  currentCostPrice?: number;
  onRefresh: () => void;
  onApplySellingPrice?: (price: number) => void;
  onApplyCostPrice?: (cost: number) => void;
  applySellingLabel?: string;
  applying?: boolean;
  compact?: boolean;
}

export function OnlinePricePanel({
  suggestion,
  loading,
  error,
  currentSellingPrice,
  currentCostPrice,
  onRefresh,
  onApplySellingPrice,
  onApplyCostPrice,
  applySellingLabel,
  applying = false,
  compact = false,
}: OnlinePricePanelProps) {
  if (!loading && !error && !suggestion) {
    return null;
  }

  const priceDelta =
    suggestion && typeof currentSellingPrice === 'number'
      ? Math.round((suggestion.suggestedSellingPrice - currentSellingPrice) * 100) / 100
      : null;

  const isAlreadyMatched = priceDelta !== null && Math.abs(priceDelta) < 0.01;

  return (
    <div
      className={`rounded-xl border border-emerald-200 bg-emerald-50/60 ${
        compact ? 'p-3 space-y-2.5' : 'p-3.5 sm:p-4 space-y-3'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <Globe className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-emerald-950">
              Online Suggested Retail Price (PH Market)
            </p>
            <p className="text-[11px] text-emerald-800/80 truncate">
              {suggestion
                ? `Unit basis: ${suggestion.unitBasis}`
                : 'Checking Philippine pharmacy retail prices...'}
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={onRefresh}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 bg-white hover:bg-emerald-100/70 border border-emerald-200 rounded-md transition-colors cursor-pointer disabled:opacity-50 shrink-0"
          title="Re-check latest online price"
        >
          {loading ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <RefreshCw className="w-3 h-3" />
          )}
          {loading ? 'Checking...' : 'Refresh'}
        </button>
      </div>

      {loading && !suggestion && (
        <div className="flex items-center gap-2 text-xs text-emerald-900 py-2">
          <Loader2 className="w-4 h-4 animate-spin text-emerald-700 shrink-0" />
          <span>Searching Mercury Drug, Watsons, Southstar Drug &amp; DOH/FDA SRP...</span>
        </div>
      )}

      {error && (
        <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {suggestion && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <div className="bg-white border border-emerald-200/80 rounded-lg px-3 py-2">
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Suggested Retail
              </p>
              <p className="text-base font-mono font-bold text-emerald-800 tabular-nums mt-0.5">
                {formatCurrency(suggestion.suggestedSellingPrice)}
              </p>
              <p className="text-[10px] text-slate-500">{suggestion.unitBasis}</p>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg px-3 py-2">
              <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Online Range
              </p>
              <p className="text-xs font-mono font-semibold text-slate-900 tabular-nums mt-1">
                {formatCurrency(suggestion.priceRangeMin)} –{' '}
                {formatCurrency(suggestion.priceRangeMax)}
              </p>
              {priceDelta !== null && (
                <p
                  className={`text-[10px] font-medium mt-0.5 tabular-nums ${
                    isAlreadyMatched
                      ? 'text-emerald-700'
                      : priceDelta > 0
                      ? 'text-amber-700'
                      : 'text-slate-600'
                  }`}
                >
                  {isAlreadyMatched
                    ? 'Matches your current price'
                    : priceDelta > 0
                    ? `+${formatCurrency(priceDelta)} vs current`
                    : `${formatCurrency(priceDelta)} vs current`}
                </p>
              )}
            </div>

            {suggestion.suggestedCostPrice !== null && (
              <div className="col-span-2 sm:col-span-1 bg-white border border-slate-200 rounded-lg px-3 py-2">
                <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                  Est. Wholesale Cost
                </p>
                <p className="text-xs font-mono font-semibold text-slate-900 tabular-nums mt-1">
                  {formatCurrency(suggestion.suggestedCostPrice)}
                </p>
                {typeof currentCostPrice === 'number' && currentCostPrice > 0 && (
                  <p className="text-[10px] text-slate-500 tabular-nums mt-0.5">
                    Yours: {formatCurrency(currentCostPrice)}
                  </p>
                )}
              </div>
            )}
          </div>

          {suggestion.packPriceNote && (
            <p className="text-[11px] font-medium text-emerald-950 bg-white/80 border border-emerald-200/70 rounded-lg px-2.5 py-1.5 tabular-nums">
              Pack / Box Reference: {suggestion.packPriceNote}
            </p>
          )}

          <p className="text-xs text-slate-700 leading-relaxed">{suggestion.summary}</p>

          {(onApplySellingPrice || (onApplyCostPrice && suggestion.suggestedCostPrice !== null)) && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {onApplySellingPrice && (
                <button
                  type="button"
                  disabled={applying || isAlreadyMatched}
                  onClick={() => onApplySellingPrice(suggestion.suggestedSellingPrice)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {applying
                    ? 'Applying...'
                    : isAlreadyMatched
                    ? 'Retail Price Applied'
                    : applySellingLabel ||
                      `Use Retail ${formatCurrency(suggestion.suggestedSellingPrice)}`}
                </button>
              )}

              {onApplyCostPrice && suggestion.suggestedCostPrice !== null && (
                <button
                  type="button"
                  disabled={applying}
                  onClick={() => onApplyCostPrice(suggestion.suggestedCostPrice!)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-900 bg-white hover:bg-emerald-100/70 border border-emerald-300 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  Use Est. Cost {formatCurrency(suggestion.suggestedCostPrice)}
                </button>
              )}
            </div>
          )}

          {suggestion.sources.length > 0 && (
            <div className="pt-2 border-t border-emerald-200/70 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-900/70">
                Sources:
              </span>
              {suggestion.sources.map((src) => (
                <a
                  key={src.uri}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 hover:text-emerald-950 hover:underline max-w-[220px] truncate"
                  title={src.title}
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
