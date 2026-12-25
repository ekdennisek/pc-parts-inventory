import { z } from "zod";
import { yearSchema } from "./parts";

export const savedBuildSchema = z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    year: yearSchema,
    description: z.string().optional(),
    caseId: z.string(),
    motherboardId: z.string(),
    cpuIds: z.array(z.string()),
    ramIds: z.array(z.string()),
    powerSupplyId: z.string(),
    graphicsCardIds: z.array(z.string()).optional(),
    storageIds: z.array(z.string()).optional(),
    peripheralIds: z.array(z.string()).optional(),
});
export type SavedBuild = z.infer<typeof savedBuildSchema>;
