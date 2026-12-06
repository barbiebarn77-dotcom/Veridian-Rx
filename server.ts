import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { searchDrugFormulary, type DrugReferenceEntry } from './src/lib/drugFormulary.ts';
import type { DosageForm } from './src/types/pharmacy.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function parseJsonFromModelText(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    const firstBrace = candidate.indexOf('{');
    const lastBrace = candidate.lastIndexOf('}');
    if (firstBrace >= 0 && lastBrace > firstBrace) {
      return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
    }
    throw new Error('Could not parse online pricing response.');
  }
}

function roundPeso(value: unknown): number | null {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.round(num * 100) / 100;
}

const MAP_FORM_TO_DOSAGE: Array<[RegExp, DosageForm]> = [
  [/cap(sule)?/i, 'Capsule'],
  [/tab(let)?|loz|chew/i, 'Tablet'],
  [/susp|syrup|sol(ution)?|oral liq/i, 'Syrup'],
  [/inj|amp|vial|syringe/i, 'Injection'],
  [/cream|oint|gel|lotion|topical/i, 'Cream'],
  [/inhal|aerosol|spray/i, 'Inhaler'],
  [/drop|ophth|otic/i, 'Drops'],
];

function inferDosageForm(text: string): DosageForm {
  for (const [pattern, form] of MAP_FORM_TO_DOSAGE) {
    if (pattern.test(text)) return form;
  }
  return 'Tablet';
}

function buildSkuFromName(name: string, strength: string): string {
  const code = name.replace(/[^a-zA-Z]/g, '').toUpperCase().slice(0, 3) || 'MED';
  const num = strength.match(/\d+/)?.[0]?.slice(0, 4) || '01';
  return `RX-${code}-${num}`;
}

