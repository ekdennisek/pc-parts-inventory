import {
    conditions,
    cpuSocketNames,
    gpuInterfaces,
    gpuSeriesNames,
    memoryTypes,
    motherboardFormFactors,
    partInputSchema,
    peripheralFormFactors,
    peripheralInterfaces,
    ramFormFactors,
    storageFormFactors,
    storageInterfaces,
    storageTypes,
    type PartInput,
    type PartType,
} from "@pc-parts/shared";
import { formatPciId, parsePciId } from "./pciId";

/** How a value of a part is entered. Optional ones may be left empty, which means unknown */
export type PartField = { label: string; optional?: boolean } & (
    | { kind: "text"; hasSuggestions?: boolean }
    | { kind: "longText" }
    | { kind: "integer" | "decimal"; min?: number; max?: number }
    | { kind: "yesNo" }
    | { kind: "select"; options: readonly string[]; labels?: Record<string, string> }
    | { kind: "choices"; options: readonly string[] }
    | { kind: "slots" }
    | { kind: "pciId" }
);

type InputOf<Type extends PartType> = Extract<PartInput, { partType: Type }>["part"];

// In the order they are shown. The compiler makes sure that no value is missing
type PartFields = {
    [Type in PartType]: { [Name in keyof InputOf<Type>]-?: PartField };
};

const start = {
    name: { label: "Name", kind: "text" },
    brand: { label: "Brand", kind: "text", hasSuggestions: true, optional: true },
    releaseYear: { label: "Release year", kind: "integer", min: 1970, max: 2100, optional: true },
} as const satisfies Record<string, PartField>;

const optionalBox = { label: "Original box", kind: "yesNo", optional: true } as const;

const end = {
    condition: {
        label: "Condition",
        kind: "select",
        options: conditions,
        labels: { working: "Working", defective: "Defective" },
        optional: true,
    },
    description: { label: "Description", kind: "longText", optional: true },
    notes: { label: "Notes", kind: "longText", optional: true },
} as const satisfies Record<string, PartField>;

export const PART_FIELDS: PartFields = {
    cpu: {
        ...start,
        socket: { label: "Socket", kind: "select", options: cpuSocketNames },
        cores: { label: "Cores", kind: "integer", min: 1 },
        threads: { label: "Threads", kind: "integer", min: 1 },
        baseClock: { label: "Base clock (GHz)", kind: "decimal" },
        boostClock: { label: "Boost clock (GHz)", kind: "decimal", optional: true },
        tdp: { label: "TDP (W)", kind: "decimal", optional: true },
        codename: { label: "Codename", kind: "text", hasSuggestions: true, optional: true },
        sSpec: { label: "sSpec", kind: "text", optional: true },
        partNumber: { label: "Part number", kind: "text", optional: true },
        box: optionalBox,
        ...end,
    },
    motherboard: {
        ...start,
        socket: { label: "Socket", kind: "select", options: cpuSocketNames },
        chipset: { label: "Chipset", kind: "text", hasSuggestions: true },
        formFactor: { label: "Form factor", kind: "select", options: motherboardFormFactors },
        memorySlots: { label: "Memory slots", kind: "integer", min: 0 },
        maxMemory: { label: "Max memory (GB)", kind: "decimal" },
        memoryTypes: { label: "Memory types", kind: "choices", options: memoryTypes },
        expansionSlots: { label: "Expansion slots", kind: "slots" },
        ioShield: { label: "I/O shield", kind: "yesNo" },
        box: { label: "Original box", kind: "yesNo" },
        ...end,
    },
    powerSupply: {
        ...start,
        wattage: { label: "Wattage (W)", kind: "decimal" },
        efficiency: { label: "Efficiency", kind: "text", hasSuggestions: true, optional: true },
        formFactor: { label: "Form factor", kind: "text", hasSuggestions: true },
        modular: { label: "Modular", kind: "yesNo" },
        box: optionalBox,
        ...end,
    },
    graphicsCard: {
        ...start,
        series: { label: "Series", kind: "select", options: gpuSeriesNames, optional: true },
        interface: { label: "Interface", kind: "select", options: gpuInterfaces },
        memory: { label: "Memory (GB)", kind: "decimal" },
        memoryType: { label: "Memory type", kind: "text", hasSuggestions: true, optional: true },
        coreClock: { label: "Core clock (MHz)", kind: "decimal", optional: true },
        boostClock: { label: "Boost clock (MHz)", kind: "decimal", optional: true },
        powerConsumption: { label: "Power (W)", kind: "decimal", optional: true },
        pciId: { label: "PCI ID", kind: "pciId", optional: true },
        box: optionalBox,
        ...end,
    },
    ram: {
        ...start,
        partNumber: { label: "Part number", kind: "text", optional: true },
        type: { label: "Type", kind: "select", options: memoryTypes },
        formFactor: { label: "Form factor", kind: "select", options: ramFormFactors },
        capacity: { label: "Capacity (GB)", kind: "decimal" },
        speed: { label: "Speed (MT/s)", kind: "decimal" },
        timings: { label: "Timings", kind: "text", hasSuggestions: true, optional: true },
        voltage: { label: "Voltage (V)", kind: "decimal", optional: true },
        heatsink: { label: "Heatsink", kind: "yesNo", optional: true },
        box: optionalBox,
        ...end,
    },
    case: {
        ...start,
        supportedFormFactors: {
            label: "Supported form factors",
            kind: "choices",
            options: motherboardFormFactors,
        },
        external525Drives: { label: 'External 5.25" bays', kind: "integer", min: 0 },
        external35Drives: { label: 'External 3.5" bays', kind: "integer", min: 0 },
        glassPanel: { label: "Glass panel", kind: "yesNo" },
        box: optionalBox,
        ...end,
    },
    storage: {
        ...start,
        type: { label: "Type", kind: "select", options: storageTypes },
        capacity: { label: "Capacity (GB)", kind: "decimal" },
        formFactor: { label: "Form factor", kind: "select", options: storageFormFactors },
        interface: { label: "Interface", kind: "select", options: storageInterfaces },
        readSpeed: { label: "Read speed (MB/s)", kind: "decimal", optional: true },
        writeSpeed: { label: "Write speed (MB/s)", kind: "decimal", optional: true },
        rpm: { label: "RPM", kind: "decimal", optional: true },
        box: optionalBox,
        ...end,
    },
    peripheral: {
        ...start,
        formFactor: { label: "Form factor", kind: "select", options: peripheralFormFactors },
        interface: { label: "Interface", kind: "select", options: peripheralInterfaces },
        box: optionalBox,
        ...end,
    },
};

