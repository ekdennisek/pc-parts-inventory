import {
    endpoints,
    type ApiBody,
    type ApiErrorBody,
    type ApiParams,
    type ApiResponse,
    type EndpointName,
} from "@pc-parts/shared";
import { z } from "zod";
import {
    verifyAccessToken,
    verifyRefreshToken,
    type AccessClaims,
    type RefreshClaims,
} from "./auth/tokens";
import { handlers } from "./endpoints";
import { ApiFailure } from "./failure";

export interface ApiRequest {
    method: string;
    path: string;
    /** With names in lower case */
    headers: Record<string, string>;
    body: string;
}

export interface ApiResult {
    status: number;
    body: unknown;
}

/** What the token in the Authorization header says, for each kind of "auth" in the contract */
interface AuthClaims {
    none: undefined;
    access: AccessClaims;
    refresh: RefreshClaims;
}

/** What a handler gets: everything validated against the contract */
export interface HandlerInput<Name extends EndpointName> {
    params: ApiParams<Name>;
    body: ApiBody<Name>;
    claims: AuthClaims[(typeof endpoints)[Name]["auth"]];
    clientIp: string;
}

export type EndpointHandlers = {
    [Name in EndpointName]: (
        input: HandlerInput<Name>,
    ) => ApiResponse<Name> | Promise<ApiResponse<Name>>;
};

/** The values of the ":name" segments, or null when the path doesn't fit the pattern */
const matchPath = (pattern: string, path: string): Record<string, string> | null => {
    const expected = pattern.split("/");
    const actual = path.replace(/\/+$/, "").split("/");
    if (expected.length !== actual.length) return null;

    const params: Record<string, string> = {};
    for (const [index, segment] of expected.entries()) {
        if (segment.startsWith(":")) {
            params[segment.slice(1)] = actual[index];
        } else if (segment !== actual[index]) {
            return null;
        }
    }
    return params;
};

const findEndpoint = (method: string, path: string) => {
    let pathExists = false;
    for (const name of Object.keys(endpoints) as EndpointName[]) {
        const params = matchPath(endpoints[name].path, path);
        if (!params) continue;
        if (endpoints[name].method === method) return { name, params };
        pathExists = true;
    }
    if (pathExists) throw new ApiFailure(405, "METHOD_NOT_ALLOWED", `${method} is not supported`);
    throw new ApiFailure(404, "NOT_FOUND", `No endpoint at ${path}`);
};

const authenticate = async (
    auth: keyof AuthClaims,
    header: string | undefined,
): Promise<AuthClaims[keyof AuthClaims]> => {
    if (auth === "none") return undefined;

    const token = header?.match(/^Bearer (\S+)$/i)?.[1] ?? "";
    const claims = await (auth === "access" ? verifyAccessToken(token) : verifyRefreshToken(token));
    if (!claims) throw new ApiFailure(401, "UNAUTHORIZED", "Log in to do this");
    return claims;
};

const parseJson = (body: string): unknown => {
    if (body === "") return undefined;
    try {
        return JSON.parse(body);
    } catch {
        throw new ApiFailure(400, "INVALID_BODY", "The body is not valid JSON");
    }
};

/** Validates the request, runs the handler and validates its response against the contract */
const callEndpoint = async (request: ApiRequest): Promise<unknown> => {
    const { name, params: rawParams } = findEndpoint(request.method, request.path);
    const endpoint = endpoints[name];

    const claims = await authenticate(endpoint.auth, request.headers.authorization);
    const params = endpoint.params.safeParse(rawParams);
    if (!params.success) {
        throw new ApiFailure(400, "INVALID_PARAMS", z.prettifyError(params.error));
    }
    const body = endpoint.body.safeParse(parseJson(request.body));
    if (!body.success) throw new ApiFailure(400, "INVALID_BODY", z.prettifyError(body.error));

    // The compiler can't tie the parsed input to this particular handler, but it comes from the same
    // contract entry
    const handler = handlers[name] as (input: unknown) => unknown;
    const response = await handler({
        params: params.data,
        body: body.data,
        claims,
        // Set by Scaleway. Unlike X-Forwarded-For, the client can't choose what it contains
        clientIp: request.headers["x-real-ip"] ?? "unknown",
    });
    return endpoint.response.parse(response);
};

export const handleRequest = async (request: ApiRequest): Promise<ApiResult> => {
    try {
        return { status: 200, body: await callEndpoint(request) };
    } catch (error) {
        let failure: ApiFailure;
        if (error instanceof ApiFailure) {
            failure = error;
        } else {
            console.error(error);
            failure = new ApiFailure(500, "INTERNAL_ERROR", "Something went wrong");
        }
        const { status, code, message } = failure;
        return { status, body: { error: { code, message } } satisfies ApiErrorBody };
    }
};
