import { createHmac, timingSafeEqual } from 'node:crypto';

export const DEFAULT_EZ_RAILS_BASE_URL = 'https://api.ez-rails.huggian.com/rails';

export interface EzRailsOptions {
  apiKey?: string;
  baseUrl?: string;
  sourceApp?: string;
  fetchImpl?: typeof fetch;
}

export interface StatelessMatchRequest {
  tenantId?: string | null;
  movements: readonly Record<string, unknown>[];
  expectations: readonly Record<string, unknown>[];
  earlyGraceSecs?: number | null;
}

export interface SimulateTransferRequest {
  tenantId: string;
  railAccountId: string;
  amount: string;
  currency: string;
  externalMovementId?: string;
  externalReference?: string;
  payerTaxId?: string;
  payerName?: string;
  payerCbu?: string;
  occurredAt?: string;
  processInline?: boolean;
}

export class EzRailsError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = 'EzRailsError';
    this.status = status;
    this.body = body;
  }
}

export function verifyWebhookSignature(rawBody: string | Buffer, signatureHex: string, secret: string): boolean {
  const cleanSig = signatureHex.trim().replace(/^sha256=/i, '');
  if (!cleanSig || !secret) return false;
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(cleanSig, 'utf8');
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export class EzRailsClient {
  readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly sourceApp?: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: EzRailsOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_EZ_RAILS_BASE_URL).replace(/\/+$/, '');
    this.apiKey = options.apiKey;
    this.sourceApp = options.sourceApp;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private async request<T>(method: string, path: string, body?: unknown, idempotencyKey?: string): Promise<T> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (this.apiKey) headers['X-API-Key'] = this.apiKey;
    if (this.sourceApp) headers['X-Source-App'] = this.sourceApp;
    if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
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
      throw new EzRailsError(`EZ Rails ${method} ${path} failed (${res.status})`, res.status, parsed);
    }
    return parsed as T;
  }

  health(): Promise<unknown> {
    return this.request('GET', '/v1/health');
  }

  inspectCbuCvu<T = unknown>(cbuOrCvu: string): Promise<T> {
    return this.request('POST', '/v1/cbu-cvu/inspect', { cbuOrCvu: cbuOrCvu.trim() });
  }

  demoMatch<T = unknown>(payload: StatelessMatchRequest): Promise<T> {
    return this.request('POST', '/v1/demo/match', payload);
  }

  matchReconciliations<T = unknown>(payload: StatelessMatchRequest): Promise<T> {
    return this.request('POST', '/v1/reconciliations/match', payload);
  }

  listExpectations<T = unknown>(tenantId: string): Promise<T> {
    return this.request('GET', `/v1/expectations?tenantId=${encodeURIComponent(tenantId)}`);
  }

  createExpectation<T = unknown>(payload: Record<string, unknown>, idempotencyKey?: string): Promise<T> {
    return this.request('POST', '/v1/expectations', payload, idempotencyKey);
  }

  listMovements<T = unknown>(tenantId: string): Promise<T> {
    return this.request('GET', `/v1/movements?tenantId=${encodeURIComponent(tenantId)}`);
  }

  listWebhooks<T = unknown>(tenantId: string): Promise<T> {
    return this.request('GET', `/v1/webhooks/endpoints?tenantId=${encodeURIComponent(tenantId)}`);
  }

  replayWebhookDelivery<T = unknown>(deliveryId: string): Promise<T> {
    return this.request('POST', `/v1/webhooks/deliveries/${encodeURIComponent(deliveryId)}/replay`);
  }

  simulateTransfer<T = unknown>(payload: SimulateTransferRequest, idempotencyKey?: string): Promise<T> {
    return this.request('POST', '/v1/sandbox/simulate-transfer', payload, idempotencyKey);
  }
}
