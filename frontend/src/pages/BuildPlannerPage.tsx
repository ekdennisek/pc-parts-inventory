import React, { use, useState, useMemo } from "react";
import type {
    PCBuild,
    BuildStep,
    Motherboard,
    CPU,
    RAM,
    Case,
    PowerSupply,
    GraphicsCard,
    Storage,
    Peripheral,
    MotherboardFormFactor,
    SavedBuild,
    PartType,
    AnyPart,
    PCPart,
} from "../types";
import { callApi } from "../api/client";
import { motherboardFormFactors } from "../types";
import { PartCard } from "../components/PartCard";
import { useUsedPartIds } from "../hooks/useUsedPartIds";
import { FilterDropdown } from "../components/FilterDropdown";
import { ComponentDetailModal } from "../components/ComponentDetailModal";
import { ComponentActionDialog } from "../components/ComponentActionDialog";
import "./BuildPlannerPage.css";
import { FilterBar } from "../components/FilterBar";

type DetailModal = { part: AnyPart; partType: PartType };
type ActionDialog = {
    part: AnyPart;
    partType: PartType;
    onSelect: () => void;
    isSelected: boolean;
    canSelect: boolean;
};

type YearRange = { from: number; to: number };

const formatYearRange = ({ from, to }: YearRange) => (from === to ? `${from}` : `${from}–${to}`);

/* Keeps the parts released within the year range, plus the parts with an unknown release year */
const releasedIn = <T extends PCPart>(parts: T[], years: YearRange | undefined): T[] =>
    years === undefined
        ? parts
        : parts.filter(
              (part) =>
                  part.releaseYear === undefined ||
                  (part.releaseYear >= years.from && part.releaseYear <= years.to),
          );

const NoParts: React.FC<{ parts: string; condition?: string; years?: YearRange }> = ({
    parts,
    condition = "",
    years,
}) => (
    <p className="no-compatible">
        No {parts}
        {years && ` from ${formatYearRange(years)}`}
        {condition}.
        {years && ` Uncheck "Only show components from ${formatYearRange(years)}" to see all.`}
    </p>
);

