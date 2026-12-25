import { z } from "zod";
import { yearSchema } from "./parts";

export const gameStatusSchema = z.enum(["owned", "wishlist"]);
export type GameStatus = z.infer<typeof gameStatusSchema>;

const gameTagSchema = z.enum([
    // Genres
    "3ps",
    "action",
    "adventure",
    "city-builder",
    "fantasy",
    "fps",
    "puzzle",
    "sport",
    "racing",
    "rpg",
    "rts",
    "simulation",
    "turn-based-strategy",
    // Modes
    "lan",
    "single-player",
]);

export const gameSchema = z.object({
    id: z.string().min(1),
    name: z.string().min(1),
    releaseYear: yearSchema,
    status: gameStatusSchema,
    tags: z.array(gameTagSchema),
    case: z.enum(["big-box", "jewel-case", "keep-case", "none"]),
    notes: z.string().optional(),
});
export type Game = z.infer<typeof gameSchema>;
