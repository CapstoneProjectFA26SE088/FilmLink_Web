import type { z } from "zod";
import type {
	PaperSurfaceSchema,
	ProfileSourceSchema,
	ScanPrintProfileRangesResponseSchema,
	ScanPrintProfileSchema,
} from "@/lib/api-schemas";

export type PaperSurface = z.infer<typeof PaperSurfaceSchema>;
export type ProfileSource = z.infer<typeof ProfileSourceSchema>;
export type ScanPrintProfile = z.infer<typeof ScanPrintProfileSchema>;
export type ScanPrintProfileRanges = z.infer<typeof ScanPrintProfileRangesResponseSchema>;

export const DEFAULT_SCAN_PRINT_RANGES: ScanPrintProfileRanges = {
	scan: {
		temperature: { min: -100, max: 100, step: 1 },
		tint: { min: -100, max: 100, step: 1 },
		saturation: { min: -100, max: 100, step: 1 },
		contrast: { min: -100, max: 100, step: 1 },
		density: { min: -2, max: 2, step: 0.1 },
	},
	print: {
		brightness: { min: -100, max: 100, step: 1 },
		cyan: { min: -50, max: 50, step: 1 },
		magenta: { min: -50, max: 50, step: 1 },
		yellow: { min: -50, max: 50, step: 1 },
	},
	paperSurfaces: ["GLOSS", "LUSTRE", "MATTE"],
	defaultPaperSurface: "LUSTRE",
};

export const NEUTRAL_SCAN_PRINT_PROFILE: ScanPrintProfile = {
	scan: { temperature: 0, tint: 0, saturation: 0, contrast: 0, density: 0 },
	print: { brightness: 0, cyan: 0, magenta: 0, yellow: 0, paperSurface: "LUSTRE" },
};

export const PAPER_SURFACE_LABELS: Record<PaperSurface, string> = {
	GLOSS: "Bóng (Gloss)",
	LUSTRE: "Bán mờ (Lustre)",
	MATTE: "Mờ (Matte)",
};

export const PROFILE_SOURCE_LABELS: Record<ProfileSource, string> = {
	AI: "Gợi ý AI",
	LAB_DEFAULT: "Mặc định của Lab",
	NEUTRAL: "Trung tính",
	MANUAL: "Tự chỉnh thủ công",
};

export const PROFILE_FIELD_LABELS: Record<string, string> = {
	temperature: "Nhiệt độ màu",
	tint: "Ám sắc (Tint)",
	saturation: "Độ bão hòa",
	contrast: "Tương phản",
	density: "Mật độ (EV)",
	brightness: "Độ sáng bản in",
	cyan: "Cân màu Cyan",
	magenta: "Cân màu Magenta",
	yellow: "Cân màu Yellow",
	paperSurface: "Bề mặt giấy",
};

export const SCAN_INT_FIELDS = ["temperature", "tint", "saturation", "contrast"] as const;
export const PRINT_INT_FIELDS = ["brightness", "cyan", "magenta", "yellow"] as const;

export function isValidDensityStep(value: number): boolean {
	if (!Number.isFinite(value)) return false;
	const scaled = value * 10;
	return Math.abs(Math.round(scaled) - scaled) < 1e-6;
}