export const BuildPlannerPage: React.FC = () => {
    // Both requests are started before waiting for either
    const partsCall = callApi("getParts", {});
    void callApi("getBuilds", {});
    const {
        case: cases,
        motherboard: motherboards,
        cpu: cpus,
        ram,
        powerSupply: powerSupplies,
        graphicsCard: graphicsCards,
        storage,
        peripheral: peripherals,
    } = use(partsCall);
    const usedPartIds = useUsedPartIds();

    const [build, setBuild] = useState<PCBuild>({
        id: "build-1",
        name: "My PC Build",
        ram: [],
        storage: [],
        peripherals: [],
    });

    const [yearInput, setYearInput] = useState("");
    const [yearSpread, setYearSpread] = useState(0);
    const [onlyBuildYear, setOnlyBuildYear] = useState(true);
    const buildYear = /^\d{4}$/.test(yearInput) ? Number(yearInput) : undefined;
    const buildYearRange = useMemo(
        () =>
            buildYear === undefined
                ? undefined
                : { from: buildYear - yearSpread, to: buildYear + yearSpread },
        [buildYear, yearSpread],
    );
    const yearFilter = onlyBuildYear ? buildYearRange : undefined;

    const [currentStep, setCurrentStep] = useState<BuildStep>("case");
    const [selectedFormFactors, setSelectedFormFactors] = useState<MotherboardFormFactor[]>([]);
    const [copySuccess, setCopySuccess] = useState(false);
    const [detailModal, setDetailModal] = useState<DetailModal | null>(null);
    const [actionDialog, setActionDialog] = useState<ActionDialog | null>(null);

    const selectCase = (pcCase: Case) => {
        setBuild((prev) => ({
            ...prev,
            case: pcCase,
            // Reset downstream selections if case compatibility changes
            motherboard:
                prev.case &&
                prev.motherboard &&
                !pcCase.supportedFormFactors.includes(prev.motherboard.formFactor)
                    ? undefined
                    : prev.motherboard,
            cpu:
                prev.case &&
                prev.motherboard &&
                !pcCase.supportedFormFactors.includes(prev.motherboard.formFactor)
                    ? undefined
                    : prev.cpu,
            ram:
                prev.case &&
                prev.motherboard &&
                !pcCase.supportedFormFactors.includes(prev.motherboard.formFactor)
                    ? []
                    : prev.ram,
        }));
        setCurrentStep("motherboard");
    };

    const changeCase = () => {
        setCurrentStep("case");
    };

    const selectMotherboard = (motherboard: Motherboard) => {
        setBuild((prev) => ({
            ...prev,
            motherboard,
            cpu: undefined, // Reset CPU when motherboard changes
            ram: [], // Reset RAM when motherboard changes
        }));
        setCurrentStep("cpu");
    };

    const selectCPU = (cpu: CPU) => {
        setBuild((prev) => ({ ...prev, cpu }));
        setCurrentStep("ram");
    };

    const toggleRAM = (ramModule: RAM) => {
        setBuild((prev) => {
            const isSelected = prev.ram.some((r) => r.id === ramModule.id);
            if (isSelected) {
                return {
                    ...prev,
                    ram: prev.ram.filter((r) => r.id !== ramModule.id),
                };
            } else {
                // Check if we have slots available
                const slotsUsed = prev.ram.length;
                const maxSlots = prev.motherboard?.memorySlots || 0;

                if (slotsUsed < maxSlots) {
                    return {
                        ...prev,
                        ram: [...prev.ram, ramModule],
                    };
                }
                return prev;
            }
        });
    };

    const proceedToPSU = () => {
        setCurrentStep("powerSupply");
    };

    const selectPowerSupply = (psu: PowerSupply) => {
        setBuild((prev) => ({ ...prev, powerSupply: psu }));
        setCurrentStep("graphicsCard");
    };

    const toggleGraphicsCard = (gpu: GraphicsCard) => {
        setBuild((prev) => {
            const currentCards = prev.graphicsCard ? [prev.graphicsCard] : [];
            const isSelected = currentCards.some((g) => g.id === gpu.id);
            if (isSelected) {
                return { ...prev, graphicsCard: undefined };
            }
            return { ...prev, graphicsCard: gpu };
        });
    };

    const proceedToStorage = () => {
        setCurrentStep("storage");
    };

    const toggleStorage = (item: Storage) => {
        setBuild((prev) => {
            const isSelected = prev.storage.some((s) => s.id === item.id);
            if (isSelected) {
                return {
                    ...prev,
                    storage: prev.storage.filter((s) => s.id !== item.id),
                };
            }
            return { ...prev, storage: [...prev.storage, item] };
        });
    };

    const proceedToPeripherals = () => {
        setCurrentStep("peripheral");
    };

    const togglePeripheral = (item: Peripheral) => {
        setBuild((prev) => {
            const isSelected = prev.peripherals.some((p) => p.id === item.id);
            if (isSelected) {
                return {
                    ...prev,
                    peripherals: prev.peripherals.filter((p) => p.id !== item.id),
                };
            }
            return { ...prev, peripherals: [...prev.peripherals, item] };
        });
    };

    const finishBuild = () => {
        setCurrentStep("complete");
    };

    const startOver = () => {
        setBuild({
            id: "build-1",
            name: "My PC Build",
            ram: [],
            storage: [],
            peripherals: [],
        });
        setSelectedFormFactors([]);
        setYearInput("");
        setCurrentStep("case");
        setCopySuccess(false);
    };

    const changeMotherboard = () => {
        setBuild((prev) => ({
            ...prev,
            motherboard: undefined,
            cpu: undefined,
            ram: [],
            powerSupply: undefined,
            graphicsCard: undefined,
        }));
        setCurrentStep("motherboard");
    };

    const changeCPU = () => {
        setBuild((prev) => ({ ...prev, cpu: undefined }));
        setCurrentStep("cpu");
    };

    const changeRAM = () => {
        setCurrentStep("ram");
    };

    const changePSU = () => {
        setBuild((prev) => ({ ...prev, powerSupply: undefined }));
        setCurrentStep("powerSupply");
    };

    const changeGPU = () => {
        setCurrentStep("graphicsCard");
    };

    const changeStorage = () => {
        setCurrentStep("storage");
    };

    const changePeripherals = () => {
        setCurrentStep("peripheral");
    };

    const goToStep = (step: BuildStep) => {
        if (step === "case") {
            setCurrentStep("case");
        } else if (step === "motherboard" && build.case) {
            setCurrentStep("motherboard");
        } else if (step === "cpu" && build.motherboard) {
            setCurrentStep("cpu");
        } else if (step === "ram" && build.motherboard && build.cpu) {
            setCurrentStep("ram");
        } else if (
            step === "powerSupply" &&
            build.motherboard &&
            build.cpu &&
            build.ram.length > 0
        ) {
            setCurrentStep("powerSupply");
        } else if (
            step === "graphicsCard" &&
            build.motherboard &&
            build.cpu &&
            build.ram.length > 0 &&
            build.powerSupply
        ) {
            setCurrentStep("graphicsCard");
        } else if (step === "storage" && build.powerSupply) {
            setCurrentStep("storage");
        } else if (step === "peripheral" && build.powerSupply) {
            setCurrentStep("peripheral");
        }
    };

    const copyBuildToClipboard = async () => {
        if (
            !build.case ||
            !build.motherboard ||
            !build.cpu ||
            !build.powerSupply ||
            buildYear === undefined
        ) {
            return;
        }

        const savedBuild: SavedBuild = {
            id: `build-${Date.now()}`,
            name: build.name,
            year: buildYear,
            caseId: build.case.id,
            motherboardId: build.motherboard.id,
            cpuIds: [build.cpu.id],
            ramIds: build.ram.map((r) => r.id),
            powerSupplyId: build.powerSupply.id,
            ...(build.graphicsCard && { graphicsCardIds: [build.graphicsCard.id] }),
            ...(build.storage.length > 0 && {
                storageIds: build.storage.map((s) => s.id),
            }),
            ...(build.peripherals.length > 0 && {
                peripheralIds: build.peripherals.map((p) => p.id),
            }),
        };

        const jsonString = JSON.stringify(savedBuild, null, 2);

        try {
            await navigator.clipboard.writeText(jsonString);
            setCopySuccess(true);
            setTimeout(() => setCopySuccess(false), 2000);
        } catch (err) {
            console.error("Failed to copy:", err);
        }
    };

    // Filter cases based on selected form factors
    const filteredCases = useMemo(() => {
        const casesFromYear = releasedIn(cases, yearFilter);
        if (selectedFormFactors.length === 0) {
            return casesFromYear;
        }
        return casesFromYear.filter((pcCase) =>
            selectedFormFactors.some((formFactor) =>
                pcCase.supportedFormFactors.includes(formFactor),
            ),
        );
    }, [cases, selectedFormFactors, yearFilter]);

    // Filter motherboards based on selected case
    const availableMotherboards = useMemo(() => {
        const motherboardsFromYear = releasedIn(motherboards, yearFilter);
        if (!build.case) {
            return motherboardsFromYear;
        }
        return motherboardsFromYear.filter((mb) =>
            build.case!.supportedFormFactors.includes(mb.formFactor),
        );
    }, [motherboards, build.case, yearFilter]);

    // Filter compatible CPUs based on selected motherboard
    const compatibleCPUs = useMemo(() => {
        if (!build.motherboard) return [];
        return releasedIn(cpus, yearFilter).filter(
            (cpu) => cpu.socket === build.motherboard!.socket,
        );
    }, [cpus, build.motherboard, yearFilter]);

    // Filter compatible RAM based on selected motherboard
    const compatibleRAM = useMemo(() => {
        if (!build.motherboard) return [];
        return releasedIn(ram, yearFilter).filter((ramModule) =>
            build.motherboard!.memoryTypes.includes(ramModule.type),
        );
    }, [ram, build.motherboard, yearFilter]);

    const availablePowerSupplies = useMemo(
        () => releasedIn(powerSupplies, yearFilter),
        [powerSupplies, yearFilter],
    );
    const availableGraphicsCards = useMemo(
        () => releasedIn(graphicsCards, yearFilter),
        [graphicsCards, yearFilter],
    );
    const availableStorage = useMemo(() => releasedIn(storage, yearFilter), [storage, yearFilter]);
    const availablePeripherals = useMemo(
        () => releasedIn(peripherals, yearFilter),
        [peripherals, yearFilter],
    );

    const totalRAMCapacity = build.ram.reduce((total, ramModule) => total + ramModule.capacity, 0);
    const slotsUsed = build.ram.length;
    const maxSlots = build.motherboard?.memorySlots || 0;

    return (
        <div className="build-planner">
            <div className="build-planner-header">
                <h1>PC Build Planner</h1>
                <p>Plan your perfect PC build with compatible components</p>
            </div>

            <div className="build-settings">
                <label className="build-year-field">
                    <span>Build year</span>
                    <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="e.g. 2004"
                        className="build-year-input"
                        value={yearInput}
                        onChange={(e) => setYearInput(e.target.value.replace(/\D/g, ""))}
                    />
                </label>
                <label className="build-year-field">
                    <span>Range</span>
                    <input
                        type="range"
                        min={0}
                        max={10}
                        step={1}
                        className="build-year-spread"
                        value={yearSpread}
                        aria-valuetext={`plus or minus ${yearSpread} years`}
                        onChange={(e) => setYearSpread(Number(e.target.value))}
                    />
                    <span className="build-year-spread-value">
                        ± {yearSpread} {yearSpread === 1 ? "year" : "years"}
                    </span>
                </label>
                <label className="build-year-only">
                    <input
                        type="checkbox"
                        checked={onlyBuildYear}
                        onChange={(e) => setOnlyBuildYear(e.target.checked)}
                    />
                    Only show components from{" "}
                    {buildYearRange
                        ? formatYearRange(buildYearRange)
                        : yearSpread > 0
                          ? `the build year ± ${yearSpread}`
                          : "the build year"}
                </label>
            </div>

            <div className="build-progress">
                <div className="progress-steps">
                    <div
                        className={`step ${
                            currentStep === "case"
                                ? "active"
                                : build.case
                                  ? "completed clickable"
                                  : ""
                        }`}
                        onClick={() => goToStep("case")}
                    >
                        <span className="step-number">1</span>
                        <span className="step-label">Case</span>
                    </div>
                    <div
                        className={`step ${
                            currentStep === "motherboard"
                                ? "active"
                                : build.motherboard
                                  ? "completed clickable"
                                  : build.case
                                    ? "available"
                                    : ""
                        }`}
                        onClick={() => build.case && goToStep("motherboard")}
                    >
                        <span className="step-number">2</span>
                        <span className="step-label">Motherboard</span>
                    </div>
                    <div
                        className={`step ${
                            currentStep === "cpu"
                                ? "active"
                                : build.cpu
                                  ? "completed clickable"
                                  : build.motherboard
                                    ? "available"
                                    : ""
                        }`}
                        onClick={() => build.motherboard && goToStep("cpu")}
                    >
                        <span className="step-number">3</span>
                        <span className="step-label">CPU</span>
                    </div>
                    <div
                        className={`step ${
                            currentStep === "ram"
                                ? "active"
                                : build.ram.length > 0
                                  ? "completed clickable"
                                  : build.motherboard && build.cpu
                                    ? "available"
                                    : ""
                        }`}
                        onClick={() => build.motherboard && build.cpu && goToStep("ram")}
                    >
                        <span className="step-number">4</span>
                        <span className="step-label">RAM</span>
                    </div>
                    <div
                        className={`step ${
                            currentStep === "powerSupply"
                                ? "active"
                                : build.powerSupply
                                  ? "completed clickable"
                                  : build.ram.length > 0
                                    ? "available"
                                    : ""
                        }`}
                        onClick={() => build.ram.length > 0 && goToStep("powerSupply")}
                    >
                        <span className="step-number">5</span>
                        <span className="step-label">PSU</span>
                    </div>
                    <div
                        className={`step ${
                            currentStep === "graphicsCard"
                                ? "active"
                                : build.graphicsCard
                                  ? "completed clickable"
                                  : build.powerSupply
                                    ? "available"
                                    : ""
                        }`}
                        onClick={() => build.powerSupply && goToStep("graphicsCard")}
                    >
                        <span className="step-number">6</span>
                        <span className="step-label">GPU</span>
                    </div>
                    <div
                        className={`step ${
                            currentStep === "storage"
                                ? "active"
                                : build.storage.length > 0
                                  ? "completed clickable"
                                  : build.powerSupply
                                    ? "available"
                                    : ""
                        }`}
                        onClick={() => build.powerSupply && goToStep("storage")}
                    >
                        <span className="step-number">7</span>
                        <span className="step-label">Storage</span>
                    </div>
                    <div
                        className={`step ${
                            currentStep === "peripheral"
                                ? "active"
                                : build.peripherals.length > 0
                                  ? "completed clickable"
                                  : build.powerSupply
                                    ? "available"
                                    : ""
                        }`}
                        onClick={() => build.powerSupply && goToStep("peripheral")}
                    >
                        <span className="step-number">8</span>
                        <span className="step-label">Peripherals</span>
                    </div>
                </div>
            </div>

            <div className="build-content">
                <div className="build-sidebar">
                    <div className="current-build">
                        <h3>Current Build</h3>

                        {build.case && (
                            <div className="selected-component">
                                <div className="component-header">
                                    <h4>Case</h4>
                                    <button
                                        onClick={changeCase}
                                        className="btn btn-change"
                                        title="Change case"
                                    >
                                        Change
                                    </button>
                                </div>
                                <div className="component-info">
                                    <span className="component-name">{build.case.name}</span>
                                    <span className="component-detail">
                                        Form Factors: {build.case.supportedFormFactors.join(", ")}
                                    </span>
                                    <span className="component-detail">
                                        Glass Panel: {build.case.glassPanel ? "Yes" : "No"}
                                    </span>
                                    {(build.case.external525Drives > 0 ||
                                        build.case.external35Drives > 0) && (
                                        <span className="component-detail">
                                            Drive Bays: {build.case.external525Drives}x 5.25",{" "}
                                            {build.case.external35Drives}x 3.5"
                                        </span>
                                    )}
                                </div>
                            </div>
                        )}

                        {build.motherboard && (
                            <div className="selected-component">
                                <div className="component-header">
                                    <h4>Motherboard</h4>
                                    <button
                                        onClick={changeMotherboard}
                                        className="btn btn-change"
                                        title="Change motherboard"
                                    >
                                        Change
                                    </button>
                                </div>
                                <div className="component-info">
                                    <span className="component-name">{build.motherboard.name}</span>
                                    <span className="component-detail">
                                        Socket: {build.motherboard.socket}
                                    </span>
                                    <span className="component-detail">
                                        Memory: {build.motherboard.memoryTypes.join(", ")}
                                    </span>
                                    <span className="component-detail">
                                        Slots: {build.motherboard.memorySlots}
                                    </span>
                                </div>
                            </div>
                        )}

                        {build.cpu && (
                            <div className="selected-component">
                                <div className="component-header">
                                    <h4>CPU</h4>
                                    <button
                                        onClick={changeCPU}
                                        className="btn btn-change"
                                        title="Change CPU"
                                    >
                                        Change
                                    </button>
                                </div>
                                <div className="component-info">
                                    <span className="component-name">{build.cpu.name}</span>
                                    <span className="component-detail">
                                        Socket: {build.cpu.socket}
                                    </span>
                                    <span className="component-detail">
                                        {build.cpu.cores} cores, {build.cpu.threads} threads
                                    </span>
                                </div>
                            </div>
                        )}

                        {build.ram.length > 0 && (
                            <div className="selected-component">
                                <div className="component-header">
                                    <h4>
                                        RAM ({slotsUsed}/{maxSlots} slots)
                                    </h4>
                                    <button
                                        onClick={changeRAM}
                                        className="btn btn-change"
                                        title="Change RAM selection"
                                    >
                                        Change
                                    </button>
                                </div>
                                <div className="component-info">
                                    <span className="component-detail">
                                        Total: {totalRAMCapacity}GB
                                    </span>
                                    {build.ram.map((ramModule) => (
                                        <span key={ramModule.id} className="ram-module">
                                            {ramModule.capacity}GB {ramModule.type} @{" "}
                                            {ramModule.speed} MT/s
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {build.powerSupply && (
                            <div className="selected-component">
                                <div className="component-header">
                                    <h4>Power Supply</h4>
                                    <button
                                        onClick={changePSU}
                                        className="btn btn-change"
                                        title="Change PSU"
                                    >
                                        Change
                                    </button>
                                </div>
                                <div className="component-info">
                                    <span className="component-name">{build.powerSupply.name}</span>
                                    <span className="component-detail">
                                        {build.powerSupply.wattage}W |{" "}
                                        {build.powerSupply.efficiency || "No rating"}
                                    </span>
                                </div>
                            </div>
                        )}

                        {build.graphicsCard && (
                            <div className="selected-component">
                                <div className="component-header">
                                    <h4>Graphics Card</h4>
                                    <button
                                        onClick={changeGPU}
                                        className="btn btn-change"
                                        title="Change GPU"
                                    >
                                        Change
                                    </button>
                                </div>
                                <div className="component-info">
                                    <span className="component-name">
                                        {build.graphicsCard.name}
                                    </span>
                                    <span className="component-detail">
                                        {build.graphicsCard.memory}GB{" "}
                                        {build.graphicsCard.memoryType}
                                    </span>
                                </div>
                            </div>
                        )}

                        {build.storage.length > 0 && (
                            <div className="selected-component">
                                <div className="component-header">
                                    <h4>Storage ({build.storage.length})</h4>
                                    <button
                                        onClick={changeStorage}
                                        className="btn btn-change"
                                        title="Change storage"
                                    >
                                        Change
                                    </button>
                                </div>
                                <div className="component-info">
                                    {build.storage.map((s) => (
                                        <span key={s.id} className="component-detail">
                                            {s.name} — {s.capacity}GB {s.type}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {build.peripherals.length > 0 && (
                            <div className="selected-component">
                                <div className="component-header">
                                    <h4>Peripherals ({build.peripherals.length})</h4>
                                    <button
                                        onClick={changePeripherals}
                                        className="btn btn-change"
                                        title="Change peripherals"
                                    >
                                        Change
                                    </button>
                                </div>
                                <div className="component-info">
                                    {build.peripherals.map((p) => (
                                        <span key={p.id} className="component-detail">
                                            {p.name} — {p.formFactor}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {currentStep === "complete" && (
                            <div className="build-actions">
                                <button onClick={startOver} className="btn btn-secondary">
                                    Start New Build
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                <div className="build-main">
                    {currentStep === "case" && (
                        <div className="step-content">
                            <h2>Step 1: Select a Case</h2>
                            <p>
                                Choose a case for your build. This will filter motherboards by
                                compatible form factors.
                            </p>

                            <FilterBar>
                                <FilterDropdown
                                    label="Form Factor"
                                    options={[...motherboardFormFactors].map((f) => ({
                                        value: f,
                                        label: f,
                                    }))}
                                    mode="multi"
                                    selectedValues={selectedFormFactors}
                                    onChange={(values) =>
                                        setSelectedFormFactors(values as MotherboardFormFactor[])
                                    }
                                />
                            </FilterBar>

                            {filteredCases.length === 0 && (
                                <NoParts
                                    parts="cases"
                                    condition={
                                        selectedFormFactors.length > 0
                                            ? " with the selected form factors"
                                            : ""
                                    }
                                    years={yearFilter}
                                />
                            )}
                            <div className="parts-grid">
                                {filteredCases.map((pcCase) => (
                                    <PartCard
                                        key={pcCase.id}
                                        part={pcCase}
                                        partType="case"
                                        inBuild={usedPartIds.has(pcCase.id)}
                                        isSelected={build.case?.id === pcCase.id}
                                        onClick={() =>
                                            setActionDialog({
                                                part: pcCase,
                                                partType: "case",
                                                onSelect: () => selectCase(pcCase),
                                                isSelected: build.case?.id === pcCase.id,
                                                canSelect: true,
                                            })
                                        }
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                    {currentStep === "motherboard" && (
                        <div className="step-content">
                            <h2>Step 2: Select a Motherboard</h2>
                            <p>
                                {build.case
                                    ? `Choose a motherboard compatible with your ${build.case.name} case (${build.case.supportedFormFactors.join(", ")}).`
                                    : "Choose a motherboard to start your build. This will determine CPU and RAM compatibility."}
                            </p>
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
                            <div className="parts-grid">
                                {availableMotherboards.map((motherboard) => (
                                    <PartCard
                                        key={motherboard.id}
                                        part={motherboard}
                                        socket={motherboard.socket}
                                        inBuild={usedPartIds.has(motherboard.id)}
                                        isSelected={build.motherboard?.id === motherboard.id}
                                        onClick={() =>
                                            setActionDialog({
                                                part: motherboard,
                                                partType: "motherboard",
                                                onSelect: () => selectMotherboard(motherboard),
                                                isSelected:
                                                    build.motherboard?.id === motherboard.id,
                                                canSelect: true,
                                            })
                                        }
                                    />
                                ))}
                            </div>
                            {availableMotherboards.length === 0 && (
                                <NoParts
                                    parts="motherboards"
                                    condition={
                                        build.case
                                            ? " compatible with this case's form factors"
                                            : ""
                                    }
                                    years={yearFilter}
                                />
                            )}
                        </div>
                    )}

                    {currentStep === "cpu" && (
                        <div className="step-content">
                            <h2>Step 3: Select a CPU</h2>
                            <p>
                                Choose a CPU compatible with your {build.motherboard?.socket}{" "}
                                motherboard.
                            </p>
                            {compatibleCPUs.length === 0 ? (
                                <NoParts
                                    parts="CPUs"
                                    condition=" compatible with this motherboard"
                                    years={yearFilter}
                                />
                            ) : (
                                <div className="parts-grid">
                                    {compatibleCPUs.map((cpu) => (
                                        <PartCard
                                            key={cpu.id}
                                            part={cpu}
                                            partType="cpu"
                                            inBuild={usedPartIds.has(cpu.id)}
                                            isSelected={build.cpu?.id === cpu.id}
                                            onClick={() =>
                                                setActionDialog({
                                                    part: cpu,
                                                    partType: "cpu",
                                                    onSelect: () => selectCPU(cpu),
                                                    isSelected: build.cpu?.id === cpu.id,
                                                    canSelect: true,
                                                })
                                            }
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {currentStep === "ram" && (
                        <div className="step-content">
                            <h2>Step 4: Select RAM</h2>
                            <p>
                                Choose RAM modules compatible with your motherboard. You can select
                                multiple modules (up to {maxSlots} slots).
                            </p>
                            {compatibleRAM.length === 0 ? (
                                <NoParts
                                    parts="RAM"
                                    condition=" compatible with this motherboard"
                                    years={yearFilter}
                                />
                            ) : (
                                <>
                                    <div className="ram-info">
                                        <span>
                                            Compatible types:{" "}
                                            {build.motherboard?.memoryTypes.join(", ")}
                                        </span>
                                        <span>
                                            Slots used: {slotsUsed}/{maxSlots}
                                        </span>
                                        <span>Total capacity: {totalRAMCapacity}GB</span>
                                    </div>
                                    <div className="parts-grid">
                                        {compatibleRAM.map((ramModule) => {
                                            const isSelected = build.ram.some(
                                                (r) => r.id === ramModule.id,
                                            );
                                            const canSelect = slotsUsed < maxSlots || isSelected;

                                            return (
                                                <PartCard
                                                    key={ramModule.id}
                                                    part={ramModule}
                                                    partType="ram"
                                                    inBuild={usedPartIds.has(ramModule.id)}
                                                    isSelected={isSelected}
                                                    isDisabled={!canSelect}
                                                    onClick={() =>
                                                        setActionDialog({
                                                            part: ramModule,
                                                            partType: "ram",
                                                            onSelect: () => toggleRAM(ramModule),
                                                            isSelected,
                                                            canSelect,
                                                        })
                                                    }
                                                />
                                            );
                                        })}
                                    </div>
                                    {build.ram.length > 0 && (
                                        <div className="step-actions">
                                            <button
                                                onClick={proceedToPSU}
                                                className="btn btn-primary"
                                            >
                                                Continue to PSU
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    )}

                    {currentStep === "powerSupply" && (
                        <div className="step-content">
                            <h2>Step 5: Select a Power Supply</h2>
                            <p>Choose a power supply for your build.</p>
                            {availablePowerSupplies.length === 0 && (
                                <NoParts parts="power supplies" years={yearFilter} />
                            )}
                            <div className="parts-grid">
                                {availablePowerSupplies.map((psu) => (
                                    <PartCard
                                        key={psu.id}
                                        part={psu}
                                        partType="powerSupply"
                                        inBuild={usedPartIds.has(psu.id)}
                                        isSelected={build.powerSupply?.id === psu.id}
                                        onClick={() =>
                                            setActionDialog({
                                                part: psu,
                                                partType: "powerSupply",
                                                onSelect: () => selectPowerSupply(psu),
                                                isSelected: build.powerSupply?.id === psu.id,
                                                canSelect: true,
                                            })
                                        }
                                    />
                                ))}
                            </div>
                        </div>
                    )}

                    {currentStep === "graphicsCard" && (
                        <div className="step-content">
                            <h2>Step 6: Select a Graphics Card (Optional)</h2>
                            <p>
                                Choose a graphics card for your build, or skip this step if not
                                needed.
                            </p>
                            {availableGraphicsCards.length === 0 && (
                                <NoParts parts="graphics cards" years={yearFilter} />
                            )}
                            <div className="parts-grid">
                                {availableGraphicsCards.map((gpu) => {
                                    const isSelected = build.graphicsCard?.id === gpu.id;
                                    return (
                                        <PartCard
                                            key={gpu.id}
                                            part={gpu}
                                            partType="graphicsCard"
                                            inBuild={usedPartIds.has(gpu.id)}
                                            isSelected={isSelected}
                                            onClick={() =>
                                                setActionDialog({
                                                    part: gpu,
                                                    partType: "graphicsCard",
                                                    onSelect: () => toggleGraphicsCard(gpu),
                                                    isSelected,
                                                    canSelect: true,
                                                })
                                            }
                                        />
                                    );
                                })}
                            </div>
                            <div className="step-actions">
                                <button onClick={proceedToStorage} className="btn btn-primary">
                                    Continue to Storage
                                </button>
                            </div>
                        </div>
                    )}

                    {currentStep === "storage" && (
                        <div className="step-content">
                            <h2>Step 7: Select Storage (Optional)</h2>
                            <p>
                                Choose storage drives for your build. You can select multiple
                                drives, or skip this step.
                            </p>
                            {availableStorage.length === 0 && (
                                <NoParts parts="storage drives" years={yearFilter} />
                            )}
                            <div className="parts-grid">
                                {availableStorage.map((item) => {
                                    const isSelected = build.storage.some((s) => s.id === item.id);
                                    return (
                                        <PartCard
                                            key={item.id}
                                            part={item}
                                            partType="storage"
                                            inBuild={usedPartIds.has(item.id)}
                                            isSelected={isSelected}
                                            onClick={() =>
                                                setActionDialog({
                                                    part: item,
                                                    partType: "storage",
                                                    onSelect: () => toggleStorage(item),
                                                    isSelected,
                                                    canSelect: true,
                                                })
                                            }
                                        />
                                    );
                                })}
                            </div>
                            <div className="step-actions">
                                <button onClick={proceedToPeripherals} className="btn btn-primary">
                                    Continue to Peripherals
                                </button>
                            </div>
                        </div>
                    )}

                    {currentStep === "peripheral" && (
                        <div className="step-content">
                            <h2>Step 8: Select Peripherals (Optional)</h2>
                            <p>
                                Choose peripherals for your build (e.g. optical drives). You can
                                select multiple, or skip this step.
                            </p>
                            {availablePeripherals.length === 0 && (
                                <NoParts parts="peripherals" years={yearFilter} />
                            )}
                            <div className="parts-grid">
                                {availablePeripherals.map((item) => {
                                    const isSelected = build.peripherals.some(
                                        (p) => p.id === item.id,
                                    );
                                    return (
                                        <PartCard
                                            key={item.id}
                                            part={item}
                                            partType="peripheral"
                                            inBuild={usedPartIds.has(item.id)}
                                            isSelected={isSelected}
                                            onClick={() =>
                                                setActionDialog({
                                                    part: item,
                                                    partType: "peripheral",
                                                    onSelect: () => togglePeripheral(item),
                                                    isSelected,
                                                    canSelect: true,
                                                })
                                            }
                                        />
                                    );
                                })}
                            </div>
                            <div className="step-actions">
                                <button onClick={finishBuild} className="btn btn-primary">
                                    Finish Build
                                </button>
                            </div>
                        </div>
                    )}

                    {currentStep === "complete" && (
                        <div className="step-content">
                            <h2>Build Complete!</h2>
                            <p>
                                Your PC build is ready. Review your selected components in the
                                sidebar.
                            </p>
                            <div className="build-summary">
                                <h3>Build Summary</h3>
                                <ul>
                                    <li>
                                        <strong>Year:</strong> {buildYear ?? "Not set"}
                                    </li>
                                    <li>
                                        <strong>Case:</strong> {build.case?.name}
                                    </li>
                                    <li>
                                        <strong>Motherboard:</strong> {build.motherboard?.name}
                                    </li>
                                    <li>
                                        <strong>CPU:</strong> {build.cpu?.name}
                                    </li>
                                    <li>
                                        <strong>RAM:</strong> {build.ram.length} modules,{" "}
                                        {totalRAMCapacity}GB total
                                    </li>
                                    <li>
                                        <strong>PSU:</strong> {build.powerSupply?.name}
                                    </li>
                                    {build.graphicsCard && (
                                        <li>
                                            <strong>GPU:</strong> {build.graphicsCard.name}
                                        </li>
                                    )}
                                    {build.storage.length > 0 && (
                                        <li>
                                            <strong>Storage:</strong> {build.storage.length} drive
                                            {build.storage.length > 1 ? "s" : ""}
                                        </li>
                                    )}
                                    {build.peripherals.length > 0 && (
                                        <li>
                                            <strong>Peripherals:</strong> {build.peripherals.length}{" "}
                                            device
                                            {build.peripherals.length > 1 ? "s" : ""}
                                        </li>
                                    )}
                                </ul>
                            </div>
                            <div className="step-actions">
                                <button
                                    onClick={copyBuildToClipboard}
                                    className={`btn ${copySuccess ? "btn-success" : "btn-primary"}`}
                                    disabled={buildYear === undefined}
                                >
                                    {copySuccess ? "Copied!" : "Copy Build to Clipboard"}
                                </button>
                                {buildYear === undefined && (
                                    <span className="step-hint">
                                        Enter a build year at the top of the page to copy the build.
                                    </span>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {actionDialog && (
                <ComponentActionDialog
                    part={actionDialog.part}
                    isSelected={actionDialog.isSelected}
                    canSelect={actionDialog.canSelect}
                    onSelect={() => {
                        actionDialog.onSelect();
                        setActionDialog(null);
                    }}
                    onViewDetails={() => {
                        setDetailModal({
                            part: actionDialog.part,
                            partType: actionDialog.partType,
                        });
                        setActionDialog(null);
                    }}
                    onClose={() => setActionDialog(null)}
                />
            )}

            {detailModal && (
                <ComponentDetailModal
                    part={detailModal.part}
                    partType={detailModal.partType}
                    inBuild={usedPartIds.has(detailModal.part.id)}
                    onClose={() => setDetailModal(null)}
                />
            )}
        </div>
    );
};
