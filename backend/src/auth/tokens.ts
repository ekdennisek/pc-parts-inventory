import { jwtVerify, SignJWT } from "jose";
import { z } from "zod";
import { readApiEnv } from "../env";

const ISSUER = "pc-parts";
const secret = new TextEncoder().encode(readApiEnv().JWT_SECRET);

const accessClaimsSchema = z.object({ userId: z.uuid(), username: z.string() });
export type AccessClaims = z.infer<typeof accessClaimsSchema>;

const refreshClaimsSchema = z.object({ sessionId: z.uuid(), tokenId: z.uuid() });
export type RefreshClaims = z.infer<typeof refreshClaimsSchema>;

/** The audience keeps one kind of token from being accepted as the other */
type Audience = "access" | "refresh";

const sign = (audience: Audience, claims: AccessClaims | RefreshClaims, expiresAt: Date) =>
    new SignJWT({ ...claims })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuer(ISSUER)
        .setAudience(audience)
        .setIssuedAt()
        .setExpirationTime(expiresAt)
        .sign(secret);

/** The claims of a valid token, or null */
const verify = async <Claims>(
    audience: Audience,
    schema: z.ZodType<Claims>,
    token: string,
): Promise<Claims | null> => {
    try {
        const { payload } = await jwtVerify(token, secret, {
            algorithms: ["HS256"],
            issuer: ISSUER,
            audience,
            requiredClaims: ["exp"],
        });
        return schema.parse(payload);
    } catch {
        return null;
    }
};

export const signAccessToken = (claims: AccessClaims, expiresAt: Date) =>
    sign("access", claims, expiresAt);
export const signRefreshToken = (claims: RefreshClaims, expiresAt: Date) =>
    sign("refresh", claims, expiresAt);
export const verifyAccessToken = (token: string) => verify("access", accessClaimsSchema, token);
export const verifyRefreshToken = (token: string) => verify("refresh", refreshClaimsSchema, token);
