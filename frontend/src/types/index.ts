import {
    amdSockets,
    intelSockets,
    type Case,
    type CPU,
    type CpuSocket,
    type GraphicsCard,
    type Motherboard,
    type PartType,
    type Peripheral,
    type PowerSupply,
    type RAM,
    type Storage,
} from "@pc-parts/shared";

// The types of the API contract, next to the ones below that only the UI needs
export * from "@pc-parts/shared";

export const PART_TYPES: Record<PartType, string> = {
    cpu: "CPUs",
    motherboard: "Motherboards",
    powerSupply: "Power Supplies",
    graphicsCard: "Graphics Cards",
    ram: "RAM",
    case: "Cases",
    storage: "Storage",
    peripheral: "Peripherals",
};

/* Singular labels used as card eyebrows in the Workbench design */
export const PART_TYPE_LABELS: Record<PartType, string> = {
    cpu: "CPU",
    motherboard: "Motherboard",
    powerSupply: "Power Supply",
    graphicsCard: "Graphics Card",
    ram: "RAM",
    case: "Case",
    storage: "Storage",
    peripheral: "Peripheral",
};

export interface PCBuild {
    id: string;
    name: string;
    case?: Case;
    motherboard?: Motherboard;
    cpu?: CPU;
    ram: RAM[];
    powerSupply?: PowerSupply;
    graphicsCard?: GraphicsCard;
    storage: Storage[];
    peripherals: Peripheral[];
}

export type BuildStep =
    | "case"
    | "motherboard"
    | "cpu"
    | "ram"
    | "powerSupply"
    | "graphicsCard"
    | "storage"
    | "peripheral"
    | "complete";

// Utility functions for socket detection
export const isIntelSocket = (socket: CpuSocket): boolean => {
    return intelSockets.has(socket);
};

export const isAmdSocket = (socket: CpuSocket): boolean => {
    return amdSockets.has(socket);
};

export const getSocketColor = (socket: CpuSocket): "intel" | "amd" | "unknown" => {
    if (isIntelSocket(socket)) return "intel";
    if (isAmdSocket(socket)) return "amd";
    return "unknown";
};
