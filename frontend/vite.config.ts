import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
    plugins: [react()],
    server: {
        // The local backend, started by "npm run dev" in the repository root
        proxy: { "/api": "http://localhost:8787" },
    },
});
