import assert from "node:assert/strict";
import { after, before, beforeEach, test } from "node:test";
import { apiErrorSchema, sessionSchema } from "@pc-parts/shared";
import { sql } from "drizzle-orm";
import { SignJWT, UnsecuredJWT } from "jose";
import { clientFromIp } from "../src/auth/login";
import { hashPassword } from "../src/auth/password";
import { db, pool } from "../src/db/client";
import { loginAttempts, sessions, users } from "../src/db/schema";
import { handle } from "../src/handler";
import { emptyDatabase, setUpDatabase } from "./database";

const PASSWORD = "correct horse battery";
const DAY_MS = 24 * 60 * 60 * 1000;
let passwordHash: string;

before(async () => {
    await setUpDatabase();
    passwordHash = await hashPassword(PASSWORD);
});
beforeEach(async () => {
    await emptyDatabase();
    await db.insert(users).values({ username: "dennis", passwordHash });
});
after(() => pool.end());

interface RequestOptions {
    token?: string;
    body?: unknown;
    ip?: string;
}

const send = async (
    httpMethod: string,
    path: string,
    { token, body, ip = "192.0.2.1" }: RequestOptions = {},
) => {
    const response = await handle({
        httpMethod,
        path,
        headers: { "X-Real-Ip": ip, ...(token && { Authorization: `Bearer ${token}` }) },
        body: body === undefined ? "" : JSON.stringify(body),
        isBase64Encoded: false,
    });
    assert.equal(response.headers["Cache-Control"], "no-store");
    return { status: response.statusCode, body: JSON.parse(response.body) as unknown };
};

type Response = Awaited<ReturnType<typeof send>>;

const assertError = (response: Response, status: number, code: string) => {
    assert.equal(response.status, status, JSON.stringify(response.body));
    assert.equal(apiErrorSchema.parse(response.body).error.code, code);
};
const assertSession = (response: Response) => {
    assert.equal(response.status, 200, JSON.stringify(response.body));
    return sessionSchema.parse(response.body);
};

const logIn = (password = PASSWORD, username = "dennis", ip?: string) =>
    send("POST", "/api/auth/login", { body: { username, password }, ip });
const refresh = (token: string) => send("POST", "/api/auth/refresh", { token });
const logOut = (token: string) => send("POST", "/api/auth/logout", { token });
const getCurrentUser = (token?: string) => send("GET", "/api/auth/me", { token });

const assertExpiresIn = (expiresAt: string, expectedMs: number) => {
    const difference = Date.parse(expiresAt) - Date.now() - expectedMs;
    assert.ok(Math.abs(difference) < 60_000, `Expires at ${expiresAt}`);
};

test("logging in gives tokens for 1 hour and 90 days", async () => {
    const session = assertSession(await logIn());
    assert.equal(session.username, "dennis");
    assertExpiresIn(session.accessTokenExpiresAt, DAY_MS / 24);
    assertExpiresIn(session.refreshTokenExpiresAt, 90 * DAY_MS);

    const me = await getCurrentUser(session.accessToken);
    assert.deepEqual(me, { status: 200, body: { username: "dennis" } });
});

test("the username is not case sensitive, but the password is", async () => {
    assertSession(await logIn(PASSWORD, " Dennis "));
    assertError(await logIn(PASSWORD.toUpperCase()), 401, "INVALID_CREDENTIALS");
});

test("a wrong password and an unknown user look the same", async () => {
    const wrongPassword = await logIn("wrong");
    assertError(wrongPassword, 401, "INVALID_CREDENTIALS");
    assert.deepEqual(await logIn("wrong", "nobody"), wrongPassword);
});

test("malformed logins are rejected", async () => {
    for (const body of [undefined, {}, { username: "dennis" }, { username: 1, password: 2 }]) {
        assertError(await send("POST", "/api/auth/login", { body }), 400, "INVALID_BODY");
    }
    const { statusCode } = await handle({
        httpMethod: "POST",
        path: "/api/auth/login",
        body: "{nope",
    });
    assert.equal(statusCode, 400);
});

test("a base64 encoded body works", async () => {
    const { statusCode } = await handle({
        httpMethod: "POST",
        path: "/api/auth/login",
        body: Buffer.from(JSON.stringify({ username: "dennis", password: PASSWORD })).toString(
            "base64",
        ),
        isBase64Encoded: true,
    });
    assert.equal(statusCode, 200);
});

test("five failed attempts lock out that client for 15 minutes", async () => {
    // Sent at the same time, to see that this doesn't get around the limit
    const attempts = await Promise.all(Array.from({ length: 9 }, () => logIn("wrong")));
    const checked = attempts.filter(({ status }) => status === 401);
    assert.ok(checked.length <= 5, `${checked.length} passwords were checked`);

    while ((await logIn("wrong")).status === 401);
    assertError(await logIn(), 429, "TOO_MANY_ATTEMPTS");
    assertSession(await logIn(PASSWORD, "dennis", "192.0.2.2"));

    await db.update(loginAttempts).set({ attemptedAt: sql`now() - interval '16 minutes'` });
    assertSession(await logIn());
    assert.equal(await db.$count(loginAttempts), 0);
});

