import { isIPv6 } from "node:net";
import type { Credentials, Session } from "@pc-parts/shared";
import { and, count, eq, lt, sql } from "drizzle-orm";
import { db } from "../db/client";
import { loginAttempts, users } from "../db/schema";
import { ApiFailure } from "../failure";
import { UNMATCHABLE_HASH, verifyPassword } from "./password";
import { startSession } from "./sessions";

const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW = sql`interval '15 minutes'`;

/**
 * Identifies whoever is behind an IP address. An IPv6 customer has a whole /64 network to pick
 * addresses from, so there only the network counts.
 */
export const clientFromIp = (ip: string): string => {
    const address = ip.replace(/^::ffff:(?=\d+\.)/i, "");
    if (!isIPv6(address)) return address;

    const [start, end] = address
        .split("::")
        .map((part) => part.split(":").filter((group) => group !== ""));
    const zeros = end ? Array<string>(8 - start.length - end.length).fill("0") : [];
    const network = [...start, ...zeros, ...(end ?? [])].slice(0, 4);
    return `${network.map((group) => parseInt(group, 16).toString(16)).join(":")}::/64`;
};

export const logIn = async (
    { username, password }: Credentials,
    clientIp: string,
): Promise<Session> => {
    const client = clientFromIp(clientIp);
    const fromSameClient = and(
        eq(loginAttempts.username, username),
        eq(loginAttempts.client, client),
    );

    await db
        .delete(loginAttempts)
        .where(lt(loginAttempts.attemptedAt, sql`now() - ${ATTEMPT_WINDOW}`));

    // Counted before the password is checked, so that sending many at once doesn't get around the
    // limit
    const [attempt] = await db
        .insert(loginAttempts)
        .values({ username, client })
        .returning({ id: loginAttempts.id });
    const [attempts] = await db
        .select({ count: count() })
        .from(loginAttempts)
        .where(fromSameClient);
    if (attempts.count > MAX_ATTEMPTS) {
        // Being turned away doesn't make the wait longer
        await db.delete(loginAttempts).where(eq(loginAttempts.id, attempt.id));
        throw new ApiFailure(429, "TOO_MANY_ATTEMPTS", "Too many attempts. Try again later");
    }

    const [user] = await db.select().from(users).where(eq(users.username, username));
    // Also checked when there is no such user, so that the response time doesn't give that away
    const isCorrect = await verifyPassword(password, user?.passwordHash ?? UNMATCHABLE_HASH);
    if (!user || !isCorrect) {
        throw new ApiFailure(401, "INVALID_CREDENTIALS", "Wrong username or password");
    }

    await db.delete(loginAttempts).where(fromSameClient);
    return startSession(user);
};
