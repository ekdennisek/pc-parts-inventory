/**
 * The games live in the database. Every change also publishes a copy of them all to Object Storage,
 * which is what visitors get, so that they never have to wait for the database to wake up.
 */
import { gameSchema, type Game, type GameInput } from "@pc-parts/shared";
import { asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "./db/client";
import { games } from "./db/schema";
import { ApiFailure } from "./failure";
import { readJson, writeJson } from "./storage";

const PUBLISHED_FILE = "games.json";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const selectGames = async (transaction: Transaction): Promise<Game[]> => {
    const rows = await transaction.select().from(games).orderBy(asc(games.name), asc(games.id));
    return rows.map(({ gtin, notes, ...game }) => ({
        ...game,
        gtin: gtin ?? undefined,
        notes: notes ?? undefined,
    }));
};

/**
 * Makes a change and publishes the result. If publishing fails, the change is undone, so the two
 * always match.
 */
const changeAndPublish = (change: (transaction: Transaction) => Promise<void>): Promise<Game[]> =>
    db.transaction(async (transaction) => {
        // One at a time, or the last one to publish could miss what the others changed
        await transaction.execute(sql`LOCK TABLE ${games} IN SHARE ROW EXCLUSIVE MODE`);
        await change(transaction);
        const result = await selectGames(transaction);
        await writeJson(PUBLISHED_FILE, result);
        return result;
    });

const readPublished = async (): Promise<Game[] | undefined> => {
    try {
        const published = z.array(gameSchema).safeParse(await readJson(PUBLISHED_FILE));
        // Missing after every deploy, and outdated if the schema has changed
        return published.data;
    } catch (error) {
        console.error(error);
        return undefined;
    }
};

export const getGames = async (): Promise<Game[]> => {
    const published = await readPublished();
    if (published) return published;

    try {
        return await changeAndPublish(async () => {});
    } catch (error) {
        // Visitors can do without the published copy, as long as the database works
        console.error(error);
        return db.transaction(selectGames);
    }
};

const assertFound = (changed: unknown[]): void => {
    if (changed.length === 0) throw new ApiFailure(404, "NOT_FOUND", "The game doesn't exist");
};

/** Optional values that were left out must be set to null, or an update would keep the old ones */
const toRow = (input: GameInput) => ({
    ...input,
    gtin: input.gtin ?? null,
    notes: input.notes ?? null,
});

export const createGame = (input: GameInput): Promise<Game[]> =>
    changeAndPublish(async (transaction) => {
        await transaction.insert(games).values(toRow(input));
    });

export const updateGame = (id: string, input: GameInput): Promise<Game[]> =>
    changeAndPublish(async (transaction) => {
        assertFound(
            await transaction
                .update(games)
                .set(toRow(input))
                .where(eq(games.id, id))
                .returning({ id: games.id }),
        );
    });

export const deleteGame = (id: string): Promise<Game[]> =>
    changeAndPublish(async (transaction) => {
        assertFound(
            await transaction.delete(games).where(eq(games.id, id)).returning({ id: games.id }),
        );
    });
