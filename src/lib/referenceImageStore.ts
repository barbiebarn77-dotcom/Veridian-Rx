const STORAGE_KEY = 'veridian_rx_ref_images_v1';

export function getReferenceImageOverrides(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof k === 'string' && typeof v === 'string' && v.trim()) {
        clean[k.trim().toUpperCase()] = v.trim();
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function getReferenceImageOverride(sku?: string): string | undefined {
  if (!sku) return undefined;
  const map = getReferenceImageOverrides();
  return map[sku.trim().toUpperCase()];
}

export function saveReferenceImageOverride(
  sku: string,
  imageUrl: string
): Record<string, string> {
  const key = sku.trim().toUpperCase();
  const next = getReferenceImageOverrides();
  const trimmed = imageUrl.trim();
  if (trimmed) {
    next[key] = trimmed;
  } else {
    delete next[key];
  }
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors gracefully
    }
  }
  return next;
}

export function removeReferenceImageOverride(sku: string): Record<string, string> {
  const key = sku.trim().toUpperCase();
  const next = getReferenceImageOverrides();
  delete next[key];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors gracefully
    }
  }
  return next;
}

export async function compressImageFileToDataUrl(
  file: File,
  maxDimension = 420
): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Unable to read image file.'));
    reader.readAsDataURL(file);
  });

  if (file.type === 'image/svg+xml' && rawDataUrl.length <= 120_000) {
    return rawDataUrl;
  }

  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const width = img.naturalWidth || maxDimension;
      const height = img.naturalHeight || maxDimension;
      const scale = Math.min(1, maxDimension / Math.max(width, height));
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(rawDataUrl);
        return;
      }

      ctx.clearRect(0, 0, targetW, targetH);
      ctx.drawImage(img, 0, 0, targetW, targetH);

      const hasAlphaType =
        file.type === 'image/png' ||
        file.type === 'image/webp' ||
        file.type === 'image/svg+xml';

      const webpUrl = canvas.toDataURL('image/webp', 0.85);
      if (webpUrl.startsWith('data:image/webp')) {
        resolve(webpUrl);
        return;
      }

      resolve(canvas.toDataURL(hasAlphaType ? 'image/png' : 'image/jpeg', 0.85));
    };
    img.onerror = () => resolve(rawDataUrl);
    img.src = rawDataUrl;
  });
}
