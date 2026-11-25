import { useEffect, useRef, useState } from "react";
import JsBarcode from "jsbarcode";
import { useReactToPrint } from "react-to-print";
import type { Appointment } from "../types/appointment";

export function AppointmentOdpForm({
    appointment,
    isLoading
}:
    {
        appointment: Appointment;
        isLoading: boolean;
    }) {
    const printRef = useRef(null);

    const handlePrint = useReactToPrint({
        contentRef: printRef,
    });
    if (isLoading) {
        return (
            <div className="space-y-6 animate-in fade-in duration-500 max-w-4xl">
                <div className="p-8 text-center text-slate-500">Loading appointment details...</div>
            </div>
        );
    }

    if (!appointment) {
        return (
            <div className="space-y-6 animate-in fade-in duration-500 max-w-4xl">
                <div className="p-8 text-center text-slate-500">Appointment not found.</div>
            </div>
        );
    }

    return (
        <>
            <div
                id="prescription-print"
                ref={printRef}
                className="w-full min-h-[90mm] bg-white mx-auto text-black flex flex-col"
            >
                <MedicalForm data={appointment} />
            </div>
            <button onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handlePrint();
            }}
                className="w-full bg-green-600 hover:bg-green-700 text-white px-5 py-2 rounded font-sans font-medium text-lg cursor-pointer"
            >
                Print OPD
            </button>
        </>
    );
}

