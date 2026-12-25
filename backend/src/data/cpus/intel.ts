import type { IntelSocket } from "@pc-parts/shared";
import { core2 } from "./intel/core2";
import { pentium4 } from "./intel/pentium4";
import { pentium } from "./intel/pentium";
import { pentiumIi } from "./intel/pentiumIi";
import { pentiumIii } from "./intel/pentiumIii";
import { coreI1stGen } from "./intel/coreI1stGen";
import { coreI2ndGen } from "./intel/coreI2ndGen";
import { coreI3rdGen } from "./intel/coreI3rdGen";
import { coreI4thGen } from "./intel/coreI4thGen";
import { coreI5thGen } from "./intel/coreI5thGen";
import { coreI6thGen } from "./intel/coreI6thGen";
import { coreI7thGen } from "./intel/coreI7thGen";
import { coreI8thGen } from "./intel/coreI8thGen";
import { coreI9thGen } from "./intel/coreI9thGen";
import { coreI10thGen } from "./intel/coreI10thGen";
import { coreI11thGen } from "./intel/coreI11thGen";
import { coreI12thGen } from "./intel/coreI12thGen";
import { coreI13thGen } from "./intel/coreI13thGen";
import { coreI14thGen } from "./intel/coreI14thGen";

export type IntelCpu = {
    name: string;
    socket: IntelSocket;
    codeName: string;
    // More specific name when grouped under a broader codename, e.g. "Conroe XE" under "Conroe"
    codeNameVariant?: string;
    sSpec?: string;
    stepping?: string;
    partNumbers?: string[];
    note?: string;
};

export const intelCpus: IntelCpu[] = [
    ...core2,
    ...coreI1stGen,
    ...coreI2ndGen,
    ...coreI3rdGen,
    ...coreI4thGen,
    ...coreI5thGen,
    ...coreI6thGen,
    ...coreI7thGen,
    ...coreI8thGen,
    ...coreI9thGen,
    ...coreI10thGen,
    ...coreI11thGen,
    ...coreI12thGen,
    ...coreI13thGen,
    ...coreI14thGen,
    ...pentium4,
    ...pentiumIi,
    ...pentium,
    ...pentiumIii,
];
