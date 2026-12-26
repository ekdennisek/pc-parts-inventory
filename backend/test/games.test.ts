import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { apiErrorSchema, endpoints, type Game, type GameInput } from "@pc-parts/shared";
import { signAccessToken, signRefreshToken } from "../src/auth/tokens";
import { db, pool } from "../src/db/client";
import { games } from "../src/db/schema";
import { handle } from "../src/handler";
import { emptyDatabase, setUpDatabase } from "./database";
import { startFakeStorage } from "./fakeStorage";

const unreal: GameInput = {
    name: "Unreal",
    releaseYear: 1998,
    status: "owned",
    tags: ["fps"],
    case: "big-box",
};
const swat: GameInput = {
    gtin: "3348542195936",
    name: "SWAT 4",
    releaseYear: 2005,
    status: "wishlist",
    tags: ["action", "lan"],
    case: "keep-case",
    notes: "Fractured keep case",
};
const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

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
    storage.isBroken = false;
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

const assertGames = (response: Response): Game[] => {
    assert.equal(response.status, 200, JSON.stringify(response.body));
    return endpoints.getGames.response.parse(response.body).games;
};
const assertError = (response: Response, status: number, code: string) => {
    assert.equal(response.status, status, JSON.stringify(response.body));
    assert.equal(apiErrorSchema.parse(response.body).error.code, code);
};

const withoutId = ({ id, ...input }: Game): GameInput => {
    assert.ok(id);
    return input;
};
const getGames = async () => assertGames(await send("GET", "/api/games"));
const create = async (input: unknown) => assertGames(await send("POST", "/api/games", input));

test("games can be added, edited and deleted", async () => {
    await create(unreal);
    const added = await create(swat);
    // Sorted by name
    assert.deepEqual(added.map(withoutId), [swat, unreal]);
    assert.deepEqual(await getGames(), added);

    // Leaving out the optional values removes them
    const { gtin, notes, ...withoutOptional } = swat;
    assert.ok(gtin && notes);
    const edited = assertGames(await send("PUT", `/api/games/${added[0].id}`, withoutOptional));
    assert.deepEqual(edited, [{ ...withoutOptional, id: added[0].id }, added[1]]);
    assert.deepEqual(await getGames(), edited);

    const remaining = assertGames(await send("DELETE", `/api/games/${added[0].id}`));
    assert.deepEqual(remaining, [added[1]]);
    assert.deepEqual(await getGames(), remaining);
});

test("changing games requires an access token", async () => {
    const [game] = await create(unreal);
    const refreshToken = await signRefreshToken(
        { sessionId: UNKNOWN_ID, tokenId: UNKNOWN_ID },
        new Date(Date.now() + 60_000),
    );
    for (const token of ["", "garbage", refreshToken]) {
        assertError(await send("POST", "/api/games", swat, token), 401, "UNAUTHORIZED");
        const path = `/api/games/${game.id}`;
        assertError(await send("PUT", path, swat, token), 401, "UNAUTHORIZED");
        assertError(await send("DELETE", path, undefined, token), 401, "UNAUTHORIZED");
    }
    assert.deepEqual(await getGames(), [game]);
});

test("invalid games are rejected", async () => {
    const invalid = [
        undefined,
        { ...unreal, name: "  " },
        { ...unreal, releaseYear: 98 },
        { ...unreal, tags: ["unknown"] },
        { ...unreal, gtin: "123" },
        { ...unreal, gtin: "3348542195937" }, // Wrong check digit
        { ...unreal, id: UNKNOWN_ID },
    ];
    for (const input of invalid) {
        assertError(await send("POST", "/api/games", input), 400, "INVALID_BODY");
    }
    assertError(await send("DELETE", "/api/games/swat-4"), 400, "INVALID_PARAMS");
    assertError(await send("DELETE", `/api/games/${UNKNOWN_ID}`), 404, "NOT_FOUND");
    assertError(await send("PUT", `/api/games/${UNKNOWN_ID}`, unreal), 404, "NOT_FOUND");
    assert.equal(await db.$count(games), 0);
});

test("copies of a game can share a GTIN, which may be typed with spaces", async () => {
    await create(swat);
    const both = await create({ ...swat, gtin: "3 348542 195936" });
    assert.deepEqual(both.map(withoutId), [swat, swat]);
    assert.notEqual(both[0].id, both[1].id);
});

test("visitors get the published copy without using the database", async () => {
    const published = await create(unreal);
    await db.delete(games);
    assert.deepEqual(await getGames(), published);
});

test("a missing or outdated copy is published again", async () => {
    const expected = await create(unreal);
    for (const content of [undefined, "[]nonsense", JSON.stringify([{ title: "Old format" }])]) {
        storage.files.clear();
        if (content) storage.files.set("games.json", content);
        assert.deepEqual(await getGames(), expected);
        assert.deepEqual(JSON.parse(storage.files.get("games.json")!), expected);
    }
});

test("without Object Storage, visitors get the games but nothing can be changed", async () => {
    const [game] = await create(unreal);
    storage.isBroken = true;
    assert.deepEqual(await getGames(), [game]);

    assertError(await send("POST", "/api/games", swat), 500, "INTERNAL_ERROR");
    assertError(await send("DELETE", `/api/games/${game.id}`), 500, "INTERNAL_ERROR");
    storage.isBroken = false;
    storage.files.clear();
    assert.deepEqual(await getGames(), [game]);
});

test("games added at the same time are all published", async () => {
    const names = Array.from({ length: 8 }, (_, index) => `Game ${index}`);
    await Promise.all(names.map((name) => create({ ...unreal, name })));
    assert.deepEqual(
        (JSON.parse(storage.files.get("games.json")!) as Game[]).map(({ name }) => name),
        names,
    );
});
