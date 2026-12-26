import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import {
    allPartsSchema,
    apiErrorSchema,
    partTypeSchema,
    type AllParts,
    type PartInput,
} from "@pc-parts/shared";
import { getTableColumns } from "drizzle-orm";
import { signAccessToken } from "../src/auth/tokens";
import { builds } from "../src/data/builds";
import { db, pool } from "../src/db/client";
import { cases } from "../src/db/schema";
import { handle } from "../src/handler";
import { partTables } from "../src/parts";
import { emptyDatabase, setUpDatabase } from "./database";
import { startFakeStorage } from "./fakeStorage";

const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

const common = {
    name: "Test part",
    brand: "Test brand",
    description: "A description",
    releaseYear: 2001,
    condition: "defective",
    box: false,
    notes: "Bent pins",
} as const;

/** One part of every type, with every value filled in */
const completeParts: PartInput[] = [
    {
        partType: "cpu",
        part: {
            ...common,
            cores: 2,
            threads: 4,
            baseClock: 3.066,
            boostClock: 3.333,
            socket: "LGA 1366",
            tdp: 130,
            codename: "Bloomfield",
            partNumber: "AT80601",
            sSpec: "SLBEN",
        },
    },
    {
        partType: "motherboard",
        part: {
            ...common,
            socket: "Socket 478",
            formFactor: "Micro ATX",
            chipset: "Intel 845",
            memorySlots: 2,
            memoryTypes: ["SDR", "DDR"],
            maxMemory: 0.5,
            expansionSlots: { ISA: 1, "PCI 2.2": 3 },
            ioShield: true,
        },
    },
    {
        partType: "powerSupply",
        part: { ...common, wattage: 450, efficiency: "80+ Gold", modular: true, formFactor: "ATX" },
    },
    {
        partType: "graphicsCard",
        part: {
            ...common,
            series: "GeForce 8",
            memory: 0.25,
            memoryType: "GDDR3",
            coreClock: 520,
            boostClock: 600,
            powerConsumption: 71,
            interface: "PCIe 2.0",
            pciId: { vendorId: 0x1002, deviceId: 0x9501, subsystemVendorId: 0, subsystemId: 1 },
        },
    },
    {
        partType: "ram",
        part: {
            ...common,
            capacity: 0.125,
            type: "SDR",
            speed: 100,
            timings: "2-2-2",
            voltage: 3.3,
            formFactor: "DIMM",
            partNumber: "MT16",
            heatsink: false,
        },
    },
    {
        partType: "case",
        part: {
            ...common,
            supportedFormFactors: ["ATX", "Mini ITX"],
            external525Drives: 0,
            external35Drives: 2,
            glassPanel: false,
        },
    },
    {
        partType: "storage",
        part: {
            ...common,
            capacity: 240,
            type: "HDD",
            formFactor: '3.5"',
            interface: "SATA II",
            readSpeed: 550.5,
            writeSpeed: 490,
            rpm: 7200,
        },
    },
    {
        partType: "peripheral",
        part: { ...common, formFactor: '5.25"', interface: "SATA I" },
    },
];

let storage: Awaited<ReturnType<typeof startFakeStorage>>;
let accessToken: string;

before(async () => {
    await setUpDatabase();
    storage = await startFakeStorage();
    accessToken = await signAccessToken(
        { userId: UNKNOWN_ID, username: "dennis" },
        new Date(Date.now() + 60_000),
    );
});
beforeEach(async () => {
    await emptyDatabase();
    storage.files.clear();
});
after(async () => {
    storage.close();
    await pool.end();
});

const send = async (httpMethod: string, path: string, body?: unknown, token = accessToken) => {
    const response = await handle({
        httpMethod,
        path,
        headers: { Authorization: `Bearer ${token}` },
        body: body === undefined ? "" : JSON.stringify(body),
    });
    return { status: response.statusCode, body: JSON.parse(response.body) as unknown };
};

type Response = Awaited<ReturnType<typeof send>>;

const assertParts = (response: Response): AllParts => {
    assert.equal(response.status, 200, JSON.stringify(response.body));
    return allPartsSchema.strict().parse(response.body);
};
const assertError = (response: Response, status: number, code: string) => {
    assert.equal(response.status, status, JSON.stringify(response.body));
    const { error } = apiErrorSchema.parse(response.body);
    assert.equal(error.code, code);
    return error.message;
};

const getParts = async () => assertParts(await send("GET", "/api/parts"));
const create = async (input: PartInput) => assertParts(await send("POST", "/api/parts", input));

