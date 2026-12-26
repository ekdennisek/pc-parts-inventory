import type { SavedBuild } from "@pc-parts/shared";

export const builds: SavedBuild[] = [
    {
        id: "build-1773939455715",
        name: "År 2006",
        year: 2006,
        caseId: "9457efd2-b777-4579-bed2-03e919fa3f2f", // Lian Li PC-7B Plus II
        motherboardId: "0ca4e03a-6dac-45e4-815d-a35bc0d97876", // ASUS M2N
        cpuIds: [
            "d0d412cc-9714-44ad-a9a8-a0179a5220ea", // AMD Athlon 64 X2 4400+
        ],
        ramIds: [
            "de76990e-632b-4507-92ce-57d60b4f845c", // Corsair Value Select VS1GB667D2
            "e30b6276-254b-4d37-a44f-dc60552e2cf3", // Corsair Value Select VS1GB667D2
        ],
        powerSupplyId: "0de0c221-502a-4a76-ab07-27455b01f7df", // LITEON PS-5281-02 VB
        graphicsCardIds: [
            "a41f44a8-e457-4b88-8cc9-850532d8216c", // Powercolor ATI Radeon HD 3870 PCS 512MB
        ],
        storageIds: [
            "3e74b677-4d2d-4b69-bb0e-1ac7ebcb3df4", // Kingston UV400 240 GB
        ],
        peripheralIds: [
            "0d7fe237-a1eb-45ae-9bd4-bfb430924fb5", // TSST SH-224DB
        ],
    },
    {
        id: "build-1778776230325",
        name: "År 2004",
        year: 2004,
        caseId: "17b99671-0892-4c62-99a0-ec2ee632cfb8", // Eagle Tech BAX-4638
        motherboardId: "7c650b06-8773-409e-a06d-7b5300838ce8", // ASUS A7N8X-X
        cpuIds: [
            "39b84cdc-f152-4755-ae9e-efd3cc29e580", // AMD Athlon XP 2500+
        ],
        ramIds: [
            "7d60362d-753f-42f1-956c-0c4fe276b8b7", // Corsair Value Select 512MB DDR
            "ce675aac-d45c-4e77-afd5-c0a9f56fc5c3", // Corsair Value Select 512MB DDR
            "18441bae-d342-4095-a6c0-983737e0861e", // Corsair Value Select 512MB DDR
        ],
        powerSupplyId: "b2ace0bc-f4d3-47f6-a76d-bf004e0887db", // Seasonic Super Tornado
        graphicsCardIds: [
            "09cdc44d-5508-4c2a-8436-37c3292d4c2a", // Sapphire ATI Radeon 9250 128MB
        ],
        storageIds: [
            "9c490bd7-5c41-49e6-87e1-a589f4a950e0", // Seagate 9CZ012-505
        ],
        // TODO DVD writer + floppy disk drive + fan controller
    },
    {
        id: "build-1792611298032",
        name: "År 1998",
        year: 1998,
        caseId: "0b799775-3a78-46b4-9d12-a37c60ae8ae6", // Lintec
        motherboardId: "39718ea4-760a-419c-8947-4931c110743f", // ABit AB-BX6
        cpuIds: [
            "363f3363-0ef8-4655-b195-4445567ad1bb", // Intel Pentium II 350
        ],
        ramIds: [
            "43f7a977-2489-43b5-a2c7-4d8f04e298ea", // Micron MT16LSDT1664AG-10CB2
            "9b1d59dc-fe3c-4fa1-8d2c-c50b381f7029", // Samsung KMM366S823CTS-GLQ
        ],
        powerSupplyId: "76788973-8493-40d2-bc0e-bff6b1d9c1b7", // EVGA 500B
        graphicsCardIds: [
            "93d1670b-a7b7-4794-889f-010b3cdd0a32", // Gainward 9804-12A
        ],
        storageIds: [
            "12d03d8f-16d3-4550-b30c-6a3511885bb1", // Western Digital Caviar 12100
        ],
        // TODO CD writer + floppy disk drive
    },
];

const getPartIds = (build: SavedBuild): string[] => [
    build.caseId,
    build.motherboardId,
    build.powerSupplyId,
    ...build.cpuIds,
    ...build.ramIds,
    ...(build.graphicsCardIds ?? []),
    ...(build.storageIds ?? []),
    ...(build.peripheralIds ?? []),
];

export const usedPartIds: string[] = [...new Set(builds.flatMap(getPartIds))];

export const getBuildsWithPart = (partId: string): SavedBuild[] =>
    builds.filter((build) => getPartIds(build).includes(partId));
