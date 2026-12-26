import React from "react";
import type { AllParts, PartType } from "@pc-parts/shared";
import { setApiResponse, updateApiResponse } from "../api/client";
import { sendAsUser } from "../auth/auth";
import { PART_TYPE_LABELS, type AnyPart } from "../types";
import { PART_FIELDS, parsePartForm, toInputValue, type PartField } from "../utils/partFields";
import { EditDialog } from "./EditDialog";
import { SlotsField } from "./SlotsField";

type Props = {
    partType: PartType;
    /** All parts of this type, for suggestions */
    parts: AnyPart[];
    /** The part to edit, or to copy the values from. Left out when starting from an empty form */
    part?: AnyPart;
    /** Adds a new part with the values of the given one */
    isDuplicate?: boolean;
    onClose: () => void;
};

const showParts = async (partType: PartType, parts: AllParts) => {
    setApiResponse("getParts", {}, parts);
    await updateApiResponse(
        "getPartsByType",
        { partType },
        (previous) => ({ ...previous, parts: parts[partType] }) as typeof previous,
    );
};

/** What has been entered for the other parts, so that the same thing is always spelled the same */
const getSuggestions = (parts: AnyPart[], name: string): string[] => {
    const values = parts.map((part) => (part as unknown as Record<string, unknown>)[name]);
    return [...new Set(values.filter((value) => typeof value === "string"))].sort((a, b) =>
        a.localeCompare(b),
    );
};

const FieldInput: React.FC<{
    id: string;
    name: string;
    field: PartField;
    value: unknown;
    parts: AnyPart[];
}> = ({ id, name, field, value, parts }) => {
    const common = {
        id,
        name,
        required: !field.optional,
        defaultValue: toInputValue(field, value),
    };

    switch (field.kind) {
        case "text":
            return (
                <>
                    <input
                        {...common}
                        maxLength={200}
                        autoComplete="off"
                        list={field.hasSuggestions ? `${id}-suggestions` : undefined}
                    />
                    {field.hasSuggestions && (
                        <datalist id={`${id}-suggestions`}>
                            {getSuggestions(parts, name).map((suggestion) => (
                                <option key={suggestion} value={suggestion} />
                            ))}
                        </datalist>
                    )}
                </>
            );
        case "longText":
            return <textarea {...common} maxLength={name === "description" ? 1000 : 2000} />;
        case "integer":
            return <input {...common} type="number" min={field.min} max={field.max} />;
        case "decimal":
            return <input {...common} type="number" step="any" min={0} />;
        case "pciId":
            return <input {...common} autoComplete="off" placeholder="1002 9501 1787 2244" />;
        case "yesNo":
        case "select": {
            const options = field.kind === "yesNo" ? ["yes", "no"] : field.options;
            const labels: Record<string, string> =
                field.kind === "yesNo" ? { yes: "Yes", no: "No" } : (field.labels ?? {});
            return (
                <select {...common} defaultValue={common.defaultValue ?? ""}>
                    <option value="" disabled={!field.optional}>
                        {field.optional ? "Unknown" : "Choose…"}
                    </option>
                    {options.map((option) => (
                        <option key={option} value={option}>
                            {labels[option] ?? option}
                        </option>
                    ))}
                </select>
            );
        }
        case "slots":
            return <SlotsField name={name} defaultValue={value as Record<string, number>} />;
        case "choices":
            return (
                <div className="edit-choices">
                    {field.options.map((option) => (
                        <label key={option}>
                            <input
                                type="checkbox"
                                name={name}
                                value={option}
                                defaultChecked={(value as string[] | undefined)?.includes(option)}
                            />
                            {option}
                        </label>
                    ))}
                </div>
            );
    }
};

export const PartDialog: React.FC<Props> = ({ partType, parts, part, isDuplicate, onClose }) => {
    const editedId = isDuplicate ? undefined : part?.id;
    const typeLabel = PART_TYPE_LABELS[partType];

    const handleSave = async (formData: FormData) => {
        const result = parsePartForm(partType, formData);
        if ("message" in result) return result.message;

        const { input } = result;
        const response = editedId
            ? await sendAsUser("updatePart", { params: { partId: editedId }, body: input })
            : await sendAsUser("createPart", { params: {}, body: input });
        await showParts(partType, response);
    };

    const handleDelete = async (partId: string) => {
        const input = { params: { partType, partId }, body: undefined };
        await showParts(partType, await sendAsUser("deletePart", input));
    };

    return (
        <EditDialog
            title={`${editedId ? "Edit" : "Add"} ${typeLabel}`}
            onSave={handleSave}
            onDelete={editedId ? () => handleDelete(editedId) : undefined}
            deleteQuestion={`Delete ${part?.name}?`}
            onClose={onClose}
        >
            {Object.entries<PartField>(PART_FIELDS[partType]).map(([name, field]) => {
                const id = `part-${name}`;
                const isGroup = field.kind === "choices" || field.kind === "slots";
                const isWide = isGroup || field.kind === "longText" || name === "name";
                const input = (
                    <FieldInput
                        id={id}
                        name={name}
                        field={field}
                        value={(part as unknown as Record<string, unknown> | undefined)?.[name]}
                        parts={parts}
                    />
                );
                const className = `edit-field${isWide ? " wide" : ""}`;
                return isGroup ? (
                    <fieldset key={name} className={className}>
                        <legend>{field.label}</legend>
                        {input}
                    </fieldset>
                ) : (
                    <div key={name} className={className}>
                        <label htmlFor={id}>
                            {field.label}
                            {field.optional && <span className="edit-optional"> optional</span>}
                        </label>
                        {input}
                    </div>
                );
            })}
        </EditDialog>
    );
};
