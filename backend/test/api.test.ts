import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { apiErrorSchema, endpoints, partTypeSchema } from "@pc-parts/shared";
import { builds, usedPartIds } from "../src/data/builds";
import { allParts } from "../src/data/parts";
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
        assert.equal(result.parts.length, allParts[partType].length);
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
    assertError(await request("/api/parts", "POST"), 405, "METHOD_NOT_ALLOWED");
});

test("part ids are unique and builds only use parts that exist", () => {
    const ids = Object.values(allParts).flatMap((parts) => parts.map((part) => part.id));
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(builds.length > 0);
    for (const id of usedPartIds) assert.ok(ids.includes(id), `Unknown part ${id} in a build`);
});
