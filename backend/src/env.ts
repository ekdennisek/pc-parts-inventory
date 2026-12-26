/** Settings from environment variables. Set in infrastructure/main.tf and, locally, .env.development */
import { z } from "zod";

const databaseEnvSchema = z.object({
    /** Without username and password, e.g. "postgres://host:5432/name?sslmode=require" */
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    DATABASE_USER: z.string().min(1),
    DATABASE_PASSWORD: z.string().min(1),
});

const apiEnvSchema = z.object({
    /** Signs the tokens. Changing it logs everyone out */
    JWT_SECRET: z.string().min(32),
    /** The only site whose pages may call the API */
    ALLOWED_ORIGIN: z.url(),
});

const storageEnvSchema = z.object({
    /** Address of the bucket with the published copies of the data */
    STORAGE_URL: z.url(),
    STORAGE_REGION: z.string().min(1),
    /** "<access key>@<project ID>", as the bucket is in another project than the key's own */
    STORAGE_ACCESS_KEY: z.string().min(1),
    STORAGE_SECRET_KEY: z.string().min(1),
});

const parseEnv = <Output>(schema: z.ZodType<Output>): Output => {
    const result = schema.safeParse(process.env);
    if (!result.success) {
        throw new Error(`Invalid environment variables:\n${z.prettifyError(result.error)}`);
    }
    return result.data;
};

export const readDatabaseEnv = () => parseEnv(databaseEnvSchema);
export const readApiEnv = () => parseEnv(apiEnvSchema);
export const readStorageEnv = () => parseEnv(storageEnvSchema);
