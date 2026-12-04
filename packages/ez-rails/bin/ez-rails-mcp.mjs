#!/usr/bin/env node
// Zero-dependency stdio MCP server for EZ Rails API (https://huggian.com/ez-rails/)
import readline from 'node:readline';

const BASE_URL = (process.env.EZ_RAILS_BASE_URL || 'https://api.ez-rails.huggian.com/rails').replace(/\/+$/, '');
const API_KEY = process.env.EZ_RAILS_API_KEY || '';

const TOOLS = [
  {
    name: 'rails_inspect_cbu_cvu',
    description: 'Validate and inspect an Argentine CBU or CVU (bank/PSP identification and check digits).',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['cbuOrCvu'],
      properties: { cbuOrCvu: { type: 'string', description: '22-digit CBU or CVU' } },
    },
  },
  {
    name: 'rails_demo_match',
    description: 'Run stateless transfer-to-invoice reconciliation matching on sample or real movement/expectation arrays.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['movements', 'expectations'],
      properties: {
        movements: { type: 'array', items: { type: 'object' } },
        expectations: { type: 'array', items: { type: 'object' } },
        earlyGraceSecs: { type: 'integer' },
      },
    },
  },
  {
    name: 'rails_list_expectations',
    description: 'List open payment expectations for a scoped tenantId.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['tenantId'],
      properties: { tenantId: { type: 'string', format: 'uuid' } },
    },
  },
  {
    name: 'rails_list_movements',
    description: 'List inbound bank / Mercado Pago movements for a scoped tenantId.',
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: 'object',
      required: ['tenantId'],
      properties: { tenantId: { type: 'string', format: 'uuid' } },
    },
  },
];

async function apiCall(method, path, body) {
  const headers = { Accept: 'application/json' };
  if (API_KEY) headers['X-API-Key'] = API_KEY;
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
          serverInfo: { name: 'ez-rails-mcp', version: '0.1.0' },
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
      if (name === 'rails_inspect_cbu_cvu') {
        payload = await apiCall('POST', '/v1/cbu-cvu/inspect', { cbuOrCvu: String(args.cbuOrCvu || '').trim() });
      } else if (name === 'rails_demo_match') {
        payload = await apiCall('POST', '/v1/demo/match', args);
      } else if (name === 'rails_list_expectations') {
        payload = await apiCall('GET', `/v1/expectations?tenantId=${encodeURIComponent(String(args.tenantId || ''))}`);
      } else if (name === 'rails_list_movements') {
        payload = await apiCall('GET', `/v1/movements?tenantId=${encodeURIComponent(String(args.tenantId || ''))}`);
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
