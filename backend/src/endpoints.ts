import type { ApiResponse, PartType } from "@pc-parts/shared";
import { logIn } from "./auth/login";
import { endSession, refreshSession } from "./auth/sessions";
import { builds, usedPartIds } from "./data/builds";
import { cpuList } from "./data/cpuList";
import { allParts } from "./data/parts";
import { allWishlists } from "./data/wishlist";
import { ApiFailure } from "./failure";
import { createGame, deleteGame, getGames, updateGame } from "./games";
import type { EndpointHandlers } from "./router";

// Written out per type so the compiler can check each type's parts and wishlist against the contract
const partsByType: {
    [Type in PartType]: Extract<ApiResponse<"getPartsByType">, { partType: Type }>;
} = {
    cpu: { partType: "cpu", parts: allParts.cpu, wishlist: allWishlists.cpu },
    motherboard: {
        partType: "motherboard",
        parts: allParts.motherboard,
        wishlist: allWishlists.motherboard,
    },
    powerSupply: {
        partType: "powerSupply",
        parts: allParts.powerSupply,
        wishlist: allWishlists.powerSupply,
    },
    graphicsCard: {
        partType: "graphicsCard",
        parts: allParts.graphicsCard,
        wishlist: allWishlists.graphicsCard,
    },
    ram: { partType: "ram", parts: allParts.ram, wishlist: allWishlists.ram },
    case: { partType: "case", parts: allParts.case, wishlist: allWishlists.case },
    storage: { partType: "storage", parts: allParts.storage, wishlist: allWishlists.storage },
    peripheral: {
        partType: "peripheral",
        parts: allParts.peripheral,
        wishlist: allWishlists.peripheral,
    },
};

export const handlers: EndpointHandlers = {
    getParts: () => allParts,
    getPartsByType: ({ params: { partType } }) => partsByType[partType],
    getBuilds: () => ({ builds, usedPartIds }),
    getCpuGroups: () => ({ groups: cpuList }),
    getGames: async () => ({ games: await getGames() }),
    createGame: async ({ body }) => ({ games: await createGame(body) }),
    updateGame: async ({ params, body }) => ({ games: await updateGame(params.gameId, body) }),
    deleteGame: async ({ params }) => ({ games: await deleteGame(params.gameId) }),
    login: ({ body, clientIp }) => logIn(body, clientIp),
    refreshSession: async ({ claims }) => {
        const session = await refreshSession(claims);
        if (!session) throw new ApiFailure(401, "UNAUTHORIZED", "The session has ended");
        return session;
    },
    logout: async ({ claims }) => {
        await endSession(claims.sessionId);
        return {};
    },
    getCurrentUser: ({ claims }) => ({ username: claims.username }),
};
