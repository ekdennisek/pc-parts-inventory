import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { contentSecurityPolicy } from "./contentSecurityPolicy";

// https://vite.dev/config/
export default defineConfig({
    plugins: [react(), contentSecurityPolicy()],
    server: {
        // The local backend, started by "npm run dev" in the repository root
        proxy: { "/api": "http://localhost:8787" },
    },
});
