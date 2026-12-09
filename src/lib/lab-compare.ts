import type { FilmLab, FilmLabSummary, ServicePackage } from "./photographer-api";

const vndFormatter = new Intl.NumberFormat("vi-VN");

function formatMoney(amountVnd: number): string {
  return `${vndFormatter.format(amountVnd)} ₫`;
}

export const MIN_COMPARE_LABS = 2;
export const MAX_COMPARE_LABS = 3;

export type CompareFilterContext = {
  serviceTypeId: number | null;
  processId: number | null;
  formatId: number | null;
};

export type LabCompareInput = {
  labId: number;
  summary: FilmLabSummary | null;
  detail: FilmLab | null;
  isLoading: boolean;
  errorMessage: string | null;
};

export type ScanTotalRange = {
  minTotalVnd: number;
  maxTotalVnd: number;
};

export type LabComparisonColumn = {
  labId: number;
  labName: string;
  address: string;
  distanceKm: number | null;
  detail: FilmLab | null;
  isLoading: boolean;
  errorMessage: string | null;
  matchingPackagesCount: number;
  featuredPackage: ServicePackage | null;
  scanTotalRange: ScanTotalRange | null;
  openWeekend: boolean | null;
  openingSummary: string;
  isCheapest: boolean;
  isFastest: boolean;
};

export type LabComparisonResult = {
  columns: LabComparisonColumn[];
  specsAligned: boolean;
};

export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .trim()
    .toLowerCase();
}

export function filterLabsBySearchQuery(
  labs: readonly FilmLabSummary[],
  rawQuery: string,
): FilmLabSummary[] {
  const needle = normalizeSearchText(rawQuery);
  if (!needle) return [...labs];
  const tokens = needle.split(/\s+/).filter(Boolean);
  return labs.filter((lab) => {
    const haystack = normalizeSearchText(
      [lab.labName, lab.addressLine, lab.district, lab.province].filter(Boolean).join(" "),
    );
    return tokens.every((token) => haystack.includes(token));
  });
}

export function parseCompareIdsParam(raw: string | null): number[] {
  if (!raw) return [];
  const seen = new Set<number>();
  for (const part of raw.split(",")) {
    const parsed = Number.parseInt(part.trim(), 10);
    if (Number.isInteger(parsed) && parsed > 0 && !seen.has(parsed)) {
      seen.add(parsed);
      if (seen.size >= MAX_COMPARE_LABS) break;
    }
  }
  return Array.from(seen);
}

export function serializeCompareIdsParam(ids: readonly number[]): string {
  return ids.slice(0, MAX_COMPARE_LABS).join(",");
}

export function toggleCompareId(
  currentIds: readonly number[],
  labId: number,
): { ids: number[]; limitReached: boolean } {
  if (currentIds.includes(labId)) {
    return {
      ids: currentIds.filter((id) => id !== labId),
      limitReached: false,
    };
  }
  if (currentIds.length >= MAX_COMPARE_LABS) {
    return {
      ids: [...currentIds],
      limitReached: true,
    };
  }
  return {
    ids: [...currentIds, labId],
    limitReached: false,
  };
}

function sortMatchedPackages(packages: readonly ServicePackage[]): ServicePackage[] {
  return [...packages].sort((a, b) => {
    if (a.priceVnd !== b.priceVnd) return a.priceVnd - b.priceVnd;
    if (a.turnaroundDays !== b.turnaroundDays) return a.turnaroundDays - b.turnaroundDays;
    return a.id - b.id;
  });
}

export function filterMatchingPackages(
  packages: readonly ServicePackage[],
  context: CompareFilterContext,
): ServicePackage[] {
  const filtered = packages.filter((pkg) => {
    const matchesType = context.serviceTypeId === null || pkg.serviceType.id === context.serviceTypeId;
    const matchesProcess = context.processId === null || pkg.filmProcess.id === context.processId;
    const matchesFormat = context.formatId === null || pkg.filmFormat.id === context.formatId;
    return matchesType && matchesProcess && matchesFormat;
  });
  return sortMatchedPackages(filtered);
}

function tupleKeyOf(pkg: ServicePackage): string {
  return `${pkg.serviceType.id}:${pkg.filmProcess.id}:${pkg.filmFormat.id}`;
}

function findSharedPreferredTuple(
  inputs: readonly LabCompareInput[],
  context: CompareFilterContext,
): string | null {
  const loaded = inputs.map((item) => item.detail).filter((detail): detail is FilmLab => detail !== null);
  if (loaded.length < MIN_COMPARE_LABS) return null;

  const tupleStats = new Map<string, { count: number; totalPriceVnd: number }>();
  for (const detail of loaded) {
    const lowestByTuple = new Map<string, number>();
    for (const pkg of filterMatchingPackages(detail.packages, context)) {
      const key = tupleKeyOf(pkg);
      if (!lowestByTuple.has(key)) lowestByTuple.set(key, pkg.priceVnd);
    }
    for (const [key, priceVnd] of lowestByTuple.entries()) {
      const prev = tupleStats.get(key) ?? { count: 0, totalPriceVnd: 0 };
      tupleStats.set(key, { count: prev.count + 1, totalPriceVnd: prev.totalPriceVnd + priceVnd });
    }
  }

  let bestKey: string | null = null;
  let bestCount = 1;
  let bestAverage = Number.POSITIVE_INFINITY;
  for (const [key, stat] of tupleStats.entries()) {
    const average = stat.totalPriceVnd / stat.count;
    const isBetter =
      stat.count >= MIN_COMPARE_LABS &&
      (stat.count > bestCount || (stat.count === bestCount && average < bestAverage));
    if (isBetter) {
      bestKey = key;
      bestCount = stat.count;
      bestAverage = average;
    }
  }
  return bestKey;
}

