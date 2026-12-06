const EMPTY_VALUE = "—";

const moneyFormatter = new Intl.NumberFormat("vi-VN");
const dateTimeFormatter = new Intl.DateTimeFormat("vi-VN", {
	dateStyle: "short",
	timeStyle: "short",
});
const dateOnlyFormatter = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short" });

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
