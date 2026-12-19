export type ProvinceUnit = { name: string; wards: string[] };

export type AddressValue = {
	addressLine: string;
	/** Ward/commune since the 2025 reform; the backend field is still named `district`. */
	district: string;
	province: string;
};

const PROVINCE_PREFIX = /^(tỉnh|thành phố|tp\.?)\s+/u;
const WARD_PREFIX = /^(phường|xã|đặc khu|thị trấn|p\.|x\.)\s*/u;

function canonical(value: string) {
	return value.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
}

function withoutMarks(value: string) {
	return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/đ/g, "d");
}

/** Exact match first; a diacritic-insensitive match only counts when it is unambiguous. */
function findName(names: readonly string[], segment: string, prefix: RegExp): string | null {
	const full = canonical(segment);
	const bare = full.replace(prefix, "");
	const exact = names.find((name) => canonical(name) === full)
		?? names.find((name) => canonical(name).replace(prefix, "") === bare && bare === full);
	if (exact) return exact;
	const loose = names.filter((name) => {
		const candidate = withoutMarks(canonical(name));
		return candidate === withoutMarks(full) || (bare === full && candidate.replace(/^(phuong|xa|dac khu) /, "") === withoutMarks(bare));
	});
	return loose.length === 1 ? loose[0] : null;
}

export function matchProvince(units: readonly ProvinceUnit[], value: string): ProvinceUnit | null {
	const bare = canonical(value).replace(PROVINCE_PREFIX, "");
	if (!bare) return null;
	const names = units.map((unit) => unit.name);
	const name = findName(names, bare, PROVINCE_PREFIX);
	return units.find((unit) => unit.name === name) ?? null;
}

export function matchWard(province: ProvinceUnit, value: string): string | null {
	return value.trim() ? findName(province.wards, value, WARD_PREFIX) : null;
}

/**
 * Splits a Google formatted address such as
 * "20 Trần Phú, Phường Sài Gòn, Hồ Chí Minh 700000, Việt Nam".
 * Unmatched parts stay empty so the user picks them from the lists.
 */
export function parseFormattedAddress(units: readonly ProvinceUnit[], formatted: string): AddressValue {
	const parts = formatted
		.split(",")
		.map((part) => part.replace(/\b\d{5,6}\b/g, "").trim())
		.filter((part) => part && !/^(việt nam|vietnam)$/iu.test(part));

	let provinceIndex = -1;
	let province: ProvinceUnit | null = null;
	for (let index = parts.length - 1; index >= 0 && !province; index -= 1) {
		province = matchProvince(units, parts[index]);
		if (province) provinceIndex = index;
	}
	if (!province) return { addressLine: parts.join(", "), district: "", province: "" };

	let wardIndex = -1;
	let ward = "";
	for (let index = provinceIndex - 1; index >= 0 && !ward; index -= 1) {
		ward = matchWard(province, parts[index]) ?? "";
		if (ward) wardIndex = index;
	}
	const addressLine = parts.slice(0, wardIndex >= 0 ? wardIndex : provinceIndex).join(", ");
	return { addressLine, district: ward, province: province.name };
}

/**
 * Prefers the province and ward the backend already parsed; falls back to reading the formatted
 * address. The backend ward can use old boundaries, so a miss leaves the field empty for the user.
 */
export function resolveGeocode(
	units: readonly ProvinceUnit[],
	result: { formattedAddress: string; province?: string | null; ward?: string | null },
): AddressValue {
	const parsed = parseFormattedAddress(units, result.formattedAddress);
	const province = result.province ? matchProvince(units, result.province) : null;
	if (!province) return parsed;
	const ward = (result.ward ? matchWard(province, result.ward) : null)
		?? (parsed.province === province.name ? parsed.district : "");
	return { addressLine: parsed.addressLine, district: ward, province: province.name };
}

/** Identifies the address a pair of coordinates was taken for. */
export function addressKey({ addressLine, district, province }: AddressValue) {
	return [addressLine, district, province].map(canonical).join("|");
}

/** Includes the Hoàng Sa and Trường Sa special zones; still catches swapped latitude/longitude. */
export function isInVietnam(latitude: number, longitude: number) {
	return latitude >= 6 && latitude <= 24 && longitude >= 102 && longitude <= 118;
}
