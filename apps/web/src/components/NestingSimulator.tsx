import { useMemo, useState } from 'react';
import { Plus, RotateCcw, Scissors } from 'lucide-react';

interface PanelSpec {
  id: string;
  label: string;
  width: number;
  height: number;
  color: string;
}

interface PlacedPanel extends PanelSpec {
  x: number;
  y: number;
}

interface SheetLayout {
  sheetNumber: number;
  placed: PlacedPanel[];
  utilization: number;
}

const SHEET_W = 2440; // Standard 4x8 ft sheet in mm (2440 x 1220)
const SHEET_H = 1220;

const INITIAL_PANELS: PanelSpec[] = [
  { id: 'p1', label: 'SIDE_L', width: 760, height: 580, color: '#38bdf8' },
  { id: 'p2', label: 'SIDE_R', width: 760, height: 580, color: '#38bdf8' },
  { id: 'p3', label: 'BACK_PNL', width: 880, height: 580, color: '#34d399' },
  { id: 'p4', label: 'SHELF_A', width: 740, height: 420, color: '#f59e0b' },
  { id: 'p5', label: 'SHELF_B', width: 740, height: 420, color: '#f59e0b' },
  { id: 'p6', label: 'TOE_KICK', width: 880, height: 180, color: '#a78bfa' },
  { id: 'p7', label: 'DRAWER_F', width: 520, height: 220, color: '#fb7185' },
];

const EXTRA_PRESETS: Omit<PanelSpec, 'id'>[] = [
  { label: 'DIVIDER', width: 620, height: 340, color: '#22d3ee' },
  { label: 'END_CAP', width: 560, height: 420, color: '#fbbf24' },
  { label: 'STRETCHER', width: 760, height: 180, color: '#34d399' },
  { label: 'DOOR_PNL', width: 680, height: 520, color: '#60a5fa' },
];

function packMultiSheet(panels: PanelSpec[], kerfMm: number): {
  sheets: SheetLayout[];
  overallUtilization: number;
} {
  // Best-Fit Decreasing height guillotine-strip heuristic across as many 4x8 ft sheets as needed
  const sorted = [...panels].sort((a, b) => b.height - a.height || b.width - a.width);

  interface WorkingSheet {
    shelves: { y: number; height: number; cursorX: number }[];
    placed: PlacedPanel[];
  }

  const workingSheets: WorkingSheet[] = [];

  for (const panel of sorted) {
    let placedOnExisting = false;

    for (const sheet of workingSheets) {
      let bestShelfIndex = -1;
      let bestRemaining = Number.POSITIVE_INFINITY;

      for (let i = 0; i < sheet.shelves.length; i++) {
        const shelf = sheet.shelves[i];
        const nextX = shelf.cursorX === 0 ? 0 : shelf.cursorX + kerfMm;
        const remaining = SHEET_W - (nextX + panel.width);
        if (panel.height <= shelf.height && remaining >= 0 && remaining < bestRemaining) {
          bestShelfIndex = i;
          bestRemaining = remaining;
        }
      }

      if (bestShelfIndex !== -1) {
        const shelf = sheet.shelves[bestShelfIndex];
        const x = shelf.cursorX === 0 ? 0 : shelf.cursorX + kerfMm;
        sheet.placed.push({ ...panel, x, y: shelf.y });
        shelf.cursorX = x + panel.width;
        placedOnExisting = true;
        break;
      }

      const last = sheet.shelves[sheet.shelves.length - 1];
      const nextY = last ? last.y + last.height + kerfMm : 0;
      if (nextY + panel.height <= SHEET_H && panel.width <= SHEET_W) {
        sheet.shelves.push({ y: nextY, height: panel.height, cursorX: panel.width });
        sheet.placed.push({ ...panel, x: 0, y: nextY });
        placedOnExisting = true;
        break;
      }
    }

    if (!placedOnExisting && panel.width <= SHEET_W && panel.height <= SHEET_H) {
      workingSheets.push({
        shelves: [{ y: 0, height: panel.height, cursorX: panel.width }],
        placed: [{ ...panel, x: 0, y: 0 }],
      });
    }
  }

  const sheets: SheetLayout[] = workingSheets.map((ws, idx) => {
    const usedArea = ws.placed.reduce((acc, p) => acc + p.width * p.height, 0);
    return {
      sheetNumber: idx + 1,
      placed: ws.placed,
      utilization: (usedArea / (SHEET_W * SHEET_H)) * 100,
    };
  });

  const totalUsed = sheets.reduce(
    (sum, s) => sum + s.placed.reduce((acc, p) => acc + p.width * p.height, 0),
    0,
  );
  const totalBoardArea = Math.max(sheets.length, 1) * SHEET_W * SHEET_H;
  const overallUtilization = (totalUsed / totalBoardArea) * 100;

  return { sheets, overallUtilization };
}

