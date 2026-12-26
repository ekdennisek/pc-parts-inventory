# PC Parts Inventory

A (mostly) vibe coded page to keep track of my used and spare PC components. Not really interesting to anyone else but me, unless you're interested to what I have at hand.

## Structure

- `shared` – the API contract: [Zod](https://zod.dev) schemas for all parameters and responses, and the types derived from them
- `backend` – the API and the data that hasn't moved to the database yet, as TypeScript files. Runs as a Scaleway Serverless Function. The games, the parts and the login are stored in a Scaleway Serverless SQL Database (PostgreSQL)
- `frontend` – the React app
- `infrastructure` – OpenTofu configuration and [deployment instructions](infrastructure/README.md)

To add or change games and parts, log in on the site. To add or change builds and wishlists, edit the files in `backend/src/data`. Builds refer to parts by ID, which `GET /api/parts` shows. A part that is used in a build can't be deleted.

## Development

Requires Node.js 24, and Podman for the local database. The login, the games, the parts and the tests need the database.

```bash
npm install
npm run db:start -w backend                  # Starts PostgreSQL on port 5433
npm run db:migrate -w backend                # Creates or updates the tables
npm run set-password -w backend -- <username> # Creates a user, or changes the password
npm run dev                                  # Frontend on http://localhost:5173, API on http://localhost:8787
npm test                                     # Uses a database of its own
npm run lint
npm run format
npm run build
```

## Login

Everything can be read without logging in. An endpoint with `auth: "access"` in `shared/src/api.ts` requires a login, and the frontend calls it with `sendAsUser("name", { params, body })`.

- Logging in gives an access token, valid for 1 hour, and a refresh token, valid for 90 days. They are JWTs, kept in localStorage and sent in the `Authorization` header.
- The frontend refreshes the access token when it has expired. That replaces the refresh token too, and restarts the 90 days.
- Each login is a row in the `sessions` table, which ends when logging out, when the password changes, or when an already replaced refresh token is used, as it must have been copied. An access token that is already out keeps working until its hour is over.
- After 5 failed attempts, the same client has to wait 15 minutes before trying that username again.

## Published data

Visitors don't read the games and parts from the database, as it takes a few seconds, and a little money, to wake it up. Instead, every change to a game also writes them all to `games.json` in an Object Storage bucket, which `GET /api/games` reads. Parts work the same way, with `parts.json` and `GET /api/parts`. If a file is missing or outdated, it is created from the database. Every deploy removes them, in case a migration changed the data.

The bucket keeps all earlier versions of the files. In development and tests, `backend/test/fakeStorage.ts` stands in for it.

## Changing the database

1. Edit the tables in `backend/src/db/schema.ts`.
2. Run `npm run db:generate -w backend`, which writes the SQL to `backend/migrations`. Read it through.
3. Try it locally with `npm run db:migrate -w backend`.
4. Commit both. The deploy runs the migration before it updates the backend, so the old backend must be able to cope with the new tables for a moment.

## Adding an endpoint

1. Describe its method, path, required login, parameters, body and response in `shared/src/api.ts`.
2. Add its handler in `backend/src/endpoints.ts`. The code doesn't compile until it matches the contract.
3. Call it from the frontend with `callApi("name", params)`, or `sendAsUser` if it requires a login.

Both sides also validate at runtime: the backend its incoming parameters, bodies and outgoing responses, the frontend the responses it gets.
