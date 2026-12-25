import { z } from "zod";
import { cpuSocketNames } from "./sockets";

const months = ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"] as const;

/** "YYYY-MM", so release dates sort as plain strings */
export const yearMonthSchema = z.templateLiteral([z.number(), "-", z.enum(months)]);
export type YearMonth = z.infer<typeof yearMonthSchema>;

/** One CPU model in the master data, whether or not it is in the collection */
export const masterdataCpuSchema = z.object({
    name: z.string().min(1),
    partNumber: z.string().optional(),
    sSpec: z.string().optional(),
    partNumbers: z.array(z.string()).optional(),
    stepping: z.string().optional(),
    note: z.string().optional(),
    // e.g. "Yorkfield XE" for a CPU grouped under "Yorkfield"
    codeNameVariant: z.string().optional(),
});
export type MasterdataCpu = z.infer<typeof masterdataCpuSchema>;

export const cpuGroupSchema = z.object({
    brand: z.enum(["Intel", "AMD"]),
    socket: z.enum(cpuSocketNames),
    codename: z.string().min(1),
    // Undefined when the codename table has no entry for this socket and codename
    firstRelease: yearMonthSchema.optional(),
    cpus: z.array(masterdataCpuSchema),
    // Derived from the CPU names, e.g. ["Athlon 64 X2", "Athlon 64"]
    productLines: z.array(z.string()),
});
export type CpuGroup = z.infer<typeof cpuGroupSchema>;
