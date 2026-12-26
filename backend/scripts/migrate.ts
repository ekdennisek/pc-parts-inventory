/** Applies the migrations that the database doesn't have yet */
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { databaseHost, databaseName, db, pool } from "../src/db/client";

try {
    await migrate(db, {
        migrationsFolder: fileURLToPath(new URL("../migrations", import.meta.url)),
    });
    console.log(`The database ${databaseName} on ${databaseHost} is up to date`);
} finally {
    await pool.end();
}
