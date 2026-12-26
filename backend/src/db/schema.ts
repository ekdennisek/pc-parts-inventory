/**
 * The database tables. After a change, run "npm run db:generate -w backend" to create the migration
 * that brings an existing database up to date.
 */
import {
    conditions,
    gameCases,
    gameStatuses,
    gameTags,
    gpuInterfaces,
    memoryTypes,
    motherboardFormFactors,
    peripheralFormFactors,
    peripheralInterfaces,
    ramFormFactors,
    storageFormFactors,
    storageInterfaces,
    storageTypes,
    type CpuSocket,
    type GraphicsCard,
    type Motherboard,
    type PciId,
} from "@pc-parts/shared";
import {
    boolean,
    doublePrecision,
    index,
    integer,
    jsonb,
    pgTable,
    text,
    timestamp,
    uuid,
} from "drizzle-orm/pg-core";

const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

/** What all kinds of parts have in common */
const partColumns = {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Keeps the parts in the order they were added */
    entryNumber: integer("entry_number").generatedAlwaysAsIdentity(),
    name: text("name").notNull(),
    brand: text("brand"),
    description: text("description"),
    releaseYear: integer("release_year"),
    condition: text("condition", { enum: conditions }),
    box: boolean("box"),
    notes: text("notes"),
};

export const cpus = pgTable("cpus", {
    ...partColumns,
    cores: integer("cores").notNull(),
    threads: integer("threads").notNull(),
    baseClock: doublePrecision("base_clock").notNull(),
    boostClock: doublePrecision("boost_clock"),
    socket: text("socket").$type<CpuSocket>().notNull(),
    tdp: doublePrecision("tdp"),
    codename: text("codename"),
    partNumber: text("part_number"),
    sSpec: text("s_spec"),
});

export const motherboards = pgTable("motherboards", {
    ...partColumns,
    box: boolean("box").notNull(),
    socket: text("socket").$type<CpuSocket>().notNull(),
    formFactor: text("form_factor", { enum: motherboardFormFactors }).notNull(),
    chipset: text("chipset").notNull(),
    memorySlots: integer("memory_slots").notNull(),
    memoryTypes: text("memory_types", { enum: memoryTypes }).array().notNull(),
    maxMemory: doublePrecision("max_memory").notNull(),
    /** Number of slots by name, e.g. {"PCI 2.2": 2} */
    expansionSlots: jsonb("expansion_slots").$type<Motherboard["expansionSlots"]>().notNull(),
    ioShield: boolean("io_shield").notNull(),
});

export const powerSupplies = pgTable("power_supplies", {
    ...partColumns,
    wattage: doublePrecision("wattage").notNull(),
    efficiency: text("efficiency"),
    modular: boolean("modular").notNull(),
    formFactor: text("form_factor").notNull(),
});

export const graphicsCards = pgTable("graphics_cards", {
    ...partColumns,
    series: text("series").$type<GraphicsCard["series"]>(),
    memory: doublePrecision("memory").notNull(),
    memoryType: text("memory_type"),
    coreClock: doublePrecision("core_clock"),
    boostClock: doublePrecision("boost_clock"),
    powerConsumption: doublePrecision("power_consumption"),
    interface: text("interface", { enum: gpuInterfaces }).notNull(),
    pciId: jsonb("pci_id").$type<PciId>(),
});

export const ram = pgTable("ram", {
    ...partColumns,
    capacity: doublePrecision("capacity").notNull(),
    type: text("type", { enum: memoryTypes }).notNull(),
    speed: doublePrecision("speed").notNull(),
    timings: text("timings"),
    voltage: doublePrecision("voltage"),
    formFactor: text("form_factor", { enum: ramFormFactors }).notNull(),
    partNumber: text("part_number"),
    heatsink: boolean("heatsink"),
});

export const cases = pgTable("cases", {
    ...partColumns,
    supportedFormFactors: text("supported_form_factors", { enum: motherboardFormFactors })
        .array()
        .notNull(),
    external525Drives: integer("external_525_drives").notNull(),
    external35Drives: integer("external_35_drives").notNull(),
    glassPanel: boolean("glass_panel").notNull(),
});

export const storage = pgTable("storage", {
    ...partColumns,
    capacity: doublePrecision("capacity").notNull(),
    type: text("type", { enum: storageTypes }).notNull(),
    formFactor: text("form_factor", { enum: storageFormFactors }).notNull(),
    interface: text("interface", { enum: storageInterfaces }).notNull(),
    readSpeed: doublePrecision("read_speed"),
    writeSpeed: doublePrecision("write_speed"),
    rpm: doublePrecision("rpm"),
});

export const peripherals = pgTable("peripherals", {
    ...partColumns,
    formFactor: text("form_factor", { enum: peripheralFormFactors }).notNull(),
    interface: text("interface", { enum: peripheralInterfaces }).notNull(),
});

export const games = pgTable("games", {
    id: uuid("id").primaryKey().defaultRandom(),
    gtin: text("gtin"),
    name: text("name").notNull(),
    releaseYear: integer("release_year").notNull(),
    status: text("status", { enum: gameStatuses }).notNull(),
    tags: text("tags", { enum: gameTags }).array().notNull(),
    case: text("case", { enum: gameCases }).notNull(),
    notes: text("notes"),
});

export const users = pgTable("users", {
    id: uuid("id").primaryKey().defaultRandom(),
    username: text("username").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
});

/** One row per logged-in browser. Deleting a row logs that browser out */
export const sessions = pgTable("sessions", {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
        .notNull()
        .references(() => users.id, { onDelete: "cascade" }),
    /** Id of the refresh token that is valid now */
    tokenId: uuid("token_id").notNull(),
    /** Id of the refresh token it replaced */
    previousTokenId: uuid("previous_token_id"),
    refreshedAt: timestamptz("refreshed_at").notNull().defaultNow(),
    expiresAt: timestamptz("expires_at").notNull(),
});

/** Recent failed logins, for limiting how fast passwords can be guessed */
export const loginAttempts = pgTable(
    "login_attempts",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        username: text("username").notNull(),
        client: text("client").notNull(),
        attemptedAt: timestamptz("attempted_at").notNull().defaultNow(),
    },
    (table) => [index("login_attempts_username_client_index").on(table.username, table.client)],
);
