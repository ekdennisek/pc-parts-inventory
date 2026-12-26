import React from "react";
import {
    gameCases,
    gameInputSchema,
    gameStatuses,
    gameTags,
    type Game,
    type GameCase,
    type GameStatus,
} from "@pc-parts/shared";
import { setApiResponse } from "../api/client";
import { sendAsUser } from "../auth/auth";
import { EditDialog } from "./EditDialog";

const STATUS_LABELS: Record<GameStatus, string> = { owned: "Owned", wishlist: "Wishlist" };

const CASE_LABELS: Record<GameCase, string> = {
    "big-box": "Big box",
    "jewel-case": "Jewel case",
    "keep-case": "Keep case",
    none: "None",
};

type Props = {
    /** Left out when adding a new game */
    game?: Game;
    onClose: () => void;
};

const parseForm = (formData: FormData) =>
    gameInputSchema.safeParse({
        name: formData.get("name"),
        releaseYear: Number(formData.get("releaseYear")),
        status: formData.get("status"),
        case: formData.get("case"),
        tags: formData.getAll("tags"),
        // Left out when empty
        gtin: String(formData.get("gtin")).trim() || undefined,
        notes: String(formData.get("notes")).trim() || undefined,
    });

export const GameDialog: React.FC<Props> = ({ game, onClose }) => {
    const handleSave = async (formData: FormData) => {
        const { data: input, error } = parseForm(formData);
        if (error) return error.issues[0].message;

        const response = game
            ? await sendAsUser("updateGame", { params: { gameId: game.id }, body: input })
            : await sendAsUser("createGame", { params: {}, body: input });
        setApiResponse("getGames", {}, response);
    };

    const handleDelete = async (gameId: string) => {
        const input = { params: { gameId }, body: undefined };
        setApiResponse("getGames", {}, await sendAsUser("deleteGame", input));
    };

    return (
        <EditDialog
            title={game ? "Edit game" : "Add game"}
            onSave={handleSave}
            onDelete={game && (() => handleDelete(game.id))}
            deleteQuestion={game && `Delete ${game.name}?`}
            onClose={onClose}
        >
            <div className="edit-field wide">
                <label htmlFor="game-name">Name</label>
                <input
                    id="game-name"
                    name="name"
                    required
                    maxLength={200}
                    autoComplete="off"
                    defaultValue={game?.name}
                />
            </div>
            <div className="edit-field">
                <label htmlFor="game-year">Release year</label>
                <input
                    id="game-year"
                    name="releaseYear"
                    type="number"
                    required
                    min={1970}
                    max={2100}
                    defaultValue={game?.releaseYear}
                />
            </div>
            <div className="edit-field">
                <label htmlFor="game-gtin">GTIN (barcode)</label>
                <input
                    id="game-gtin"
                    name="gtin"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Optional"
                    defaultValue={game?.gtin}
                />
            </div>
            <div className="edit-field">
                <label htmlFor="game-status">Status</label>
                <select id="game-status" name="status" defaultValue={game?.status ?? "owned"}>
                    {gameStatuses.map((status) => (
                        <option key={status} value={status}>
                            {STATUS_LABELS[status]}
                        </option>
                    ))}
                </select>
            </div>
            <div className="edit-field">
                <label htmlFor="game-case">Case</label>
                <select id="game-case" name="case" defaultValue={game?.case ?? "keep-case"}>
                    {gameCases.map((gameCase) => (
                        <option key={gameCase} value={gameCase}>
                            {CASE_LABELS[gameCase]}
                        </option>
                    ))}
                </select>
            </div>
            <fieldset className="edit-field wide">
                <legend>Tags</legend>
                <div className="edit-choices">
                    {gameTags.map((tag) => (
                        <label key={tag}>
                            <input
                                type="checkbox"
                                name="tags"
                                value={tag}
                                defaultChecked={game?.tags.includes(tag)}
                            />
                            {tag}
                        </label>
                    ))}
                </div>
            </fieldset>
            <div className="edit-field wide">
                <label htmlFor="game-notes">Notes</label>
                <textarea
                    id="game-notes"
                    name="notes"
                    maxLength={2000}
                    placeholder="Optional"
                    defaultValue={game?.notes}
                />
            </div>
        </EditDialog>
    );
};
