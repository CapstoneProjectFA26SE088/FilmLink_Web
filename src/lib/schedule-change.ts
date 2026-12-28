export type ScheduleChangeChoice = "WAIT" | "CANCEL" | "TRANSFER";
export type ScheduleChangeResponseStatus = "NOT_REQUIRED" | "PENDING" | ScheduleChangeChoice;
/** @deprecated Use ScheduleChangeChoice. */
export type ScheduleChangeResponse = ScheduleChangeChoice;

export type ScheduleChange = {
	id: number;
	serviceOrderId: number;
	machineIncidentId?: number | null;
	stepApplied: string;
	oldPromisedAt: string | null;
	newPromisedAt: string | null;
	requiresResponse: boolean;
	responseDueAt: string | null;
	customerChoice?: ScheduleChangeChoice | null;
	customerResponseStatus?: ScheduleChangeResponseStatus | null;
	customerNote?: string | null;
	respondedAt?: string | null;
	createdAt?: string | null;
};

/** The choice the customer already sent; customerChoice wins, customerResponseStatus is the fallback. */
export function answeredChoice(change: ScheduleChange): ScheduleChangeChoice | null {
	if (change.customerChoice) return change.customerChoice;
	const status = change.customerResponseStatus;
	return status === "WAIT" || status === "CANCEL" || status === "TRANSFER" ? status : null;
}

/** The customer still has to answer: response required, not answered yet, not past the deadline. */
export function awaitingCustomerResponse(change: ScheduleChange, now = Date.now()): boolean {
	if (!change.requiresResponse || answeredChoice(change)) return false;
	if (change.customerResponseStatus === "NOT_REQUIRED") return false;
	const due = change.responseDueAt ? Date.parse(change.responseDueAt) : Number.NaN;
	return Number.isNaN(due) || due > now;
}

/**
 * Câu hỏi duy nhất dành cho khách. Lab dời lịch tiếp khi khách chưa kịp trả lời thì các phiếu gộp lại:
 * từ ngày hẹn cuối cùng khách biết sang ngày hẹn hiện tại, hạn trả lời theo phiếu mới nhất.
 * `ids` là mọi phiếu mà câu trả lời "đồng ý chờ" áp dụng, mới nhất trước.
 */
export function pendingQuestion(
	changes: readonly ScheduleChange[],
	now = Date.now(),
): { change: ScheduleChange; ids: number[] } | null {
	const newestFirst = [...changes].sort((left, right) => right.id - left.id);
	const open = newestFirst.filter((change) => awaitingCustomerResponse(change, now));
	if (!open.length) return null;
	return {
		change: { ...open[0], oldPromisedAt: open.at(-1)!.oldPromisedAt, newPromisedAt: newestFirst[0].newPromisedAt },
		ids: open.map((change) => change.id),
	};
}

/**
 * Khách để quá hạn mà không trả lời, nên lịch mới được tự chấp nhận (BR-62, UH-53).
 * API chưa có cờ riêng: job ghi WAIT sau hạn, còn khách thì chỉ trả lời được trước hạn.
 */
export function acceptedByTimeout(change: ScheduleChange, now = Date.now()): boolean {
	const due = change.responseDueAt ? Date.parse(change.responseDueAt) : Number.NaN;
	if (!change.requiresResponse || Number.isNaN(due)) return false;
	const choice = answeredChoice(change);
	// Job chạy 10 phút một lần: trong lúc chờ nó ghi WAIT thì phiếu quá hạn cũng coi như đã chấp nhận.
	if (!choice) return change.customerResponseStatus !== "NOT_REQUIRED" && due <= now;
	return choice === "WAIT" && Boolean(change.respondedAt) && Date.parse(change.respondedAt!) >= due;
}

/**
 * Phiếu mà khách còn được đổi sang hủy và nhận hoàn 100%: lịch mới tự chấp nhận, lab chưa bắt đầu tráng (UH-53).
 * Đang có phiếu chờ trả lời thì khách hủy ngay ở phiếu đó.
 */
export function lateCancelChange(
	changes: readonly ScheduleChange[],
	stages: readonly { stage: string }[],
	now = Date.now(),
): ScheduleChange | null {
	// Giống backend: xét công đoạn mới nhất, vì Admin có thể lùi đơn về RECEIVED.
	const stage = stages.at(-1)?.stage;
	if (stage && stage !== "RECEIVED") return null;
	if (changes.some((change) => awaitingCustomerResponse(change, now))) return null;
	return changes.find((change) => acceptedByTimeout(change, now)) ?? null;
}

/** Lab dời lịch nên khách đang được hủy hoàn 100%, thay cho cách hủy thường có thể mất phí (UC72, UH-53). */
export function freeCancelOpen(
	changes: readonly ScheduleChange[],
	stages: readonly { stage: string }[],
	now = Date.now(),
): boolean {
	return changes.some((change) => awaitingCustomerResponse(change, now)) || lateCancelChange(changes, stages, now) !== null;
}

export function scheduleChangeStatusLabel(
	change: ScheduleChange,
	audience: "customer" | "lab",
	now = Date.now(),
): string {
	const choice = answeredChoice(change);
	if (choice === "WAIT" && acceptedByTimeout(change, now)) {
		return audience === "lab" ? "Khách không trả lời, tự chấp nhận lịch mới" : "Tự chấp nhận vì bạn chưa trả lời";
	}
	if (choice === "WAIT") return audience === "lab" ? "Khách đã đồng ý chờ" : "Đã đồng ý chờ";
	if (choice === "CANCEL") return audience === "lab" ? "Khách yêu cầu hủy đơn" : "Đã yêu cầu hủy đơn";
	if (choice === "TRANSFER") return audience === "lab" ? "Khách yêu cầu chuyển lab" : "Đã yêu cầu chuyển lab";
	if (!change.requiresResponse || change.customerResponseStatus === "NOT_REQUIRED") return "Không cần phản hồi";
	if (awaitingCustomerResponse(change, now)) return audience === "lab" ? "Chờ khách phản hồi" : "Đang chờ phản hồi";
	return "Đã quá hạn phản hồi";
}

/** Merge order-level changes (primary) over incident-level ones (fallback), newest first. */
export function mergeScheduleChanges(
	primary: readonly ScheduleChange[] = [],
	fallback: readonly ScheduleChange[] = [],
): ScheduleChange[] {
	const byId = new Map<number, ScheduleChange>();
	for (const change of fallback) byId.set(change.id, change);
	for (const change of primary) byId.set(change.id, { ...byId.get(change.id), ...change });
	return [...byId.values()].sort((left, right) => right.id - left.id);
}
