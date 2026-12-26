import type { ApiErrorCode } from "@pc-parts/shared";

/** Thrown to answer a request with an error */
export class ApiFailure extends Error {
    readonly status: number;
    readonly code: ApiErrorCode;

    constructor(status: number, code: ApiErrorCode, message: string) {
        super(message);
        this.name = "ApiFailure";
        this.status = status;
        this.code = code;
    }
}