test("every value in the API has a column", () => {
    for (const partType of partTypeSchema.options) {
        const columns = Object.keys(getTableColumns(partTables[partType]));
        const values = Object.keys(allPartsSchema.shape[partType].element.shape);
        assert.deepEqual(columns.sort(), [...values, "entryNumber"].sort(), partType);
    }
});

test("every type of part can be added, edited and deleted", async () => {
    for (const input of completeParts) {
        const { partType, part } = input;
        // Otherwise the test wouldn't notice a value that gets lost
        const values = Object.keys(allPartsSchema.shape[partType].element.shape);
        assert.equal(Object.keys(part).length, values.length - 1, `${partType} is not complete`);

        const [added] = (await create(input))[partType];
        assert.deepEqual(added, { ...part, id: added.id });
        assert.deepEqual((await getParts())[partType], [added]);

        // Everything optional is removed when it is left out
        const required = Object.fromEntries(
            Object.entries(part).filter(
                ([name]) =>
                    !(
                        allPartsSchema.shape[partType].element.shape as Record<
                            string,
                            { safeParse: (value: unknown) => { success: boolean } }
                        >
                    )[name].safeParse(undefined).success,
            ),
        );
        const edited = { ...required, name: "Edited" };
        const path = `/api/parts/${added.id}`;
        const afterEdit = assertParts(await send("PUT", path, { partType, part: edited }));
        assert.deepEqual(afterEdit[partType], [{ ...edited, id: added.id }]);

        const deleted = await send("DELETE", `/api/parts/${partType}/${added.id}`);
        assert.deepEqual(assertParts(deleted)[partType], []);
        assert.deepEqual((await getParts())[partType], []);
    }
});

test("parts keep the order they were added in", async () => {
    const [cpu] = completeParts;
    for (const name of ["C", "A", "B"]) {
        await create({ ...cpu, part: { ...cpu.part, name } } as PartInput);
    }
    const { cpu: added } = await getParts();
    assert.deepEqual(
        added.map(({ name }) => name),
        ["C", "A", "B"],
    );
    const edited = { ...cpu, part: { ...cpu.part, name: "D" } };
    const { cpu: afterEdit } = assertParts(await send("PUT", `/api/parts/${added[0].id}`, edited));
    assert.deepEqual(
        afterEdit.map(({ name }) => name),
        ["D", "A", "B"],
    );
});

test("changing parts requires an access token", async () => {
    const [input] = completeParts;
    const { cpu } = await create(input);
    const path = `/api/parts/${cpu[0].id}`;
    assertError(await send("POST", "/api/parts", input, "garbage"), 401, "UNAUTHORIZED");
    assertError(await send("PUT", path, input, "garbage"), 401, "UNAUTHORIZED");
    const deletePath = `/api/parts/cpu/${cpu[0].id}`;
    assertError(await send("DELETE", deletePath, undefined, "garbage"), 401, "UNAUTHORIZED");
    assert.deepEqual((await getParts()).cpu, cpu);
});

test("invalid parts are rejected", async () => {
    const [{ part }] = completeParts;
    const invalid = [
        undefined,
        { partType: "toaster", part },
        { partType: "ram", part },
        { partType: "cpu", part: { ...part, socket: "Socket 9000" } },
        { partType: "cpu", part: { ...part, boostClock: 0 } },
        { partType: "cpu", part: { ...part, brand: "" } },
        { partType: "cpu", part: { ...part, id: UNKNOWN_ID } },
        { partType: "cpu", part: { ...part, entryNumber: 1 } },
    ];
    for (const input of invalid) {
        assertError(await send("POST", "/api/parts", input), 400, "INVALID_BODY");
    }
    assertError(await send("PUT", `/api/parts/${UNKNOWN_ID}`, completeParts[0]), 404, "NOT_FOUND");
    assertError(await send("DELETE", `/api/parts/cpu/${UNKNOWN_ID}`), 404, "NOT_FOUND");
    assertError(await send("DELETE", "/api/parts/cpu/cpu-1"), 400, "INVALID_PARAMS");
});

test("a part that is used in a build can't be deleted", async () => {
    const [build] = builds;
    const { part } = completeParts.find(({ partType }) => partType === "case")!;
    await db.insert(cases).values({ ...part, id: build.caseId } as typeof cases.$inferInsert);

    const response = await send("DELETE", `/api/parts/case/${build.caseId}`);
    assert.ok(assertError(response, 409, "IN_USE").includes(build.name));
    assert.equal(await db.$count(cases), 1);
});
