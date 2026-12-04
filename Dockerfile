FROM node:22-alpine
WORKDIR /app
COPY package.json README.md LICENSE ./
COPY packages ./packages
CMD ["node", "packages/ez-catalog/bin/ez-catalog-mcp.mjs"]
