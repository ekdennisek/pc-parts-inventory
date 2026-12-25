import {
    endpoints,
    type ApiErrorBody,
    type ApiErrorCode,
    type EndpointName,
} from "@pc-parts/shared";
import { z } from "zod";
import { handlers } from "./endpoints";

export interface ApiResult {
    status: number;
    body: unknown;
}

const failure = (status: number, code: ApiErrorCode, message: string): ApiResult => ({
    status,
    body: { error: { code, message } } satisfies ApiErrorBody,
});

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

/** Validates the parameters, runs the handler and validates its response against the contract */
const callEndpoint = (name: EndpointName, rawParams: Record<string, string>): ApiResult => {
    const { params: paramsSchema, response: responseSchema } = endpoints[name];

    const params = paramsSchema.safeParse(rawParams);
    if (!params.success) return failure(400, "INVALID_PARAMS", z.prettifyError(params.error));

    // The compiler can't tie the parsed params to this particular handler, but they come from the
    // same contract entry
    const handler = handlers[name] as (params: unknown) => unknown;
    return { status: 200, body: responseSchema.parse(handler(params.data)) };
};

export const handleRequest = (method: string, path: string): ApiResult => {
    try {
        for (const name of Object.keys(endpoints) as EndpointName[]) {
            const rawParams = matchPath(endpoints[name].path, path);
            if (!rawParams) continue;
            if (method !== "GET") {
                return failure(405, "METHOD_NOT_ALLOWED", `${method} is not supported`);
            }
            return callEndpoint(name, rawParams);
        }
        return failure(404, "NOT_FOUND", `No endpoint at ${path}`);
    } catch (error) {
        console.error(error);
        return failure(500, "INTERNAL_ERROR", "Something went wrong");
    }
};