export function NestingSimulator() {
  const [tool, setTool] = useState<'saw' | 'cnc'>('saw');
  const [panels, setPanels] = useState<PanelSpec[]>(INITIAL_PANELS);
  const [extraCount, setExtraCount] = useState(0);

  const kerfMm = tool === 'saw' ? 3.2 : 0;
  const result = useMemo(() => packMultiSheet(panels, kerfMm), [panels, kerfMm]);

  const addPanel = () => {
    const preset = EXTRA_PRESETS[extraCount % EXTRA_PRESETS.length];
    setPanels((prev) => [
      ...prev,
      {
        ...preset,
        id: `extra-${Date.now()}-${extraCount}`,
        label: `${preset.label}_${extraCount + 1}`,
      },
    ]);
    setExtraCount((c) => c + 1);
  };

  const reset = () => {
    setPanels(INITIAL_PANELS);
    setExtraCount(0);
  };

  return (
    <div className="sim-box">
      <div className="sim-header">
        <div>
          <div className="eyebrow mono" style={{ marginBottom: 4 }}>
            <Scissors size={14} />
            Live Algorithm Demo · BoardNestingAPI Concept
          </div>
          <h4 style={{ margin: 0, fontSize: '1.04rem' }}>2D Sheet Cut Optimizer (4×8 ft · 2440×1220mm)</h4>
        </div>

        <div className="sim-controls">
          <button
            type="button"
            className={`filter-pill mono ${tool === 'saw' ? 'active' : ''}`}
            onClick={() => setTool('saw')}
          >
            Panel Saw (3.2mm kerf)
          </button>
          <button
            type="button"
            className={`filter-pill mono ${tool === 'cnc' ? 'active' : ''}`}
            onClick={() => setTool('cnc')}
          >
            CNC Router (0mm kerf)
          </button>
          <button type="button" className="filter-pill mono" onClick={addPanel}>
            <Plus size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
            Add Panel
          </button>
          <button type="button" className="filter-pill mono" onClick={reset} title="Reset sheet">
            <RotateCcw size={13} style={{ verticalAlign: '-2px' }} />
          </button>
        </div>
      </div>

      <div className="sim-metrics mono">
        <span>
          Parts: <strong>{panels.length}</strong>
        </span>
        <span>
          4×8 Sheets Needed: <strong style={{ color: 'var(--accent)' }}>{result.sheets.length}</strong>
        </span>
        <span>
          Overall Yield: <strong style={{ color: 'var(--green)' }}>{result.overallUtilization.toFixed(1)}%</strong>
        </span>
        <span>
          Kerf Allowance: <strong style={{ color: 'var(--amber)' }}>{kerfMm.toFixed(1)} mm</strong>
        </span>
      </div>

      <div className="sheets-stack">
        {result.sheets.map((sheet) => (
          <div key={sheet.sheetNumber} className="sheet-frame">
            <div className="sheet-frame-bar mono">
              <span>
                <strong>Sheet {sheet.sheetNumber}</strong> of {result.sheets.length} · 4×8 ft (2440 × 1220 mm)
              </span>
              <span>
                {sheet.placed.length} parts · <strong style={{ color: 'var(--green)' }}>{sheet.utilization.toFixed(1)}%</strong> used
              </span>
            </div>

            <svg
              viewBox={`-40 -52 ${SHEET_W + 80} ${SHEET_H + 92}`}
              width="100%"
              style={{
                display: 'block',
                background: '#060a12',
                borderRadius: 10,
                maxHeight: 280,
              }}
              role="img"
              aria-label={`4x8 foot sheet ${sheet.sheetNumber} cut layout`}
            >
              {/* Dimension labels */}
              <text
                x={SHEET_W / 2}
                y={-18}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize={34}
                fontFamily="JetBrains Mono, monospace"
              >
                2440 mm (8 ft)
              </text>
              <text
                x={SHEET_W / 2}
                y={SHEET_H + 34}
                textAnchor="middle"
                fill="#64748b"
                fontSize={28}
                fontFamily="JetBrains Mono, monospace"
              >
                4×8 ft Raw Sheet Boundary · Dashed area = remaining offcut
              </text>

              {/* Outer 4x8 board outline */}
              <rect
                x={0}
                y={0}
                width={SHEET_W}
                height={SHEET_H}
                fill="#0b1220"
                stroke="#f59e0b"
                strokeWidth={10}
                rx={6}
              />

              {/* Subtle 1-foot reference grid lines */}
              {[1, 2, 3, 4, 5, 6, 7].map((ft) => (
                <line
                  key={`v-${ft}`}
                  x1={ft * 305}
                  y1={0}
                  x2={ft * 305}
                  y2={SHEET_H}
                  stroke="#1e293b"
                  strokeWidth={2}
                  strokeDasharray="12 12"
                />
              ))}
              {[1, 2, 3].map((ft) => (
                <line
                  key={`h-${ft}`}
                  x1={0}
                  y1={ft * 305}
                  x2={SHEET_W}
                  y2={ft * 305}
                  stroke="#1e293b"
                  strokeWidth={2}
                  strokeDasharray="12 12"
                />
              ))}

              {/* Placed cut panels */}
              {sheet.placed.map((p) => (
                <g key={p.id}>
                  <rect
                    x={p.x + 6}
                    y={p.y + 6}
                    width={Math.max(p.width - 12, 4)}
                    height={Math.max(p.height - 12, 4)}
                    rx={8}
                    fill={p.color}
                    fillOpacity={0.22}
                    stroke={p.color}
                    strokeWidth={6}
                  />
                  <text
                    x={p.x + 28}
                    y={p.y + 68}
                    fill="#f8fafc"
                    fontSize={44}
                    fontFamily="JetBrains Mono, monospace"
                    fontWeight={600}
                  >
                    {p.label}
                  </text>
                  <text
                    x={p.x + 28}
                    y={p.y + 122}
                    fill="#cbd5e1"
                    fontSize={34}
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {p.width}×{p.height}mm
                  </text>
                </g>
              ))}
            </svg>
          </div>
        ))}
      </div>
    </div>
  );
}
