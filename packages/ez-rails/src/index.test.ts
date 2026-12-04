import { describe, expect, test } from 'bun:test';
import { createHmac } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { EzRailsClient, verifyWebhookSignature } from './index';

describe('@huggian/ez-rails SDK', () => {
  test('sends X-API-Key, X-Source-App, and Idempotency-Key headers cleanly', async () => {
    let seenUrl = '';
    let seenHeaders: Record<string, string> = {};
    const client = new EzRailsClient({
      apiKey: 'ezr_test_abc',
      sourceApp: 'pos-demo',
      fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
        seenUrl = String(url);
        seenHeaders = (init?.headers ?? {}) as Record<string, string>;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }) as typeof fetch,
    });

    await client.createExpectation({ tenantId: 't1', amount: '15000.00' }, 'idem-001');
    expect(seenUrl).toBe('https://api.ez-rails.huggian.com/rails/v1/expectations');
    expect(seenHeaders['X-API-Key']).toBe('ezr_test_abc');
    expect(seenHeaders['X-Source-App']).toBe('pos-demo');
    expect(seenHeaders['Idempotency-Key']).toBe('idem-001');
  });

  test('verifyWebhookSignature validates valid HMAC-SHA256 and rejects tampered bodies', () => {
    const body = '{"event":"movement.matched","amount":"15000.00"}';
    const secret = 'whsec_test_secret';
    const sig = createHmac('sha256', secret).update(body).digest('hex');
    expect(verifyWebhookSignature(body, `sha256=${sig}`, secret)).toBe(true);
    expect(verifyWebhookSignature(body + ' ', `sha256=${sig}`, secret)).toBe(false);
  });

  test('stdio MCP server responds cleanly to initialize and tools/list', () => {
    const bin = join(import.meta.dir, '../bin/ez-rails-mcp.mjs');
    const input =
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }) +
      '\n' +
      JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) +
      '\n';
    const proc = spawnSync('node', [bin], { input, encoding: 'utf8', timeout: 5000 });
    expect(proc.status).toBe(0);
    const lines = proc.stdout.trim().split('\n').map((l) => JSON.parse(l));
    expect(lines).toHaveLength(2);
    expect(lines[0].result.serverInfo.name).toBe('ez-rails-mcp');
    expect(lines[1].result.tools.map((t: { name: string }) => t.name)).toContain('rails_inspect_cbu_cvu');
  });
});
