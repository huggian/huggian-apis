#!/usr/bin/env node
// Zero-dependency stdio MCP server for EZ Catalog API (https://huggian.com/ez-catalog/)
import readline from 'node:readline';

const BASE_URL = (process.env.EZ_CATALOG_BASE_URL || 'https://api.ez-catalog.huggian.com').replace(/\/+$/, '');
const API_KEY = process.env.EZ_CATALOG_API_KEY || '';

const TOOLS = [
  {
    name: 'catalog_lookup_barcode',
    description: 'Look up a single product by EAN-13, UPC-12, or ISBN barcode across 87 sources.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['ean'],
      properties: { ean: { type: 'string', description: 'Barcode digits (e.g. 7790895000997)' } },
    },
  },
  {
    name: 'catalog_lookup_batch',
    description: 'Look up up to 500 barcodes in one batch request.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['barcodes'],
      properties: { barcodes: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 500 } },
    },
  },
  {
    name: 'catalog_search_products',
    description: 'Search normalized retail products by Spanish/general text query.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['q'],
      properties: { q: { type: 'string' }, limit: { type: 'integer', minimum: 1, maximum: 100 } },
    },
  },
  {
    name: 'catalog_list_categories',
    description: 'List normalized EZ Catalog categories across 10 retail verticals.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: { type: 'object', properties: {} },
  },
];

async function apiCall(method, path, body) {
  const headers = { Accept: 'application/json' };
  if (API_KEY) headers['X-Api-Key'] = API_KEY;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const txt = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${txt.slice(0, 300)}`);
  return txt;
}

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', async (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return;
  }
  const { id, method, params } = req;
  try {
    if (method === 'initialize') {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion || '2024-11-05',
          capabilities: { tools: {} },
          serverInfo: { name: 'ez-catalog-mcp', version: '0.1.0' },
        },
      });
    } else if (method === 'notifications/initialized') {
      // no response
    } else if (method === 'tools/list') {
      send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    } else if (method === 'tools/call') {
      const name = params?.name;
      const args = params?.arguments || {};
      let payload;
      if (name === 'catalog_lookup_barcode') {
        payload = await apiCall('GET', `/v1/products/barcode/${encodeURIComponent(String(args.ean || '').trim())}`);
      } else if (name === 'catalog_lookup_batch') {
        payload = await apiCall('POST', '/v1/products/by-barcodes', { barcodes: args.barcodes || [] });
      } else if (name === 'catalog_search_products') {
        const qs = new URLSearchParams({ q: String(args.q || '') });
        if (args.limit) qs.set('limit', String(args.limit));
        payload = await apiCall('GET', `/v1/products/search?${qs.toString()}`);
      } else if (name === 'catalog_list_categories') {
        payload = await apiCall('GET', '/v1/categories');
      } else {
        throw new Error(`Unknown tool: ${name}`);
      }
      send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: payload }] } });
    } else if (id !== undefined) {
      send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
    }
  } catch (err) {
    if (id !== undefined) {
      send({ jsonrpc: '2.0', id, result: { isError: true, content: [{ type: 'text', text: String(err.message || err) }] } });
    }
  }
});
