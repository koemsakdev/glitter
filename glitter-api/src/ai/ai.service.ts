import {
  BadGatewayException,
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type {
  AiBrandField,
  AiCategoryField,
} from './dto/generate-brand-info.dto';
import type { AiProductField } from './dto/generate-product-info.dto';

const GEMINI_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
];
const GEMINI_BASE_URL =
  'https://generativelanguage.googleapis.com/v1beta/models';
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1500;

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

type EntityKind = 'brand' | 'category' | 'product';

/** Highlight icons the storefront/dashboard know how to draw. */
const ABOUT_ICONS = [
  'truck',
  'shield',
  'heart',
  'star',
  'gem',
  'gift',
  'headphones',
];

export interface HeroDraft {
  titleEn: string;
  titleKm: string;
  subtitleEn: string;
  subtitleKm: string;
  ctaEn: string;
  ctaKm: string;
}

const HERO_TONE_HINT: Record<string, string> = {
  elegant: 'elegant and refined, like a premium fashion magazine',
  friendly: 'warm, simple and welcoming',
  bold: 'confident, short and punchy',
  playful: 'fun and light-hearted, but still classy',
};

export interface AboutDraft {
  headlineEn: string;
  headlineKm: string;
  storyEn: string;
  storyKm: string;
  highlights: Array<{
    icon: string;
    titleEn: string;
    titleKm: string;
    textEn: string;
    textKm: string;
  }>;
}
type AllFields = AiBrandField | AiCategoryField | AiProductField;

interface PromptContext {
  brandName?: string;
  categoryName?: string;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  async generateBrandField(
    name: string,
    field: AiBrandField,
    language: 'en' | 'km' = 'en',
  ): Promise<string> {
    return this.generate('brand', name, field, language);
  }

  async generateCategoryField(
    name: string,
    field: AiCategoryField,
    language: 'en' | 'km' = 'en',
  ): Promise<string> {
    return this.generate('category', name, field, language);
  }

  async generateProductField(
    name: string,
    field: AiProductField,
    language: 'en' | 'km' = 'en',
    context?: PromptContext,
  ): Promise<string> {
    return this.generate('product', name, field, language, context);
  }

  /**
   * Generic generator — used by brand, category, and product methods.
   * Tries each model in order with retries, falling through on transient failures.
   */
  private async generate(
    kind: EntityKind,
    name: string,
    field: AllFields,
    language: 'en' | 'km',
    context?: PromptContext,
  ): Promise<string> {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      throw new InternalServerErrorException(
        'GOOGLE_API_KEY is not configured on the server',
      );
    }

    const prompt = this.buildPrompt(kind, name, field, language, context);

    let lastError: Error | null = null;
    for (const model of GEMINI_MODELS) {
      try {
        const text = await this.callWithRetry(model, prompt, apiKey);
        return this.sanitizeOutput(text, field);
      } catch (error) {
        lastError = error as Error;
        this.logger.warn(
          `Model "${model}" failed: ${lastError.message}. Trying next.`,
        );
      }
    }

