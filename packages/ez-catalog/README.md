# @huggian/ez-catalog

Zero-dependency TypeScript SDK and read-only MCP (Model Context Protocol) server for **Huggian EZ Catalog** — a retail barcode lookup REST API (EAN-13, UPC-12, ISBN) fanning out across 87 product sources with sub-millisecond caching.

- **Docs & Live Demo:** https://huggian.com/ez-catalog/
- **Free No-Card API Key:** https://huggian.com/catalog/signup
- **OpenAPI 3.1 Spec:** https://huggian.com/ez-catalog/docs/openapi.json
- **Source & Issues:** https://github.com/arielonoriaga/huggian-apis

## Install

```bash
npm install @huggian/ez-catalog
```

## TypeScript / JavaScript Usage

```ts
import { EzCatalogClient } from "@huggian/ez-catalog";

const client = new EzCatalogClient({ apiKey: process.env.EZ_CATALOG_API_KEY! });

const product = await client.lookupBarcode("7790895000997");
const batch = await client.lookupBatch(["7790895000997", "7791293044576"]);
const search = await client.searchProducts("yerba mate", { limit: 10 });
```

## MCP Server (Claude Desktop / Cursor / Windsurf)

```json
{
  "mcpServers": {
    "ez-catalog": {
      "command": "npx",
      "args": ["-y", "@huggian/ez-catalog"],
      "env": {
        "EZ_CATALOG_API_KEY": "your-free-api-key"
      }
    }
  }
}
```

Tools exposed (`readOnlyHint: true`): `catalog_lookup_barcode`, `catalog_lookup_batch`, `catalog_search_products`, `catalog_list_categories`.

## License

MIT
