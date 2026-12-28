import assert from "node:assert/strict";
import { test } from "node:test";
import {
	acceptedByTimeout,
	answeredChoice,
	awaitingCustomerResponse,
	freeCancelOpen,
	lateCancelChange,
	mergeScheduleChanges,
	pendingQuestion,
	scheduleChangeStatusLabel,
} from "../src/lib/schedule-change.ts";

const NOW = Date.parse("2026-12-10T00:00:00.000Z");
const FUTURE = "2026-12-11T00:00:00.000Z";
const PAST = "2026-12-09T00:00:00.000Z";

function change(overrides = {}) {
	return {
		id: 1,
		serviceOrderId: 7,
		stepApplied: "RESCHEDULED",
		oldPromisedAt: "2026-12-12T00:00:00.000Z",
		newPromisedAt: "2026-12-15T00:00:00.000Z",
		requiresResponse: true,
		responseDueAt: FUTURE,
		customerChoice: null,
		customerResponseStatus: "PENDING",
		...overrides,
	};
}

test("answeredChoice ignores PENDING and NOT_REQUIRED", () => {
	assert.equal(answeredChoice(change()), null);
	assert.equal(answeredChoice(change({ customerResponseStatus: "NOT_REQUIRED" })), null);
	assert.equal(answeredChoice(change({ customerResponseStatus: null })), null);
});

test("answeredChoice prefers customerChoice and falls back to the status", () => {
	assert.equal(answeredChoice(change({ customerChoice: "CANCEL", customerResponseStatus: "WAIT" })), "CANCEL");
	assert.equal(answeredChoice(change({ customerResponseStatus: "WAIT" })), "WAIT");
	assert.equal(answeredChoice(change({ customerResponseStatus: "TRANSFER" })), "TRANSFER");
});

test("a PENDING change inside the deadline still awaits the customer", () => {
	assert.equal(awaitingCustomerResponse(change(), NOW), true);
	assert.equal(awaitingCustomerResponse(change({ responseDueAt: null }), NOW), true);
});

test("answered, expired, not-required and no-response changes do not await the customer", () => {
	assert.equal(awaitingCustomerResponse(change({ customerResponseStatus: "WAIT" }), NOW), false);
	assert.equal(awaitingCustomerResponse(change({ responseDueAt: PAST }), NOW), false);
	assert.equal(awaitingCustomerResponse(change({ customerResponseStatus: "NOT_REQUIRED" }), NOW), false);
	assert.equal(awaitingCustomerResponse(change({ requiresResponse: false }), NOW), false);
});

test("status labels cover every state for customer and lab", () => {
	const cases = [
		[change(), "Đang chờ phản hồi", "Chờ khách phản hồi"],
		[change({ customerResponseStatus: "WAIT" }), "Đã đồng ý chờ", "Khách đã đồng ý chờ"],
		[change({ customerResponseStatus: "CANCEL" }), "Đã yêu cầu hủy đơn", "Khách yêu cầu hủy đơn"],
		[change({ customerResponseStatus: "TRANSFER" }), "Đã yêu cầu chuyển lab", "Khách yêu cầu chuyển lab"],
		[change({ customerResponseStatus: "NOT_REQUIRED", requiresResponse: false }), "Không cần phản hồi", "Không cần phản hồi"],
		[change({ responseDueAt: PAST }), "Đã quá hạn phản hồi", "Đã quá hạn phản hồi"],
	];
	for (const [item, customer, lab] of cases) {
		assert.equal(scheduleChangeStatusLabel(item, "customer", NOW), customer);
		assert.equal(scheduleChangeStatusLabel(item, "lab", NOW), lab);
	}
});

test("mergeScheduleChanges lets order data override incident data and sorts newest first", () => {
	const incident = [change({ id: 1, customerResponseStatus: null }), change({ id: 3 })];
	const order = [change({ id: 1, customerResponseStatus: "WAIT", respondedAt: "2026-12-10T01:00:00.000Z" }), change({ id: 2 })];
	const merged = mergeScheduleChanges(order, incident);
	assert.deepEqual(merged.map((item) => item.id), [3, 2, 1]);
	assert.equal(merged.find((item) => item.id === 1).customerResponseStatus, "WAIT");
	assert.deepEqual(mergeScheduleChanges(undefined, undefined), []);
});

