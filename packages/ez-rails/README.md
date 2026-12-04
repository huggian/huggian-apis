# @huggian/ez-rails

Zero-dependency TypeScript SDK and read-only MCP (Model Context Protocol) server for **Huggian EZ Rails** — an Argentina payments & fiscal REST API for Mercado Pago & bank transfer reconciliation, CBU/CVU validation, HMAC-SHA256 webhooks, and idempotent ARCA (ex AFIP) electronic invoicing.

- **Docs & Stateless Live Demo (no login):** https://huggian.com/ez-rails/#demo
- **Free Sandbox API Key (`ezr_test_*`):** https://huggian.com/rails/signup
- **OpenAPI 3.1 Spec:** https://huggian.com/ez-rails/docs/openapi.json
- **Source & Issues:** https://github.com/arielonoriaga/huggian-apis

## Install

```bash
npm install @huggian/ez-rails
```

## TypeScript / JavaScript Usage

```ts
import { EzRailsClient, verifyWebhookSignature } from "@huggian/ez-rails";

const client = new EzRailsClient({ apiKey: process.env.EZ_RAILS_API_KEY! });

const cbu = await client.inspectCbuCvu("0000003100010000000001");
const match = await client.demoMatch({ movements: [], expectations: [] });
const valid = verifyWebhookSignature(rawBody, signatureHeader, webhookSecret);
```

## MCP Server (Claude Desktop / Cursor / Windsurf)

```json
{
  "mcpServers": {
    "ez-rails": {
      "command": "npx",
      "args": ["-y", "@huggian/ez-rails"],
      "env": {
        "EZ_RAILS_API_KEY": "ezr_test_your_sandbox_key"
      }
    }
  }
}
```

Tools exposed (`readOnlyHint: true`): `rails_inspect_cbu_cvu`, `rails_demo_match`, `rails_list_expectations`, `rails_list_movements`.

## License

MIT
