export const DEFAULT_EZ_CATALOG_BASE_URL = 'https://api.ez-catalog.huggian.com';

export interface EzCatalogOptions {
  apiKey?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

export interface SearchProductsParams {
  q?: string;
  category?: string;
  brand?: string;
  limit?: number;
  offset?: number;
}

export class EzCatalogError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = 'EzCatalogError';
    this.status = status;
    this.body = body;
  }
}

export class EzCatalogClient {
  readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: EzCatalogOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_EZ_CATALOG_BASE_URL).replace(/\/+$/, '');
    this.apiKey = options.apiKey;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (this.apiKey) headers['X-Api-Key'] = this.apiKey;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const res = await this.fetchImpl(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      // keep raw text
    }
    if (!res.ok) {
      throw new EzCatalogError(`EZ Catalog ${method} ${path} failed (${res.status})`, res.status, parsed);
    }
    return parsed as T;
  }

  health(): Promise<unknown> {
    return this.request('GET', '/health');
  }

  getByBarcode<T = unknown>(ean: string): Promise<T> {
    const clean = ean.trim();
    if (!clean) throw new Error('Barcode (ean) is required');
    return this.request('GET', `/v1/products/barcode/${encodeURIComponent(clean)}`);
  }

  getByBarcodes<T = unknown>(barcodes: readonly string[]): Promise<T> {
    if (!barcodes.length || barcodes.length > 500) {
      throw new Error('barcodes must contain between 1 and 500 items');
    }
    return this.request('POST', '/v1/products/by-barcodes', { barcodes });
  }

  search<T = unknown>(params: SearchProductsParams = {}): Promise<T> {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.category) qs.set('category', params.category);
    if (params.brand) qs.set('brand', params.brand);
    if (params.limit !== undefined) qs.set('limit', String(params.limit));
    if (params.offset !== undefined) qs.set('offset', String(params.offset));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return this.request('GET', `/v1/products/search${suffix}`);
  }

  listCategories<T = unknown>(): Promise<T> {
    return this.request('GET', '/v1/categories');
  }

  listBrands<T = unknown>(): Promise<T> {
    return this.request('GET', '/v1/brands');
  }

  listFamilies<T = unknown>(): Promise<T> {
    return this.request('GET', '/v1/families');
  }

  getImages<T = unknown>(ean: string): Promise<T> {
    return this.request('GET', `/v1/products/${encodeURIComponent(ean.trim())}/images`);
  }

  proposeEdit<T = unknown>(id: string, patch: Record<string, unknown>): Promise<T> {
    return this.request('POST', `/v1/products/${encodeURIComponent(id)}/propose-edit`, patch);
  }
}
