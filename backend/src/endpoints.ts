import type { ApiParams, ApiResponse, EndpointName, PartType } from "@pc-parts/shared";
import { builds, usedPartIds } from "./data/builds";
import { cpuList } from "./data/cpuList";
import { games } from "./data/games";
import { allParts } from "./data/parts";
import { allWishlists } from "./data/wishlist";

type EndpointHandlers = {
    [Name in EndpointName]: (params: ApiParams<Name>) => ApiResponse<Name>;
};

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
    getPartsByType: ({ partType }) => partsByType[partType],
    getBuilds: () => ({ builds, usedPartIds }),
    getCpuGroups: () => ({ groups: cpuList }),
    getGames: () => ({ games }),
};
