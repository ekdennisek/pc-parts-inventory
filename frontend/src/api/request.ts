import {
    apiErrorSchema,
    endpoints,
    type ApiBody,
    type ApiErrorCode,
    type ApiParams,
    type ApiResponse,
    type EndpointName,
} from "@pc-parts/shared";

// Set when building for production. In development, Vite proxies /api to the local backend
const API_URL = import.meta.env.VITE_API_URL ?? "";

// Leaves room for a cold start of both the backend and the database
const TIMEOUT_MS = 30_000;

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

export interface ApiInput<Name extends EndpointName> {
    params: ApiParams<Name>;
    body: ApiBody<Name>;
}

const buildUrl = (path: string, params: Record<string, string>): string =>
    API_URL + path.replace(/:(\w+)/g, (_, name: string) => encodeURIComponent(params[name]));

/** Calls an endpoint, validating both the input and the response against the contract */
export async function sendRequest<Name extends EndpointName>(
    name: Name,
    input: ApiInput<Name>,
    token?: string,
): Promise<ApiResponse<Name>> {
    const endpoint = endpoints[name];
    const url = buildUrl(endpoint.path, endpoint.params.parse(input.params));
    const body = endpoint.body.parse(input.body);

    const headers = new Headers();
    if (token) headers.set("Authorization", `Bearer ${token}`);
    if (body) headers.set("Content-Type", "application/json");

    const response = await fetch(url, {
        method: endpoint.method,
        headers,
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const responseBody: unknown = await response.json().catch(() => undefined);

    if (!response.ok) {
        const { data } = apiErrorSchema.safeParse(responseBody);
        throw new ApiError(
            data?.error.message ?? `${url} responded with ${response.status}`,
            response.status,
            data?.error.code,
        );
    }

    const result = endpoint.response.safeParse(responseBody);
    if (!result.success) {
        console.error(`${url} broke the API contract`, result.error);
        throw new ApiError(`${url} returned data in an unexpected format`, response.status);
    }
    // The compiler doesn't tie endpoints[name].response to ApiResponse<Name>, but they are the same
    return result.data as ApiResponse<Name>;
}
