import type { ApiBody, ApiParams, ApiResponse, PublicQueryName } from "@pc-parts/shared";
import { sendRequest } from "./request";

const cache = new Map<string, Promise<unknown>>();
const failed = new Set<string>();
const listeners = new Set<() => void>();

const toKey = (name: PublicQueryName, params: unknown) => `${name} ${JSON.stringify(params)}`;

/**
 * The response of an endpoint, to be read with React's use(). Each response is fetched once per
 * page load, and the same promise is returned every time, as use() requires.
 */
export function callApi<Name extends PublicQueryName>(
    name: Name,
    params: ApiParams<Name>,
): Promise<ApiResponse<Name>> {
    const key = toKey(name, params);
    let promise = cache.get(key) as Promise<ApiResponse<Name>> | undefined;
    if (!promise) {
        // Holds for every public query, but the compiler can't work that out for a generic name
        const noBody = undefined as ApiBody<Name>;
        promise = sendRequest(name, { params, body: noBody });
        promise.catch(() => failed.add(key));
        cache.set(key, promise);
    }
    return promise;
}

/** Replaces a response after a change, so that pages show the new data without fetching it again */
export function setApiResponse<Name extends PublicQueryName>(
    name: Name,
    params: ApiParams<Name>,
    response: ApiResponse<Name>,
): void {
    // With these properties, use() reads the value right away. Otherwise the page would be replaced
    // by the loading message for a moment
    const settled = { status: "fulfilled", value: response };
    cache.set(toKey(name, params), Object.assign(Promise.resolve(response), settled));
    for (const listener of listeners) listener();
}

/** Changes a response that has already been fetched. Otherwise there is nothing to do */
export async function updateApiResponse<Name extends PublicQueryName>(
    name: Name,
    params: ApiParams<Name>,
    update: (previous: ApiResponse<Name>) => ApiResponse<Name>,
): Promise<void> {
    const cached = cache.get(toKey(name, params)) as Promise<ApiResponse<Name>> | undefined;
    const previous = await cached?.catch(() => undefined);
    if (previous) setApiResponse(name, params, update(previous));
}

export function subscribeToApi(listener: () => void): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
}

/** Makes the next callApi() for anything that failed send a new request */
export function forgetFailedCalls(): void {
    for (const key of failed) cache.delete(key);
    failed.clear();
}
