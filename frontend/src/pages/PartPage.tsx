import React, { useCallback, useMemo, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { SearchBar } from "../components/SearchBar";
import { FilterDropdown } from "../components/FilterDropdown";
import { FilterBar } from "../components/FilterBar";
import { ScrollToTop } from "../components/ScrollToTop";
import { DetailedPartCard } from "../components/DetailedPartCard";
import { callApi } from "../api/client";
import { useSession } from "../auth/sessionStore";
import { PartDialog } from "../components/PartDialog";
import { useApi } from "../hooks/useApi";
import { useUsedPartIds } from "../hooks/useUsedPartIds";
import type {
    PartType,
    AnyPart,
    CPU,
    Motherboard,
    GraphicsCard,
    Case,
    Storage,
    RAM,
    Peripheral,
    MotherboardFormFactor,
    StorageFormFactor,
    MemoryType,
} from "../types";
import {
    PART_TYPE_LABELS,
    PART_TYPES,
    partTypeSchema,
    gpuInterfaces,
    getSocketColor,
    motherboardFormFactors,
    storageFormFactors,
    storageInterfaces,
    memoryTypes,
    peripheralFormFactors,
    peripheralInterfaces,
} from "../types";
import type { FilterOption } from "../components/FilterDropdown";
import { getArrayParam, setParam } from "../hooks/useFilterParams";
import "./PartPage.css";
import { ComponentDetailModal } from "../components/ComponentDetailModal";
import { RamSummary } from "../components/RamSummary";
import {
    MotherboardSummary,
    type MotherboardSummarySelection,
} from "../components/MotherboardSummary";
import { Wishlist } from "../components/Wishlist";
import { getRamSpecKey, getRamSpecLabel } from "../utils/ramSpec";
import {
    amdGpuSeries,
    amdSockets,
    atiGpuSeries,
    intelSockets,
    matroxGpuSeries,
    nvidiaGpuSeries,
    type CpuSocket,
} from "@pc-parts/shared";
import { getSocketSortOrder } from "../utils/socketSortOrder";

type SortOption = "standard" | "releaseYear" | "name";

const conditionFilterOptions: FilterOption[] = [
    { value: "Working", label: "Working", colorClass: "working" },
    { value: "Defective", label: "Defective", colorClass: "defective" },
    { value: "Unknown", label: "Unknown", colorClass: "unknown" },
];

const boxFilterOptions: FilterOption[] = [
    { value: "Yes", label: "With box", colorClass: "box" },
    { value: "No", label: "Without box", colorClass: "no-box" },
    { value: "Unknown", label: "Unknown", colorClass: "unknown" },
];

const ioShieldFilterOptions: FilterOption[] = [
    { value: "Yes", label: "With I/O shield", colorClass: "box" },
    { value: "No", label: "Without I/O shield", colorClass: "no-box" },
];

// Every GPU series in master data order, colored by vendor. ATI shares AMD's color as Radeon
const gpuSeriesFilterOptions: FilterOption[] = [
    ...[...nvidiaGpuSeries.keys()].map((s) => ({
        value: s,
        label: s,
        colorClass: "nvidia" as const,
    })),
    ...[...atiGpuSeries.keys(), ...amdGpuSeries.keys()].map((s) => ({
        value: s,
        label: s,
        colorClass: "amd" as const,
    })),
    ...[...matroxGpuSeries.keys()].map((s) => ({
        value: s,
        label: s,
        colorClass: "default" as const,
    })),
];

// Same order as the series filter: NVIDIA, then ATI followed by AMD, then Matrox
const gpuSeriesOrder = new Map(
    gpuSeriesFilterOptions.map((option, index) => [option.value, index]),
);

/** Series in lineage order, cards without a series last */
function compareGpuSeries(a: GraphicsCard, b: GraphicsCard): number {
    const orderA = (a.series && gpuSeriesOrder.get(a.series)) ?? gpuSeriesOrder.size;
    const orderB = (b.series && gpuSeriesOrder.get(b.series)) ?? gpuSeriesOrder.size;
    return orderA - orderB;
}

/** Oldest first, parts without a release year last */
function compareReleaseYear(a: AnyPart, b: AnyPart): number {
    if (a.releaseYear === b.releaseYear) return 0;
    if (a.releaseYear === undefined) return 1;
    if (b.releaseYear === undefined) return -1;
    return a.releaseYear - b.releaseYear;
}

/** Open/closed state for a filter bar panel, remembered across visits */
function useRememberedToggle(storageKey: string): [boolean, () => void] {
    const [isOpen, setIsOpen] = useState(() => {
        try {
            return localStorage.getItem(storageKey) === "true";
        } catch {
            return false;
        }
    });

    const toggle = useCallback(() => {
        setIsOpen((prev) => {
            const next = !prev;
            try {
                localStorage.setItem(storageKey, String(next));
            } catch {
                // Storage unavailable; the panel just won't remember its state
            }
            return next;
        });
    }, [storageKey]);

    return [isOpen, toggle];
}

export const PartPage: React.FC = () => {
    const { partType } = useParams();
    const { data: validPartType } = partTypeSchema.safeParse(partType);

    if (!validPartType) {
        return (
            <div className="part-page">
                <div className="error-message">
                    <h1>Page Not Found</h1>
                    <p>The requested part type does not exist.</p>
                </div>
            </div>
        );
    }

    return <PartList partType={validPartType} />;
};

const PartList: React.FC<{ partType: PartType }> = ({ partType }) => {
    // Both requests are started before waiting for either
    void callApi("getBuilds", {});
    const params = useMemo(() => ({ partType }), [partType]);
    const { parts, wishlist: wishes } = useApi("getPartsByType", params);
    const usedPartIds = useUsedPartIds();

    const [searchParams, setSearchParams] = useSearchParams();
    const [detailModal, setDetailModal] = useState<{ part: AnyPart; partType: PartType } | null>(
        null,
    );
    const session = useSession();
    const [isAdding, setIsAdding] = useState(false);
    const [isRamSummaryOpen, toggleRamSummary] = useRememberedToggle("ramSummaryOpen");
    const [isMotherboardSummaryOpen, toggleMotherboardSummary] =
        useRememberedToggle("motherboardSummaryOpen");
    const [isWishlistOpen, toggleWishlist] = useRememberedToggle("wishlistOpen");

    const searchTerm = searchParams.get("search") ?? "";
    const sortOption = (searchParams.get("sort") ?? "standard") as SortOption;
    const selectedFilters = getArrayParam(searchParams, "filter");
    const selectedFormFactors = getArrayParam(searchParams, "formFactor");
    const selectedChipsets = getArrayParam(searchParams, "chipset");
    const selectedSeries = getArrayParam(searchParams, "series");
    const selectedConditions = getArrayParam(searchParams, "condition");
    const selectedBoxes = getArrayParam(searchParams, "box");
    const selectedIoShields = getArrayParam(searchParams, "ioShield");
    const selectedMemoryType = searchParams.get("memoryType") as MemoryType;
    const yearFrom = searchParams.get("yearFrom");
    const yearTo = searchParams.get("yearTo");
    const selectedRamSpec = partType === "ram" ? searchParams.get("spec") : null;

    // A motherboard summary row is selected when the socket and box filters each hold just its value
    const motherboardSummarySelection: MotherboardSummarySelection | null =
        partType === "motherboard" &&
        selectedFilters.length === 1 &&
        selectedBoxes.length === 1 &&
        (selectedBoxes[0] === "Yes" || selectedBoxes[0] === "No")
            ? { socket: selectedFilters[0] as CpuSocket, box: selectedBoxes[0] === "Yes" }
            : null;

    const setSearchTerm = useCallback(
        (value: string) =>
            setSearchParams((prev) => setParam(prev, "search", value), {
                replace: true,
            }),
        [setSearchParams],
    );

    const setSortOption = useCallback(
        (value: SortOption) =>
            setSearchParams((prev) => setParam(prev, "sort", value === "standard" ? null : value), {
                replace: true,
            }),
        [setSearchParams],
    );

    const setSelectedFilters = useCallback(
        (values: string[]) =>
            setSearchParams((prev) => setParam(prev, "filter", values.length > 0 ? values : null), {
                replace: true,
            }),
        [setSearchParams],
    );

    const setSelectedFormFactors = useCallback(
        (values: string[]) =>
            setSearchParams(
                (prev) => setParam(prev, "formFactor", values.length > 0 ? values : null),
                { replace: true },
            ),
        [setSearchParams],
    );

    const setSelectedChipsets = useCallback(
        (values: string[]) =>
            setSearchParams(
                (prev) => setParam(prev, "chipset", values.length > 0 ? values : null),
                { replace: true },
            ),
        [setSearchParams],
    );

    const setSelectedSeries = useCallback(
        (values: string[]) =>
            setSearchParams((prev) => setParam(prev, "series", values.length > 0 ? values : null), {
                replace: true,
            }),
        [setSearchParams],
    );

    const setSelectedConditions = useCallback(
        (values: string[]) =>
            setSearchParams(
                (prev) => setParam(prev, "condition", values.length > 0 ? values : null),
                { replace: true },
            ),
        [setSearchParams],
    );

    const setSelectedBoxes = useCallback(
        (values: string[]) =>
            setSearchParams((prev) => setParam(prev, "box", values.length > 0 ? values : null), {
                replace: true,
            }),
        [setSearchParams],
    );

    // Set both filters in one update, since separate updates in the same event overwrite each other
    const setMotherboardSummarySelection = useCallback(
        (selection: MotherboardSummarySelection | null) =>
            setSearchParams(
                (prev) =>
                    setParam(
                        setParam(prev, "filter", selection ? [selection.socket] : null),
                        "box",
                        selection ? [selection.box ? "Yes" : "No"] : null,
                    ),
                { replace: true },
            ),
        [setSearchParams],
    );

    const setSelectedIoShields = useCallback(
        (values: string[]) =>
            setSearchParams(
                (prev) => setParam(prev, "ioShield", values.length > 0 ? values : null),
                { replace: true },
            ),
        [setSearchParams],
    );

    const setYearFrom = useCallback(
        (value: string | null) =>
            setSearchParams((prev) => setParam(prev, "yearFrom", value), {
                replace: true,
            }),
        [setSearchParams],
    );

    const setSelectedMemoryType = useCallback(
        (value: string | null) =>
            setSearchParams((prev) => setParam(prev, "memoryType", value), {
                replace: true,
            }),
        [setSearchParams],
    );

    const setSelectedRamSpec = useCallback(
        (value: string | null) =>
            setSearchParams((prev) => setParam(prev, "spec", value), {
                replace: true,
            }),
        [setSearchParams],
    );

    const setYearTo = useCallback(
        (value: string | null) =>
            setSearchParams((prev) => setParam(prev, "yearTo", value), {
                replace: true,
            }),
        [setSearchParams],
    );

    // Compute year options from parts data
    const yearOptions = useMemo(() => {
        const years = parts.filter((p) => p.releaseYear !== undefined).map((p) => p.releaseYear!);
        const unique = [...new Set(years)].sort((a, b) => a - b);
        return unique.map((y) => ({ value: String(y), label: String(y) }));
    }, [parts]);

    // Build filter options based on part type
    const socketInterfaceOptions: FilterOption[] = useMemo(() => {
        if (partType === "cpu" || partType === "motherboard") {
            return [...intelSockets.keys(), ...amdSockets.keys()].map((s) => {
                const color = getSocketColor(s as CpuSocket);
                return {
                    value: s,
                    label: s,
                    colorClass: color === "unknown" ? "default" : color,
                } as FilterOption;
            });
        } else if (partType === "graphicsCard") {
            return [...gpuInterfaces].map((i) => ({ value: i, label: i }));
        } else if (partType === "storage") {
            return [...storageInterfaces].map((i) => ({ value: i, label: i }));
        } else if (partType === "peripheral") {
            return [...peripheralInterfaces].map((i) => ({ value: i, label: i }));
        } else if (partType === "ram") {
            return [...memoryTypes].map((t) => ({ value: t, label: t }));
        }
        return [];
    }, [partType]);

    const chipsetOptions: FilterOption[] = useMemo(() => {
        if (partType === "motherboard") {
            const chipsets = new Set((parts as Motherboard[]).map((p) => p.chipset));
            return [...chipsets]
                .sort((a, b) => a.localeCompare(b))
                .map((c) => ({ value: c, label: c }));
        }
        return [];
    }, [partType, parts]);

    // Only the series that have a card, so the list stays short
    const seriesOptions: FilterOption[] = useMemo(() => {
        if (partType === "graphicsCard") {
            const series = new Set<string | undefined>(
                (parts as GraphicsCard[]).map((p) => p.series),
            );
            return gpuSeriesFilterOptions.filter((option) => series.has(option.value));
        }
        return [];
    }, [partType, parts]);

    const memoryTypeOptions: FilterOption[] = useMemo(() => {
        if (partType === "motherboard") {
            return [...memoryTypes].map((t) => ({ value: t, label: t }));
        }
        return [];
    }, [partType]);

    const formFactorOptions: FilterOption[] = useMemo(() => {
        if (partType === "motherboard" || partType === "case") {
            return [...motherboardFormFactors].map((f) => ({ value: f, label: f }));
        } else if (partType === "storage") {
            return [...storageFormFactors].map((f) => ({ value: f, label: f }));
        } else if (partType === "peripheral") {
            return [...peripheralFormFactors].map((f) => ({ value: f, label: f }));
        }
        return [];
    }, [partType]);

    // Filter parts
    const filteredParts = useMemo(() => {
        let filtered = [...parts];

        if (searchTerm.trim()) {
            const searchLower = searchTerm.toLowerCase();
            filtered = filtered.filter(
                (part) =>
                    part.name.toLowerCase().includes(searchLower) ||
                    part.brand?.toLowerCase().includes(searchLower) ||
                    part.description?.toLowerCase().includes(searchLower) ||
                    ("partNumber" in part && part.partNumber?.toLowerCase().includes(searchLower)),
            );
        }

        if (partType === "motherboard" && selectedFormFactors.length > 0) {
            filtered = filtered.filter((part) => {
                const p = part as Motherboard;
                return selectedFormFactors.includes(p.formFactor);
            });
        }

        if (partType === "case" && selectedFormFactors.length > 0) {
            filtered = filtered.filter((part) => {
                const p = part as Case;
                return selectedFormFactors.some((formFactor) =>
                    p.supportedFormFactors.includes(formFactor as MotherboardFormFactor),
                );
            });
        }

        if (partType === "storage" && selectedFormFactors.length > 0) {
            filtered = filtered.filter((part) => {
                const p = part as Storage;
                return selectedFormFactors.includes(p.formFactor as StorageFormFactor);
            });
        }

        if (partType === "peripheral" && selectedFormFactors.length > 0) {
            filtered = filtered.filter((part) => {
                const p = part as Peripheral;
                return selectedFormFactors.includes(p.formFactor);
            });
        }

        if (selectedFilters.length > 0) {
            if (partType === "cpu" || partType === "motherboard") {
                filtered = filtered.filter((part) => {
                    const p = part as CPU | Motherboard;
                    return selectedFilters.includes(p.socket);
                });
            } else if (partType === "graphicsCard") {
                filtered = filtered.filter((part) => {
                    const p = part as GraphicsCard;
                    return selectedFilters.includes(p.interface);
                });
            } else if (partType === "storage") {
                filtered = filtered.filter((part) => {
                    const p = part as Storage;
                    return selectedFilters.includes(p.interface);
                });
            } else if (partType === "peripheral") {
                filtered = filtered.filter((part) => {
                    const p = part as Peripheral;
                    return selectedFilters.includes(p.interface);
                });
            } else if (partType === "ram") {
                filtered = filtered.filter((part) => {
                    const p = part as RAM;
                    return selectedFilters.includes(p.type);
                });
            }
        }

        if (partType === "motherboard" && selectedChipsets.length > 0) {
            filtered = filtered.filter((part) => {
                const p = part as Motherboard;
                return selectedChipsets.includes(p.chipset);
            });
        }

        if (partType === "graphicsCard" && selectedSeries.length > 0) {
            filtered = filtered.filter((part) => {
                const p = part as GraphicsCard;
                return p.series !== undefined && selectedSeries.includes(p.series);
            });
        }

        if (partType === "motherboard" && selectedMemoryType) {
            filtered = filtered.filter((part) => {
                const p = part as Motherboard;
                return p.memoryTypes.includes(selectedMemoryType);
            });
        }

        if (selectedConditions.length > 0) {
            filtered = filtered.filter((part) => {
                return selectedConditions.some((condition) => {
                    if (condition === "Working") return part.condition === "working";
                    if (condition === "Defective") return part.condition === "defective";
                    if (condition === "Unknown") return part.condition === undefined;
                    return false;
                });
            });
        }

        if (selectedBoxes.length > 0) {
            filtered = filtered.filter((part) => {
                return selectedBoxes.some((box) => {
                    if (box === "Yes") return part.box === true;
                    if (box === "No") return part.box === false;
                    if (box === "Unknown") return part.box === undefined;
                    return false;
                });
            });
        }

        if (partType === "motherboard" && selectedIoShields.length > 0) {
            filtered = filtered.filter((part) => {
                const p = part as Motherboard;
                return selectedIoShields.includes(p.ioShield ? "Yes" : "No");
            });
        }

        const isYearFilterActive = yearFrom !== null || yearTo !== null;
        if (isYearFilterActive) {
            filtered = filtered.filter((part) => {
                if (part.releaseYear === undefined) return false;
                if (yearFrom !== null && part.releaseYear < parseInt(yearFrom)) return false;
                if (yearTo !== null && part.releaseYear > parseInt(yearTo)) return false;
                return true;
            });
        }

        return filtered;
    }, [
        parts,
        searchTerm,
        selectedFilters,
        selectedFormFactors,
        selectedChipsets,
        selectedSeries,
        selectedMemoryType,
        selectedConditions,
        selectedBoxes,
        selectedIoShields,
        partType,
        yearFrom,
        yearTo,
    ]);

    // The RAM summary reflects all other filters, so its own spec selection is applied last
    const displayedParts = useMemo(() => {
        if (!selectedRamSpec) return filteredParts;
        return filteredParts.filter((part) => getRamSpecKey(part as RAM) === selectedRamSpec);
    }, [filteredParts, selectedRamSpec]);

    // Sort parts
    const sortedParts = useMemo(() => {
        if (sortOption === "name") {
            return [...displayedParts].sort((a, b) => a.name.localeCompare(b.name));
        }
        if (sortOption === "releaseYear") {
            return [...displayedParts].sort(
                (a, b) => compareReleaseYear(a, b) || a.name.localeCompare(b.name),
            );
        }
        if (partType === "graphicsCard") {
            return [...displayedParts].sort(
                (a, b) =>
                    compareGpuSeries(a as GraphicsCard, b as GraphicsCard) ||
                    compareReleaseYear(a, b) ||
                    a.name.localeCompare(b.name),
            );
        }
        if (partType === "motherboard" || partType === "cpu") {
            // Motherboards have no CPU brand, so their shared sockets sort with Intel
            const socketOrder = (part: CPU | Motherboard) =>
                getSocketSortOrder(part.socket, partType === "cpu" ? part.brand : undefined);
            return [...displayedParts].sort(
                (a, b) =>
                    socketOrder(a as CPU | Motherboard) - socketOrder(b as CPU | Motherboard) ||
                    compareReleaseYear(a, b) ||
                    a.name.localeCompare(b.name),
            );
        }
        return displayedParts;
    }, [displayedParts, sortOption, partType]);

    const isYearFilterActive = yearFrom !== null || yearTo !== null;
    const hasActiveFilters =
        searchTerm ||
        selectedFilters.length > 0 ||
        selectedFormFactors.length > 0 ||
        selectedChipsets.length > 0 ||
        selectedSeries.length > 0 ||
        selectedMemoryType !== null ||
        selectedConditions.length > 0 ||
        selectedBoxes.length > 0 ||
        selectedIoShields.length > 0 ||
        isYearFilterActive ||
        selectedRamSpec !== null;

    const socketInterfaceLabel =
        partType === "graphicsCard" || partType === "storage" || partType === "peripheral"
            ? "Interface"
            : partType === "ram"
              ? "Memory Type"
              : "Socket";

    const partTypeLabel = PART_TYPES[partType];

    return (
        <div className="part-page">
            <div className="page-header">
                <h1>{partTypeLabel}</h1>
                <div className="page-stats">
                    <span className="total-parts">{parts.length} total parts</span>
                    {session && (
                        <button className="button-primary" onClick={() => setIsAdding(true)}>
                            Add {PART_TYPE_LABELS[partType]}
                        </button>
                    )}
                </div>
            </div>

            <div className="search-section">
                <div className="search-header">
                    <SearchBar
                        searchTerm={searchTerm}
                        onSearchChange={setSearchTerm}
                        placeholder={`Search ${partTypeLabel.toLowerCase()}...`}
                    />

                    {(partType === "motherboard" ||
                        partType === "cpu" ||
                        partType === "graphicsCard") && (
                        <div className="sort-dropdown">
                            <label htmlFor="sort-select">Sort by:</label>
                            <select
                                id="sort-select"
                                value={sortOption}
                                onChange={(e) => setSortOption(e.target.value as SortOption)}
                            >
                                <option value="standard">
                                    {partType === "graphicsCard" ? "Series" : "Socket"}
                                </option>
                                <option value="releaseYear">Release Year</option>
                                {partType === "graphicsCard" && <option value="name">Name</option>}
                            </select>
                        </div>
                    )}
                </div>

                <FilterBar>
                    {formFactorOptions.length > 0 && (
                        <FilterDropdown
                            label="Form Factor"
                            options={formFactorOptions}
                            mode="multi"
                            selectedValues={selectedFormFactors}
                            onChange={setSelectedFormFactors}
                        />
                    )}

                    {socketInterfaceOptions.length > 0 && (
                        <FilterDropdown
                            label={socketInterfaceLabel}
                            options={socketInterfaceOptions}
                            mode="multi"
                            selectedValues={selectedFilters}
                            onChange={setSelectedFilters}
                        />
                    )}

                    {chipsetOptions.length > 0 && (
                        <FilterDropdown
                            label="Chipset"
                            options={chipsetOptions}
                            mode="multi"
                            selectedValues={selectedChipsets}
                            onChange={setSelectedChipsets}
                        />
                    )}

                    {seriesOptions.length > 0 && (
                        <FilterDropdown
                            label="Series"
                            options={seriesOptions}
                            mode="multi"
                            selectedValues={selectedSeries}
                            onChange={setSelectedSeries}
                        />
                    )}

                    {memoryTypeOptions.length > 0 && (
                        <FilterDropdown
                            label="Memory Type"
                            options={memoryTypeOptions}
                            mode="single"
                            selectedValue={selectedMemoryType}
                            onChange={setSelectedMemoryType}
                        />
                    )}

                    <FilterDropdown
                        label="Condition"
                        options={conditionFilterOptions}
                        mode="multi"
                        selectedValues={selectedConditions}
                        onChange={setSelectedConditions}
                    />

                    <FilterDropdown
                        label="Original Box"
                        options={boxFilterOptions}
                        mode="multi"
                        selectedValues={selectedBoxes}
                        onChange={setSelectedBoxes}
                    />

                    {partType === "motherboard" && (
                        <FilterDropdown
                            label="I/O Shield"
                            options={ioShieldFilterOptions}
                            mode="multi"
                            selectedValues={selectedIoShields}
                            onChange={setSelectedIoShields}
                        />
                    )}

                    {yearOptions.length > 0 && (
                        <FilterDropdown
                            label="Year From"
                            options={yearOptions}
                            mode="single"
                            selectedValue={yearFrom}
                            onChange={setYearFrom}
                        />
                    )}

                    {yearOptions.length > 0 && (
                        <FilterDropdown
                            label="Year To"
                            options={yearOptions}
                            mode="single"
                            selectedValue={yearTo}
                            onChange={setYearTo}
                        />
                    )}

                    {partType === "ram" && (
                        <button
                            type="button"
                            className={`filter-bar-toggle ${selectedRamSpec ? "has-selection" : ""}`}
                            aria-expanded={isRamSummaryOpen}
                            onClick={toggleRamSummary}
                        >
                            <span>
                                Summary
                                {selectedRamSpec && `: ${getRamSpecLabel(selectedRamSpec)}`}
                            </span>
                            {selectedRamSpec && (
                                <span
                                    className="filter-dropdown-clear"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedRamSpec(null);
                                    }}
                                    role="button"
                                    aria-label="Clear spec filter"
                                >
                                    &times;
                                </span>
                            )}
                            <span
                                className={`filter-dropdown-chevron ${isRamSummaryOpen ? "open" : ""}`}
                            >
                                &#9662;
                            </span>
                        </button>
                    )}

                    {partType === "motherboard" && (
                        <button
                            type="button"
                            className="filter-bar-toggle"
                            aria-expanded={isMotherboardSummaryOpen}
                            onClick={toggleMotherboardSummary}
                        >
                            <span>Summary</span>
                            <span
                                className={`filter-dropdown-chevron ${isMotherboardSummaryOpen ? "open" : ""}`}
                            >
                                &#9662;
                            </span>
                        </button>
                    )}

                    {wishes.length > 0 && (
                        <button
                            type="button"
                            className="filter-bar-toggle"
                            aria-expanded={isWishlistOpen}
                            onClick={toggleWishlist}
                        >
                            <span>Wishlist</span>
                            <span className="filter-bar-toggle-count">{wishes.length}</span>
                            <span
                                className={`filter-dropdown-chevron ${isWishlistOpen ? "open" : ""}`}
                            >
                                &#9662;
                            </span>
                        </button>
                    )}
                </FilterBar>

                {partType === "ram" && isRamSummaryOpen && (
                    <RamSummary
                        parts={filteredParts as RAM[]}
                        usedPartIds={usedPartIds}
                        selectedSpec={selectedRamSpec}
                        onSelectSpec={setSelectedRamSpec}
                    />
                )}

                {partType === "motherboard" && isMotherboardSummaryOpen && (
                    <MotherboardSummary
                        parts={filteredParts as Motherboard[]}
                        selected={motherboardSummarySelection}
                        onSelect={setMotherboardSummarySelection}
                    />
                )}

                {wishes.length > 0 && isWishlistOpen && (
                    <Wishlist
                        partType={partType}
                        wishes={wishes}
                        parts={parts}
                        usedPartIds={usedPartIds}
                        onSelectPart={(part) => setDetailModal({ part, partType })}
                    />
                )}

                {hasActiveFilters && (
                    <p className="search-results-info">
                        Found {displayedParts.length} {partTypeLabel.toLowerCase()}
                        {searchTerm && ` matching "${searchTerm}"`}
                        {searchTerm &&
                            (selectedFormFactors.length > 0 ||
                                selectedFilters.length > 0 ||
                                selectedChipsets.length > 0 ||
                                selectedSeries.length > 0 ||
                                selectedConditions.length > 0 ||
                                selectedBoxes.length > 0 ||
                                selectedIoShields.length > 0 ||
                                isYearFilterActive) &&
                            " and"}
                        {selectedFormFactors.length > 0 &&
                            ` filtered by ${selectedFormFactors.length} form factor${selectedFormFactors.length > 1 ? "s" : ""}`}
                        {selectedFormFactors.length > 0 &&
                            (selectedFilters.length > 0 ||
                                selectedChipsets.length > 0 ||
                                selectedSeries.length > 0 ||
                                selectedConditions.length > 0 ||
                                selectedBoxes.length > 0 ||
                                selectedIoShields.length > 0 ||
                                isYearFilterActive) &&
                            " and"}
                        {selectedFilters.length > 0 &&
                            ` ${selectedFormFactors.length > 0 ? "" : "filtered by "}${selectedFilters.length} ${
                                partType === "graphicsCard" ? "interface" : "socket"
                            }${selectedFilters.length > 1 ? "s" : ""}`}
                        {selectedFilters.length > 0 &&
                            (selectedChipsets.length > 0 ||
                                selectedSeries.length > 0 ||
                                selectedConditions.length > 0 ||
                                selectedBoxes.length > 0 ||
                                selectedIoShields.length > 0 ||
                                isYearFilterActive) &&
                            " and"}
                        {selectedChipsets.length > 0 &&
                            ` ${selectedFormFactors.length > 0 || selectedFilters.length > 0 ? "" : "filtered by "}${selectedChipsets.length} chipset${selectedChipsets.length > 1 ? "s" : ""}`}
                        {selectedChipsets.length > 0 &&
                            (selectedSeries.length > 0 ||
                                selectedConditions.length > 0 ||
                                selectedBoxes.length > 0 ||
                                selectedIoShields.length > 0 ||
                                isYearFilterActive) &&
                            " and"}
                        {selectedSeries.length > 0 &&
                            ` ${selectedFormFactors.length > 0 || selectedFilters.length > 0 || selectedChipsets.length > 0 ? "" : "filtered by "}${selectedSeries.length} series`}
                        {selectedSeries.length > 0 &&
                            (selectedConditions.length > 0 ||
                                selectedBoxes.length > 0 ||
                                selectedIoShields.length > 0 ||
                                isYearFilterActive) &&
                            " and"}
                        {selectedConditions.length > 0 &&
                            ` ${selectedFormFactors.length > 0 || selectedFilters.length > 0 || selectedChipsets.length > 0 || selectedSeries.length > 0 ? "" : "filtered by "}${selectedConditions.length} condition${selectedConditions.length > 1 ? "s" : ""}`}
                        {selectedConditions.length > 0 &&
                            (selectedBoxes.length > 0 ||
                                selectedIoShields.length > 0 ||
                                isYearFilterActive) &&
                            " and"}
                        {selectedBoxes.length > 0 &&
                            ` ${selectedFormFactors.length > 0 || selectedFilters.length > 0 || selectedChipsets.length > 0 || selectedSeries.length > 0 || selectedConditions.length > 0 ? "" : "filtered by "}${selectedBoxes.length} box status${selectedBoxes.length > 1 ? "es" : ""}`}
                        {selectedBoxes.length > 0 &&
                            (selectedIoShields.length > 0 || isYearFilterActive) &&
                            " and"}
                        {selectedIoShields.length > 0 &&
                            ` ${selectedFormFactors.length > 0 || selectedFilters.length > 0 || selectedChipsets.length > 0 || selectedSeries.length > 0 || selectedConditions.length > 0 || selectedBoxes.length > 0 ? "" : "filtered by "}${selectedIoShields.length} I/O shield status${selectedIoShields.length > 1 ? "es" : ""}`}
                        {selectedIoShields.length > 0 && isYearFilterActive && " and"}
                        {isYearFilterActive &&
                            ` ${selectedFormFactors.length > 0 || selectedFilters.length > 0 || selectedChipsets.length > 0 || selectedSeries.length > 0 || selectedConditions.length > 0 || selectedBoxes.length > 0 || selectedIoShields.length > 0 ? "" : "with "}release year ${yearFrom ?? "start"}–${yearTo ?? "end"}`}
                        {selectedRamSpec &&
                            `${searchTerm || selectedFilters.length > 0 || selectedConditions.length > 0 || selectedBoxes.length > 0 || isYearFilterActive ? " and" : ""} with spec ${getRamSpecLabel(selectedRamSpec)}`}
                    </p>
                )}

                {(partType === "motherboard" || partType === "cpu") && (
                    <div className="socket-legend">
                        <div className="legend-item">
                            <div className="legend-color intel-color"></div>
                            <span>Intel Sockets</span>
                        </div>
                        <div className="legend-item">
                            <div className="legend-color amd-color"></div>
                            <span>AMD Sockets</span>
                        </div>
                    </div>
                )}
            </div>

            <div className="parts-list">
                {sortedParts.map((part) => (
                    <DetailedPartCard
                        key={part.id}
                        part={part}
                        partType={partType}
                        inBuild={usedPartIds.has(part.id)}
                        onClick={() => setDetailModal({ part, partType })}
                    />
                ))}
            </div>

            {displayedParts.length === 0 && searchTerm && (
                <div className="no-results">
                    <p>No {partTypeLabel.toLowerCase()} found matching your search.</p>
                    <p>Try different keywords or clear your search to see all parts.</p>
                </div>
            )}

            {parts.length === 0 && (
                <div className="no-results">
                    <p>No {partTypeLabel.toLowerCase()} available at the moment.</p>
                </div>
            )}

            <ScrollToTop />

            {isAdding && (
                <PartDialog partType={partType} parts={parts} onClose={() => setIsAdding(false)} />
            )}

            {detailModal && (
                <ComponentDetailModal
                    part={detailModal.part}
                    partType={detailModal.partType}
                    inBuild={usedPartIds.has(detailModal.part.id)}
                    editableParts={parts}
                    onClose={() => setDetailModal(null)}
                />
            )}
        </div>
    );
};
