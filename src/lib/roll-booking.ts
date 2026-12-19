import type { FilmLab, FilmStock, RollDraft, ServicePackage } from "@/lib/photographer-api";

type Packaged = Pick<ServicePackage, "priceVnd" | "pushPullSurchargePerStopVnd" | "scanOptions">;
type PricedRoll = Pick<RollDraft, "servicePackageScanOptionId" | "pushPullStops">;

export const MAX_EXPOSURES = 40;

/** Cùng công thức với báo giá của backend: giá gói + scan + |stop| × phụ phí mỗi stop. */
export function estimateRoll(pkg: Packaged, roll: PricedRoll) {
	const scan = pkg.scanOptions.find((option) => option.id === roll.servicePackageScanOptionId)?.priceVnd ?? 0;
	const pushPull = Math.abs(roll.pushPullStops) * (pkg.pushPullSurchargePerStopVnd ?? 0);
	return { base: pkg.priceVnd, scan, pushPull, total: pkg.priceVnd + scan + pushPull };
}

/** Phim 120 thường 8 đến 16 kiểu tuỳ máy; 35mm đủ cuộn là 36. */
export function defaultExposures(formatCode: string) {
	return formatCode === "120" ? 12 : 36;
}

/** Số stop nên push (+) hoặc pull (−) khi chụp lệch ISO ghi trên vỏ; 0 khi không cần. */
export function suggestPushPull(boxIso: number | null | undefined, shootingIso: number | null | undefined) {
	if (!boxIso || !shootingIso) return 0;
	const stops = Math.round(Math.log2(shootingIso / boxIso));
	return Math.max(-3, Math.min(3, stops)) || 0;
}

export function formatStops(stops: number) {
	if (stops === 0) return "0";
	return stops > 0 ? `+${stops}` : `−${Math.abs(stops)}`;
}

/** "Kodak Portra 400"; tên đã có hãng ("Fujifilm 400") thì không lặp lại hãng. */
export function filmStockName(stock: Pick<FilmStock, "manufacturer" | "stockName">) {
	return !stock.manufacturer || stock.stockName.startsWith(stock.manufacturer)
		? stock.stockName
		: `${stock.manufacturer} ${stock.stockName}`;
}

const squash = (value: string) =>
	value
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/[^a-z0-9]/g, "");

/** Mỗi từ trong ô tìm phải có trong tên phim; bỏ qua dấu và gạch nối ("trix" khớp "Tri-X"). */
export function searchFilmStocks<T extends Pick<FilmStock, "manufacturer" | "stockName">>(stocks: readonly T[], query: string) {
	const words = query.split(/\s+/).map(squash).filter(Boolean);
	return stocks.filter((stock) => {
		const name = squash(`${stock.manufacturer} ${stock.stockName}`);
		return words.every((word) => name.includes(word));
	});
}

/** Khớp tên đầy đủ, hoặc tên không kèm hãng ("portra 400") khi chỉ một phim có tên đó. */
export function findExactFilmStock<T extends Pick<FilmStock, "manufacturer" | "stockName">>(stocks: readonly T[], name: string) {
	const target = squash(name);
	if (!target) return null;
	const full = stocks.find((stock) => squash(filmStockName(stock)) === target);
	if (full) return full;
	const short = stocks.filter((stock) => squash(stock.stockName) === target);
	return short.length === 1 ? short[0] : null;
}

type OpeningHour = FilmLab["openingHours"][number];

const DAY_NAMES = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const clock = (value: string | null) => value?.slice(0, 5) ?? "";

function vietnamNow(now: Date) {
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone: "Asia/Ho_Chi_Minh",
		weekday: "short",
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
	}).formatToParts(now);
	const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
	return { day: WEEKDAYS.indexOf(get("weekday")) + 1, time: `${get("hour")}:${get("minute")}` };
}

const isOpenDay = (hour: OpeningHour | undefined): hour is OpeningHour =>
	Boolean(hour && !hour.closed && hour.opensAt && hour.closesAt);

/** Tình trạng mở cửa theo giờ Việt Nam; null khi lab chưa khai báo giờ. */
export function openingStatus(hours: readonly OpeningHour[], now: Date) {
	if (!hours.some(isOpenDay)) return null;
	const { day, time } = vietnamNow(now);
	const byDay = new Map(hours.map((hour) => [hour.dayOfWeek, hour]));
	const today = byDay.get(day);
	if (isOpenDay(today)) {
		if (time < clock(today.opensAt)) return { open: false, label: `Chưa mở cửa, mở lúc ${clock(today.opensAt)}` };
		if (time < clock(today.closesAt)) return { open: true, label: `Đang mở cửa, đóng lúc ${clock(today.closesAt)}` };
	}
	for (let offset = 1; offset <= 7; offset++) {
		const nextDay = ((day - 1 + offset) % 7) + 1;
		const next = byDay.get(nextDay);
		if (isOpenDay(next)) {
			const when = offset === 1 ? "ngày mai" : DAY_NAMES[nextDay - 1].toLowerCase();
			return { open: false, label: `Đã đóng cửa, mở lại ${clock(next.opensAt)} ${when}` };
		}
	}
	return null;
}

/** Gộp các ngày liền nhau có cùng giờ: "Thứ 2 đến Thứ 7, 09:00 – 19:00". */
export function groupOpeningHours(hours: readonly OpeningHour[]) {
	const groups: { from: number; to: number; time: string | null }[] = [];
	for (const hour of [...hours].sort((a, b) => a.dayOfWeek - b.dayOfWeek)) {
		const time = isOpenDay(hour) ? `${clock(hour.opensAt)} – ${clock(hour.closesAt)}` : null;
		const last = groups.at(-1);
		if (last && last.time === time && last.to === hour.dayOfWeek - 1) last.to = hour.dayOfWeek;
		else groups.push({ from: hour.dayOfWeek, to: hour.dayOfWeek, time });
	}
	return groups.map(({ from, to, time }) => ({
		days: from === to ? DAY_NAMES[from - 1] : `${DAY_NAMES[from - 1]} đến ${DAY_NAMES[to - 1]}`,
		time: time ?? "Nghỉ",
		closed: time === null,
	}));
}
