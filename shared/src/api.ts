/**
 * The contract between frontend and backend. Every endpoint declares a schema for its parameters
 * and its response; both sides derive their types from here and validate against it at runtime.
 */
import { z } from "zod";
import { savedBuildSchema } from "./builds";
import { cpuGroupSchema } from "./cpuGroups";
import { gameSchema } from "./games";
import {
    caseSchema,
    caseWishSchema,
    cpuSchema,
    cpuWishSchema,
    graphicsCardSchema,
    graphicsCardWishSchema,
    motherboardSchema,
    motherboardWishSchema,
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

const noParams = z.strictObject({});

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

/** All endpoints are GET. A ":name" segment in the path is filled from the parameter "name". */
export const endpoints = {
    /** Every part in stock, by part type */
    getParts: {
        path: "/api/parts",
        params: noParams,
        response: z.object({
            cpu: z.array(cpuSchema),
            motherboard: z.array(motherboardSchema),
            powerSupply: z.array(powerSupplySchema),
            graphicsCard: z.array(graphicsCardSchema),
            ram: z.array(ramSchema),
            case: z.array(caseSchema),
            storage: z.array(storageSchema),
            peripheral: z.array(peripheralSchema),
        }),
    },
    /** The parts and wishlist of one part type */
    getPartsByType: {
        path: "/api/parts/:partType",
        params: z.strictObject({ partType: partTypeSchema }),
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
    getBuilds: {
        path: "/api/builds",
        params: noParams,
        response: z.object({
            builds: z.array(savedBuildSchema),
            // The ids of all parts used in any of the builds
            usedPartIds: z.array(z.string()),
        }),
    },
    /** CPU master data by codename, for tracking how complete the collection is */
    getCpuGroups: {
        path: "/api/cpu-groups",
        params: noParams,
        response: z.object({ groups: z.array(cpuGroupSchema) }),
    },
    getGames: {
        path: "/api/games",
        params: noParams,
        response: z.object({ games: z.array(gameSchema) }),
    },
} as const satisfies Record<string, { path: string; params: z.ZodType; response: z.ZodType }>;

export type EndpointName = keyof typeof endpoints;
export type ApiParams<Name extends EndpointName> = z.infer<(typeof endpoints)[Name]["params"]>;
export type ApiResponse<Name extends EndpointName> = z.infer<(typeof endpoints)[Name]["response"]>;

/** Body of every response with a 4xx or 5xx status */
export const apiErrorSchema = z.object({
    error: z.object({
        code: z.enum(["INVALID_PARAMS", "NOT_FOUND", "METHOD_NOT_ALLOWED", "INTERNAL_ERROR"]),
        message: z.string(),
    }),
});
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;
export type ApiErrorCode = ApiErrorBody["error"]["code"];
