/**
 * The data that can be edited lives in the database. Every change also publishes a copy of it to
 * Object Storage, which is what visitors get, so that they never have to wait for the database to
 * wake up.
 */
import { sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import type { z } from "zod";
import { db } from "./db/client";
import { readJson, writeJson } from "./storage";

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

interface Options<Data> {
    /** Name of the published file */
    file: string;
    schema: z.ZodType<Data>;
    /** Every table that select() reads from */
    tables: PgTable[];
    select: (transaction: Transaction) => Promise<Data>;
}

export const createPublished = <Data>({ file, schema, tables, select }: Options<Data>) => {
    /**
     * Makes a change and publishes the result. If publishing fails, the change is undone, so the two
     * always match.
     */
    const change = (makeChange: (transaction: Transaction) => Promise<void>): Promise<Data> =>
        db.transaction(async (transaction) => {
            // One at a time, or the last one to publish could miss what the others changed
            const names = sql.join(
                tables.map((table) => sql`${table}`),
                sql`, `,
            );
            await transaction.execute(sql`LOCK TABLE ${names} IN SHARE ROW EXCLUSIVE MODE`);
            await makeChange(transaction);
            const result = await select(transaction);
            await writeJson(file, result);
            return result;
        });

    const readFile = async (): Promise<Data | undefined> => {
        try {
            // Missing after every deploy, and outdated if the schema has changed
            return schema.safeParse(await readJson(file)).data;
        } catch (error) {
            console.error(error);
            return undefined;
        }
    };

    const read = async (): Promise<Data> => {
        const published = await readFile();
        if (published) return published;

        try {
            return await change(async () => {});
        } catch (error) {
            // Visitors can do without the published copy, as long as the database works
            console.error(error);
            return db.transaction(select);
        }
    };

    return { change, read };
};

type NullToUndefined<Row> = {
    [Key in keyof Row]: null extends Row[Key] ? NonNullable<Row[Key]> | undefined : Row[Key];
};

/** The database has null where the API leaves the value out */
export const fromRow = <Row extends object>(row: Row): NullToUndefined<Row> =>
    Object.fromEntries(
        Object.entries(row).map(([key, value]) => [key, value ?? undefined]),
    ) as NullToUndefined<Row>;