/** Strict lab validation mirroring BE ProfileValidator.violations (no auto-clamping). */
export function validateLabDefaultProfile(
	profile: ScanPrintProfile,
	ranges: ScanPrintProfileRanges = DEFAULT_SCAN_PRINT_RANGES,
): Record<string, string> {
	const errors: Record<string, string> = {};
	for (const field of SCAN_INT_FIELDS) {
		const spec = ranges.scan[field] ?? DEFAULT_SCAN_PRINT_RANGES.scan[field];
		const value = profile.scan[field];
		if (!Number.isInteger(value) || value < spec.min || value > spec.max) {
			errors[`scan.${field}`] = `${PROFILE_FIELD_LABELS[field]} phải là số nguyên từ ${spec.min} đến ${spec.max}.`;
		}
	}
	const densitySpec = ranges.scan.density ?? DEFAULT_SCAN_PRINT_RANGES.scan.density;
	const density = profile.scan.density;
	if (!isValidDensityStep(density) || density < densitySpec.min || density > densitySpec.max) {
		errors["scan.density"] = `${PROFILE_FIELD_LABELS.density} phải từ ${densitySpec.min} đến ${densitySpec.max} theo bước ${densitySpec.step}.`;
	}

	for (const field of PRINT_INT_FIELDS) {
		const spec = ranges.print[field] ?? DEFAULT_SCAN_PRINT_RANGES.print[field];
		const value = profile.print[field];
		if (!Number.isInteger(value) || value < spec.min || value > spec.max) {
			errors[`print.${field}`] = `${PROFILE_FIELD_LABELS[field]} phải là số nguyên từ ${spec.min} đến ${spec.max}.`;
		}
	}
	if (!profile.print.paperSurface || !ranges.paperSurfaces.includes(profile.print.paperSurface)) {
		errors["print.paperSurface"] = "Vui lòng chọn bề mặt giấy (GLOSS, LUSTRE hoặc MATTE).";
	}
	return errors;
}

export type PrintTierLike = { minQuantity: number; unitPriceVnd: number };

export function resolveTierUnitPrice(tiers: readonly PrintTierLike[], quantity: number): number | null {
	if (!Number.isFinite(quantity) || quantity < 1 || tiers.length === 0) return null;
	const sorted = [...tiers].sort((a, b) => a.minQuantity - b.minQuantity);
	let matched: PrintTierLike | null = null;
	for (const tier of sorted) {
		if (tier.minQuantity <= quantity) matched = tier;
		else break;
	}
	return matched ? matched.unitPriceVnd : null;
}

export type EditablePrintSizePrice = {
	printSizeId: number;
	code: string;
	tiers: readonly PrintTierLike[];
};

export function validateSavePrintPriceList(sizes: readonly EditablePrintSizePrice[]): string | null {
	const seenSizes = new Set<number>();
	for (const size of sizes) {
		if (seenSizes.has(size.printSizeId)) {
			return `Khổ ${size.code} bị trùng lặp.`;
		}
		seenSizes.add(size.printSizeId);
		if (!size.tiers.length) {
			return `Khổ ${size.code} cần ít nhất 1 bậc giá (bắt buộc có bậc từ 1 tấm).`;
		}
		const seenMinQty = new Set<number>();
		let hasBaseTier = false;
		for (const tier of size.tiers) {
			if (!Number.isInteger(tier.minQuantity) || tier.minQuantity < 1 || tier.minQuantity > 500) {
				return `Khổ ${size.code}: số lượng tối thiểu phải là số nguyên từ 1 đến 500.`;
			}
			if (seenMinQty.has(tier.minQuantity)) {
				return `Khổ ${size.code}: bậc từ ${tier.minQuantity} tấm bị trùng lặp.`;
			}
			seenMinQty.add(tier.minQuantity);
			if (tier.minQuantity === 1) hasBaseTier = true;
			if (!Number.isInteger(tier.unitPriceVnd) || tier.unitPriceVnd < 1 || tier.unitPriceVnd > 50_000_000) {
				return `Khổ ${size.code} (bậc ${tier.minQuantity} tấm): đơn giá phải từ 1 đến 50.000.000đ.`;
			}
		}
		if (!hasBaseTier) {
			return `Khổ ${size.code}: bắt buộc phải có bậc giá nền từ 1 tấm (minQuantity = 1).`;
		}
	}
	return null;
}

export function formatScanProfileSummary(scan: ScanPrintProfile["scan"]): string {
	return `Nhiệt ${scan.temperature}, Tint ${scan.tint}, Bão hòa ${scan.saturation}, Tương phản ${scan.contrast}, Density ${scan.density.toFixed(1)}`;
}

export function formatPrintProfileSummary(print: ScanPrintProfile["print"]): string {
	const paper = print.paperSurface ? (PAPER_SURFACE_LABELS[print.paperSurface] ?? print.paperSurface) : PAPER_SURFACE_LABELS.LUSTRE;
	return `Sáng ${print.brightness}, CMY (${print.cyan}/${print.magenta}/${print.yellow}), Giấy ${paper}`;
}