export function computeScanTotalRange(pkg: ServicePackage): ScanTotalRange | null {
  if (pkg.scanOptions.length === 0) return null;
  const addons = pkg.scanOptions.map((option) => option.priceVnd);
  return {
    minTotalVnd: pkg.priceVnd + Math.min(...addons),
    maxTotalVnd: pkg.priceVnd + Math.max(...addons),
  };
}

export function formatScanTotalRangeLabel(range: ScanTotalRange): string {
  if (range.minTotalVnd === range.maxTotalVnd) {
    return formatMoney(range.minTotalVnd);
  }
  return `${formatMoney(range.minTotalVnd)} – ${formatMoney(range.maxTotalVnd)}`;
}

export function formatOpeningHoursSummary(hours: FilmLab["openingHours"]): string {
  if (!hours.length) return "Chưa cập nhật giờ mở cửa";
  const openDays = hours.filter((item) => !item.closed && item.opensAt && item.closesAt);
  if (!openDays.length) return "Đang đóng cửa";
  const sample = openDays[0];
  return `${openDays.length}/7 ngày (${sample.opensAt?.slice(0, 5)}–${sample.closesAt?.slice(0, 5)})`;
}

export function formatScanOptionsSummary(pkg: ServicePackage): string {
  if (!pkg.scanOptions.length) return "Chỉ tráng (mặc định gói)";
  const preview = pkg.scanOptions
    .slice(0, 2)
    .map((opt) => `${opt.resolutionLabel} (${opt.priceVnd === 0 ? "Miễn phí" : formatMoney(opt.priceVnd)})`)
    .join(", ");
  const extra = pkg.scanOptions.length - 2;
  return extra > 0 ? `${preview} (+${extra} mức)` : preview;
}

export function formatPushPullLabel(pkg: ServicePackage): string {
  if (!pkg.pushPullAvailable) return "Không hỗ trợ";
  const surcharge = pkg.pushPullSurchargePerStopVnd ?? 0;
  return surcharge === 0 ? "Có (Miễn phí)" : `+${formatMoney(surcharge)} / stop`;
}

export function arePackagesAlignedOnSameSpec(packages: readonly (ServicePackage | null)[]): boolean {
  const present = packages.filter((pkg): pkg is ServicePackage => pkg !== null);
  if (present.length < MIN_COMPARE_LABS) return true;
  const anchorKey = present[0] ? tupleKeyOf(present[0]) : "";
  return present.every((pkg) => tupleKeyOf(pkg) === anchorKey);
}

export function buildLabComparisonResult(
  inputs: readonly LabCompareInput[],
  context: CompareFilterContext,
): LabComparisonResult {
  const sharedTuple = findSharedPreferredTuple(inputs, context);
  const rawColumns = inputs.map((input) => {
    const matched = input.detail ? filterMatchingPackages(input.detail.packages, context) : [];
    const aligned = sharedTuple ? matched.find((pkg) => tupleKeyOf(pkg) === sharedTuple) : null;
    const featuredPackage = aligned ?? matched[0] ?? null;
    const source = input.detail ?? input.summary;
    const address = source ? [source.addressLine, source.district, source.province].filter(Boolean).join(", ") : "";
    const hours = input.detail?.openingHours ?? [];
    const openWeekend = hours.length
      ? hours.some((hour) => (hour.dayOfWeek === 6 || hour.dayOfWeek === 7) && !hour.closed)
      : null;

    return {
      labId: input.labId,
      labName: source?.labName || `Lab #${input.labId}`,
      address,
      distanceKm: input.summary?.distanceKm ?? null,
      detail: input.detail,
      isLoading: input.isLoading,
      errorMessage: input.errorMessage,
      matchingPackagesCount: matched.length,
      featuredPackage,
      scanTotalRange: featuredPackage ? computeScanTotalRange(featuredPackage) : null,
      openWeekend,
      openingSummary: input.detail ? formatOpeningHoursSummary(hours) : "",
    };
  });

  const comparable = rawColumns
    .map((col) => col.featuredPackage)
    .filter((pkg): pkg is ServicePackage => pkg !== null);
  const specsAligned = arePackagesAlignedOnSameSpec(comparable);
  const canRank = specsAligned && comparable.length >= MIN_COMPARE_LABS;

  const minPrice = canRank ? Math.min(...comparable.map((pkg) => pkg.priceVnd)) : 0;
  const maxPrice = canRank ? Math.max(...comparable.map((pkg) => pkg.priceVnd)) : 0;
  const minDays = canRank ? Math.min(...comparable.map((pkg) => pkg.turnaroundDays)) : 0;
  const maxDays = canRank ? Math.max(...comparable.map((pkg) => pkg.turnaroundDays)) : 0;

  const columns: LabComparisonColumn[] = rawColumns.map((col) => ({
    ...col,
    isCheapest: canRank && minPrice < maxPrice && col.featuredPackage?.priceVnd === minPrice,
    isFastest: canRank && minDays < maxDays && col.featuredPackage?.turnaroundDays === minDays,
  }));

  return { columns, specsAligned };
}
