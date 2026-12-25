# PC Parts Inventory

A (mostly) vibe coded page to keep track of my used and spare PC components. Not really interesting to anyone else but me, unless you're interested to what I have at hand.

## Structure

- `shared` – the API contract: [Zod](https://zod.dev) schemas for all parameters and responses, and the types derived from them
- `backend` – the data, as TypeScript files, and the API that serves it. Runs as a Scaleway Serverless Function
- `frontend` – the React app
- `infrastructure/scaleway` – OpenTofu configuration and [deployment instructions](infrastructure/scaleway/README.md)

To add or change parts, builds, games and wishlists, edit the files in `backend/src/data`.

## Development

Requires Node.js 24.

```bash
npm install
npm run dev     # Frontend on http://localhost:5173, API on http://localhost:8787
npm test
npm run lint
npm run format
npm run build
```

## Adding an endpoint

1. Describe its path, parameters and response in `shared/src/api.ts`.
2. Add its handler in `backend/src/endpoints.ts`. The code doesn't compile until it matches the contract.
3. Call it from the frontend with `callApi("name", params)`.

Both sides also validate at runtime: the backend its incoming parameters and outgoing responses, the frontend the responses it gets.
