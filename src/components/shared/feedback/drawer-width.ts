export const CONSIGNMENT_DRAWER_MIN_WIDTH = 480;
export const CONSIGNMENT_DRAWER_DEFAULT_WIDTH = 768;
export const CONSIGNMENT_DRAWER_MAX_WIDTH = 1120;
export const CONSIGNMENT_DRAWER_VIEWPORT_RATIO = 0.92;
export const CONSIGNMENT_DRAWER_STORAGE_KEY = "filmlink:lab-consignment-drawer-width";

export const CONSIGNMENT_DRAWER_PRESETS = [
	{ id: "compact", label: "Hẹp", shortLabel: "M", width: 560 },
	{ id: "standard", label: "Chuẩn", shortLabel: "L", width: 768 },
	{ id: "wide", label: "Rộng", shortLabel: "XL", width: 960 },
] as const;

export function getMaxConsignmentDrawerWidth(viewportWidth?: number): number {
	if (typeof viewportWidth === "number" && Number.isFinite(viewportWidth) && viewportWidth > 0) {
		return Math.max(
			CONSIGNMENT_DRAWER_MIN_WIDTH,
			Math.min(
				CONSIGNMENT_DRAWER_MAX_WIDTH,
				Math.floor(viewportWidth * CONSIGNMENT_DRAWER_VIEWPORT_RATIO),
			),
		);
	}
	return CONSIGNMENT_DRAWER_MAX_WIDTH;
}

export function clampConsignmentDrawerWidth(
	candidate: number,
	viewportWidth?: number,
): number {
	if (!Number.isFinite(candidate)) {
		return getMaxConsignmentDrawerWidth(viewportWidth) < CONSIGNMENT_DRAWER_DEFAULT_WIDTH
			? getMaxConsignmentDrawerWidth(viewportWidth)
			: CONSIGNMENT_DRAWER_DEFAULT_WIDTH;
	}
	const maxWidth = getMaxConsignmentDrawerWidth(viewportWidth);
	return Math.max(CONSIGNMENT_DRAWER_MIN_WIDTH, Math.min(maxWidth, Math.round(candidate)));
}

export function readStoredConsignmentDrawerWidth(
	storageKey: string = CONSIGNMENT_DRAWER_STORAGE_KEY,
): number {
	if (typeof window === "undefined") {
		return CONSIGNMENT_DRAWER_DEFAULT_WIDTH;
	}
	try {
		const raw = window.localStorage.getItem(storageKey);
		if (!raw) {
			return clampConsignmentDrawerWidth(CONSIGNMENT_DRAWER_DEFAULT_WIDTH, window.innerWidth);
		}
		const parsed = Number(raw);
		return clampConsignmentDrawerWidth(parsed, window.innerWidth);
	} catch {
		return clampConsignmentDrawerWidth(CONSIGNMENT_DRAWER_DEFAULT_WIDTH, window.innerWidth);
	}
}

export function writeStoredConsignmentDrawerWidth(
	width: number,
	storageKey: string = CONSIGNMENT_DRAWER_STORAGE_KEY,
): void {
	if (typeof window === "undefined") {
		return;
	}
	try {
		const safeWidth = clampConsignmentDrawerWidth(width, window.innerWidth);
		window.localStorage.setItem(storageKey, String(safeWidth));
	} catch {
		// Ignore storage quota or private-mode restrictions cleanly.
	}
}
