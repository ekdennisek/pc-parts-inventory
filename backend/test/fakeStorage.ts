/** Stands in for the Object Storage bucket in tests and development. Keeps the files in memory */
import { once } from "node:events";
import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import { readStorageEnv } from "../src/env";

export const startFakeStorage = async () => {
    const files = new Map<string, string>();
    const storage = { files, isBroken: false, close: () => server.close() };

    const server = createServer(async (request, response) => {
        const name = (request.url ?? "/").slice(1);
        const body = await text(request);
        // 403 is what a missing permission gives
        if (storage.isBroken || !request.headers.authorization?.startsWith("AWS4-HMAC-SHA256 ")) {
            response.writeHead(403).end();
        } else if (request.method === "PUT") {
            files.set(name, body);
            response.end();
        } else {
            const file = files.get(name);
            response.writeHead(file === undefined ? 404 : 200).end(file);
        }
    });
    server.listen(Number(new URL(readStorageEnv().STORAGE_URL).port), "localhost");
    await once(server, "listening");
    return storage;
};
