import { z } from "zod";

// Phone keyboards like to capitalize the first letter, so case doesn't matter
export const usernameSchema = z.string().trim().toLowerCase().min(1).max(64);

export const credentialsSchema = z.strictObject({
    username: usernameSchema,
    password: z.string().min(1).max(256),
});
export type Credentials = z.infer<typeof credentialsSchema>;

/** What the browser keeps while logged in */
export const sessionSchema = z.object({
    username: z.string(),
    /** Sent with requests that require a login */
    accessToken: z.string(),
    accessTokenExpiresAt: z.iso.datetime(),
    /** Only good for getting new tokens and logging out. Works once, as it is replaced on use */
    refreshToken: z.string(),
    refreshTokenExpiresAt: z.iso.datetime(),
});
export type Session = z.infer<typeof sessionSchema>;
