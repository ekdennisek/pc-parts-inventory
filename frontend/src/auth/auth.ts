import type { ApiResponse, Credentials, EndpointNameByAuth, Session } from "@pc-parts/shared";
import { ApiError, sendRequest, type ApiInput } from "../api/request";
import { getSession, setSession } from "./sessionStore";

// Refreshes a little early, so the token doesn't expire on its way to the backend
const EXPIRY_MARGIN_MS = 60_000;

const isUnauthorized = (error: unknown) =>
    error instanceof ApiError && error.code === "UNAUTHORIZED";

const notLoggedIn = () => new ApiError("Not logged in", 401, "UNAUTHORIZED");

export async function logIn(credentials: Credentials): Promise<void> {
    setSession(await sendRequest("login", { params: {}, body: credentials }));
}

export function logOut(): void {
    const session = getSession();
    setSession(null);
    if (!session) return;

    // Also ends the session on the server. The user is logged out here no matter how that goes
    sendRequest("logout", { params: {}, body: undefined }, session.refreshToken).catch(
        (error: unknown) => console.error("Could not end the session on the server", error),
    );
}

/** Tabs take turns, as a refresh token only works once. Without HTTPS there are no locks */
const withRefreshLock = <Result>(callback: () => Promise<Result>): Promise<Result> =>
    navigator.locks ? navigator.locks.request("refresh-session", callback) : callback();

const refreshSession = (rejectedAccessToken?: string): Promise<Session> =>
    withRefreshLock(async () => {
        const session = getSession();
        if (!session) throw notLoggedIn();
        // Another tab, or another request in this one, may have refreshed it while waiting
        if (session.accessToken !== rejectedAccessToken && !isExpired(session)) return session;

        try {
            const refreshed = await sendRequest(
                "refreshSession",
                { params: {}, body: undefined },
                session.refreshToken,
            );
            // Logged out while waiting for the response
            if (getSession() !== session) throw notLoggedIn();
            setSession(refreshed);
            return refreshed;
        } catch (error) {
            // Anything else, such as a lost connection, may work next time
            if (isUnauthorized(error) && getSession() === session) setSession(null);
            throw error;
        }
    });

const isExpired = (session: Session): boolean =>
    Date.parse(session.accessTokenExpiresAt) - EXPIRY_MARGIN_MS <= Date.now();

/** Calls an endpoint that requires a login, refreshing the access token when needed */
export async function sendAsUser<Name extends EndpointNameByAuth<"access">>(
    name: Name,
    input: ApiInput<Name>,
): Promise<ApiResponse<Name>> {
    let session = getSession();
    if (!session) throw notLoggedIn();
    if (isExpired(session)) session = await refreshSession();

    try {
        return await sendRequest(name, input, session.accessToken);
    } catch (error) {
        // The clock of this device may be wrong, or the key that signs the tokens may have changed
        if (!isUnauthorized(error)) throw error;
        session = await refreshSession(session.accessToken);
        return sendRequest(name, input, session.accessToken);
    }
}

/**
 * Checks on page load that the login still works. This also restarts the 90 days, as long as the
 * access token is old enough to need a refresh.
 */
export async function checkSession(): Promise<void> {
    if (!getSession()) return;
    try {
        await sendAsUser("getCurrentUser", { params: {}, body: undefined });
    } catch (error) {
        if (!isUnauthorized(error)) console.error("Could not check the session", error);
    }
}
