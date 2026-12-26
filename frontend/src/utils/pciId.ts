import type { PciId } from "../types";

function toHex(value: number): string {
    return value.toString(16).padStart(4, "0");
}

/** Formats as four 16-bit hex values, e.g. "1002 9501 1787 2244" */
export function formatPciId(pciId: PciId): string {
    return [pciId.vendorId, pciId.deviceId, pciId.subsystemVendorId, pciId.subsystemId]
        .map(toHex)
        .join(" ");
}

/** The opposite of formatPciId(), or null when it isn't four hex values */
export function parsePciId(text: string): PciId | null {
    const match = text.match(
        /^([0-9a-f]{4})[\s:]+([0-9a-f]{4})[\s:]+([0-9a-f]{4})[\s:]+([0-9a-f]{4})$/i,
    );
    if (!match) return null;
    const [vendorId, deviceId, subsystemVendorId, subsystemId] = match
        .slice(1)
        .map((value) => parseInt(value, 16));
    return { vendorId, deviceId, subsystemVendorId, subsystemId };
}
