/** Keeps the session in localStorage, so it is shared by all tabs and survives a restart */
import { useSyncExternalStore } from "react";
import { sessionSchema, type Session } from "@pc-parts/shared";

const KEY = "session";
const listeners = new Set<() => void>();

const readStorage = (): string | null => {
    try {
        return localStorage.getItem(KEY);
    } catch {
        // Browsers can be set to block storage. The public pages should still work then
        return null;
    }
};

const parse = (stored: string | null): Session | null => {
    if (!stored) return null;
    try {
        return sessionSchema.parse(JSON.parse(stored));
    } catch {
        return null;
    }
};

// Parsed once per change, as useSyncExternalStore() needs the same object every time
let lastStored: string | null = null;
let lastSession: Session | null = null;

/** The current session, or null when logged out */
export const getSession = (): Session | null => {
    const stored = readStorage();
    if (stored !== lastStored) {
        lastStored = stored;
        lastSession = parse(stored);
    }
    if (lastSession && Date.parse(lastSession.refreshTokenExpiresAt) <= Date.now()) return null;
    return lastSession;
};

export const setSession = (session: Session | null): void => {
    if (session) {
        localStorage.setItem(KEY, JSON.stringify(session));
    } else {
        localStorage.removeItem(KEY);
    }
    for (const listener of listeners) listener();
};

const subscribe = (listener: () => void) => {
    listeners.add(listener);
    // Only fires for changes made by other tabs
    window.addEventListener("storage", listener);
    return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
    };
};

export const useSession = (): Session | null => useSyncExternalStore(subscribe, getSession);
