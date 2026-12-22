import type { Case } from "../types";

export const cases: Case[] = [
    {
        id: "case-1",
        name: "Hyrican CyberGamer 4890",
        brand: "Hyrican",
        description:
            "mATX case, probably from 2015 (see https://web.archive.org/web/20150917052923/http://www.hyrican.de/index.php/produkte/gaming/cyber-gamer/)",
        supportedFormFactors: ["Micro ATX", "Mini ITX"],
        external525Drives: 2,
        external35Drives: 1,
        glassPanel: false,
        releaseYear: 2015,
        condition: "working",
    },
    {
        id: "case-2",
        name: "Hansan Systems Power III (Audi)",
        brand: "Hansan Systems",
        description:
            "ATX case, https://web.archive.org/web/20010124100100/http://www.hansansystems.com/PowerIII.htm",
        supportedFormFactors: ["ATX"], // TODO micro atx, mini itx?
        external525Drives: 3,
        external35Drives: 2,
        glassPanel: false,
        releaseYear: 2001,
        condition: "working",
    },
    {
        id: "case-3",
        name: "Lian Li PC-7B Plus II",
        brand: "Lian Li",
        description: "ATX case with aluminum body",
        supportedFormFactors: ["ATX", "Micro ATX", "Mini ITX"],
        external525Drives: 4,
        external35Drives: 2,
        glassPanel: false,
        releaseYear: 2006,
        condition: "working",
    },
    {
        id: "case-4",
        name: "Eagle Tech BAX-4638",
        brand: "Eagle Tech",
        description: "ATX case with alumin body",
        supportedFormFactors: ["ATX", "Micro ATX", "Mini ITX"],
        external525Drives: 4,
        external35Drives: 2,
        glassPanel: false,
        releaseYear: 2004,
        condition: "working",
    },
    {
        id: "case-5",
        name: "Lintec",
        brand: "Lintec",
        description:
            "ATX case. Unknown model, pictured here https://web.archive.org/web/20000307044415/http://www.lintec.de/prod/pd_r.html",
        supportedFormFactors: ["ATX"], // TODO micro atx, mini itx?
        external35Drives: 3,
        external525Drives: 3,
        glassPanel: false,
        releaseYear: 1998, // Production year
        condition: "working",
    },
    {
        id: "case-6",
        name: "Thermaltake Tsunami VA3000BWA",
        brand: "Thermaltake",
        description: "ATX case with side panel",
        supportedFormFactors: ["ATX", "Micro ATX"],
        external525Drives: 4,
        external35Drives: 2,
        glassPanel: true,
        releaseYear: 2004,
        condition: "working",
    },
    {
        id: "case-7",
        name: "Mission SG GGX 1.2",
        brand: "Mission SG",
        description:
            'ATX mid-tower case with sound-dampening ABS front panel, 120 mm rear fan included, GPU up to 345 mm, cooler up to 160 mm, 2x2.5" + 2x3.5" internal drive bays (see https://www.komplettforetag.se/product/1318228/datorutrustning/datorkomponenter/chassibarebone/midi-tower/mission-sg-ggx-12-chassi)',
        supportedFormFactors: ["ATX", "Micro ATX", "Mini ITX"],
        external525Drives: 0,
        external35Drives: 0,
        glassPanel: false,
        releaseYear: 2025,
        condition: "working",
    },
];
