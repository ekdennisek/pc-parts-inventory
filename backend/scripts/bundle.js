/** Bundles the backend into dist/function, which is what gets deployed */
import { writeFileSync } from "node:fs";
import { build } from "esbuild";

await build({
    entryPoints: ["src/handler.ts"],
    bundle: true,
    platform: "node",
    target: "node24",
    format: "esm",
    outfile: "dist/function/handler.js",
    // An optional part of pg that isn't installed
    external: ["pg-native"],
    // pg is a CommonJS package and needs require(), which ES modules don't have
    banner: {
        js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);',
    },
});
writeFileSync("dist/function/package.json", JSON.stringify({ type: "module" }));
