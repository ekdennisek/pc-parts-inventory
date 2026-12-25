import { z } from "zod";
import { gpuSeriesNames } from "./gpuSeries";
import { cpuSocketNames } from "./sockets";

export const motherboardFormFactors = ["ATX", "Micro ATX", "Mini ITX"] as const;
export const motherboardFormFactorSchema = z.enum(motherboardFormFactors);
export type MotherboardFormFactor = z.infer<typeof motherboardFormFactorSchema>;

export const memoryTypes = ["SDR", "RDRAM", "DDR", "DDR2", "DDR3", "DDR4", "DDR5"] as const;
export const memoryTypeSchema = z.enum(memoryTypes);
export type MemoryType = z.infer<typeof memoryTypeSchema>;

export const gpuInterfaces = [
    "PCI",
    "AGP 3.3V",
    "AGP 1.5V",
    "AGP 0.8V",
    "PCIe 1.0",
    "PCIe 2.0",
    "PCIe 3.0",
    "PCIe 4.0",
] as const;

export const storageFormFactors = ['3.5"', '2.5"', "M.2"] as const;
export type StorageFormFactor = (typeof storageFormFactors)[number];

export const storageInterfaces = ["IDE", "SATA I", "SATA II", "SATA III", "NVMe"] as const;
export type StorageInterface = (typeof storageInterfaces)[number];

export const peripheralFormFactors = ['3.5"', '5.25"'] as const;
export type PeripheralFormFactor = (typeof peripheralFormFactors)[number];

export const peripheralInterfaces = ["ATA", "SATA I", "SATA II", "SATA III"] as const;
export type PeripheralInterface = (typeof peripheralInterfaces)[number];

const pciVersions = ["1.0", "2.0", "2.1", "2.2", "2.3", "3.0"] as const;
const agpVoltages = ["3.3", "1.5", "0.8"] as const;
const pciExpressVersions = ["1.0", "2.0", "3.0", "4.0", "5.0"] as const;
const pciExpressLanes = ["x16", "x16@x8", "x16@x4", "x8", "x4", "x2", "x1"] as const;

const expansionSlotNames = [
    "ISA" as const,
    ...pciVersions.map((version) => `PCI ${version}` as const),
    ...agpVoltages.map((voltage) => `AGP ${voltage}` as const),
    ...pciExpressVersions.flatMap((version) =>
        pciExpressLanes.map((lanes) => `PCIe ${version} ${lanes}` as const),
    ),
];

export const yearSchema = z.int().min(1970).max(2100);

export const pcPartSchema = z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    brand: z.string(),
    description: z.string(),
    releaseYear: yearSchema.optional(),
    condition: z.enum(["working", "defective"]).optional(),
    box: z.boolean().optional(),
});
export type PCPart = z.infer<typeof pcPartSchema>;

export const cpuSchema = pcPartSchema.extend({
    cores: z.int().positive(),
    threads: z.int().positive(),
    baseClock: z.number().positive(), // GHz
    boostClock: z.number().nonnegative().optional(), // GHz, 0 when it has none
    socket: z.enum(cpuSocketNames),
    tdp: z.number().positive().optional(), // Watts
    codename: z.string().optional(),
    partNumber: z.string().optional(),
    sSpec: z.string().optional(),
});
export type CPU = z.infer<typeof cpuSchema>;

export const motherboardSchema = pcPartSchema.extend({
    socket: z.enum(cpuSocketNames),
    formFactor: motherboardFormFactorSchema,
    chipset: z.string(),
    memorySlots: z.int().nonnegative(),
    memoryTypes: z.array(memoryTypeSchema),
    maxMemory: z.number().positive(), // GB
    expansionSlots: z.partialRecord(z.enum(expansionSlotNames), z.int().positive()),
    ioShield: z.boolean(),
    box: z.boolean(),
});
export type Motherboard = z.infer<typeof motherboardSchema>;

export const powerSupplySchema = pcPartSchema.extend({
    wattage: z.number().positive(),
    efficiency: z.string(), // 80+ Bronze, Gold, etc.
    modular: z.boolean(),
    formFactor: z.string(),
});
export type PowerSupply = z.infer<typeof powerSupplySchema>;

const uint16Schema = z.int().min(0).max(0xffff);

/** Identification registers from the PCI configuration space header */
export const pciIdSchema = z.object({
    vendorId: uint16Schema,
    deviceId: uint16Schema,
    subsystemVendorId: uint16Schema,
    subsystemId: uint16Schema,
});
export type PciId = z.infer<typeof pciIdSchema>;

