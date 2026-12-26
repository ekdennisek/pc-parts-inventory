import React from "react";
import type {
    CPU,
    Motherboard,
    PowerSupply,
    GraphicsCard,
    RAM,
    Case,
    Storage,
    Peripheral,
    PartType,
} from "../types";
import { getSocketColor } from "../types";
import "./DetailedPartCard.css";

const CheckIcon = () => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <circle cx="12" cy="12" r="10" />
        <polyline points="9 12 11 14 15 10" />
    </svg>
);

const XIcon = () => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <circle cx="12" cy="12" r="10" />
        <line x1="15" y1="9" x2="9" y2="15" />
        <line x1="9" y1="9" x2="15" y2="15" />
    </svg>
);

const BoxIcon = () => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        <path d="M21 8 12 3 3 8v8l9 5 9-5V8z" />
        <polyline points="3 8 12 13 21 8" />
        <line x1="12" y1="13" x2="12" y2="21" />
    </svg>
);

interface DetailedPartCardProps {
    part: CPU | Motherboard | PowerSupply | GraphicsCard | RAM | Case | Storage | Peripheral;
    partType: PartType;
    inBuild?: boolean;
    onClick?: () => void;
}

export const DetailedPartCard: React.FC<DetailedPartCardProps> = ({
    part,
    partType,
    inBuild,
    onClick,
}) => {
    const socket =
        partType === "cpu"
            ? (part as CPU).socket
            : partType === "motherboard"
              ? (part as Motherboard).socket
              : undefined;
    const socketColorClass = socket ? `socket-${getSocketColor(socket)}` : "";

    const renderSpecifications = () => {
        switch (partType) {
            case "cpu": {
                const cpu = part as CPU;
                return (
                    <>
                        <div className="spec-item">
                            <span className="spec-label">Cores/Threads</span>
                            <span className="spec-value">
                                {cpu.cores}/{cpu.threads}
                            </span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Base Clock</span>
                            <span className="spec-value">{cpu.baseClock} GHz</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Boost Clock</span>
                            <span className="spec-value">
                                {cpu.boostClock ? `${cpu.boostClock} GHz` : "-"}
                            </span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Socket</span>
                            <span className="spec-value">{cpu.socket}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">TDP</span>
                            <span className="spec-value">{cpu.tdp ? `${cpu.tdp} W` : "-"}</span>
                        </div>
                    </>
                );
            }

            case "motherboard": {
                const mb = part as Motherboard;
                return (
                    <>
                        <div className="spec-item">
                            <span className="spec-label">Socket</span>
                            <span className="spec-value">{mb.socket}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Form Factor</span>
                            <span className="spec-value">{mb.formFactor}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Chipset</span>
                            <span className="spec-value">{mb.chipset}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Memory Slots</span>
                            <span className="spec-value">{mb.memorySlots}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Memory Type</span>
                            <span className="spec-value">{mb.memoryTypes.join(" / ")}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Max Memory</span>
                            <span className="spec-value">{mb.maxMemory} GB</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">I/O Shield</span>
                            <span className="spec-value">{mb.ioShield ? "Yes" : "No"}</span>
                        </div>
                    </>
                );
            }

            case "powerSupply": {
                const psu = part as PowerSupply;
                return (
                    <>
                        <div className="spec-item">
                            <span className="spec-label">Wattage</span>
                            <span className="spec-value">{psu.wattage}W</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Efficiency</span>
                            <span className="spec-value">{psu.efficiency ?? "-"}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Modular</span>
                            <span className="spec-value">{psu.modular ? "Yes" : "No"}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Form Factor</span>
                            <span className="spec-value">{psu.formFactor}</span>
                        </div>
                    </>
                );
            }

            case "graphicsCard": {
                const gpu = part as GraphicsCard;
                return (
                    <>
                        <div className="spec-item">
                            <span className="spec-label">Memory</span>
                            <span className="spec-value">
                                {gpu.memory} GB {gpu.memoryType}
                            </span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Core Clock</span>
                            <span className="spec-value">
                                {gpu.coreClock ? `${gpu.coreClock} MHz` : "-"}
                            </span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Boost Clock</span>
                            <span className="spec-value">
                                {gpu.boostClock ? `${gpu.boostClock} MHz` : "-"}
                            </span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Power</span>
                            <span className="spec-value">
                                {gpu.powerConsumption ? `${gpu.powerConsumption}W` : "-"}
                            </span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Interface</span>
                            <span className="spec-value">{gpu.interface}</span>
                        </div>
                    </>
                );
            }

            case "ram": {
                const memory = part as RAM;
                return (
                    <>
                        <div className="spec-item">
                            <span className="spec-label">Capacity</span>
                            <span className="spec-value">{memory.capacity} GB</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Type</span>
                            <span className="spec-value">{memory.type}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Speed</span>
                            <span className="spec-value">{memory.speed} MT/s</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Timings</span>
                            <span className="spec-value">{memory.timings ?? "-"}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Voltage</span>
                            <span className="spec-value">
                                {memory.voltage ? `${memory.voltage}V` : "-"}
                            </span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Form Factor</span>
                            <span className="spec-value">{memory.formFactor}</span>
                        </div>
                    </>
                );
            }

            case "case": {
                const pcCase = part as Case;
                return (
                    <>
                        <div className="spec-item">
                            <span className="spec-label">Form Factors</span>
                            <span className="spec-value">
                                {pcCase.supportedFormFactors.join(", ")}
                            </span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">5.25" Bays</span>
                            <span className="spec-value">{pcCase.external525Drives}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">3.5" Bays</span>
                            <span className="spec-value">{pcCase.external35Drives}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Glass Panel</span>
                            <span className="spec-value">{pcCase.glassPanel ? "Yes" : "No"}</span>
                        </div>
                    </>
                );
            }

            case "storage": {
                const storageDevice = part as Storage;
                return (
                    <>
                        <div className="spec-item">
                            <span className="spec-label">Capacity</span>
                            <span className="spec-value">
                                {storageDevice.capacity >= 1000
                                    ? `${storageDevice.capacity / 1000} TB`
                                    : `${storageDevice.capacity} GB`}
                            </span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Type</span>
                            <span className="spec-value">{storageDevice.type}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Form Factor</span>
                            <span className="spec-value">{storageDevice.formFactor}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Interface</span>
                            <span className="spec-value">{storageDevice.interface}</span>
                        </div>
                        {storageDevice.readSpeed && (
                            <div className="spec-item">
                                <span className="spec-label">Read</span>
                                <span className="spec-value">{storageDevice.readSpeed} MB/s</span>
                            </div>
                        )}
                        {storageDevice.writeSpeed && (
                            <div className="spec-item">
                                <span className="spec-label">Write</span>
                                <span className="spec-value">{storageDevice.writeSpeed} MB/s</span>
                            </div>
                        )}
                        {storageDevice.rpm && (
                            <div className="spec-item">
                                <span className="spec-label">RPM</span>
                                <span className="spec-value">{storageDevice.rpm}</span>
                            </div>
                        )}
                    </>
                );
            }

            case "peripheral": {
                const peripheral = part as Peripheral;
                return (
                    <>
                        <div className="spec-item">
                            <span className="spec-label">Form Factor</span>
                            <span className="spec-value">{peripheral.formFactor}</span>
                        </div>
                        <div className="spec-item">
                            <span className="spec-label">Interface</span>
                            <span className="spec-value">{peripheral.interface}</span>
                        </div>
                    </>
                );
            }
        }
    };

    return (
        <div
            className={`detailed-part-card ${socketColorClass}${inBuild ? " in-build" : ""}${onClick ? " clickable" : ""}`}
            onClick={onClick}
        >
            {inBuild && <div className="in-build-watermark" />}
            {part.releaseYear && (
                <div className="part-year-badge" data-type={partType}>
                    {part.releaseYear}
                </div>
            )}
            <div className="part-header">
                <h3 className="part-name">{part.name}</h3>
                <span className="part-brand">{part.brand}</span>
            </div>
            {(part.condition || part.box) && (
                <div className="part-status-row">
                    {part.condition && (
                        <div className="part-condition-status" data-condition={part.condition}>
                            {part.condition === "working" ? (
                                <>
                                    <CheckIcon /> Working
                                </>
                            ) : (
                                <>
                                    <XIcon /> Defective
                                </>
                            )}
                        </div>
                    )}
                    {part.box && (
                        <div className="part-box-status">
                            <BoxIcon /> Original box
                        </div>
                    )}
                </div>
            )}
            {part.description && <div className="part-description">{part.description}</div>}
            <div className="specifications">{renderSpecifications()}</div>
        </div>
    );
};
