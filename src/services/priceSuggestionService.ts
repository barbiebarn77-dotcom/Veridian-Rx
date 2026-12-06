export interface PriceSourceLink {
  title: string;
  uri: string;
}

export interface OnlinePriceSuggestion {
  suggestedSellingPrice: number;
  priceRangeMin: number;
  priceRangeMax: number;
  suggestedCostPrice: number | null;
  unitBasis: string;
  packPriceNote: string;
  summary: string;
  sources: PriceSourceLink[];
  checkedAt: string;
}

export interface SuggestPriceRequest {
  name: string;
  genericName?: string;
  strength?: string;
  dosageForm?: string;
  manufacturer?: string;
  packagingLabel?: string;
  banigPerBox?: number;
  pcsPerBanig?: number;
  costPrice?: number;
  currentSellingPrice?: number;
}

const priceSuggestionCache = new Map<string, OnlinePriceSuggestion>();

function buildCacheKey(req: SuggestPriceRequest): string {
  return [
    req.name.trim().toLowerCase(),
    (req.genericName || '').trim().toLowerCase(),
    (req.strength || '').trim().toLowerCase(),
    (req.dosageForm || '').trim().toLowerCase(),
    String(req.banigPerBox ?? 1),
    String(req.pcsPerBanig ?? 1),
  ].join('|');
}

export async function fetchOnlinePriceSuggestion(
  payload: SuggestPriceRequest,
  options?: { forceRefresh?: boolean }
): Promise<OnlinePriceSuggestion> {
  const key = buildCacheKey(payload);
  if (!options?.forceRefresh) {
    const cached = priceSuggestionCache.get(key);
    if (cached) {
      return cached;
    }
  }

  const response = await fetch('/api/suggest-price', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data?.error === 'string' && data.error.trim()
        ? data.error
        : 'Unable to check online pharmacy prices right now.'
    );
  }

  const suggestion = data as OnlinePriceSuggestion;
  priceSuggestionCache.set(key, suggestion);
  return suggestion;
}
