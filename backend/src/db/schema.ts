/**
 * The database tables. After a change, run "npm run db:generate -w backend" to create the migration
 * that brings an existing database up to date.
 */
import { gameCases, gameStatuses, gameTags } from "@pc-parts/shared";
import { index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

export const games = pgTable("games", {
    id: uuid("id").primaryKey().defaultRandom(),
    gtin: text("gtin"),
    name: text("name").notNull(),
    releaseYear: integer("release_year").notNull(),
    status: text("status", { enum: gameStatuses }).notNull(),
    tags: text("tags", { enum: gameTags }).array().notNull(),
    case: text("case", { enum: gameCases }).notNull(),
    notes: text("notes"),
});

export const users = pgTable("users", {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
});

/** One row per logged-in browser. Deleting a row logs that browser out */
export const sessions = pgTable("sessions", {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
        .notNull()
        .references(() => users.id, { onDelete: "cascade" }),
    /** Id of the refresh token that is valid now */
    tokenId: uuid("token_id").notNull(),
    /** Id of the refresh token it replaced */
    previousTokenId: uuid("previous_token_id"),
    refreshedAt: timestamptz("refreshed_at").notNull().defaultNow(),
    expiresAt: timestamptz("expires_at").notNull(),
});

/** Recent failed logins, for limiting how fast passwords can be guessed */
export const loginAttempts = pgTable(
    "login_attempts",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        username: text("username").notNull(),
        client: text("client").notNull(),
        attemptedAt: timestamptz("attempted_at").notNull().defaultNow(),
    },
    (table) => [index("login_attempts_username_client_index").on(table.username, table.client)],
);