export const graphicsCardSchema = pcPartSchema.extend({
    series: z.enum(gpuSeriesNames).optional(), // GeForce 10, Radeon HD 3000, etc.
    memory: z.number().nonnegative(), // GB
    memoryType: z.string(), // GDDR6, etc.
    coreClock: z.number().nonnegative(), // MHz
    boostClock: z.number().nonnegative(), // MHz
    powerConsumption: z.number().nonnegative(), // Watts
    interface: z.enum(gpuInterfaces), // PCIe 4.0, etc.
    pciId: pciIdSchema.optional(),
});
export type GraphicsCard = z.infer<typeof graphicsCardSchema>;

export const ramSchema = pcPartSchema.extend({
    capacity: z.number().positive(), // GB
    type: memoryTypeSchema, // DDR3, DDR4, DDR5, etc.
    speed: z.number().positive(), // MT/s
    timings: z.string().optional(), // CL16-18-18-38
    voltage: z.number().positive().optional(), // V
    formFactor: z.enum(["DIMM", "RIMM", "SO-DIMM"]),
    partNumber: z.string().optional(),
    heatsink: z.boolean().optional(),
});
export type RAM = z.infer<typeof ramSchema>;

export const caseSchema = pcPartSchema.extend({
    supportedFormFactors: z.array(motherboardFormFactorSchema), // Supported motherboard sizes
    external525Drives: z.int().nonnegative(), // Number of 5.25" drive bays
    external35Drives: z.int().nonnegative(), // Number of 3.5" drive bays
    glassPanel: z.boolean(), // Whether it has a glass panel
});
export type Case = z.infer<typeof caseSchema>;

export const storageSchema = pcPartSchema.extend({
    capacity: z.number().positive(), // GB
    type: z.enum(["SSD", "HDD"]),
    formFactor: z.enum(storageFormFactors),
    interface: z.enum(storageInterfaces),
    readSpeed: z.number().positive().optional(), // MB/s
    writeSpeed: z.number().positive().optional(), // MB/s
    rpm: z.number().positive().optional(), // RPM for HDDs
});
export type Storage = z.infer<typeof storageSchema>;

export const peripheralSchema = pcPartSchema.extend({
    formFactor: z.enum(peripheralFormFactors),
    interface: z.enum(peripheralInterfaces),
});
export type Peripheral = z.infer<typeof peripheralSchema>;

export const partTypeSchema = z.enum([
    "cpu",
    "motherboard",
    "powerSupply",
    "graphicsCard",
    "ram",
    "case",
    "storage",
    "peripheral",
]);
export type PartType = z.infer<typeof partTypeSchema>;

export type AnyPart =
    | CPU
    | Motherboard
    | PowerSupply
    | GraphicsCard
    | RAM
    | Case
    | Storage
    | Peripheral;

/* A wished-for part: any subset of the part's fields, matched against the parts in stock */
export const cpuWishSchema = cpuSchema.omit({ id: true }).partial();
export const motherboardWishSchema = motherboardSchema.omit({ id: true }).partial();
export const powerSupplyWishSchema = powerSupplySchema.omit({ id: true }).partial();
export const graphicsCardWishSchema = graphicsCardSchema.omit({ id: true }).partial();
export const ramWishSchema = ramSchema.omit({ id: true }).partial();
export const caseWishSchema = caseSchema.omit({ id: true }).partial();
export const storageWishSchema = storageSchema.omit({ id: true }).partial();
export const peripheralWishSchema = peripheralSchema.omit({ id: true }).partial();

export type WishlistCPU = z.infer<typeof cpuWishSchema>;
export type WishlistMotherboard = z.infer<typeof motherboardWishSchema>;
export type WishlistPowerSupply = z.infer<typeof powerSupplyWishSchema>;
export type WishlistGraphicsCard = z.infer<typeof graphicsCardWishSchema>;
export type WishlistRAM = z.infer<typeof ramWishSchema>;
export type WishlistCase = z.infer<typeof caseWishSchema>;
export type WishlistStorage = z.infer<typeof storageWishSchema>;
export type WishlistPeripheral = z.infer<typeof peripheralWishSchema>;

export type AnyWishlistPart =
    | WishlistCPU
    | WishlistMotherboard
    | WishlistPowerSupply
    | WishlistGraphicsCard
    | WishlistRAM
    | WishlistCase
    | WishlistStorage
    | WishlistPeripheral;
