import React from 'react';
import { PatientLabelSticker, formatLabelSex } from '../SampleCollection/components/SampleBarcodeComponents';

export interface LabelPrintProps {
    patient: {
        id?: string;
        patientId: string;
        name: string;
        gender: string;
        age: number | string;
        phone: string;
        address?: string;
        bloodGroup?: string;
        emergencyContactPhone?: string;
    };
    selectedBill?: {
        id?: string;
        billNumber: string;
        createdAt?: string;
        billingType?: string;
        tests?: Array<{ id: string; name: string }>;
    } | null;
    copies?: number;
    includeTestsOnSticker?: boolean;
    includeQrCode?: boolean;
}

export const LabelPrint = React.forwardRef<HTMLDivElement, LabelPrintProps>(
    ({ patient, selectedBill, copies = 1, includeTestsOnSticker = false, includeQrCode = true }, ref) => {
        if (!patient) return null;

        const copiesList = Array.from({ length: Math.max(1, copies) }, (_, i) => i);

        const patientName = patient.name || '-';
        const patientSex = formatLabelSex(patient.gender);
        const patientAge = patient.age !== undefined && patient.age !== null && patient.age !== '' ? String(patient.age) : '-';
        const patientPhone = patient.phone || 'N/A';
        const patientId = patient.patientId || '-';
        const billNo = selectedBill?.billNumber || 'N/A';

        return (
            <div id="label-print-root" ref={ref} className="bg-white text-black">
                <style type="text/css" media="print">
                    {`
                        @page {
                            size: 75mm 50mm !important;
                            margin: 0 !important;
                        }
                        html, body {
                            width: 75mm !important;
                            height: 50mm !important;
                            margin: 0 !important;
                            padding: 0 !important;
                            background: #ffffff !important;
                            color: #000000 !important;
                            -webkit-print-color-adjust: exact !important;
                            print-color-adjust: exact !important;
                            font-family: Arial, Helvetica, sans-serif !important;
                        }
                        * {
                            box-sizing: border-box !important;
                        }
                        #label-print-root {
                            display: block !important;
                            visibility: visible !important;
                            margin: 0 !important;
                            padding: 0 !important;
                            width: 75mm !important;
                            background: #ffffff !important;
                        }
                        .label-sticker-sheet {
                            width: 75mm !important;
                            height: 50mm !important;
                            max-width: 75mm !important;
                            max-height: 50mm !important;
                            padding: 3.5mm 4mm !important;
                            margin: 0 !important;
                            box-sizing: border-box !important;
                            page-break-after: always !important;
                            break-after: page !important;
                            display: flex !important;
                            flex-direction: column !important;
                            justify-content: space-between !important;
                            background: #ffffff !important;
                            color: #000000 !important;
                            overflow: hidden !important;
                        }
                        .label-sticker-sheet:last-child {
                            page-break-after: avoid !important;
                            break-after: avoid !important;
                        }
                    `}
                </style>

                {copiesList.map((copyIdx) => (
                    <div key={copyIdx} className="label-sticker-sheet">
                        <PatientLabelSticker
                            patientName={patientName}
                            patientAge={patientAge}
                            patientSex={patientSex}
                            patientPhone={patientPhone}
                            patientId={patientId}
                            billNo={billNo}
                            qrSize={includeQrCode ? 44 : 0}
                        />

                        {/* Optional Tests line if enabled */}
                        {includeTestsOnSticker && selectedBill?.tests && selectedBill.tests.length > 0 && (
                            <div
                                style={{
                                    fontSize: '7.5pt',
                                    fontWeight: 'bold',
                                    color: '#222222',
                                    borderTop: '0.5px solid #666666',
                                    paddingTop: '1mm',
                                    marginTop: '1mm',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    lineHeight: 1.2,
                                }}
                            >
                                Tests: {selectedBill.tests.map((t: any) => t.name).join(', ')}
                            </div>
                        )}
                    </div>
                ))}
            </div>
        );
    }
);

LabelPrint.displayName = 'LabelPrint';

