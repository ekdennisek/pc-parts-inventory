import { z } from "zod";
import { yearSchema } from "./parts";

export const savedBuildSchema = z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    year: yearSchema,
    description: z.string().optional(),
    caseId: z.uuid(),
    motherboardId: z.uuid(),
    cpuIds: z.array(z.uuid()),
    ramIds: z.array(z.uuid()),
    powerSupplyId: z.uuid(),
    graphicsCardIds: z.array(z.uuid()).optional(),
    storageIds: z.array(z.uuid()).optional(),
    peripheralIds: z.array(z.uuid()).optional(),
});
export type SavedBuild = z.infer<typeof savedBuildSchema>;
