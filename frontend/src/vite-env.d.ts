/// <reference types="vite/client" />

interface ImportMetaEnv {
    /** Address of the backend, e.g. "https://example.com". Empty when it is on the same origin */
    readonly VITE_API_URL?: string;
}
