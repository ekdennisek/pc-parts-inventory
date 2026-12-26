import type { Plugin } from "vite";

/**
 * Adds a Content-Security-Policy to the built page. The login is kept in localStorage, where any
 * script on the page can read it, so only the site's own scripts may run, and they may only send
 * data to the site itself and the API. Left out in development, as Vite relies on inline scripts.
 */
export const contentSecurityPolicy = (): Plugin => {
    let apiUrl = "";
    return {
        name: "content-security-policy",
        apply: "build",
        configResolved({ env }) {
            apiUrl = (env.VITE_API_URL as string | undefined) ?? "";
        },
        transformIndexHtml() {
            const policy = [
                "default-src 'none'",
                "script-src 'self'",
                "style-src 'self'",
                "font-src 'self' data:",
                "img-src 'self' data:",
                `connect-src 'self' ${apiUrl}`.trim(),
                "base-uri 'none'",
                "form-action 'none'",
            ].join("; ");
            return [
                {
                    tag: "meta",
                    attrs: { "http-equiv": "Content-Security-Policy", content: policy },
                    injectTo: "head-prepend",
                },
            ];
        },
    };
};
