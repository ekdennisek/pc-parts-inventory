import { allPartsSchema, type AllParts, type PartInput, type PartType } from "@pc-parts/shared";
import { asc, eq, getTableColumns } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import { getBuildsWithPart } from "./data/builds";
import {
    cases,
    cpus,
    graphicsCards,
    motherboards,
    peripherals,
    powerSupplies,
    ram,
    storage,
} from "./db/schema";
import { ApiFailure } from "./failure";
import { createPublished, fromRow, type Transaction } from "./published";

type PartTable = PgTable & { id: PgColumn; entryNumber: PgColumn };

/** The columns have the same names as the values in the API. A test makes sure that none is missing */
export const partTables: Record<PartType, PartTable> = {
    cpu: cpus,
    motherboard: motherboards,
    powerSupply: powerSupplies,
    graphicsCard: graphicsCards,
    ram,
    case: cases,
    storage,
    peripheral: peripherals,
};

const selectParts = async (transaction: Transaction): Promise<AllParts> => {
    const parts: Partial<Record<PartType, unknown[]>> = {};
    for (const [partType, table] of Object.entries(partTables)) {
        const rows = await transaction.select().from(table).orderBy(asc(table.entryNumber));
        parts[partType as PartType] = rows.map(fromRow);
    }
    // Also removes the entry numbers, which aren't part of the API
    return allPartsSchema.parse(parts);
};

const published = createPublished<AllParts>({
    file: "parts.json",
    schema: allPartsSchema,
    tables: Object.values(partTables),
    select: selectParts,
});

export const getParts = published.read;

const assertFound = (changed: unknown[]): void => {
    if (changed.length === 0) throw new ApiFailure(404, "NOT_FOUND", "The part doesn't exist");
};

export const createPart = ({ partType, part }: PartInput): Promise<AllParts> =>
    published.change(async (transaction) => {
        await transaction.insert(partTables[partType]).values(part);
    });

export const updatePart = (id: string, { partType, part }: PartInput): Promise<AllParts> =>
    published.change(async (transaction) => {
        const table = partTables[partType];
        // Optional values that were left out must be set to null, or they would keep their old value
        const names = Object.keys(getTableColumns(table));
        const values = names.filter((name) => name !== "id" && name !== "entryNumber");
        const empty = Object.fromEntries(values.map((name) => [name, null]));
        const changed = transaction
            .update(table)
            .set({ ...empty, ...part })
            .where(eq(table.id, id));
        assertFound(await changed.returning({ id: table.id }));
    });

export const deletePart = async (partType: PartType, id: string): Promise<AllParts> => {
    const builds = getBuildsWithPart(id);
    if (builds.length > 0) {
        const names = builds.map(({ name }) => name).join(", ");
        throw new ApiFailure(409, "IN_USE", `Can't be deleted, as it is used in a build: ${names}`);
    }
    return published.change(async (transaction) => {
        const table = partTables[partType];
        const changed = transaction.delete(table).where(eq(table.id, id));
        assertFound(await changed.returning({ id: table.id }));
    });
};
