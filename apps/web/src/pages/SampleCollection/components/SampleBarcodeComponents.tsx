import React, { useRef, useEffect } from 'react';
import JsBarcode from 'jsbarcode';

export interface UsedItemInput {
  itemId: string;
  quantity: number;
}

// Reusable SVG Barcode generator using JsBarcode
export const BarcodeSvg: React.FC<{ value: string; width?: number; height?: number }> = ({
  value,
  width = 1.3,
  height = 28
}) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (svgRef.current && value) {
      try {
        JsBarcode(svgRef.current, value, {
          format: 'CODE128',
          width,
          height,
          displayValue: false,
          margin: 0,
          background: 'transparent',
          lineColor: '#000000'
        });
      } catch (err) {
        console.warn('Failed to render barcode:', err);
      }
    }
  }, [value, width, height]);

  return <svg ref={svgRef} className="max-w-full h-auto inline-block" />;
};

// Standard ISO/IEC 18004 Scannable QR Code SVG generator (encodes Bill ID for QR scanners)
export const SampleQrMatrixSvg: React.FC<{ value: string; size?: number }> = ({
  value,
  size = 54
}) => {
  const payload = String(value || '-').trim() || '-';
  const utf8Bytes = Array.from(new TextEncoder().encode(payload)).slice(0, 78);

  // Version 1..4 parameters (Error Correction Level L, single block)
  const versionSpecs = [
    { version: 1, size: 21, dataBytes: 19, ecBytes: 7, align: [] as number[] },
    { version: 2, size: 25, dataBytes: 34, ecBytes: 10, align: [6, 18] },
    { version: 3, size: 29, dataBytes: 55, ecBytes: 15, align: [6, 22] },
    { version: 4, size: 33, dataBytes: 80, ecBytes: 20, align: [6, 26] }
  ];
  const spec =
    versionSpecs.find(s => utf8Bytes.length + 2 <= s.dataBytes) || versionSpecs[3];
  const gridSize = spec.size;

  // 1. Build Byte-mode bit stream (0100 + 8-bit length + bytes + terminator + pad bytes)
  const bits: number[] = [];
  const pushBits = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) {
      bits.push((val >>> i) & 1);
    }
  };
  pushBits(0b0100, 4);
  pushBits(utf8Bytes.length, 8);
  for (const b of utf8Bytes) pushBits(b, 8);

  const maxDataBits = spec.dataBytes * 8;
  const termLen = Math.min(4, maxDataBits - bits.length);
  pushBits(0, termLen);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords: number[] = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    dataCodewords.push(byte);
  }
  let padToggle = true;
  while (dataCodewords.length < spec.dataBytes) {
    dataCodewords.push(padToggle ? 0xec : 0x11);
    padToggle = !padToggle;
  }

  // 2. Reed-Solomon Error Correction over GF(256) (primitive poly 0x11d)
  const exp = new Uint8Array(512);
  const log = new Uint8Array(256);
  let gfVal = 1;
  for (let i = 0; i < 255; i++) {
    exp[i] = gfVal;
    exp[i + 255] = gfVal;
    log[gfVal] = i;
    gfVal <<= 1;
    if (gfVal & 0x100) gfVal ^= 0x11d;
  }
  const gfMul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : exp[log[a] + log[b]]);

  let gen = [1];
  for (let i = 0; i < spec.ecBytes; i++) {
    const nextGen = new Array(gen.length + 1).fill(0);
    for (let j = 0; j < gen.length; j++) {
      nextGen[j] ^= gen[j];
      nextGen[j + 1] ^= gfMul(gen[j], exp[i]);
    }
    gen = nextGen;
  }

  const ecCodewords = new Array(spec.ecBytes).fill(0);
  for (const byte of dataCodewords) {
    const factor = byte ^ ecCodewords[0];
    ecCodewords.shift();
    ecCodewords.push(0);
    if (factor !== 0) {
      for (let j = 0; j < spec.ecBytes; j++) {
        ecCodewords[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }

  const allCodewords = [...dataCodewords, ...ecCodewords];
  const allBits: number[] = [];
  for (const cw of allCodewords) {
    for (let i = 7; i >= 0; i--) allBits.push((cw >>> i) & 1);
  }

  // 3. Initialize matrix & function patterns
  const modules: boolean[][] = Array.from({ length: gridSize }, () =>
    Array(gridSize).fill(false)
  );
  const isFunction: boolean[][] = Array.from({ length: gridSize }, () =>
    Array(gridSize).fill(false)
  );

  const setFunctionModule = (r: number, c: number, dark: boolean) => {
    if (r >= 0 && r < gridSize && c >= 0 && c < gridSize) {
      modules[r][c] = dark;
      isFunction[r][c] = true;
    }
  };

  // Finder patterns + separators
  const drawFinder = (topR: number, leftC: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const inFinder = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const dark =
          inFinder &&
          (dr === 0 ||
            dr === 6 ||
            dc === 0 ||
            dc === 6 ||
            (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        setFunctionModule(topR + dr, leftC + dc, dark);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, gridSize - 7);
  drawFinder(gridSize - 7, 0);

  // Timing patterns
  for (let i = 8; i < gridSize - 8; i++) {
    setFunctionModule(6, i, i % 2 === 0);
    setFunctionModule(i, 6, i % 2 === 0);
  }

  // Alignment pattern for Version >= 2
  if (spec.align.length > 1) {
    const center = spec.align[1];
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dist = Math.max(Math.abs(dr), Math.abs(dc));
        setFunctionModule(center + dr, center + dc, dist !== 1);
      }
    }
  }

  // Reserve format info & dark module
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) {
      setFunctionModule(8, i, false);
      setFunctionModule(i, 8, false);
    }
  }
  for (let i = 0; i < 8; i++) {
    setFunctionModule(8, gridSize - 1 - i, false);
  }
  for (let i = 0; i < 7; i++) {
    setFunctionModule(gridSize - 1 - i, 8, false);
  }
  setFunctionModule(gridSize - 8, 8, true);

  // 4. Zigzag data placement with Mask 0 ((r + c) % 2 === 0)
  let bitIndex = 0;
  let upward = true;
  for (let rightCol = gridSize - 1; rightCol >= 1; rightCol -= 2) {
    if (rightCol === 6) rightCol = 5;
    for (let step = 0; step < gridSize; step++) {
      const r = upward ? gridSize - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = rightCol - dc;
        if (!isFunction[r][c]) {
          const dataBit = bitIndex < allBits.length ? allBits[bitIndex++] === 1 : false;
          const maskBit = (r + c) % 2 === 0;
          modules[r][c] = dataBit !== maskBit;
        }
      }
    }
    upward = !upward;
  }

  // 5. Write Format Information for Level L (01) and Mask 0 (000) -> 0x77c4 (MSB=14, LSB=0)
  const formatBits = 0x77c4;
  const getFmtBit = (bitPos: number) => ((formatBits >>> bitPos) & 1) === 1;
  for (let c = 0; c <= 5; c++) modules[8][c] = getFmtBit(14 - c);
  modules[8][7] = getFmtBit(8);
  modules[8][8] = getFmtBit(7);
  modules[7][8] = getFmtBit(6);
  for (let r = 0; r <= 5; r++) modules[r][8] = getFmtBit(r);
  for (let i = 0; i < 7; i++) modules[gridSize - 1 - i][8] = getFmtBit(14 - i);
  for (let i = 0; i < 8; i++) modules[8][gridSize - 8 + i] = getFmtBit(7 - i);

  return (
    <svg
      width={size}
      height={size}
      viewBox={`-2 -2 ${gridSize + 4} ${gridSize + 4}`}
      shapeRendering="crispEdges"
      className="shrink-0 block"
    >
      <rect x={-2} y={-2} width={gridSize + 4} height={gridSize + 4} fill="#ffffff" />
      {modules.map((row, rIdx) =>
        row.map((filled, cIdx) =>
          filled ? (
            <rect key={`${rIdx}-${cIdx}`} x={cIdx} y={rIdx} width={1} height={1} fill="#000000" />
          ) : null
        )
      )}
    </svg>
  );
};

