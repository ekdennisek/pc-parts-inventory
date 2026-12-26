/** Local server that wraps the function handler. The Vite dev server proxies /api to it. */
import { createServer } from "node:http";
import { text } from "node:stream/consumers";
import { startFakeStorage } from "../test/fakeStorage";
import { handle } from "./handler";

const port = 8787;

await startFakeStorage();

createServer(async (request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    const { statusCode, headers, body } = await handle({
        httpMethod: request.method,
        path: pathname,
        headers: { ...request.headers, "X-Real-IP": request.socket.remoteAddress },
        body: await text(request),
    });
    response.writeHead(statusCode, headers).end(body);
}).listen(port, "127.0.0.1", () => console.log(`API on http://localhost:${port}/api`));
