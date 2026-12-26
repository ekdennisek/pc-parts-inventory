import { gameSchema, type Game, type GameInput } from "@pc-parts/shared";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { games } from "./db/schema";
import { ApiFailure } from "./failure";
import { createPublished, fromRow } from "./published";

const published = createPublished<Game[]>({
    file: "games.json",
    schema: z.array(gameSchema),
    tables: [games],
    select: async (transaction) => {
        const rows = await transaction.select().from(games).orderBy(asc(games.name), asc(games.id));
        return rows.map(fromRow);
    },
});

export const getGames = published.read;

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
    published.change(async (transaction) => {
        await transaction.insert(games).values(toRow(input));
    });

export const updateGame = (id: string, input: GameInput): Promise<Game[]> =>
    published.change(async (transaction) => {
        const changed = transaction.update(games).set(toRow(input)).where(eq(games.id, id));
        assertFound(await changed.returning({ id: games.id }));
    });

export const deleteGame = (id: string): Promise<Game[]> =>
    published.change(async (transaction) => {
        const changed = transaction.delete(games).where(eq(games.id, id));
        assertFound(await changed.returning({ id: games.id }));
    });