test("silence past the deadline counts as accepted, an answer in time does not (BR-62)", () => {
	const auto = change({ responseDueAt: PAST, customerChoice: "WAIT", respondedAt: "2026-12-09T00:04:00.000Z" });
	assert.equal(acceptedByTimeout(auto, NOW), true);
	assert.equal(acceptedByTimeout(change({ responseDueAt: PAST }), NOW), true);
	assert.equal(acceptedByTimeout(change(), NOW), false);
	assert.equal(acceptedByTimeout(change({ responseDueAt: PAST, customerChoice: "WAIT", respondedAt: "2026-12-08T10:00:00.000Z" }), NOW), false);
	assert.equal(acceptedByTimeout(change({ responseDueAt: PAST, customerChoice: "CANCEL", respondedAt: "2026-12-09T09:00:00.000Z" }), NOW), false);
	assert.equal(acceptedByTimeout(change({ requiresResponse: false, responseDueAt: null, customerResponseStatus: "NOT_REQUIRED" }), NOW), false);
	assert.equal(scheduleChangeStatusLabel(auto, "lab", NOW), "Khách không trả lời, tự chấp nhận lịch mới");
	assert.equal(scheduleChangeStatusLabel(auto, "customer", NOW), "Tự chấp nhận vì bạn chưa trả lời");
});

test("late cancel stays open until the lab starts developing (UH-53)", () => {
	const auto = change({ id: 5, responseDueAt: PAST, customerChoice: "WAIT", respondedAt: "2026-12-09T00:04:00.000Z" });
	assert.equal(lateCancelChange([auto], [], NOW), auto);
	assert.equal(lateCancelChange([auto], [{ stage: "RECEIVED" }], NOW), auto);
	assert.equal(lateCancelChange([auto], [{ stage: "RECEIVED" }, { stage: "DEVELOPING" }], NOW), null);
	assert.equal(lateCancelChange([auto], [{ stage: "DEVELOPING" }, { stage: "RECEIVED" }], NOW), auto);
	assert.equal(lateCancelChange([change({ id: 6 }), auto], [], NOW), null);
	assert.equal(lateCancelChange([change({ customerChoice: "WAIT", respondedAt: PAST })], [], NOW), null);
});

test("the paid cancel is replaced while a schedule change still gives a full refund", () => {
	const auto = change({ responseDueAt: PAST, customerChoice: "WAIT", respondedAt: "2026-12-09T00:04:00.000Z" });
	assert.equal(freeCancelOpen([change()], [{ stage: "DEVELOPING" }], NOW), true);
	assert.equal(freeCancelOpen([auto], [{ stage: "RECEIVED" }], NOW), true);
	assert.equal(freeCancelOpen([auto], [{ stage: "DEVELOPING" }], NOW), false);
	assert.equal(freeCancelOpen([change({ customerChoice: "WAIT", respondedAt: PAST })], [], NOW), false);
	assert.equal(freeCancelOpen([], [], NOW), false);
});

test("several unanswered changes become one question about the current date", () => {
	const first = change({ id: 43, oldPromisedAt: "2027-01-02T10:00:00.000Z", newPromisedAt: "2027-01-05T10:00:00.000Z" });
	const second = change({ id: 62, oldPromisedAt: "2027-01-05T10:00:00.000Z", newPromisedAt: "2027-01-04T03:00:00.000Z", responseDueAt: "2026-12-12T00:00:00.000Z" });
	const notice = change({ id: 70, oldPromisedAt: "2027-01-04T03:00:00.000Z", newPromisedAt: "2027-01-03T03:00:00.000Z", requiresResponse: false, responseDueAt: null, customerResponseStatus: "NOT_REQUIRED" });

	const merged = pendingQuestion([first, second], NOW);
	assert.deepEqual(merged.ids, [62, 43]);
	assert.equal(merged.change.id, 62);
	assert.equal(merged.change.oldPromisedAt, first.oldPromisedAt);
	assert.equal(merged.change.newPromisedAt, second.newPromisedAt);
	assert.equal(merged.change.responseDueAt, second.responseDueAt);

	// Lần dời sau cùng không cần trả lời thì câu hỏi vẫn nêu đúng ngày hẹn hiện tại.
	const withNotice = pendingQuestion([notice, first], NOW);
	assert.deepEqual([withNotice.ids, withNotice.change.newPromisedAt], [[43], notice.newPromisedAt]);

	assert.equal(pendingQuestion([change({ customerChoice: "WAIT" }), notice], NOW), null);
	assert.equal(pendingQuestion([], NOW), null);
});
