import assert from "node:assert/strict";
import { test } from "node:test";
import { apiErrorSchema, endpoints, partTypeSchema } from "@pc-parts/shared";
import { builds, usedPartIds } from "../src/data/builds";
import { allParts } from "../src/data/parts";
import { handle } from "../src/handler";

const request = (path: string, httpMethod = "GET") => {
    const { statusCode, body } = handle({ httpMethod, path });
    return { status: statusCode, text: body, body: JSON.parse(body) as unknown };
};

const assertError = (response: ReturnType<typeof request>, status: number, code: string) => {
    assert.equal(response.status, status);
    assert.equal(apiErrorSchema.parse(response.body).error.code, code);
};

const partPaths = partTypeSchema.options.map((partType) => `/api/parts/${partType}`);

test("every endpoint responds according to the contract", () => {
    for (const { path, response } of Object.values(endpoints)) {
        const urls = path.includes(":partType") ? partPaths : [path];
        for (const url of urls) {
            const result = request(url);
            assert.equal(result.status, 200, `${url}: ${result.text.slice(0, 500)}`);
            response.parse(result.body);
        }
    }
});

test("parts by type returns the requested type", () => {
    for (const partType of partTypeSchema.options) {
        const { body } = request(`/api/parts/${partType}`);
        const result = endpoints.getPartsByType.response.parse(body);
        assert.equal(result.partType, partType);
        assert.equal(result.parts.length, allParts[partType].length);
    }
});

test("the frontend may call the API from another domain", () => {
    for (const path of ["/api/games", "/api/nope"]) {
        const { headers } = handle({ httpMethod: "GET", path });
        assert.equal(headers["Access-Control-Allow-Origin"], "*");
    }
});

test("invalid requests get a typed error", () => {
    assertError(request("/api/parts/toaster"), 400, "INVALID_PARAMS");
    assertError(request("/api/parts/__proto__"), 400, "INVALID_PARAMS");
    assertError(request("/api/nope"), 404, "NOT_FOUND");
    assertError(request("/api/parts", "POST"), 405, "METHOD_NOT_ALLOWED");
});

test("part ids are unique and builds only use parts that exist", () => {
    const ids = Object.values(allParts).flatMap((parts) => parts.map((part) => part.id));
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(builds.length > 0);
    for (const id of usedPartIds) assert.ok(ids.includes(id), `Unknown part ${id} in a build`);
});
