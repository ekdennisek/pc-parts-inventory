import React, { useEffect, useRef, useState } from "react";
import { ApiError } from "../api/request";
import "./EditDialog.css";

type Props = {
    title: string;
    children: React.ReactNode;
    /** Returns a message when something in the form is wrong. Throws when it couldn't be saved */
    onSave: (formData: FormData) => Promise<string | undefined>;
    /** Left out when adding something new */
    onDelete?: () => Promise<void>;
    deleteQuestion?: string;
    onClose: () => void;
};

const describeError = (error: unknown): string => {
    const code = error instanceof ApiError ? error.code : undefined;
    if (code === "UNAUTHORIZED") {
        return "You have been logged out. Log in again in another tab, then come back and save.";
    }
    if (code === "NOT_FOUND") return "It has already been deleted. Reload the page.";
    // The message says which build it is used in
    if (code === "IN_USE" && error instanceof ApiError) return `${error.message}.`;
    return "Could not save. Try again.";
};

/** A form for adding or editing something. The fields are the children */
export const EditDialog: React.FC<Props> = ({
    title,
    children,
    onSave,
    onDelete,
    deleteQuestion,
    onClose,
}) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const [isSending, setIsSending] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    useEffect(() => {
        const dialog = dialogRef.current;
        dialog?.showModal();
        // The page behind should stay in place
        document.body.style.overflow = "hidden";
        return () => {
            dialog?.close();
            document.body.style.overflow = "unset";
        };
    }, []);

    /** Closes the dialog, unless the action gives an error message or fails */
    const run = async (action: () => Promise<string | undefined | void>) => {
        if (isSending) return;
        setIsSending(true);
        setErrorMessage(null);
        try {
            const message = await action();
            if (!message) return onClose();
            setErrorMessage(message);
        } catch (error) {
            console.error(error);
            setErrorMessage(describeError(error));
        }
        setIsSending(false);
    };

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        void run(() => onSave(formData));
    };

    const handleDelete = () => {
        if (onDelete && window.confirm(deleteQuestion)) void run(onDelete);
    };

    return (
        <dialog
            ref={dialogRef}
            className="edit-dialog"
            aria-labelledby="edit-dialog-title"
            onCancel={(event) => {
                event.preventDefault();
                if (!isSending) onClose();
            }}
        >
            <form onSubmit={handleSubmit}>
                <h2 id="edit-dialog-title">{title}</h2>
                <div className="edit-dialog-fields">{children}</div>
                <div className="edit-dialog-footer">
                    <p className="edit-dialog-error" role="alert">
                        {errorMessage}
                    </p>
                    <div className="edit-dialog-buttons">
                        {onDelete && (
                            <button
                                type="button"
                                className="button-secondary edit-dialog-delete"
                                disabled={isSending}
                                onClick={handleDelete}
                            >
                                Delete
                            </button>
                        )}
                        <button
                            type="button"
                            className="button-secondary"
                            disabled={isSending}
                            onClick={onClose}
                        >
                            Cancel
                        </button>
                        <button type="submit" className="button-primary" disabled={isSending}>
                            {isSending ? "Saving…" : "Save"}
                        </button>
                    </div>
                </div>
            </form>
        </dialog>
    );
};
