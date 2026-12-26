import { apiClient } from '@/lib/api-client';

export type AiBrandField = 'websiteUrl' | 'description';
export type AiCategoryField = 'description';
export type AiLanguage = 'en' | 'km';

export interface GenerateBrandInfoRequest {
  name: string;
  field: AiBrandField;
  language?: AiLanguage;
}

export interface GenerateCategoryInfoRequest {
  name: string;
  field: AiCategoryField;
  language?: AiLanguage;
}

/** AI draft of the storefront About content (stats are never invented). */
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

export interface GenerateAboutRequest {
  shopName: string;
  notes: string;
  categories?: string[];
  branches?: string[];
}

/** AI draft of the home page headline text (Editorial / Minimal layouts). */
export interface HeroDraft {
  titleEn: string;
  titleKm: string;
  subtitleEn: string;
  subtitleKm: string;
  ctaEn: string;
  ctaKm: string;
}

export type HeroTone = 'elegant' | 'friendly' | 'bold' | 'playful';

export interface GenerateHeroRequest {
  shopName: string;
  layout: 'editorial' | 'minimal';
  tone: HeroTone;
  notes?: string;
  categories?: string[];
}

export interface GenerateInfoResponse {
  value: string;
  field: string;
}

interface ApiEnvelope<T> {
  data: T;
}

export const aiApi = {
  async generateAbout(request: GenerateAboutRequest): Promise<AboutDraft> {
    const { data } = await apiClient.post<ApiEnvelope<AboutDraft>>(
        '/api/ai/about',
        request,
    );
    return data.data;
  },

  async generateHero(request: GenerateHeroRequest): Promise<HeroDraft> {
    const { data } = await apiClient.post<ApiEnvelope<HeroDraft>>(
        '/api/ai/hero',
        request,
    );
    return data.data;
  },

  async generateBrandInfo(
      request: GenerateBrandInfoRequest,
  ): Promise<GenerateInfoResponse> {
    const { data } = await apiClient.post<ApiEnvelope<GenerateInfoResponse>>(
        '/api/ai/brand',
        request,
    );
    return data.data;
  },

  async generateCategoryInfo(
      request: GenerateCategoryInfoRequest,
  ): Promise<GenerateInfoResponse> {
    const { data } = await apiClient.post<ApiEnvelope<GenerateInfoResponse>>(
        '/api/ai/category',
        request,
    );
    return data.data;
  },

  async generateProductInfo(params: {
    name: string;
    brandName?: string;
    categoryName?: string;
    field: 'description' | 'details';
    language: 'en' | 'km';
  }): Promise<{ value: string }> {
    const { data } = await apiClient.post<{ value: string }>(
        '/api/ai/product',
        params,
    );
    return data;
  },
};