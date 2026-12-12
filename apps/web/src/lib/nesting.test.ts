import { describe, expect, it } from 'vitest';
import { packMultiSheet, SHEET_H, SHEET_W, type PanelSpec, type PlacedPanel } from './nesting';

function panelsOverlap(a: PlacedPanel, b: PlacedPanel): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

describe('2D Sheet Cut Optimizer (packMultiSheet)', () => {
  const samplePanels: PanelSpec[] = [
    { id: 'p1', label: 'SIDE_L', width: 760, height: 580, color: '#38bdf8' },
    { id: 'p2', label: 'SIDE_R', width: 760, height: 580, color: '#38bdf8' },
    { id: 'p3', label: 'BACK_PNL', width: 880, height: 580, color: '#34d399' },
    { id: 'p4', label: 'SHELF_A', width: 740, height: 420, color: '#f59e0b' },
    { id: 'p5', label: 'SHELF_B', width: 740, height: 420, color: '#f59e0b' },
    { id: 'p6', label: 'TOE_KICK', width: 880, height: 180, color: '#a78bfa' },
    { id: 'p7', label: 'DRAWER_F', width: 520, height: 220, color: '#fb7185' },
  ];

  it('places all panels inside the 2440x1220mm sheet bounds with zero overlaps', () => {
    const result = packMultiSheet(samplePanels, 3.2);
    expect(result.sheets.length).toBeGreaterThanOrEqual(1);

    const totalPlaced = result.sheets.reduce((sum, s) => sum + s.placed.length, 0);
    expect(totalPlaced).toBe(samplePanels.length);

    for (const sheet of result.sheets) {
      for (const p of sheet.placed) {
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.x + p.width).toBeLessThanOrEqual(SHEET_W);
        expect(p.y + p.height).toBeLessThanOrEqual(SHEET_H);
      }

      for (let i = 0; i < sheet.placed.length; i++) {
        for (let j = i + 1; j < sheet.placed.length; j++) {
          expect(panelsOverlap(sheet.placed[i], sheet.placed[j])).toBe(false);
        }
      }
    }
  });

  it('respects panel saw kerf allowance when deciding whether panels fit on one row', () => {
    // Two 1220mm-wide panels fit side-by-side at 0mm CNC kerf (1220 + 1220 = 2440),
    // but require a second row/sheet when 3.2mm panel saw kerf is applied (1220 + 3.2 + 1220 = 2443.2 > 2440).
    const twinWidePanels: PanelSpec[] = [
      { id: 'w1', label: 'WIDE_1', width: 1220, height: 700, color: '#38bdf8' },
      { id: 'w2', label: 'WIDE_2', width: 1220, height: 700, color: '#34d399' },
    ];

    const cnc = packMultiSheet(twinWidePanels, 0);
    expect(cnc.sheets).toHaveLength(1);

    const saw = packMultiSheet(twinWidePanels, 3.2);
    expect(saw.sheets).toHaveLength(2);
  });

  it('overflows cleanly onto additional 4x8 sheets when parts exceed single-sheet area', () => {
    const bulk: PanelSpec[] = Array.from({ length: 12 }, (_, idx) => ({
      id: `bulk-${idx}`,
      label: `DOOR_${idx}`,
      width: 760,
      height: 580,
      color: '#60a5fa',
    }));

    const result = packMultiSheet(bulk, 3.2);
    expect(result.sheets.length).toBeGreaterThan(1);
    expect(result.sheets.map((s) => s.sheetNumber)).toEqual(
      result.sheets.map((_, idx) => idx + 1),
    );
    expect(result.overallUtilization).toBeGreaterThan(0);
    expect(result.overallUtilization).toBeLessThanOrEqual(100);
  });
});
