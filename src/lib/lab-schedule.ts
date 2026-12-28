/** Lịch công suất của lab (UC73). Ngày là chuỗi "yyyy-MM-dd" theo giờ Việt Nam, không kèm giờ. */
export type ScheduleDay = {
	date: string;
	workingDay: boolean;
	capacityRolls: number;
	allocatedRolls: number;
	expressCapacityRolls: number;
	expressAllocatedRolls: number;
	standardAllocatedRolls: number;
	reducedByIncident: boolean;
	atRiskOrderCount: number;
};

export type ScheduleOrderRow = {
	orderId: number;
	orderCode: string;
	serviceTier: string;
	rollCount: number;
	filmProcessName: string;
	filmFormatName: string;
	promisedReturnAt: string | null;
	atRisk: boolean;
};

export type ScheduleOrder = Omit<ScheduleOrderRow, "filmProcessName" | "filmFormatName"> & {
	lines: { process: string; format: string; rollCount: number }[];
};

export const SCHEDULE_DAYS = 14;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const vietnamDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" });
const weekdayName = new Intl.DateTimeFormat("vi-VN", { weekday: "long", timeZone: "UTC" });

const atMidnight = (date: string) => new Date(`${date}T00:00:00Z`);

export function parseDay(value: string | null | undefined): string | null {
	if (!value || !DATE_PATTERN.test(value)) return null;
	const parsed = atMidnight(value);
	// "2026-02-31" bị JS đẩy sang tháng 3, coi như ngày sai.
	return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value) ? value : null;
}

export function todayInVietnam(now = Date.now()): string {
	return vietnamDate.format(now);
}

export function addDays(date: string, days: number): string {
	const next = atMidnight(date);
	next.setUTCDate(next.getUTCDate() + days);
	return next.toISOString().slice(0, 10);
}

/** Đường dẫn mở lịch công suất đúng một ngày. Ngày nằm ngoài khung đang hiện thì lịch bắt đầu từ chính ngày đó. */
export function schedulePath(date: string, today = todayInVietnam()): string {
	const outside = date < today || date >= addDays(today, SCHEDULE_DAYS);
	return `/lab-owner/machines?tab=schedule${outside ? `&from=${date}` : ""}&date=${date}`;
}

/** "28/12" */
export function dayMonth(date: string): string {
	return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

/** "T2" đến "T7", "CN" */
export function shortWeekday(date: string): string {
	const day = atMidnight(date).getUTCDay();
	return day === 0 ? "CN" : `T${day + 1}`;
}

/** "Thứ Hai, 28/12" */
export function fullDay(date: string): string {
	return `${weekdayName.format(atMidnight(date))}, ${dayMonth(date)}`;
}

export const freeRolls = (day: ScheduleDay) => Math.max(0, day.capacityRolls - day.allocatedRolls);
export const overflowRolls = (day: ScheduleDay) => Math.max(0, day.allocatedRolls - day.capacityRolls);

/** Nhãn ngắn dưới mỗi cột: câu trả lời cho "ngày này còn nhận được không". Ngày đã qua thì chỉ còn số cuộn đã xếp. */
export function dayLoadLabel(day: ScheduleDay, today?: string): string {
	const over = overflowRolls(day);
	if (over) return `Quá ${over}`;
	if (!day.workingDay) return "Nghỉ";
	if (today && day.date < today) return `${day.allocatedRolls} cuộn`;
	// Lab mở cửa mà không máy nào chạy: do sự cố, hoặc chỉ là ngày nghỉ của máy.
	if (!day.capacityRolls) return day.reducedByIncident ? "Máy dừng" : "Máy nghỉ";
	const free = freeRolls(day);
	return free ? `Trống ${free}` : "Kín";
}

/** Câu đầy đủ cho trình đọc màn hình và khi rê chuột. */
export function describeDay(day: ScheduleDay, today?: string): string {
	const parts = [];
	if (!day.workingDay && !day.allocatedRolls) parts.push("lab nghỉ");
	else if (!day.capacityRolls && !day.allocatedRolls) parts.push(dayLoadLabel(day).toLocaleLowerCase("vi-VN"));
	else {
		parts.push(`đã xếp ${day.allocatedRolls} trên ${day.capacityRolls} cuộn`);
		if (!today || day.date >= today || overflowRolls(day)) parts.push(dayLoadLabel(day).toLocaleLowerCase("vi-VN"));
	}
	if (day.reducedByIncident) parts.push("công suất giảm do sự cố máy");
	if (day.atRiskOrderCount) parts.push(`${day.atRiskOrderCount} đơn có nguy cơ trễ hẹn`);
	return `${fullDay(day.date)}: ${parts.join(", ")}`;
}

export type ScheduleSummary = {
	/** Số cuộn còn nhận thêm được, chỉ tính từ hôm nay trở đi. */
	free: number;
	nextFree: ScheduleDay | null;
	overbooked: ScheduleDay[];
	/** Mọi ngày đang xem đều đã qua. */
	past: boolean;
	/** Từ hôm nay trở đi không ngày nào có máy chạy: khác với kín lịch, vì chờ thêm cũng không có chỗ. */
	idle: "incident" | "no-machine" | null;
};

export function summarizeSchedule(days: readonly ScheduleDay[], today: string): ScheduleSummary {
	const upcoming = days.filter((day) => day.date >= today);
	const working = upcoming.filter((day) => day.workingDay);
	const stopped = working.length > 0 && working.every((day) => day.capacityRolls === 0);
	return {
		free: upcoming.reduce((total, day) => total + freeRolls(day), 0),
		nextFree: upcoming.find((day) => freeRolls(day) > 0) ?? null,
		overbooked: upcoming.filter((day) => overflowRolls(day) > 0),
		past: days.length > 0 && upcoming.length === 0,
		idle: !stopped ? null : working.some((day) => day.reducedByIncident) ? "incident" : "no-machine",
	};
}

/** Ngày mở sẵn: ngày được chọn trên URL, không có thì ngày làm việc đầu tiên. */
export function pickDay<T extends ScheduleDay>(days: readonly T[], wanted: string | null): T | null {
	return days.find((day) => day.date === wanted) ?? days.find((day) => day.workingDay) ?? days[0] ?? null;
}

/** API trả mỗi cặp quy trình và khổ phim một dòng; gộp lại để mỗi đơn chỉ hiện một lần, giữ nguyên thứ tự hàng đợi. */
export function groupDayOrders(rows: readonly ScheduleOrderRow[]): ScheduleOrder[] {
	const byOrder = new Map<number, ScheduleOrder>();
	for (const { filmProcessName, filmFormatName, ...row } of rows) {
		const line = { process: filmProcessName, format: filmFormatName, rollCount: row.rollCount };
		const existing = byOrder.get(row.orderId);
		if (existing) {
			existing.lines.push(line);
			existing.rollCount += row.rollCount;
			existing.atRisk ||= row.atRisk;
		} else {
			byOrder.set(row.orderId, { ...row, lines: [line] });
		}
	}
	return [...byOrder.values()];
}
