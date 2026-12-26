import React, { use, useCallback, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { SearchBar } from "../components/SearchBar";
import { PartCard } from "../components/PartCard";
import { FilterDropdown } from "../components/FilterDropdown";
import { FilterBar } from "../components/FilterBar";
import { callApi } from "../api/client";
import { useApi } from "../hooks/useApi";
import { useUsedPartIds } from "../hooks/useUsedPartIds";
import type { PCPart, PartType, AnyPart } from "../types";
import { PART_TYPES } from "../types";
import { getArrayParam, setParam } from "../hooks/useFilterParams";
import "./HomePage.css";
import { ComponentDetailModal } from "../components/ComponentDetailModal";
import { ScrollToTop } from "../components/ScrollToTop";
import type { FilterOption } from "../components/FilterDropdown";

type SortOption = "releaseYear";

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

const NO_PARAMS = {};

export const HomePage: React.FC = () => {
    // Both requests are started before waiting for either
    const buildsCall = callApi("getBuilds", {});
    const allParts = useApi("getParts", NO_PARAMS);
    const { builds } = use(buildsCall);
    const usedPartIds = useUsedPartIds();

    const [searchParams, setSearchParams] = useSearchParams();
    const [detailModal, setDetailModal] = useState<{ part: AnyPart; partType: PartType } | null>(
        null,
    );

    const searchTerm = searchParams.get("search") ?? "";
    const sortOption = (searchParams.get("sort") ?? "releaseYear") as SortOption;
    const selectedConditions = getArrayParam(searchParams, "condition");
    const selectedBoxes = getArrayParam(searchParams, "box");
    const yearFrom = searchParams.get("yearFrom") ?? null;
    const yearTo = searchParams.get("yearTo") ?? null;

    const setSearchTerm = useCallback(
        (value: string) =>
            setSearchParams((prev) => setParam(prev, "search", value), {
                replace: true,
            }),
        [setSearchParams],
    );

    const setSortOption = useCallback(
        (value: SortOption) =>
            setSearchParams(
                (prev) => setParam(prev, "sort", value === "releaseYear" ? null : value),
                { replace: true },
            ),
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

    const setYearFrom = useCallback(
        (value: string | null) =>
            setSearchParams((prev) => setParam(prev, "yearFrom", value), {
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

    // Flatten all parts into a single array with part type information
    const allPartsFlat = useMemo(() => {
        const flat: Array<PCPart & { partType: PartType }> = [];
        Object.entries(allParts).forEach(([partType, parts]) => {
            parts.forEach((part) => {
                flat.push({ ...part, partType: partType as PartType });
            });
        });
        return flat;
    }, [allParts]);

    // Compute year options from parts data
    const yearOptions = useMemo(() => {
        const years = allPartsFlat
            .filter((p) => p.releaseYear !== undefined)
            .map((p) => p.releaseYear!);
        const unique = [...new Set(years)].sort((a, b) => a - b);
        return unique.map((y) => ({ value: String(y), label: String(y) }));
    }, [allPartsFlat]);

    // Filter parts based on search term, condition, original box, and year range
    const filteredParts = useMemo(() => {
        let filtered = allPartsFlat;

        if (searchTerm.trim()) {
            const searchLower = searchTerm.toLowerCase();
            filtered = filtered.filter(
                (part) =>
                    part.name.toLowerCase().includes(searchLower) ||
                    part.brand?.toLowerCase().includes(searchLower) ||
                    part.description?.toLowerCase().includes(searchLower),
            );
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
    }, [allPartsFlat, searchTerm, selectedConditions, selectedBoxes, yearFrom, yearTo]);

    // Sort and group parts based on sort option
    const sortedAndGroupedParts = useMemo(() => {
        if (sortOption === "releaseYear") {
            const grouped = new Map<number | "unknown", Array<PCPart & { partType: PartType }>>();

            filteredParts.forEach((part) => {
                const year = part.releaseYear ?? "unknown";
                if (!grouped.has(year)) {
                    grouped.set(year, []);
                }
                grouped.get(year)!.push(part);
            });

            const sortedGroups = Array.from(grouped.entries()).sort(([a], [b]) => {
                if (a === "unknown" && b === "unknown") return 0;
                if (a === "unknown") return 1;
                if (b === "unknown") return -1;
                return (b as number) - (a as number);
            });

            return sortedGroups.map(([year, parts]) => ({
                year,
                parts: parts.sort((a, b) => a.name.localeCompare(b.name)),
            }));
        }

        return [
            {
                year: "all" as const,
                parts: filteredParts,
            },
        ];
    }, [filteredParts, sortOption]);

    // Group parts by type for summary
    const partsSummary = useMemo(() => {
        const summary: Record<PartType, { total: number }> = {
            cpu: { total: 0 },
            motherboard: { total: 0 },
            powerSupply: { total: 0 },
            graphicsCard: { total: 0 },
            ram: { total: 0 },
            case: { total: 0 },
            storage: { total: 0 },
            peripheral: { total: 0 },
        };

        Object.entries(allParts).forEach(([partType, parts]) => {
            const type = partType as PartType;
            summary[type].total = parts.length;
        });

        return summary;
    }, [allParts]);

    const isYearFilterActive = yearFrom !== null || yearTo !== null;

    const yearSpan = useMemo(() => {
        if (yearOptions.length === 0) return null;
        return `${yearOptions[0].label}–${yearOptions[yearOptions.length - 1].label}`;
    }, [yearOptions]);

    return (
        <div className="home-page">
            <div className="home-header">
                <div className="home-header-title">
                    <div className="wb-eyebrow">Hardware Archive</div>
                    <h1>The Collection</h1>
                </div>
                <div className="home-header-stats wb-mono">
                    {allPartsFlat.length} parts &middot; {Object.keys(PART_TYPES).length} categories
                    &middot; {builds.length} build{builds.length !== 1 ? "s" : ""}
                    {yearSpan && <> &middot; {yearSpan}</>}
                </div>
            </div>

            <div className="summary-strip">
                {Object.entries(PART_TYPES)
                    .map(([key, label]) => ({
                        key: key as PartType,
                        label,
                        total: partsSummary[key as PartType].total,
                    }))
                    .sort((a, b) => b.total - a.total)
                    .map(({ key, label, total }) => (
                        <div key={key} className="summary-cell">
                            <div className="summary-count wb-mono">{total}</div>
                            <div className="summary-label">{label}</div>
                        </div>
                    ))}
            </div>

            <div className="search-section">
                <div className="search-header">
                    <div className="sort-dropdown">
                        <label htmlFor="sort-select">Sort by:</label>
                        <select
                            id="sort-select"
                            value={sortOption}
                            onChange={(e) => setSortOption(e.target.value as SortOption)}
                        >
                            <option value="releaseYear">Release Year</option>
                        </select>
                    </div>
                </div>
                <SearchBar
                    searchTerm={searchTerm}
                    onSearchChange={setSearchTerm}
                    placeholder="Search by name, brand, or description..."
                />

                <FilterBar>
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
                </FilterBar>

                {(searchTerm ||
                    selectedConditions.length > 0 ||
                    selectedBoxes.length > 0 ||
                    isYearFilterActive) && (
                    <p className="search-results-info">
                        Found {filteredParts.length} part
                        {filteredParts.length !== 1 ? "s" : ""}
                        {searchTerm && ` matching "${searchTerm}"`}
                        {searchTerm &&
                            (selectedConditions.length > 0 ||
                                selectedBoxes.length > 0 ||
                                isYearFilterActive) &&
                            " and"}
                        {selectedConditions.length > 0 &&
                            ` ${searchTerm ? "" : "with "}${selectedConditions.length} condition${selectedConditions.length > 1 ? "s" : ""}`}
                        {selectedConditions.length > 0 &&
                            (selectedBoxes.length > 0 || isYearFilterActive) &&
                            " and"}
                        {selectedBoxes.length > 0 &&
                            ` ${searchTerm || selectedConditions.length > 0 ? "" : "with "}${selectedBoxes.length} box status${selectedBoxes.length > 1 ? "es" : ""}`}
                        {selectedBoxes.length > 0 && isYearFilterActive && " and"}
                        {isYearFilterActive &&
                            ` ${searchTerm || selectedConditions.length > 0 || selectedBoxes.length > 0 ? "" : "with "}release year ${yearFrom ?? "start"}–${yearTo ?? "end"}`}
                    </p>
                )}
            </div>

            <div className="parts-section">
                {sortedAndGroupedParts.map(({ year, parts }) => (
                    <div key={year} className="parts-group">
                        {year !== "all" && (
                            <div className="year-rail">
                                <h3 className="wb-mono">{year === "unknown" ? "?" : year}</h3>
                                <span className="part-count wb-mono">
                                    {parts.length} part{parts.length !== 1 ? "s" : ""}
                                </span>
                            </div>
                        )}
                        <div className="parts-grid">
                            {parts.map((part) => (
                                <div key={part.id} className="part-item">
                                    <PartCard
                                        part={part}
                                        partType={part.partType}
                                        inBuild={usedPartIds.has(part.id)}
                                        onClick={() =>
                                            setDetailModal({
                                                part: part as unknown as AnyPart,
                                                partType: part.partType,
                                            })
                                        }
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            {filteredParts.length === 0 && searchTerm && (
                <div className="no-results">
                    <p>No parts found matching your search.</p>
                    <p>Try different keywords or browse specific categories.</p>
                </div>
            )}

            <ScrollToTop />

            {detailModal && (
                <ComponentDetailModal
                    part={detailModal.part}
                    partType={detailModal.partType}
                    inBuild={usedPartIds.has(detailModal.part.id)}
                    editableParts={allParts[detailModal.partType]}
                    onClose={() => setDetailModal(null)}
                />
            )}
        </div>
    );
};