test("clients are told apart by IPv4 address or IPv6 network", () => {
    assert.equal(clientFromIp("192.0.2.1"), "192.0.2.1");
    assert.equal(clientFromIp("::ffff:192.0.2.1"), "192.0.2.1");
    assert.equal(clientFromIp("2001:db8:1:2:aaaa::1"), "2001:db8:1:2::/64");
    assert.equal(clientFromIp("2001:0DB8:1:2:3:4:5:6"), "2001:db8:1:2::/64");
    assert.equal(clientFromIp("2001:db8::1"), "2001:db8:0:0::/64");
    assert.equal(clientFromIp("::1"), "0:0:0:0::/64");
    assert.equal(clientFromIp("unknown"), "unknown");
});

test("refreshing restarts the 90 days", async () => {
    const first = assertSession(await logIn());
    await db.update(sessions).set({ expiresAt: new Date(Date.now() + DAY_MS) });

    const second = assertSession(await refresh(first.refreshToken));
    assert.notEqual(second.refreshToken, first.refreshToken);
    assertExpiresIn(second.refreshTokenExpiresAt, 90 * DAY_MS);
    const [{ expiresAt }] = await db.select().from(sessions);
    assertExpiresIn(expiresAt.toISOString(), 90 * DAY_MS);
    assertSession(await refresh(second.refreshToken));
});

test("refreshing twice at the same time keeps the session", async () => {
    const { refreshToken } = assertSession(await logIn());
    const responses = await Promise.all([refresh(refreshToken), refresh(refreshToken)]);
    for (const response of responses) assertSession(response);

    const latest = assertSession(await refresh(refreshToken));
    assertSession(await refresh(latest.refreshToken));
});

test("using an old refresh token ends the session", async () => {
    const first = assertSession(await logIn());
    const other = assertSession(await logIn());
    const second = assertSession(await refresh(first.refreshToken));
    await db.update(sessions).set({ refreshedAt: sql`now() - interval '2 minutes'` });

    assertError(await refresh(first.refreshToken), 401, "UNAUTHORIZED");
    assertError(await refresh(second.refreshToken), 401, "UNAUTHORIZED");
    assertSession(await refresh(other.refreshToken));
});

test("an expired session can't be refreshed", async () => {
    const { refreshToken } = assertSession(await logIn());
    await db.update(sessions).set({ expiresAt: sql`now() - interval '1 second'` });
    assertError(await refresh(refreshToken), 401, "UNAUTHORIZED");
});

test("logging out ends the session, also with a refresh token that was just replaced", async () => {
    const first = assertSession(await logIn());
    const second = assertSession(await refresh(first.refreshToken));
    assert.deepEqual(await logOut(first.refreshToken), { status: 200, body: {} });
    assertError(await refresh(second.refreshToken), 401, "UNAUTHORIZED");
    assert.equal(await db.$count(sessions), 0);
});

test("only the right kind of genuine token is accepted", async () => {
    const session = assertSession(await logIn());
    const claims = { userId: crypto.randomUUID(), username: "dennis" };
    const signWith = (secret: string, expiresAt: string) =>
        new SignJWT(claims)
            .setProtectedHeader({ alg: "HS256" })
            .setIssuer("pc-parts")
            .setAudience("access")
            .setExpirationTime(expiresAt)
            .sign(new TextEncoder().encode(secret));
    const secret = process.env.JWT_SECRET!;

    // Proves that the forged tokens below are only wrong in the way they are meant to be
    assert.equal((await getCurrentUser(await signWith(secret, "1h"))).status, 200);

    const invalidTokens = {
        missing: undefined,
        garbage: "garbage",
        "refresh token": session.refreshToken,
        "other secret": await signWith("x".repeat(40), "1h"),
        expired: await signWith(secret, "-1s"),
        unsigned: new UnsecuredJWT(claims)
            .setIssuer("pc-parts")
            .setAudience("access")
            .setExpirationTime("1h")
            .encode(),
    };
    for (const [description, token] of Object.entries(invalidTokens)) {
        const response = await getCurrentUser(token);
        assert.equal(response.status, 401, description);
    }
    assertError(await refresh(session.accessToken), 401, "UNAUTHORIZED");
    assertError(await logOut(session.accessToken), 401, "UNAUTHORIZED");
    assertSession(await refresh(session.refreshToken));
});

test("passwords are not stored in the clear", async () => {
    const [user] = await db.select().from(users);
    assert.match(user.passwordHash, /^scrypt\$32768\$8\$3\$/);
    assert.notEqual(await hashPassword(PASSWORD), user.passwordHash);
});
