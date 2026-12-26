import { randomUUID } from "node:crypto";
import type { Session } from "@pc-parts/shared";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { db } from "../db/client";
import { sessions, users } from "../db/schema";
import { signAccessToken, signRefreshToken, type RefreshClaims } from "./tokens";

const ACCESS_TOKEN_MS = 60 * 60 * 1000;
const REFRESH_TOKEN_MS = 90 * 24 * 60 * 60 * 1000;

// How long a replaced refresh token still works, in case the reply with the new one got lost
const REPLACED_TOKEN_GRACE_MS = 60 * 1000;

interface User {
    id: string;
    username: string;
}

const issueTokens = async (
    user: User,
    refreshClaims: RefreshClaims,
    refreshTokenExpiresAt: Date,
): Promise<Session> => {
    const accessTokenExpiresAt = new Date(Date.now() + ACCESS_TOKEN_MS);
    return {
        username: user.username,
        accessToken: await signAccessToken(
            { userId: user.id, username: user.username },
            accessTokenExpiresAt,
        ),
        accessTokenExpiresAt: accessTokenExpiresAt.toISOString(),
        refreshToken: await signRefreshToken(refreshClaims, refreshTokenExpiresAt),
        refreshTokenExpiresAt: refreshTokenExpiresAt.toISOString(),
    };
};

export const startSession = async (user: User): Promise<Session> => {
    await db.delete(sessions).where(lt(sessions.expiresAt, sql`now()`));

    const sessionId = randomUUID();
    const tokenId = randomUUID();
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_MS);
    await db.insert(sessions).values({ id: sessionId, userId: user.id, tokenId, expiresAt });
    return issueTokens(user, { sessionId, tokenId }, expiresAt);
};

/**
 * Replaces the refresh token and restarts the 90 days. Returns null when the session is over.
 *
 * A refresh token that was replaced a while ago should never show up again. If it does, it has been
 * copied, and there is no telling who has the real one, so the session ends for both.
 */
export const refreshSession = async ({
    sessionId,
    tokenId,
}: RefreshClaims): Promise<Session | null> => {
    const newTokenId = randomUUID();
    const newExpiresAt = new Date(Date.now() + REFRESH_TOKEN_MS);

    // Checks and replaces in one statement, so two simultaneous requests can't both succeed
    const replaced = await db
        .update(sessions)
        .set({
            tokenId: newTokenId,
            previousTokenId: tokenId,
            refreshedAt: sql`now()`,
            expiresAt: newExpiresAt,
        })
        .where(
            and(
                eq(sessions.id, sessionId),
                eq(sessions.tokenId, tokenId),
                gt(sessions.expiresAt, sql`now()`),
            ),
        )
        .returning({ id: sessions.id });

    const [current] = await db
        .select({
            user: { id: users.id, username: users.username },
            tokenId: sessions.tokenId,
            previousTokenId: sessions.previousTokenId,
            expiresAt: sessions.expiresAt,
            wasJustRefreshed: sql<boolean>`${sessions.refreshedAt} > now() - ${REPLACED_TOKEN_GRACE_MS} * interval '1 millisecond'`,
        })
        .from(sessions)
        .innerJoin(users, eq(users.id, sessions.userId))
        .where(and(eq(sessions.id, sessionId), gt(sessions.expiresAt, sql`now()`)));
    if (!current) return null;

    if (replaced.length > 0) {
        return issueTokens(current.user, { sessionId, tokenId: newTokenId }, newExpiresAt);
    }
    if (current.previousTokenId === tokenId && current.wasJustRefreshed) {
        // Hands out the current token again instead of replacing it once more, so that everyone who
        // asked at the same time ends up with the same one
        return issueTokens(
            current.user,
            { sessionId, tokenId: current.tokenId },
            current.expiresAt,
        );
    }

    console.warn(`Refresh token reused, ending session ${sessionId}`);
    await endSession(sessionId);
    return null;
};

export const endSession = async (sessionId: string): Promise<void> => {
    await db.delete(sessions).where(eq(sessions.id, sessionId));
};
