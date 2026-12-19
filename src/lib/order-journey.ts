import type { OrderDetail, OrderStatus, OrderSummary } from "@/lib/photographer-api";
import { awaitingCustomerResponse } from "./schedule-change";

export type JourneyState = "done" | "current" | "upcoming";
export type JourneyStep = { key: string; label: string; state: JourneyState; at: string | null };

const STEPS = [
	["placed", "Đặt đơn"],
	["payment", "Thanh toán"],
	["confirm", "Lab xác nhận"],
	["receive", "Nhận phim"],
	["develop", "Tráng phim"],
	["scan", "Scan"],
	["check", "Kiểm tra"],
	["return", "Trả phim"],
] as const;
type StepKey = (typeof STEPS)[number][0];

const STAGE_STEP: Record<string, StepKey> = {
	RECEIVED: "receive",
	DEVELOPING: "develop",
	WASHING: "develop",
	DRYING: "develop",
	SCANNING: "scan",
	QC: "check",
};

const STATUS_STEP: Partial<Record<OrderStatus, StepKey>> = {
	AWAITING_PAYMENT: "payment",
	AWAITING_LAB_CONFIRMATION: "confirm",
	AWAITING_FILM: "receive",
	AWAITING_MACHINE_ASSIGNMENT: "develop",
	IN_PROCESSING: "develop",
	// Backend giao scan xong mới tới hai trạng thái này, việc còn lại là trả phim.
	AWAITING_TOP_UP: "return",
	READY_FOR_HANDOVER: "return",
};

const indexOf = (key: StepKey) => STEPS.findIndex(([step]) => step === key);
export const isHalted = (status: OrderStatus) => status === "CANCELLED" || status === "SUSPENDED";

type JourneyOrder = Pick<OrderSummary, "status" | "createdAt"> &
	Partial<Pick<OrderDetail, "paymentMethod" | "acceptedAt" | "deliveredAt" | "stages">>;

/**
 * Hành trình của đơn theo góc nhìn khách. Dòng trong danh sách không có công đoạn,
 * nên khi đang xử lý chỉ biết là đã vào khâu tráng.
 */
export function buildJourney(order: JourneyOrder): JourneyStep[] {
	const stages = order.stages ?? [];
	const at: Partial<Record<StepKey, string | null>> = {
		placed: order.createdAt,
		confirm: order.acceptedAt,
		return: order.deliveredAt,
	};
	let reached = order.acceptedAt ? indexOf("confirm") : 0;
	for (const stage of stages) {
		const key = STAGE_STEP[stage.stage];
		if (!key) continue;
		at[key] = stage.recordedAt;
		reached = Math.max(reached, indexOf(key));
	}

	let current = -1;
	let done: number;
	if (order.status === "DELIVERED" || order.status === "CLOSED") done = STEPS.length;
	else if (isHalted(order.status)) done = reached + 1;
	else {
		current = indexOf(STATUS_STEP[order.status] ?? "confirm");
		if (order.status === "IN_PROCESSING") current = Math.max(current, reached);
		done = current;
	}

	const showPayment = order.paymentMethod ? order.paymentMethod !== "PAY_AT_LAB" : order.status === "AWAITING_PAYMENT";
	return STEPS.map(([key, label], index): JourneyStep => {
		const state = index === current ? "current" : index < done ? "done" : "upcoming";
		return { key, label, state, at: state === "upcoming" ? null : (at[key] ?? null) };
	}).filter((step) => step.key !== "payment" || showPayment);
}

/** Việc đang chờ chính khách làm; null khi chỉ cần đợi lab. */
export function customerTask(order: Pick<OrderSummary, "status" | "scheduleChanges">, now = Date.now()): string | null {
	if (!isHalted(order.status) && order.scheduleChanges.some((change) => awaitingCustomerResponse(change, now))) {
		return "Trả lời lịch hẹn mới của lab";
	}
	switch (order.status) {
		case "AWAITING_PAYMENT":
			return "Thanh toán để lab nhận đơn";
		case "AWAITING_FILM":
			return "Đưa phim cho lab";
		case "READY_FOR_HANDOVER":
			return "Nhận lại phim";
		case "DELIVERED":
			return "Xác nhận đã nhận phim";
		default:
			return null;
	}
}

type LogOrder = Pick<OrderDetail, "createdAt" | "acceptedAt" | "cancelledAt" | "closedAt" | "stages" | "handovers">;
export type LogEntry = {
	key: string;
	at: string;
	note: string | null;
	photos: { id: number; url: string }[];
} & ({ kind: "stage" | "handover"; code: string; rollCount?: number } | { kind: "milestone"; title: string });

/** Gộp mốc của đơn, công đoạn và bàn giao thành một nhật ký, mới nhất ở trên. */
export function buildOrderLog(order: LogOrder): LogEntry[] {
	const milestone = (key: string, title: string, at: string | null): LogEntry[] =>
		at ? [{ kind: "milestone", key, title, at, note: null, photos: [] }] : [];
	const entries: LogEntry[] = [
		...milestone("created", "Bạn đặt đơn", order.createdAt),
		...milestone("accepted", "Lab xác nhận đơn", order.acceptedAt),
		...order.stages.map(
			(stage, index): LogEntry => ({
				kind: "stage",
				key: `stage-${index}`,
				code: stage.stage,
				at: stage.recordedAt,
				note: stage.note,
				photos: [],
			}),
		),
		...order.handovers.map(
			(handover): LogEntry => ({
				kind: "handover",
				key: `handover-${handover.id}`,
				code: handover.handoverPoint,
				rollCount: handover.rollCount,
				at: handover.occurredAt,
				note: handover.note,
				photos: handover.photos,
			}),
		),
		...milestone("cancelled", "Đơn bị hủy", order.cancelledAt),
		...milestone("closed", "Đơn hoàn tất", order.closedAt),
	];
	// Cùng thời điểm thì việc khai báo sau là việc mới hơn.
	return entries
		.map((entry, index) => ({ entry, index }))
		.sort((a, b) => Date.parse(b.entry.at) - Date.parse(a.entry.at) || b.index - a.index)
		.map(({ entry }) => entry);
}