function MedicalForm({ data }: { data: Appointment }) {
    const [patient, setPatient] = useState({
        name: "",
        age: "",
        sex: "",
        weight: "",
        bp: "",
        phone: "",
        date: new Date().toISOString().slice(0, 10),
    });

    const handleChange = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
        setPatient((p) => ({ ...p, [field]: e.target.value }));

    return (
        <div className="w-full font-sans flex flex-col flex-1">
            <style>
                {`
                    @media print {
                        .opd-screen-header {
                            display: none !important;
                        }
                        .opd-print-gap {
                            display: block !important;
                            height: 1in !important;
                            min-height: 1in !important;
                        }
                    }
                `}
            </style>

            {/* Header (shown on website, removed when printed) */}
            <div className="opd-screen-header print:hidden flex justify-between bg-green-600 text-white px-3 py-1 items-center gap-3">
                {/* Logo */}
                <div className="shrink-0 w-12 h-12 rounded-full bg-white flex flex-col items-center justify-center border-2 border-white shadow-sm">
                    <svg viewBox="0 0 24 24" className="w-5 h-5 text-red-600" fill="currentColor">
                        <path
                            d="M12 2l1.5 3.5L17 7l-3.5 1.5L12 12l-1.5-3.5L7 7l3.5-1.5L12 2zM12 12v9M9 15h6M8 18h8"
                            stroke="currentColor"
                            strokeWidth="1"
                            fill="none"
                        />
                    </svg>
                    <span className="text-[7px] font-bold tracking-wider text-green-700 leading-none mt-0.5">
                        DMDC
                    </span>
                </div>

                <div className="flex-1">
                    <h1 className="text-xl md:text-2xl font-bold leading-tight">
                        Dr. Muazzem Medical Diagnostic Center
                    </h1>
                    <p className="text-xs md:text-sm mt-0.5 opacity-95">
                        82/83, 2nd Floor, Assalam Tower, Zoo Road, Mirpur - 1, Dhaka.
                    </p>
                    <div className="flex flex-wrap items-baseline gap-x-4 text-xs md:text-[13px] mt-0.5 opacity-95">
                        <span>Phone: 01787-838001,01313-66603, 01234567899</span>
                        <span>E-mail: dmdc.contact@gmail.com</span>
                    </div>
                </div>
            </div>

            {/* 1.2 inch gap when printed on pre-printed prescription pad */}
            <div className="opd-print-gap hidden print:block shrink-0" style={{ height: '1in' }}></div>

            {/* Patient / Doctor */}
            <div className="grid grid-cols-2 divide-x divide-slate-400 border-b border-slate-400 text-sm">
                <div className="px-3 py-1 flex flex-col">
                    <h2 className="text-[15px] font-bold underline decoration-1 underline-offset-2 mb-3">
                        Patient Details
                    </h2>

                    <div className="flex flex-col gap-y-1 text-slate-800">
                        {/* Name Row */}
                        <div className="flex items-center gap-1 text-[10px]">
                            <span className="font-bold w-12 shrink-0">Name:</span>
                            <input
                                type="text"
                                value={data?.patient?.name}
                                defaultValue={data?.patient?.name}
                                className="bg-transparent border-b border-slate-300 focus:border-green-600 outline-none px-1 py-0 font-sans w-full text-[10px]"
                            />
                        </div>

                        {/* Info Row (Age, Sex, Wt, B/P) */}
                        <div className="flex items-center gap-x-4 gap-y-1 text-[10px]">
                            <span><span className="text-slate-500 text-[10px] font-bold">Age:</span> {data?.patient?.age || "-"}</span>
                            <span><span className="text-slate-500 text-[10px] font-bold">Sex:</span> {data?.patient?.gender || "-"}</span>
                            <span><span className="text-slate-500 text-[10px] font-bold">Wt:</span> {data?.patient?.weight || "-"}</span>
                            <span><span className="text-slate-500 text-[10px] font-bold">B/P:</span> {data?.patient?.bloodPresure || "-"}</span>
                        </div>

                        {/* Phone & Date Row */}
                        <div className="flex items-center gap-2 w-full text-[10px]">
                            <span className="font-semibold w-12 shrink-0">Phone:</span>
                            <span className="px-1">{data?.patient?.phone || "-"}</span>

                            <div className="flex items-center gap-2 ml-auto">
                                <span className="font-semibold">Date:</span>
                                <input
                                    type="date"
                                    value={data?.appointmentDate ? new Date(data.appointmentDate).toISOString().slice(0, 10) : patient.date}
                                    readOnly
                                    onChange={handleChange("date")}
                                    className="bg-transparent border-b border-slate-300 focus:border-green-600 outline-none px-1 py-0 font-sans w-[120px] text-sm"
                                />
                            </div>
                        </div>

                        {/* Barcode */}
                        {data?.patient?.patientId && (
                            <div className="pt-2 pb-1 text-[10px]">
                                <Barcode value={data?.patient?.patientId} />
                            </div>
                        )}
                    </div>
                </div>

                <div className="px-3 py-1 flex flex-col">
                    <h2 className="text-[15px] font-bold underline decoration-1 underline-offset-2 mb-1">
                        Doctor Details
                    </h2>

                    <div className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-1 text-slate-800 items-start">
                        <span className="font-semibold  text-[10px]  leading-tight">Name:</span>
                        <div className="leading-tight px-1  ">
                            <div className="font-bold text-[10px]">
                                {(data?.doctor?.firstName || "") + " " + (data?.doctor?.lastName || "")}
                            </div>
                            <div className="text-[10px] text-slate-600  ">
                                {data?.doctor?.specialization || "none"}
                            </div>
                            <div className="text-[10px] text-slate-600 ">
                                {data?.doctor?.degree}
                            </div>
                        </div>
                    </div>

                    <div className="mt-auto pt-1 text-slate-800 text-[10px]">
                        Call for Serial: <span className="font-bold text-[10px] ml-1">01787-838001,01313-66603</span>
                    </div>
                </div>
            </div>
        </div>
    );
}

function Barcode({ value }: { value: string }) {
    const barcodeRef = useRef<SVGSVGElement>(null);

    useEffect(() => {
        if (barcodeRef.current && value) {
            JsBarcode(barcodeRef.current, value, {
                format: "CODE128",
                width: 1.5,
                height: 40,
                displayValue: true,
                fontSize: 12,
                margin: 0,
                background: "transparent",
                lineColor: "#1e293b",
            });
        }
    }, [value]);

    return (
        <div className="flex flex-col items-start w-fit">
            <svg ref={barcodeRef}></svg>
        </div>
    );
}
