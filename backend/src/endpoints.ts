import type { ApiResponse, PartType } from "@pc-parts/shared";
import { logIn } from "./auth/login";
import { endSession, refreshSession } from "./auth/sessions";
import { builds, usedPartIds } from "./data/builds";
import { cpuList } from "./data/cpuList";
import { allWishlists } from "./data/wishlist";
import { ApiFailure } from "./failure";
import { createGame, deleteGame, getGames, updateGame } from "./games";
import { createPart, deletePart, getParts, updatePart } from "./parts";
import type { EndpointHandlers } from "./router";

const getPartsByType = async (partType: PartType) => {
    const parts = await getParts();
    // The compiler can't tell that the parts and the wishlist are of the same type
    return {
        partType,
        parts: parts[partType],
        wishlist: allWishlists[partType],
    } as ApiResponse<"getPartsByType">;
};

export const handlers: EndpointHandlers = {
    getParts: () => getParts(),
    getPartsByType: ({ params }) => getPartsByType(params.partType),
    createPart: ({ body }) => createPart(body),
    updatePart: ({ params, body }) => updatePart(params.partId, body),
    deletePart: ({ params }) => deletePart(params.partType, params.partId),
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
