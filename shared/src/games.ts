import { z } from "zod";
import { yearSchema } from "./parts";

export const gameStatuses = ["owned", "wishlist"] as const;
export const gameStatusSchema = z.enum(gameStatuses);
export type GameStatus = z.infer<typeof gameStatusSchema>;

export const gameTags = [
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
] as const;
const gameTagSchema = z.enum(gameTags);
export type GameTag = z.infer<typeof gameTagSchema>;

export const gameCases = ["big-box", "jewel-case", "keep-case", "none"] as const;
const gameCaseSchema = z.enum(gameCases);
export type GameCase = z.infer<typeof gameCaseSchema>;

/** Every second digit from the right counts three times, and the sum must be a multiple of ten */
const hasValidCheckDigit = (gtin: string): boolean => {
    const sum = [...gtin]
        .reverse()
        .reduce((total, digit, index) => total + Number(digit) * (index % 2 === 1 ? 3 : 1), 0);
    return sum % 10 === 0;
};

/** The number below a barcode: GTIN-8, GTIN-12 (UPC), GTIN-13 (EAN) or GTIN-14 */
export const gtinSchema = z
    .string()
    .overwrite((value) => value.replace(/[\s-]/g, ""))
    .refine((value) => /^(\d{8}|\d{12,14})$/.test(value), {
        error: "A GTIN has 8, 12, 13 or 14 digits",
        abort: true,
    })
    .refine(hasValidCheckDigit, { error: "The GTIN is mistyped: its last digit doesn't match" });

export const gameSchema = z.object({
    id: z.uuid(),
    /** Not unique: there can be several copies of a game, and publishers have reused numbers */
    gtin: gtinSchema.optional(),
    name: z.string().trim().min(1, "Enter a name").max(200),
    releaseYear: yearSchema,
    status: gameStatusSchema,
    tags: z.array(gameTagSchema),
    case: gameCaseSchema,
    notes: z.string().trim().min(1).max(2000).optional(),
});
export type Game = z.infer<typeof gameSchema>;

/** What is entered when adding or editing a game */
export const gameInputSchema = gameSchema.omit({ id: true }).strict();
export type GameInput = z.infer<typeof gameInputSchema>;
