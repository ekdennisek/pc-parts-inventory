import type {
    WishlistCPU,
    WishlistMotherboard,
    WishlistPowerSupply,
    WishlistGraphicsCard,
    WishlistRAM,
    WishlistCase,
    WishlistStorage,
    WishlistPeripheral,
} from "@pc-parts/shared";

export const cpuWishlist: WishlistCPU[] = [
    { name: "Intel Core i7-975 Extreme Edition", socket: "LGA 1366" },
    { name: "Intel Core i7-990X", socket: "LGA 1366" },
    { name: "Intel Core i7-880", socket: "LGA 1156" },
    { name: "Intel Core i5-680", socket: "LGA 1156" },
    { name: "Intel Core i7-2700K", socket: "LGA 1155" },
    { name: "Intel Core i7-3770K", socket: "LGA 1155" },
    { name: "Intel Core i7-4790K", socket: "LGA 1150" },
    { name: "Intel Core i7-5775C", socket: "LGA 1150" },
    { name: "Intel Core i7-6700K", socket: "LGA 1151-1" },
];

export const motherboardWishlist: WishlistMotherboard[] = [
    {
        socket: "LGA 775",
        chipset: "Intel X38",
        ioShield: true,
        box: true,
    },
    {
        socket: "LGA 775",
        chipset: "Intel X48",
        ioShield: true,
        box: true,
    },
    {
        socket: "LGA 1366",
        chipset: "Intel X58",
        ioShield: true,
        box: true,
    },
    {
        socket: "LGA 1156",
        chipset: "Intel P55",
        ioShield: true,
        box: true,
    },
    {
        socket: "LGA 1155",
        chipset: "Intel Z68",
        ioShield: true,
        box: true,
    },
    {
        socket: "LGA 1155",
        chipset: "Intel Z77",
        ioShield: true,
        box: true,
    },
    {
        socket: "LGA 2011",
        chipset: "Intel X79",
        ioShield: true,
        box: true,
    },
    {
        socket: "LGA 2011",
        chipset: "Intel X99",
        ioShield: true,
        box: true,
    },
    {
        socket: "LGA 1150",
        chipset: "Intel Z87",
        ioShield: true,
        box: true,
    },
    {
        socket: "LGA 1150",
        chipset: "Intel Z97",
        ioShield: true,
        box: true,
    },
];

export const powerSupplyWishlist: WishlistPowerSupply[] = [];

export const graphicsCardWishlist: WishlistGraphicsCard[] = [];

export const ramWishlist: WishlistRAM[] = [];

export const caseWishlist: WishlistCase[] = [];

export const storageWishlist: WishlistStorage[] = [];

export const peripheralWishlist: WishlistPeripheral[] = [];

export const allWishlists = {
    cpu: cpuWishlist,
    motherboard: motherboardWishlist,
    powerSupply: powerSupplyWishlist,
    graphicsCard: graphicsCardWishlist,
    ram: ramWishlist,
    case: caseWishlist,
    storage: storageWishlist,
    peripheral: peripheralWishlist,
};
