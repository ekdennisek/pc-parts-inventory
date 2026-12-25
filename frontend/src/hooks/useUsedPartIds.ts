import { use, useMemo } from "react";
import { callApi } from "../api/client";

/** The ids of all parts used in any of the saved builds */
export function useUsedPartIds(): Set<string> {
    const { usedPartIds } = use(callApi("getBuilds", {}));
    return useMemo(() => new Set(usedPartIds), [usedPartIds]);
}
