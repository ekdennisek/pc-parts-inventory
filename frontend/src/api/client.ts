import type { ApiBody, ApiParams, ApiResponse, PublicQueryName } from "@pc-parts/shared";
import { sendRequest } from "./request";

const cache = new Map<string, Promise<unknown>>();
const failed = new Set<string>();

/**
 * The response of an endpoint, to be read with React's use(). Each response is fetched once per
 * page load, and the same promise is returned every time, as use() requires.
 */
export function callApi<Name extends PublicQueryName>(
    name: Name,
    params: ApiParams<Name>,
): Promise<ApiResponse<Name>> {
    const key = `${name} ${JSON.stringify(params)}`;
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

/** Makes the next callApi() for anything that failed send a new request */
export function forgetFailedCalls(): void {
    for (const key of failed) cache.delete(key);
    failed.clear();
}
