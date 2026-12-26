import { use, useCallback, useSyncExternalStore } from "react";
import type { ApiParams, ApiResponse, PublicQueryName } from "@pc-parts/shared";
import { callApi, subscribeToApi } from "../api/client";

/** The response of an endpoint. Unlike use(callApi()), it follows changes made on this page */
export function useApi<Name extends PublicQueryName>(
    name: Name,
    params: ApiParams<Name>,
): ApiResponse<Name> {
    const getSnapshot = useCallback(() => callApi(name, params), [name, params]);
    return use(useSyncExternalStore(subscribeToApi, getSnapshot));
}