// Helper to format sex as single letter M/F matching sticker standard
export const formatLabelSex = (gender?: string) => {
  if (!gender) return '-';
  const g = String(gender).trim().toUpperCase();
  if (g.startsWith('M')) return 'M';
  if (g.startsWith('F')) return 'F';
  return g.charAt(0);
};

// Reusable Patient Label Sticker matching the physical thermal label design
export interface PatientLabelStickerProps {
  patientName: string;
  patientAge: string | number;
  patientSex: string;
  patientPhone: string;
  patientId: string;
  billNo: string;
  qrSize?: number;
}

export const PatientLabelSticker: React.FC<PatientLabelStickerProps> = ({
  patientName,
  patientAge,
  patientSex,
  patientPhone,
  patientId,
  billNo,
  qrSize = 44
}) => {
  console.log(qrSize);
  return (
    <div
      className="patient-label-sticker"
      style={{
        width: '100%',
        maxWidth: '280px',
        boxSizing: 'border-box',
        backgroundColor: '#ffffff',
        color: '#000000',
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '3mm 4mm',
        textAlign: 'left',
        userSelect: 'none',
        lineHeight: 1.3
      }}
    >
      {/* Line 1: PTN Name */}
      <div
        style={{
          fontSize: '11pt',
          fontWeight: 700,
          color: '#000000',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }}
      >
        <span>PTN Name : </span>
        <span>{patientName || '-'}</span>
      </div>

      {/* Middle Section: Lines 2 & 3 on left, QR Code on right */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          width: '100%',
          marginTop: '1.5mm',
          marginBottom: '1.5mm'
        }}
      >
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '1.5mm' }}>
          {/* Line 2: Age & Sex */}
          <div
            style={{
              fontSize: '11pt',
              fontWeight: 700,
              color: '#000000',
              display: 'flex',
              alignItems: 'baseline'
            }}
          >
            <span>Age: {patientAge !== undefined && patientAge !== null && patientAge !== '' ? patientAge : '-'}</span>
            <span style={{ display: 'inline-block', width: '14px' }}>&nbsp;</span>
            <span>Sex: {patientSex || '-'}</span>
          </div>

          {/* Line 3: Phone */}
          <div
            style={{
              fontSize: '11pt',
              fontWeight: 700,
              color: '#000000',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
          >
            <span>Phone : </span>
            <span>{patientPhone || '-'}</span>
          </div>
        </div>

        {/* QR Code aligned to the right of lines 2 & 3 */}
        {/* {qrSize > 0 && billNo && billNo !== '-' && billNo !== 'N/A' && (
          <div style={{ flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <SampleQrMatrixSvg value={billNo} size={qrSize} />
          </div>
        )} */}
      </div>

      {/* Line 4: PTN ID */}
      <div
        style={{
          fontSize: '11pt',
          fontWeight: 700,
          color: '#000000',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }}
      >
        <span>PTN ID : </span>
        <span>{patientId || '-'}</span>
      </div>

      {/* Line 5: Bill ID */}
      <div
        style={{
          fontSize: '11pt',
          fontWeight: 700,
          color: '#000000',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }}
      >
        <span>Bill ID : </span>
        <span>{billNo || '-'}</span>
      </div>
    </div>
  );
};

