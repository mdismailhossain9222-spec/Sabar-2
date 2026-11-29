// Size measurements per product (in inches).
// Columns: SIZE | CHEST | LENGTH | SLEEVES LENGTH (WITH FEATHER) | ARM HOLE
// Some products have different column sets; do not normalise.

export type SizeChartRow = {
  size: "S" | "M" | "L";
  chest: number;
  length: number;
  sleevesLength: number;
  armHole: number;
  // Product-specific optional fields (not all products have every field)
  waist?: number;
  "with Feather"?: number;
};

// Eclat size chart
export const eclatChart: SizeChartRow[] = [
  { size: "S", chest: 40, length: 25, sleevesLength: 20, armHole: 16 },
  { size: "M", chest: 42, length: 25, sleevesLength: 20, armHole: 16 },
  { size: "L", chest: 44, length: 26, sleevesLength: 22, armHole: 19 },
];

// Black-Swan size chart
export const blackSwanChart: SizeChartRow[] = [
  { size: "S", chest: 38, length: 36, sleevesLength: 20, armHole: 16, "with Feather": 20 },
  { size: "M", chest: 42, length: 38, sleevesLength: 20, armHole: 16, "with Feather": 20 },
  { size: "L", chest: 44, length: 38, sleevesLength: 22, armHole: 18, "with Feather": 22 },
];

// Espresso size chart
export const espressoChart: SizeChartRow[] = [
  { size: "S", chest: 36, length: 37, sleevesLength: 22, armHole: 16, "with Feather": 22 },
  { size: "M", chest: 40, length: 37, sleevesLength: 22, armHole: 18 },
  { size: "L", chest: 44, length: 38, sleevesLength: 22, armHole: 18, "with Feather": 22 },
];

// Coco size chart (different columns: SIZE | CHEST | WAIST | LENGTH (WITH FEATHER))
export type CocoSizeChartRow = {
  size: "S" | "M" | "L";
  chest: number;
  waist: number;
  length: number;
  "with Feather"?: number;
};

export const cocoChart: CocoSizeChartRow[] = [
  { size: "S", chest: 36, waist: 28, length: 36, "with Feather": 36 },
  { size: "M", chest: 38, waist: 30, length: 36, "with Feather": 36 },
  { size: "L", chest: 42, waist: 34, length: 36, "with Feather": 36 },
];

// Helper: get size chart by product id
export function getSizeChart(productId: string): SizeChartRow[] | CocoSizeChartRow[] | undefined {
  switch (productId) {
    case "eclat":
      return eclatChart;
    case "black-swan":
      return blackSwanChart;
    case "espresso":
      return espressoChart;
    case "coco":
      return cocoChart;
    default:
      return undefined;
  }
}

// Column headers per product type (for UI rendering)
export type SizeChartHeaders = string[];

export const sizeChartHeaders: Record<string, SizeChartHeaders> = {
  eclat: ["SIZE", "CHEST", "LENGTH", "SLEEVES LENGTH", "ARM HOLE"],
  "black-swan": ["SIZE", "CHEST", "LENGTH", "SLEEVES LENGTH (WITH FEATHER)", "ARM HOLE"],
  espresso: ["SIZE", "CHEST", "LENGTH", "SLEEVES LENGTH (WITH FEATHER)", "ARM HOLE"],
  coco: ["SIZE", "CHEST", "WAIST", "LENGTH (WITH FEATHER)"],
};

// Row data rendering helper (product-type agnostic)
export function renderRow(row: SizeChartRow | CocoSizeChartRow): string[] {
  if ("waist" in row) {
    // Coco format
    return [row.size, `${row.chest} inches`, `${row.waist} inches`, `${row.length} inches`];
  }
  // Standard format
  return [
    row.size,
    `${row.chest} inches`,
    `${row.length} inches`,
    `${row.sleevesLength} inches`,
    `${row.armHole} inches`,
  ];
}

// Note for UI
export const SIZE_CHART_NOTE = "Measurements are in inches.";

// Export product IDs that have charts (for trigger visibility)
export const productIdsWithCharts = ["eclat", "black-swan", "espresso", "coco"];
export const productIdsWithoutCharts: string[] = []; // XL not invented; only S/M/L per product