    throw new ServiceUnavailableException(
      lastError?.message ??
        'AI service is currently unavailable. Please try again in a moment.',
    );
  }

  private async callWithRetry(
    model: string,
    prompt: string,
    apiKey: string,
    json = false,
  ): Promise<string> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < MAX_RETRIES + 1; attempt++) {
      if (attempt > 0) {
        await this.sleep(RETRY_DELAY_MS);
        this.logger.log(`Retry ${attempt}/${MAX_RETRIES} for model "${model}"`);
      }
      try {
        return await this.callGemini(model, prompt, apiKey, json);
      } catch (error) {
        lastError = error as Error;
        const status = (error as { statusCode?: number }).statusCode;
        if (status && status !== 503 && status !== 429) {
          throw error;
        }
      }
    }

    throw (
      lastError ??
      new Error(`All ${MAX_RETRIES + 1} attempts to ${model} failed`)
    );
  }

  private async callGemini(
    model: string,
    prompt: string,
    apiKey: string,
    json = false,
  ): Promise<string> {
    const url = `${GEMINI_BASE_URL}/${model}:generateContent`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: json ? 0.6 : 0.2,
            maxOutputTokens: json ? 3000 : 1000,
            thinkingConfig: { thinkingBudget: 0 },
            ...(json ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      });
    } catch (error) {
      this.logger.error(`Network error reaching Gemini (${model})`, error);
      throw new BadGatewayException('Failed to reach the AI service');
    }

    const data = (await response.json()) as GeminiResponse;

    if (!response.ok) {
      this.logger.error(
        `Gemini (${model}) returned ${response.status}: ${JSON.stringify(data)}`,
      );
      const message =
        data?.error?.message ?? `AI service returned status ${response.status}`;
      const err = new Error(message) as Error & { statusCode: number };
      err.statusCode = response.status;
      throw err;
    }

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      this.logger.warn(`Empty response from Gemini (${model})`);
      throw new BadGatewayException('AI service returned an empty response');
    }
    return text;
  }

  /**
   * Draft the storefront About content from the owner's notes: headline +
   * story in English and Khmer, and 3 "why shop with us" highlights. It never
   * writes stats — numbers must come from the owner.
   */
  async generateAbout(input: {
    shopName: string;
    notes: string;
    categories?: string[];
    branches?: string[];
  }): Promise<AboutDraft> {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      throw new InternalServerErrorException(
        'GOOGLE_API_KEY is not configured on the server',
      );
    }
    const facts = [
      `Shop name: ${input.shopName}`,
      `Owner's description: ${input.notes}`,
      input.categories?.length
        ? `Product categories: ${input.categories.join(', ')}`
        : '',
      input.branches?.length
        ? `Store locations: ${input.branches.join('; ')}`
        : '',
      'Customers can buy online as a guest or with an account, pay by KHQR or cash, and get delivery or pick up in store.',
    ].filter(Boolean);
    const prompt = [
      'You write the "About us" content for a small online fashion & accessories shop in Cambodia.',
      'Use ONLY the facts below. Do not invent numbers, years, awards, or claims that are not in the facts.',
      ...facts,
      '',
      'Return JSON with exactly these keys:',
      '{"headlineEn": string, "headlineKm": string, "storyEn": string, "storyKm": string,',
      ' "highlights": [{"icon": string, "titleEn": string, "titleKm": string, "textEn": string, "textKm": string}]}',
      '- headline: a short, warm title (max 8 words), no quotes, no trailing period.',
      '- story: 2 to 4 friendly sentences in plain language about what the shop sells, who it is for and how to shop.',
      '- highlights: exactly 3 reasons to shop here, each with a 2-4 word title and one short sentence.',
      `- icon must be one of: ${ABOUT_ICONS.join(', ')}.`,
      '- The Khmer (Km) fields must be natural Khmer (ភាសាខ្មែរ), not a word-for-word translation, and must not contain English words except the shop name, brand names and KHQR.',
    ].join('\n');

    let lastError: Error | null = null;
    for (const model of GEMINI_MODELS) {
      try {
        const text = await this.callWithRetry(model, prompt, apiKey, true);
        return this.parseAboutDraft(text);
      } catch (error) {
        lastError = error as Error;
        this.logger.warn(
          `About draft with "${model}" failed: ${lastError.message}. Trying next.`,
        );
      }
    }
    throw new ServiceUnavailableException(
      lastError?.message ??
        'AI service is currently unavailable. Please try again in a moment.',
    );
  }

  /**
   * Draft the home page headline, subtitle and button label (EN + KM) for the
   * Editorial / Minimal layouts. The owner's notes are optional, so a shop
   * with no ideas yet still gets good text from its name and categories.
   */
  async generateHero(input: {
    shopName: string;
    layout: 'editorial' | 'minimal';
    tone: string;
    notes?: string;
    categories?: string[];
  }): Promise<HeroDraft> {
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      throw new InternalServerErrorException(
        'GOOGLE_API_KEY is not configured on the server',
      );
    }
    const facts = [
      `Shop name: ${input.shopName}`,
      input.categories?.length
        ? `What it sells: ${input.categories.join(', ')}`
        : '',
      input.notes?.trim() ? `Owner's note: ${input.notes.trim()}` : '',
    ].filter(Boolean);
    const prompt = [
      'You write the main headline at the top of the home page of a small online fashion & accessories shop in Cambodia.',
      input.layout === 'minimal'
        ? 'The page is minimal: a centred headline with a search box under it.'
        : 'The page is magazine style: a big headline next to product photos, with one button.',
      `Tone: ${HERO_TONE_HINT[input.tone] ?? HERO_TONE_HINT.friendly}.`,
      'Use ONLY these facts. Do not invent discounts, numbers, years or awards.',
      ...facts,
      '',
      'Return JSON with exactly these keys:',
      '{"titleEn": string, "titleKm": string, "subtitleEn": string, "subtitleKm": string, "ctaEn": string, "ctaKm": string}',
      '- title: 3 to 7 words, catchy, no quotes, no trailing period. Do not just repeat the shop name.',
      '- subtitle: one short sentence (max 20 words) telling shoppers what they will find.',
      '- cta: a 1 to 3 word button label that invites shopping.',
      '- The Khmer (Km) fields must be natural Khmer (ភាសាខ្មែរ), not a word-for-word translation, and must not contain English words except the shop name and brand names.',
      '- Each time, write a fresh variation.',
    ].join('\n');

    let lastError: Error | null = null;
    for (const model of GEMINI_MODELS) {
      try {
        const text = await this.callWithRetry(model, prompt, apiKey, true);
        return this.parseHeroDraft(text);
      } catch (error) {
        lastError = error as Error;
        this.logger.warn(
          `Hero draft with "${model}" failed: ${lastError.message}. Trying next.`,
        );
      }
    }
    throw new ServiceUnavailableException(
      lastError?.message ??
        'AI service is currently unavailable. Please try again in a moment.',
    );
  }

  private parseHeroDraft(text: string): HeroDraft {
    const raw = text
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```$/, '');
    const j = JSON.parse(raw) as Partial<HeroDraft>;
    const str = (v: unknown, max: number) =>
      typeof v === 'string'
        ? v
            .trim()
            .replace(/^["'“”]+|["'“”]+$/g, '')
            .slice(0, max)
        : '';
    const draft: HeroDraft = {
      titleEn: str(j.titleEn, 80),
      titleKm: str(j.titleKm, 80),
      subtitleEn: str(j.subtitleEn, 200),
      subtitleKm: str(j.subtitleKm, 200),
      ctaEn: str(j.ctaEn, 30),
      ctaKm: str(j.ctaKm, 30),
    };
    if (!draft.titleEn || !draft.subtitleEn) {
      throw new BadGatewayException('AI returned an incomplete draft');
    }
    return draft;
  }

  /** Validate the model's JSON so the dashboard always gets a clean draft. */
  private parseAboutDraft(text: string): AboutDraft {
    const raw = text
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```$/, '');
    const j = JSON.parse(raw) as Partial<AboutDraft>;
    const str = (v: unknown, max: number) =>
      typeof v === 'string' ? v.trim().slice(0, max) : '';
    const draft: AboutDraft = {
      headlineEn: str(j.headlineEn, 120),
      headlineKm: str(j.headlineKm, 160),
      storyEn: str(j.storyEn, 1200),
      storyKm: str(j.storyKm, 1600),
      highlights: (Array.isArray(j.highlights) ? j.highlights : [])
        .slice(0, 3)
        .map((h) => ({
          icon: ABOUT_ICONS.includes(h?.icon) ? h.icon : 'star',
          titleEn: str(h?.titleEn, 60),
          titleKm: str(h?.titleKm, 90),
          textEn: str(h?.textEn, 200),
          textKm: str(h?.textKm, 300),
        }))
        .filter((h) => h.titleEn),
    };
    if (!draft.headlineEn || !draft.storyEn) {
      throw new BadGatewayException('AI returned an incomplete draft');
    }
    return draft;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private buildPrompt(
    kind: EntityKind,
    name: string,
    field: AllFields,
    language: 'en' | 'km',
    context?: PromptContext,
  ): string {
    const langInstruction =
      language === 'km'
        ? 'Write the response in Khmer (ភាសាខ្មែរ).'
        : 'Write the response in English.';

    // ----- BRAND: website URL lookup -----
    if (field === 'websiteUrl') {
      return [
        `What is the official website URL for the brand "${name}"?`,
        'Return ONLY the URL itself, starting with https://, nothing else.',
        'No markdown, no quotes, no explanation, no trailing punctuation.',
        'If you are not sure or no official website exists, respond with exactly: UNKNOWN',
      ].join('\n');
    }

    // ----- PRODUCT -----
    if (kind === 'product') {
      const contextParts: string[] = [];
      if (context?.brandName) {
        contextParts.push(`by the brand "${context.brandName}"`);
      }
      if (context?.categoryName) {
        contextParts.push(`in the "${context.categoryName}" category`);
      }
      const contextPhrase =
        contextParts.length > 0 ? ` ${contextParts.join(', ')}` : '';

      if (field === 'details') {
        return [
          `Write detailed product information for "${name}"${contextPhrase}.`,
          'Write 3 to 5 short factual sentences covering likely materials, construction, care, and notable features.',
          'Each sentence must end with a period. Be specific and informative.',
          'Avoid marketing fluff and superlatives. If exact specs are unknown, describe typical characteristics for this kind of product.',
          langInstruction,
          'Return ONLY the details text, no markdown, no quotes, no labels.',
        ].join('\n');
      }

      // field === 'description'
      return [
        `Write a concise product description for "${name}"${contextPhrase}.`,
        'Write exactly 2 to 3 complete sentences. Each sentence must end with a period.',
        'Describe what the product is, its key appeal, and who it suits.',
        'Keep it factual and appealing without exaggerated marketing claims or superlatives.',
        langInstruction,
        'Return ONLY the description text, no markdown, no quotes, no labels.',
      ].join('\n');
    }

    // ----- BRAND: description -----
    if (kind === 'brand') {
      return [
        `Write a brief, factual description for the brand "${name}".`,
        'Write exactly 2 complete sentences. Each sentence must end with a period.',
        'Focus on what the brand sells, its country of origin, and founding year if known.',
        'Avoid marketing fluff, superlatives, or promotional language.',
        langInstruction,
        'Return ONLY the description text, no markdown, no quotes, no labels.',
      ].join('\n');
    }

    // ----- CATEGORY: description -----
    return [
      `Write a brief description for an e-commerce product category called "${name}".`,
      'Write exactly 2 complete sentences. Each sentence must end with a period.',
      'Describe what types of products this category contains and who might shop for them.',
      'Keep the tone neutral and informative — avoid marketing fluff and superlatives.',
      langInstruction,
      'Return ONLY the description text, no markdown, no quotes, no labels.',
    ].join('\n');
  }

  private sanitizeOutput(text: string, field: AllFields): string {
    let cleaned = text.trim();

    if (
      (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
      (cleaned.startsWith("'") && cleaned.endsWith("'"))
    ) {
      cleaned = cleaned.slice(1, -1).trim();
    }

    cleaned = cleaned
      .replace(/^```[a-z]*\s*/i, '')
      .replace(/```$/, '')
      .trim();

    if (field === 'websiteUrl') {
      if (cleaned.toUpperCase() === 'UNKNOWN') {
        return '';
      }
      if (!cleaned.startsWith('http://') && !cleaned.startsWith('https://')) {
        return '';
      }
      cleaned = cleaned.replace(/[.,;!?]+$/, '');
    }

    return cleaned;
  }
}
