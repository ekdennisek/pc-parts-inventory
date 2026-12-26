import React, { useState } from "react";
import { useSession } from "../auth/sessionStore";
import type { AnyPart, PartType } from "../types";
import { Modal } from "./Modal";
import { ComponentSpecs } from "./ComponentSpecs";
import { PartDialog } from "./PartDialog";

type Props = {
    part: AnyPart;
    partType: PartType;
    inBuild?: boolean;
    /** All parts of this type. Makes it possible to edit the part when logged in */
    editableParts?: AnyPart[];
    onClose: () => void;
};

export const ComponentDetailModal: React.FC<Props> = ({
    part,
    partType,
    editableParts,
    onClose,
}) => {
    const session = useSession();
    const [editing, setEditing] = useState<"edit" | "duplicate" | null>(null);

    if (editing) {
        return (
            <PartDialog
                partType={partType}
                parts={editableParts ?? []}
                part={part}
                isDuplicate={editing === "duplicate"}
                onClose={onClose}
            />
        );
    }

    return (
        <Modal title={part.name} onClose={onClose} size="lg">
            <ComponentSpecs part={part} partType={partType} />
            {editableParts && session && (
                <div className="modal-actions">
                    <button className="button-secondary" onClick={() => setEditing("duplicate")}>
                        Duplicate
                    </button>
                    <button className="button-primary" onClick={() => setEditing("edit")}>
                        Edit
                    </button>
                </div>
            )}
        </Modal>
    );
};