/** The current value as text, for the fields that are a single input */
export const toInputValue = (field: PartField, value: unknown): string | undefined => {
    if (value === undefined) return undefined;
    if (field.kind === "yesNo") return value ? "yes" : "no";
    if (field.kind === "pciId") return formatPciId(value as Parameters<typeof formatPciId>[0]);
    return String(value);
};

/** Thrown with a message for the user when a value can't be understood */
class FieldError extends Error {}

const parseSlots = (names: string[], counts: string[]): Record<string, number> => {
    const slots: Record<string, number> = {};
    for (const [index, name] of names.entries()) {
        if (name in slots) throw new FieldError(`${name} is listed more than once`);
        slots[name] = Number(counts[index]);
    }
    return slots;
};

const parseField = (field: PartField, name: string, formData: FormData): unknown => {
    if (field.kind === "choices") return formData.getAll(name);
    if (field.kind === "slots") {
        return parseSlots(
            formData.getAll(`${name}.name`).map(String),
            formData.getAll(`${name}.count`).map(String),
        );
    }

    const text = String(formData.get(name) ?? "").trim();
    if (text === "") return undefined;
    switch (field.kind) {
        case "integer":
        case "decimal":
            return Number(text);
        case "yesNo":
            return text === "yes";
        case "pciId": {
            const pciId = parsePciId(text);
            if (!pciId)
                throw new FieldError('Enter four hex numbers, such as "1002 9501 1787 2244"');
            return pciId;
        }
        default:
            return text;
    }
};

/** The part that was entered, or a message about what is wrong */
export const parsePartForm = (
    partType: PartType,
    formData: FormData,
): { input: PartInput } | { message: string } => {
    const fields: Record<string, PartField> = PART_FIELDS[partType];
    const part: Record<string, unknown> = {};
    for (const [name, field] of Object.entries(fields)) {
        try {
            const value = parseField(field, name, formData);
            if (value !== undefined) part[name] = value;
        } catch (error) {
            if (!(error instanceof FieldError)) throw error;
            return { message: `${field.label}: ${error.message}` };
        }
    }

    const { data, error } = partInputSchema.safeParse({ partType, part });
    if (data) return { input: data };
    const [issue] = error.issues;
    const label = fields[String(issue.path[1])]?.label;
    return { message: label ? `${label}: ${issue.message}` : issue.message };
};
