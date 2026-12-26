import React, { useState } from "react";
import { expansionSlotNames } from "@pc-parts/shared";

type Props = {
    name: string;
    defaultValue?: Partial<Record<string, number>>;
};

/** A list of expansion slots with the number of each, sent as "<name>.name" and "<name>.count" */
export const SlotsField: React.FC<Props> = ({ name, defaultValue }) => {
    const [rows, setRows] = useState(() =>
        Object.entries(defaultValue ?? {}).map(([slot, count], key) => ({ key, slot, count })),
    );

    const addRow = () =>
        setRows((previous) => {
            const key = Math.max(-1, ...previous.map((row) => row.key)) + 1;
            return [...previous, { key, slot: "", count: 1 }];
        });

    return (
        <div className="edit-slots">
            {rows.map(({ key, slot, count }) => (
                <div key={key} className="edit-slot">
                    <select
                        name={`${name}.name`}
                        aria-label="Slot type"
                        required
                        defaultValue={slot}
                    >
                        <option value="" disabled>
                            Choose…
                        </option>
                        {expansionSlotNames.map((option) => (
                            <option key={option} value={option}>
                                {option}
                            </option>
                        ))}
                    </select>
                    <input
                        name={`${name}.count`}
                        aria-label="Number of slots"
                        type="number"
                        required
                        min={1}
                        defaultValue={count}
                    />
                    <button
                        type="button"
                        className="button-secondary"
                        aria-label="Remove slot"
                        onClick={() => setRows((prev) => prev.filter((row) => row.key !== key))}
                    >
                        ×
                    </button>
                </div>
            ))}
            <button type="button" className="button-secondary edit-slot-add" onClick={addRow}>
                Add slot
            </button>
        </div>
    );
};
