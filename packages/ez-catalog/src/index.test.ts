import { describe, expect, test } from 'bun:test';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { EzCatalogClient, EzCatalogError } from './index';

describe('@huggian/ez-catalog SDK', () => {
  test('sends X-Api-Key header and calls /v1/products/barcode/{ean}', async () => {
    let seenUrl = '';
    let seenKey = '';
    const client = new EzCatalogClient({
      apiKey: 'ezc_test_123',
      fetchImpl: (async (url: string | URL | Request, init?: RequestInit) => {
        seenUrl = String(url);
        seenKey = (init?.headers as Record<string, string>)['X-Api-Key'] ?? '';
        return new Response(JSON.stringify({ ean: '7790895000997', name: 'Coca-Cola' }), { status: 200 });
      }) as typeof fetch,
    });

    const product = await client.getByBarcode('7790895000997');
    expect(seenUrl).toBe('https://api.ez-catalog.huggian.com/v1/products/barcode/7790895000997');
    expect(seenKey).toBe('ezc_test_123');
    expect(product).toEqual({ ean: '7790895000997', name: 'Coca-Cola' });
  });

  test('enforces batch size 1..500 and throws EzCatalogError on non-2xx', async () => {
    const client = new EzCatalogClient({
      fetchImpl: (async () => new Response(JSON.stringify({ error: 'rate_limited' }), { status: 429 })) as typeof fetch,
    });
    expect(() => client.getByBarcodes([])).toThrow();
    await expect(client.getByBarcodes(['7790895000997'])).rejects.toBeInstanceOf(EzCatalogError);
  });

  test('stdio MCP server responds cleanly to initialize and tools/list', () => {
    const bin = join(import.meta.dir, '../bin/ez-catalog-mcp.mjs');
    const input =
      JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05' } }) +
      '\n' +
      JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }) +
      '\n';
    const proc = spawnSync('node', [bin], { input, encoding: 'utf8', timeout: 5000 });
    expect(proc.status).toBe(0);
    const lines = proc.stdout.trim().split('\n').map((l) => JSON.parse(l));
    expect(lines).toHaveLength(2);
    expect(lines[0].result.serverInfo.name).toBe('ez-catalog-mcp');
    expect(lines[1].result.tools.map((t: { name: string }) => t.name)).toContain('catalog_lookup_barcode');
  });
});
