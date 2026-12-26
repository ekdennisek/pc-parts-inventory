import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { readDatabaseEnv } from "../env";
import * as schema from "./schema";

const { DATABASE_URL, DATABASE_USER, DATABASE_PASSWORD } = readDatabaseEnv();
const url = new URL(DATABASE_URL);

export const databaseHost = url.hostname;
export const databaseName = decodeURIComponent(url.pathname.slice(1));

/** Connects on the first query, so nothing that works without the database wakes it up */
export const pool = new pg.Pool({
    host: databaseHost,
    port: Number(url.port || 5432),
    database: databaseName,
    user: DATABASE_USER,
    password: DATABASE_PASSWORD,
    // Encrypted, with the certificate verified, unless explicitly turned off for a local database
    ssl: url.searchParams.get("sslmode") !== "disable",
    max: 2,
    // A sleeping database takes a few seconds to wake up
    connectionTimeoutMillis: 10_000,
    // The database only goes to sleep, and stops costing money, when nobody is connected
    idleTimeoutMillis: 5_000,
});

// Without a listener, losing an idle connection would crash the process
pool.on("error", (error) => console.error("Lost a database connection", error));

export const db = drizzle(pool, { schema });
