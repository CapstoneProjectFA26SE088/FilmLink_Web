import assert from "node:assert/strict";
import { test } from "node:test";
import { scheduleChangesForOrder } from "../src/components/lab-owner/orders/order-schedule-changes.ts";

function machine(id, openIncidents) {
	return { id, openIncidents };
}

function incident(id, resolvedAt, scheduleChanges) {
	return { id, resolvedAt, scheduleChanges };
}

function change(id, serviceOrderId) {
	return {
		id,
		serviceOrderId,
		stepApplied: "DEVELOPING",
		oldPromisedAt: "2026-12-07T10:00:00.000Z",
		newPromisedAt: "2026-12-08T10:00:00.000Z",
		requiresResponse: true,
		responseDueAt: "2026-12-09T10:00:00.000Z",
	};
}

test("lists schedule changes for the order from all open machine incidents", () => {
	const result = scheduleChangesForOrder([
		machine(1, [
			incident(10, null, [change(4, 42), change(5, 43)]),
			incident(11, null, [change(6, 42)]),
			incident(12, "2026-12-07T11:00:00.000Z", [change(7, 42)]),
		]),
	], "42");

	assert.deepEqual(result.map((item) => item.id), [6, 4]);
});
