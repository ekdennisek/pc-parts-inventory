/** Gives the tests an empty database with all migrations applied */
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { databaseHost, databaseName, db, pool } from "../src/db/client";
import { games, loginAttempts, users } from "../src/db/schema";

const createDatabase = async () => {
    // The password is left out when copying the options, so it is added explicitly
    const { password } = pool.options;
    const client = new pg.Client({ ...pool.options, password, database: "postgres" });
    await client.connect();
    try {
        await client.query(`DROP DATABASE IF EXISTS ${databaseName}`);
        await client.query(`CREATE DATABASE ${databaseName}`);
    } finally {
        await client.end();
    }
};

export const setUpDatabase = async () => {
    // Never touch a real database, whatever the environment variables happen to say
    assert.equal(databaseHost, "localhost");
    assert.equal(databaseName, "ppi_test");

    await createDatabase();
    const migrationsFolder = fileURLToPath(new URL("../migrations", import.meta.url));
    await migrate(db, { migrationsFolder });
    // Applying them again must be harmless, as every deploy does it
    await migrate(db, { migrationsFolder });
};

export const emptyDatabase = () =>
    db.execute(sql`TRUNCATE ${users}, ${loginAttempts}, ${games} CASCADE`);