// Helper to format items used for a sample
export const getSampleItemsSummary = (sample: any) => {
  if (!sample.inventoryItems || sample.inventoryItems.length === 0) {
    return 'No equipment logged';
  }
  const map = new Map<string, { name: string; quantity: number }>();
  for (const si of sample.inventoryItems) {
    const key = si.itemId || si.item?.id || si.id;
    const name = si.item?.name || 'Equipment';
    const qty = Number(si.quantity) || 0;
    const existing = map.get(key);
    if (existing) {
      existing.quantity += qty;
    } else {
      map.set(key, { name, quantity: qty });
    }
  }
  return Array.from(map.values())
    .map(i => `${i.quantity}x ${i.name}`)
    .join(', ');
};

interface SamplePrintLabelsProps {
  printRef: React.RefObject<HTMLDivElement | null>;
  singlePrintRef: React.RefObject<HTMLDivElement | null>;
  initialized: boolean;
  samples: any[];
  billing: any;
  singleSampleToPrint: any | null;
  allCollectionItems?: Array<{ id: string; name: string; unit?: string; quantity: number }>;
  totalCollectionItemsCount?: number;
}

export const SamplePrintLabels: React.FC<SamplePrintLabelsProps> = ({
  printRef,
  singlePrintRef,
  initialized,
  samples,
  billing,
  singleSampleToPrint,
  allCollectionItems
}) => {
  // Build barcode labels: 1 barcode per item used
  const itemsToPrint = React.useMemo(() => {
    if (!initialized) return [];

    const items: Array<{ id: string; name?: string }> = [];

    // Prioritize allCollectionItems if provided, expanding by item.quantity
    if (allCollectionItems && allCollectionItems.length > 0) {
      for (const item of allCollectionItems) {
        const qty = Math.max(0, Number(item.quantity) || 0);
        for (let q = 0; q < qty; q++) {
          items.push({ id: `${item.id}-${q}`, name: item.name });
        }
      }
    } else if (samples && Array.isArray(samples)) {
      // Alternatively expand from samples.inventoryItems
      for (const sample of samples) {
        if (sample.inventoryItems && Array.isArray(sample.inventoryItems)) {
          for (const si of sample.inventoryItems) {
            const qty = Math.max(0, Number(si.quantity) || 0);
            for (let q = 0; q < qty; q++) {
              items.push({ id: `${sample.id}-${si.id || si.itemId}-${q}`, name: si.item?.name });
            }
          }
        }
      }
    }

    // If items are used (e.g. 6 items used), print exactly those 6 barcodes
    if (items.length > 0) {
      return items;
    }

    // Fallback if no equipment/items have been logged yet: 1 barcode per sample test
    return (samples || []).map((sample: any, idx: number) => ({
      id: sample.id || `sample-${idx}`
    }));
  }, [initialized, allCollectionItems, samples]);

  return (
    <>
      {/* Hidden Print Area - All Barcodes */}
      <div className="hidden">
        <div ref={printRef} id="print-barcode">
          {initialized &&
            itemsToPrint.map((sampleItem: any, idx: number) => {
              const patientName =
                billing.patient?.name ||
                `${billing.patient?.firstName || ''} ${billing.patient?.lastName || ''}`.trim() ||
                '-';
              const patientAge =
                billing.patient?.age !== undefined && billing.patient?.age !== null && billing.patient?.age !== ''
                  ? String(billing.patient.age)
                  : '-';
              const patientSex = formatLabelSex(billing.patient?.gender);
              const patientPhone =
                billing.patient?.phone || billing.patient?.contactNumber || '-';
              const patientId = billing.patient?.patientId || '-';
              const billNo = billing.billNumber || '-';

              return (
                <div key={sampleItem.id || idx} className="barcode-label">
                  <div className="w-full h-full flex items-center justify-center p-0.5">
                    <PatientLabelSticker
                      patientName={patientName}
                      patientAge={patientAge}
                      patientSex={patientSex}
                      patientPhone={patientPhone}
                      patientId={patientId}
                      billNo={billNo}
                      qrSize={44}
                    />
                  </div>
                </div>
              );
            })}
        </div>
      </div>

      {/* Hidden Print Area - Single Sample Barcode */}
      <div className="hidden">
        <div ref={singlePrintRef} id="print-single-barcode">
          {singleSampleToPrint && (
            <div className="barcode-label">
              <div className="w-full h-full flex items-center justify-center p-0.5">
                <PatientLabelSticker
                  patientName={
                    billing.patient?.name ||
                    `${billing.patient?.firstName || ''} ${billing.patient?.lastName || ''}`.trim() ||
                    '-'
                  }
                  patientAge={
                    billing.patient?.age !== undefined && billing.patient?.age !== null && billing.patient?.age !== ''
                      ? String(billing.patient.age)
                      : '-'
                  }
                  patientSex={formatLabelSex(billing.patient?.gender)}
                  patientPhone={billing.patient?.phone || billing.patient?.contactNumber || '-'}
                  patientId={billing.patient?.patientId || '-'}
                  billNo={billing.billNumber || '-'}
                  qrSize={44}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

