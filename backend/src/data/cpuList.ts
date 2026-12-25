import type { CpuGroup } from "@pc-parts/shared";
import { getFirstRelease } from "./codenames";
import { amdCpus } from "./cpus/amd";
import { intelCpus } from "./cpus/intel";
import { getProductLines } from "./productLines";

type GroupedCpus = Omit<CpuGroup, "productLines">;

function groupAmdByCodename(entries: typeof amdCpus): GroupedCpus[] {
    const groups: GroupedCpus[] = [];
    const seen = new Map<string, GroupedCpus>();

    for (const entry of entries) {
        const key = `${entry.socket}|${entry.codeName}`;
        let group = seen.get(key);
        if (!group) {
            group = {
                brand: "AMD",
                socket: entry.socket,
                codename: entry.codeName,
                firstRelease: getFirstRelease(entry.socket, entry.codeName),
                cpus: [],
            };
            seen.set(key, group);
            groups.push(group);
        }
        group.cpus.push({
            name: entry.name,
            partNumber: entry.partNumber,
            stepping: entry.stepping,
            note: entry.note,
        });
    }

    return groups;
}

function groupIntelByCodename(entries: typeof intelCpus): GroupedCpus[] {
    const groups: GroupedCpus[] = [];
    const seen = new Map<string, GroupedCpus>();

    for (const entry of entries) {
        const key = `${entry.socket}|${entry.codeName}`;
        let group = seen.get(key);
        if (!group) {
            group = {
                brand: "Intel",
                socket: entry.socket,
                codename: entry.codeName,
                firstRelease: getFirstRelease(entry.socket, entry.codeName),
                cpus: [],
            };
            seen.set(key, group);
            groups.push(group);
        }
        group.cpus.push({
            name: entry.name,
            sSpec: entry.sSpec,
            partNumbers: entry.partNumbers,
            codeNameVariant: entry.codeNameVariant,
            stepping: entry.stepping,
            note: entry.note,
        });
    }

    return groups;
}

const amdGroups = groupAmdByCodename(amdCpus);
const intelGroups = groupIntelByCodename(intelCpus);

export const cpuList: CpuGroup[] = [...amdGroups, ...intelGroups].map((group) => ({
    ...group,
    productLines: getProductLines(group.cpus.map((entry) => entry.name)),
}));
