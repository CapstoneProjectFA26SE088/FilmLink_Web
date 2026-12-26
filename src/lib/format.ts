const EMPTY_VALUE = "—";

const moneyFormatter = new Intl.NumberFormat("vi-VN");
const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
	dateStyle: "short",
	timeStyle: "short",
});
const dateOnlyFormatter = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short" });
const dayFormatter = new Intl.DateTimeFormat("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit" });

function toValidDate(value: string | number | Date | null | undefined) {
	if (value === null || value === undefined || value === "") return null;
	const date = value instanceof Date ? value : new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

/** Example: 80000 -> "80.000 ₫". Null, undefined or NaN -> "—". */
export function formatMoney(value: number | null | undefined) {
	if (value === null || value === undefined || Number.isNaN(value)) return EMPTY_VALUE;
	return `${moneyFormatter.format(value)} ₫`;
}

/** Date and time, vi-VN short style. Invalid or empty -> "—". */
export function formatDate(value: string | number | Date | null | undefined) {
	const date = toValidDate(value);
	return date ? dateTimeFormatter.format(date) : EMPTY_VALUE;
}

/** Date without time, vi-VN short style. Invalid or empty -> "—". */
export function formatDateOnly(value: string | number | Date | null | undefined) {
	const date = toValidDate(value);
	return date ? dateOnlyFormatter.format(date) : EMPTY_VALUE;
}

/** Weekday and day for promised dates. Example: "Thứ Bảy, 26/12". Invalid or empty -> "—". */
export function formatDay(value: string | number | Date | null | undefined) {
	const date = toValidDate(value);
	return date ? dayFormatter.format(date) : EMPTY_VALUE;
}

const relativeFormatter = new Intl.RelativeTimeFormat("vi-VN", { numeric: "auto" });

/** "2 giờ trước", "hôm qua" (lowercase, for use mid-sentence); from 7 days on, the plain date. Invalid or empty -> "—". */
export function formatRelative(value: string | number | Date | null | undefined, now = Date.now()) {
	const date = toValidDate(value);
	if (!date) return EMPTY_VALUE;
	const minutes = Math.floor((now - date.getTime()) / 60_000);
	if (minutes < 1) return "vừa xong";
	if (minutes < 60) return relativeFormatter.format(-minutes, "minute");
	if (minutes < 1440) return relativeFormatter.format(-Math.floor(minutes / 60), "hour");
	if (minutes < 10_080) return relativeFormatter.format(-Math.floor(minutes / 1440), "day").toLocaleLowerCase("vi-VN");
	return dateOnlyFormatter.format(date);
}

/** Human-readable file size (KB / MB). */
export function formatFileSize(bytes: number | null | undefined) {
	if (bytes === null || bytes === undefined || Number.isNaN(bytes) || bytes < 0) return EMPTY_VALUE;
	if (bytes < 1024) return `${bytes} B`;
	const kb = bytes / 1024;
	if (kb < 1024) return `${kb.toFixed(1)} KB`;
	return `${(kb / 1024).toFixed(2)} MB`;
}

/** Short SHA-256 hex digest for UI badges (full digest kept for verification). */
export function shortSha256(checksum: string | null | undefined) {
	if (!checksum) return EMPTY_VALUE;
	const clean = checksum.trim();
	return clean.length > 14 ? `${clean.slice(0, 8)}…${clean.slice(-6)}` : clean;
}

/** Build URL query string omitting null, undefined, and empty-string entries. */
export function buildQuery(params: Record<string, string | number | null | undefined>) {
	const search = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		if (value !== null && value !== undefined && value !== "") search.set(key, String(value));
	}
	const qs = search.toString();
	return qs ? `?${qs}` : "";
}

/** Total price of a film roll including scan, push/pull, and express surcharges. */
export function rollTotalPrice(roll: {
	unitPriceVnd: number;
	scanOptionPriceVnd?: number | null;
	pushPullSurchargeVnd?: number | null;
	expressSurchargeVnd?: number | null;
}) {
	return (
		roll.unitPriceVnd +
		(roll.scanOptionPriceVnd ?? 0) +
		(roll.pushPullSurchargeVnd ?? 0) +
		(roll.expressSurchargeVnd ?? 0)
	);
}
