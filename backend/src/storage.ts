/** Access to the Object Storage bucket with the published copies of the data */
import { AwsClient } from "aws4fetch";
import { readStorageEnv } from "./env";

const { STORAGE_URL, STORAGE_REGION, STORAGE_ACCESS_KEY, STORAGE_SECRET_KEY } = readStorageEnv();
const TIMEOUT_MS = 4_000;

const client = new AwsClient({
    accessKeyId: STORAGE_ACCESS_KEY,
    secretAccessKey: STORAGE_SECRET_KEY,
    service: "s3",
    region: STORAGE_REGION,
    retries: 1,
});

const send = (method: "GET" | "PUT", name: string, body?: string): Promise<Response> =>
    client.fetch(`${STORAGE_URL}/${name}`, {
        method,
        body,
        headers: body === undefined ? {} : { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });

const failure = async (action: string, name: string, response: Response): Promise<Error> =>
    new Error(`Could not ${action} ${name}: ${response.status} ${await response.text()}`);

/** The parsed file, or undefined when it doesn't exist */
export const readJson = async (name: string): Promise<unknown> => {
    const response = await send("GET", name);
    if (response.status === 404) return undefined;
    if (!response.ok) throw await failure("read", name, response);
    return response.json();
};

export const writeJson = async (name: string, content: unknown): Promise<void> => {
    const response = await send("PUT", name, JSON.stringify(content));
    if (!response.ok) throw await failure("write", name, response);
};
