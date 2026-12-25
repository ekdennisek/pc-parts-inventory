import { z } from "zod";
import { handleRequest } from "./router";

/** The parts of a Scaleway Functions HTTP event that the API uses */
const eventSchema = z.object({
    httpMethod: z.string(),
    path: z.string(),
});

interface FunctionResponse {
    statusCode: number;
    headers: Record<string, string>;
    body: string;
}

/** Entry point for Scaleway Serverless Functions */
export const handle = (event: unknown): FunctionResponse => {
    const { httpMethod, path } = eventSchema.parse(event);
    const { status, body } = handleRequest(httpMethod, path);
    return {
        statusCode: status,
        headers: {
            "Content-Type": "application/json; charset=utf-8",
            // The site is on another domain. The data is public, so any site may read it
            "Access-Control-Allow-Origin": "*",
            // The data only changes on deploy, but should show up right away when it does
            "Cache-Control": "no-cache",
        },
        body: JSON.stringify(body),
    };
};
