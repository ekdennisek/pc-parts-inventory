import {
    apiErrorSchema,
    endpoints,
    type ApiErrorCode,
    type ApiParams,
    type ApiResponse,
    type EndpointName,
} from "@pc-parts/shared";

// Set when building for production. In development, Vite proxies /api to the local backend
const API_URL = import.meta.env.VITE_API_URL ?? "";

// Leaves room for a cold start of the backend
const TIMEOUT_MS = 20_000;

/** The backend answered with an error, or with something that breaks the contract */
export class ApiError extends Error {
    readonly status: number;
    readonly code?: ApiErrorCode;

    constructor(message: string, status: number, code?: ApiErrorCode) {
        super(message);
        this.name = "ApiError";
        this.status = status;
        this.code = code;
    }
}

const buildUrl = (path: string, params: Record<string, string>): string =>
    API_URL + path.replace(/:(\w+)/g, (_, name: string) => encodeURIComponent(params[name]));

/** Calls an endpoint, validating both the parameters and the response against the contract */
async function request<Name extends EndpointName>(
    name: Name,
    params: ApiParams<Name>,
): Promise<ApiResponse<Name>> {
    const endpoint = endpoints[name];
    const url = buildUrl(endpoint.path, endpoint.params.parse(params));

    const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    const body: unknown = await response.json().catch(() => undefined);

    if (!response.ok) {
        const { data } = apiErrorSchema.safeParse(body);
        throw new ApiError(
            data?.error.message ?? `${url} responded with ${response.status}`,
            response.status,
            data?.error.code,
        );
    }

    const result = endpoint.response.safeParse(body);
    if (!result.success) {
        console.error(`${url} broke the API contract`, result.error);
        throw new ApiError(`${url} returned data in an unexpected format`, response.status);
    }
    // The compiler doesn't tie endpoints[name].response to ApiResponse<Name>, but they are the same
    return result.data as ApiResponse<Name>;
}

const cache = new Map<string, Promise<unknown>>();
const failed = new Set<string>();

/**
 * The response of an endpoint, to be read with React's use(). Each response is fetched once per
 * page load, and the same promise is returned every time, as use() requires.
 */
export function callApi<Name extends EndpointName>(
    name: Name,
    params: ApiParams<Name>,
): Promise<ApiResponse<Name>> {
    const key = `${name} ${JSON.stringify(params)}`;
    let promise = cache.get(key) as Promise<ApiResponse<Name>> | undefined;
    if (!promise) {
        promise = request(name, params);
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
