import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { apiErrorSchema, endpoints, partTypeSchema } from "@pc-parts/shared";
import { builds } from "../src/data/builds";
import { pool } from "../src/db/client";
import { handle } from "../src/handler";
import { setUpDatabase } from "./database";
import { startFakeStorage } from "./fakeStorage";

let storage: Awaited<ReturnType<typeof startFakeStorage>>;

before(async () => {
    await setUpDatabase();
    storage = await startFakeStorage();
});
after(async () => {
    storage.close();
    await pool.end();
});

const request = async (path: string, httpMethod = "GET") => {
    const { statusCode, body } = await handle({ httpMethod, path });
    return { status: statusCode, text: body, body: JSON.parse(body) as unknown };
};

const assertError = (
    response: Awaited<ReturnType<typeof request>>,
    status: number,
    code: string,
) => {
    assert.equal(response.status, status);
    assert.equal(apiErrorSchema.parse(response.body).error.code, code);
};

const partPaths = partTypeSchema.options.map((partType) => `/api/parts/${partType}`);

test("every public endpoint responds according to the contract", async () => {
    for (const { method, auth, path, response } of Object.values(endpoints)) {
        if (method !== "GET" || auth !== "none") continue;
        const urls = path.includes(":partType") ? partPaths : [path];
        for (const url of urls) {
            const result = await request(url);
            assert.equal(result.status, 200, `${url}: ${result.text.slice(0, 500)}`);
            response.parse(result.body);
        }
    }
});

test("parts by type returns the requested type", async () => {
    for (const partType of partTypeSchema.options) {
        const { body } = await request(`/api/parts/${partType}`);
        const result = endpoints.getPartsByType.response.parse(body);
        assert.equal(result.partType, partType);
        assert.ok(result.parts.length > 0);
    }
});

test("only the site may call the API from another domain", async () => {
    for (const [httpMethod, path] of [
        ["GET", "/api/games"],
        ["GET", "/api/nope"],
        ["OPTIONS", "/api/auth/login"],
    ]) {
        const { headers } = await handle({ httpMethod, path });
        assert.equal(headers["Access-Control-Allow-Origin"], "https://site.example");
        assert.match(headers["Access-Control-Allow-Headers"], /Authorization/);
        assert.equal(headers["Access-Control-Allow-Methods"], "GET, POST, PUT, DELETE");
    }
});

test("invalid requests get a typed error", async () => {
    assertError(await request("/api/parts/toaster"), 400, "INVALID_PARAMS");
    assertError(await request("/api/parts/__proto__"), 400, "INVALID_PARAMS");
    assertError(await request("/api/nope"), 404, "NOT_FOUND");
    assertError(await request("/api/builds", "POST"), 405, "METHOD_NOT_ALLOWED");
});

// Later builds may use parts that were added on the site, which this database doesn't have
const IMPORTED_BUILDS = ["build-1773939455715", "build-1778776230325", "build-1792611298032"];

test("the builds that were made before the parts were imported use imported parts", async () => {
    const parts = endpoints.getParts.response.parse((await request("/api/parts")).body);
    for (const id of IMPORTED_BUILDS) {
        const build = builds.find((candidate) => candidate.id === id);
        if (!build) continue;
        const idsByType = {
            case: [build.caseId],
            motherboard: [build.motherboardId],
            powerSupply: [build.powerSupplyId],
            cpu: build.cpuIds,
            ram: build.ramIds,
            graphicsCard: build.graphicsCardIds ?? [],
            storage: build.storageIds ?? [],
            peripheral: build.peripheralIds ?? [],
        };
        for (const partType of partTypeSchema.options) {
            for (const partId of idsByType[partType]) {
                assert.ok(
                    parts[partType].some((part) => part.id === partId),
                    `${build.name} uses the unknown ${partType} ${partId}`,
                );
            }
        }
    }
});
