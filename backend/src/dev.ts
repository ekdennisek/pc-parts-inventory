/** Local server that wraps the function handler. The Vite dev server proxies /api to it. */
import { createServer } from "node:http";
import { handle } from "./handler";

const port = 8787;

createServer((request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    const { statusCode, headers, body } = handle({ httpMethod: request.method, path: pathname });
    response.writeHead(statusCode, headers).end(body);
}).listen(port, "127.0.0.1", () => console.log(`API on http://localhost:${port}/api`));