async function searchRxTermsFallback(queryText: string): Promise<DrugReferenceEntry[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const url = `https://clinicaltables.nlm.nih.gov/api/rxterms/v3/search?terms=${encodeURIComponent(
      queryText
    )}&ef=STRENGTHS_AND_FORMS&maxList=5`;
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) return [];

    const data = (await resp.json()) as unknown[];
    const extra = (data[2] as { STRENGTHS_AND_FORMS?: string[][] } | undefined)?.STRENGTHS_AND_FORMS;
    const displayList = Array.isArray(data[3]) ? (data[3] as string[][]) : [];

    const results: DrugReferenceEntry[] = [];
    for (let i = 0; i < displayList.length; i += 1) {
      const rawDisplay = String(displayList[i]?.[0] ?? '').trim();
      if (!rawDisplay) continue;

      const cleanName = rawDisplay.replace(/\s*\([^)]*\)\s*$/, '').trim();
      const strengths = Array.isArray(extra?.[i]) ? extra[i] : [];
      const firstStrengthAndForm = String(strengths[0] ?? '').trim();
      const strengthMatch = firstStrengthAndForm.match(/[\d.]+\s*(mg|mcg|g|ml|%|iu)(\s*\/\s*[\d.]*\s*(ml|5ml|g))?/i);
      const strength = strengthMatch ? strengthMatch[0].trim() : 'Standard';
      const dosageForm = inferDosageForm(`${rawDisplay} ${firstStrengthAndForm}`);
      const isSolidPack = dosageForm === 'Tablet' || dosageForm === 'Capsule';

      results.push({
        name: cleanName,
        genericName: cleanName,
        sku: buildSkuFromName(cleanName, strength),
        strength,
        dosageForm,
        category: 'Other',
        productClassification: 'Generic (Rx)',
        manufacturer: 'Standard Generic Supplier',
        storageLocation: 'Bay A-01',
        banigPerBox: isSolidPack ? 10 : 1,
        pcsPerBanig: isSolidPack ? 10 : 1,
        costPrice: isSolidPack ? 6.0 : 120.0,
        sellingPrice: isSolidPack ? 10.0 : 195.0,
        requiresPrescription: true,
        summary: `${firstStrengthAndForm || dosageForm} · Clinical drug reference entry`,
      });
    }

    return results.slice(0, 6);
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/suggest-price', async (req: Request, res: Response) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const genericName =
        typeof req.body?.genericName === 'string' ? req.body.genericName.trim() : '';
      const strength =
        typeof req.body?.strength === 'string' ? req.body.strength.trim() : '';
      const dosageForm =
        typeof req.body?.dosageForm === 'string' ? req.body.dosageForm.trim() : '';
      const manufacturer =
        typeof req.body?.manufacturer === 'string' ? req.body.manufacturer.trim() : '';
      const packagingLabel =
        typeof req.body?.packagingLabel === 'string' ? req.body.packagingLabel.trim() : '';
      const banigPerBox = Math.max(1, Number(req.body?.banigPerBox) || 1);
      const pcsPerBanig = Math.max(1, Number(req.body?.pcsPerBanig) || 1);
      const costPrice = Number(req.body?.costPrice) || 0;

      if (!name && !genericName) {
        res.status(400).json({ error: 'Enter a product or generic name first to check online prices.' });
        return;
      }

      const isPackagedPerPiece = banigPerBox > 1 || pcsPerBanig > 1;
      const unitBasisHint = isPackagedPerPiece
        ? `PER SINGLE PIECE (${dosageForm || 'tablet/capsule/sachet'}), NOT per full box of ${banigPerBox * pcsPerBanig}`
        : `PER SINGLE RETAIL UNIT (${packagingLabel || dosageForm || 'bottle/box/tube/pack'})`;

      const ai = getGeminiClient();
      const prompt = [
        `Search current Philippine online pharmacy prices (Mercury Drug, Watsons Philippines, Southstar Drug, Rose Pharmacy, MedExpress, or Philippine DOH/FDA Drug Price Reference) in Philippine Pesos (PHP / ₱) for this pharmacy product:`,
        `- Product Name: ${name || genericName}`,
        genericName ? `- Generic Name: ${genericName}` : '',
        strength ? `- Strength / Size: ${strength}` : '',
        dosageForm ? `- Dosage Form: ${dosageForm}` : '',
        manufacturer ? `- Manufacturer / Brand: ${manufacturer}` : '',
        packagingLabel ? `- Packaging: ${packagingLabel}` : '',
        `- Inventory Unit Basis: ${unitBasisHint}`,
        costPrice > 0 ? `- Store Cost per Unit: ₱${costPrice.toFixed(2)}` : '',
        '',
        'Calculate the recommended retail price strictly for ONE inventory selling unit as specified in Inventory Unit Basis above (if online stores list a box or blister pack of N pieces for a per-piece item, divide by N to get the per-piece price).',
        'Return ONLY a valid JSON object (no extra prose outside JSON) with these exact keys:',
        '{',
        '  "suggestedSellingPrice": number (recommended Philippine Peso retail price per single inventory unit, e.g. 5.50 or 145.00),',
        '  "priceRangeMin": number (lowest typical online PH retail price per single unit),',
        '  "priceRangeMax": number (highest typical online PH retail price per single unit),',
        '  "suggestedCostPrice": number or null (estimated wholesale/pharmacy acquisition cost per single unit in PHP, typically 65% to 75% of retail SRP),',
        '  "unitBasis": string (short label like "per tablet", "per capsule", "per 60 mL bottle", "per box (100s)", "per piece"),',
        '  "packPriceNote": string (e.g. "₱50.00 / banig (10s) · ₱485.00 / box (100s)" or bottle/can size reference found online),',
        '  "summary": string (1-2 concise sentences citing the Philippine online pharmacy prices found and how the unit SRP was computed)',
        '}',
      ]
        .filter(Boolean)
        .join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const rawText = response.text ?? '';
      if (!rawText.trim()) {
        throw new Error('No online pricing data returned. Please try again.');
      }

      const parsed = parseJsonFromModelText(rawText);
      const suggestedSellingPrice = roundPeso(parsed.suggestedSellingPrice);
      if (suggestedSellingPrice === null) {
        throw new Error('Could not determine a valid unit price from online results.');
      }

      const rawMin = roundPeso(parsed.priceRangeMin) ?? suggestedSellingPrice;
      const rawMax = roundPeso(parsed.priceRangeMax) ?? suggestedSellingPrice;
      const priceRangeMin = Math.min(rawMin, rawMax, suggestedSellingPrice);
      const priceRangeMax = Math.max(rawMin, rawMax, suggestedSellingPrice);
      const suggestedCostPrice = roundPeso(parsed.suggestedCostPrice);

      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      const seenUris = new Set<string>();
      const sources: Array<{ title: string; uri: string }> = [];
      if (Array.isArray(chunks)) {
        for (const chunk of chunks) {
          const web = (chunk as { web?: { uri?: string; title?: string } })?.web;
          if (web?.uri && !seenUris.has(web.uri)) {
            seenUris.add(web.uri);
            sources.push({
              title: (web.title || web.uri).trim(),
              uri: web.uri.trim(),
            });
            if (sources.length >= 4) break;
          }
        }
      }

      res.json({
        suggestedSellingPrice,
        priceRangeMin,
        priceRangeMax,
        suggestedCostPrice,
        unitBasis:
          typeof parsed.unitBasis === 'string' && parsed.unitBasis.trim()
            ? parsed.unitBasis.trim()
            : isPackagedPerPiece
            ? 'per piece'
            : 'per unit',
        packPriceNote:
          typeof parsed.packPriceNote === 'string' ? parsed.packPriceNote.trim() : '',
        summary:
          typeof parsed.summary === 'string' && parsed.summary.trim()
            ? parsed.summary.trim()
            : 'Based on current Philippine online pharmacy listings.',
        sources,
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to check online pharmacy prices.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/search-drugs', async (req: Request, res: Response) => {
    try {
      const rawQuery = req.body?.query;
      if (typeof rawQuery !== 'string' || rawQuery.trim().length < 1) {
        res.status(400).json({ error: 'Enter at least 1 letter to search a medication.' });
        return;
      }
      const queryText = rawQuery.trim().slice(0, 120);

      let results = searchDrugFormulary(queryText);
      if (results.length === 0 && queryText.length >= 2) {
        results = await searchRxTermsFallback(queryText);
      }

      res.json({ results });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to search drug database.';
      res.status(500).json({ error: message });
    }
  });

  const distDir = fs.existsSync(path.resolve(__dirname, 'dist', 'index.html'))
    ? path.resolve(__dirname, 'dist')
    : path.resolve(process.cwd(), 'dist');
  const hasBuiltClient = fs.existsSync(path.join(distDir, 'index.html'));
  const isDevMode =
    process.env.npm_lifecycle_event === 'dev' ||
    (process.env.npm_lifecycle_event !== 'start' &&
      (process.env.NODE_ENV === 'development' ||
        (!hasBuiltClient && process.env.NODE_ENV !== 'production')));

  if (isDevMode) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Veridian Rx server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
