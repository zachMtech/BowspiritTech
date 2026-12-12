export interface PanelSpec {
  id: string;
  label: string;
  width: number;
  height: number;
  color: string;
}

export interface PlacedPanel extends PanelSpec {
  x: number;
  y: number;
}

export interface SheetLayout {
  sheetNumber: number;
  placed: PlacedPanel[];
  utilization: number;
}

export const SHEET_W = 2440; // Standard 4x8 ft sheet in mm (2440 x 1220)
export const SHEET_H = 1220;

export function packMultiSheet(
  panels: PanelSpec[],
  kerfMm: number,
): {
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
