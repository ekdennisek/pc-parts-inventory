/**
 * The contract between frontend and backend. Every endpoint declares a schema for its parameters
 * and its response; both sides derive their types from here and validate against it at runtime.
 */
import { z } from "zod";
import { credentialsSchema, sessionSchema } from "./auth";
import { savedBuildSchema } from "./builds";
import { cpuGroupSchema } from "./cpuGroups";
import { gameInputSchema, gameSchema } from "./games";
import {
    allPartsSchema,
    caseSchema,
    caseWishSchema,
    cpuSchema,
    cpuWishSchema,
    graphicsCardSchema,
    graphicsCardWishSchema,
    motherboardSchema,
    motherboardWishSchema,
    partInputSchema,
    partTypeSchema,
    peripheralSchema,
    peripheralWishSchema,
    powerSupplySchema,
    powerSupplyWishSchema,
    ramSchema,
    ramWishSchema,
    storageSchema,
    storageWishSchema,
} from "./parts";

/** Which token the Authorization header must carry, as "Bearer <token>" */
type EndpointAuth = "none" | "access" | "refresh";

interface Endpoint {
    method: "GET" | "POST" | "PUT" | "DELETE";
    path: string;
    auth: EndpointAuth;
    params: z.ZodType;
    body: z.ZodType;
    response: z.ZodType;
}

const noParams = z.strictObject({});
const noBody = z.undefined();

const gameParams = z.strictObject({ gameId: z.uuid() });
const gamesResponse = z.object({ games: z.array(gameSchema) });

const partsOfType = <Type extends string, Part extends z.ZodType, Wish extends z.ZodType>(
    partType: Type,
    part: Part,
    wish: Wish,
) =>
    z.object({
        partType: z.literal(partType),
        parts: z.array(part),
        wishlist: z.array(wish),
    });

/** A ":name" segment in the path is filled from the parameter "name". Bodies are sent as JSON. */
export const endpoints = {
    /** Every part in stock, by part type */
    getParts: {
        method: "GET",
        path: "/api/parts",
        auth: "none",
        params: noParams,
        body: noBody,
        response: allPartsSchema,
    },
    /** The parts and wishlist of one part type */
    getPartsByType: {
        method: "GET",
        path: "/api/parts/:partType",
        auth: "none",
        params: z.strictObject({ partType: partTypeSchema }),
        body: noBody,
        response: z.discriminatedUnion("partType", [
            partsOfType("cpu", cpuSchema, cpuWishSchema),
            partsOfType("motherboard", motherboardSchema, motherboardWishSchema),
            partsOfType("powerSupply", powerSupplySchema, powerSupplyWishSchema),
            partsOfType("graphicsCard", graphicsCardSchema, graphicsCardWishSchema),
            partsOfType("ram", ramSchema, ramWishSchema),
            partsOfType("case", caseSchema, caseWishSchema),
            partsOfType("storage", storageSchema, storageWishSchema),
            partsOfType("peripheral", peripheralSchema, peripheralWishSchema),
        ]),
    },
    // Changing a part returns all parts, so the page can show the result without asking again
    createPart: {
        method: "POST",
        path: "/api/parts",
        auth: "access",
        params: noParams,
        body: partInputSchema,
        response: allPartsSchema,
    },
    /** Replaces everything about the part, so optional values that are left out are removed */
    updatePart: {
        method: "PUT",
        path: "/api/parts/:partId",
        auth: "access",
        params: z.strictObject({ partId: z.uuid() }),
        body: partInputSchema,
        response: allPartsSchema,
    },
    /** Fails with IN_USE when the part is used in a build */
    deletePart: {
        method: "DELETE",
        path: "/api/parts/:partType/:partId",
        auth: "access",
        params: z.strictObject({ partType: partTypeSchema, partId: z.uuid() }),
        body: noBody,
        response: allPartsSchema,
    },
    getBuilds: {
        method: "GET",
        path: "/api/builds",
        auth: "none",
        params: noParams,
        body: noBody,
        response: z.object({
            builds: z.array(savedBuildSchema),
            // The ids of all parts used in any of the builds
            usedPartIds: z.array(z.uuid()),
        }),
    },
    /** CPU master data by codename, for tracking how complete the collection is */
    getCpuGroups: {
        method: "GET",
        path: "/api/cpu-groups",
        auth: "none",
        params: noParams,
        body: noBody,
        response: z.object({ groups: z.array(cpuGroupSchema) }),
    },
    getGames: {
        method: "GET",
        path: "/api/games",
        auth: "none",
        params: noParams,
        body: noBody,
        response: gamesResponse,
    },
    // Changing a game returns all games, so the page can show the result without asking again
    createGame: {
        method: "POST",
        path: "/api/games",
        auth: "access",
        params: noParams,
        body: gameInputSchema,
        response: gamesResponse,
    },
    /** Replaces everything about the game, so optional values that are left out are removed */
    updateGame: {
        method: "PUT",
        path: "/api/games/:gameId",
        auth: "access",
        params: gameParams,
        body: gameInputSchema,
        response: gamesResponse,
    },
    deleteGame: {
        method: "DELETE",
        path: "/api/games/:gameId",
        auth: "access",
        params: gameParams,
        body: noBody,
        response: gamesResponse,
    },
    login: {
        method: "POST",
        path: "/api/auth/login",
        auth: "none",
        params: noParams,
        body: credentialsSchema,
        response: sessionSchema,
    },
    /** Swaps the refresh token for new tokens. The login then lasts another 90 days */
    refreshSession: {
        method: "POST",
        path: "/api/auth/refresh",
        auth: "refresh",
        params: noParams,
        body: noBody,
        response: sessionSchema,
    },
    logout: {
        method: "POST",
        path: "/api/auth/logout",
        auth: "refresh",
        params: noParams,
        body: noBody,
        response: z.strictObject({}),
    },
    getCurrentUser: {
        method: "GET",
        path: "/api/auth/me",
        auth: "access",
        params: noParams,
        body: noBody,
        response: z.object({ username: z.string() }),
    },
} as const satisfies Record<string, Endpoint>;

export type EndpointName = keyof typeof endpoints;
/** The endpoints that require this kind of token */
export type EndpointNameByAuth<Auth extends EndpointAuth> = {
    [Name in EndpointName]: (typeof endpoints)[Name]["auth"] extends Auth ? Name : never;
}[EndpointName];
/** The endpoints that anyone can read data from */
export type PublicQueryName = {
    [Name in EndpointNameByAuth<"none">]: (typeof endpoints)[Name]["method"] extends "GET"
        ? Name
        : never;
}[EndpointNameByAuth<"none">];
export type ApiParams<Name extends EndpointName> = z.infer<(typeof endpoints)[Name]["params"]>;
export type ApiBody<Name extends EndpointName> = z.infer<(typeof endpoints)[Name]["body"]>;
export type ApiResponse<Name extends EndpointName> = z.infer<(typeof endpoints)[Name]["response"]>;

/** Body of every response with a 4xx or 5xx status */
export const apiErrorSchema = z.object({
    error: z.object({
        code: z.enum([
            "INVALID_PARAMS",
            "INVALID_BODY",
            // The token is missing, expired or revoked
            "UNAUTHORIZED",
            "INVALID_CREDENTIALS",
            "TOO_MANY_ATTEMPTS",
            "NOT_FOUND",
            "METHOD_NOT_ALLOWED",
            "IN_USE",
            "INTERNAL_ERROR",
        ]),
        message: z.string(),
    }),
});
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;
export type ApiErrorCode = ApiErrorBody["error"]["code"];
