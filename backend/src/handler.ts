import { endpoints } from "@pc-parts/shared";
import { z } from "zod";
import { readApiEnv } from "./env";
import { handleRequest } from "./router";

const { ALLOWED_ORIGIN } = readApiEnv();

/** The parts of a Scaleway Functions HTTP event that the API uses */
const eventSchema = z.object({
    httpMethod: z.string(),
    path: z.string(),
    headers: z.record(z.string(), z.unknown()).nullish(),
    body: z.string().nullish(),
    isBase64Encoded: z.boolean().nullish(),
});

interface FunctionResponse {
    statusCode: number;
    headers: Record<string, string>;
    body: string;
}

// The site is on another domain, so the browser needs to be told that it may call the API. It asks
// with an OPTIONS request before sending a token or JSON
const corsHeaders = {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": [
        ...new Set(Object.values(endpoints).map(({ method }) => method)),
    ].join(", "),
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Max-Age": "7200",
};

const lowerCaseNames = (headers: Record<string, unknown>): Record<string, string> =>
    Object.fromEntries(
        Object.entries(headers).map(([name, value]) => [name.toLowerCase(), String(value)]),
    );

/** Entry point for Scaleway Serverless Functions */
export const handle = async (event: unknown): Promise<FunctionResponse> => {
    const { httpMethod, path, headers, body, isBase64Encoded } = eventSchema.parse(event);
    if (httpMethod === "OPTIONS") return { statusCode: 204, headers: corsHeaders, body: "" };

    const result = await handleRequest({
        method: httpMethod,
        path,
        headers: lowerCaseNames(headers ?? {}),
        body: isBase64Encoded ? Buffer.from(body ?? "", "base64").toString() : (body ?? ""),
    });
    return {
        statusCode: result.status,
        headers: {
            ...corsHeaders,
            "Content-Type": "application/json; charset=utf-8",
            // Changes to the public data should show up right away. Everything under /auth is personal
            // and must not be stored
            "Cache-Control": path.startsWith("/api/auth/") ? "no-store" : "no-cache",
        },
        body: JSON.stringify(result.body),
    };
};
