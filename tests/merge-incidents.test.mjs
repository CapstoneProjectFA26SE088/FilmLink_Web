import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeIncidentResults } from "../src/components/lab-owner/machines/merge-incidents.ts";

function incident(id, createdAt, resolvedAt = null, description = null) {
	return {
		id,
		machineId: 1,
		machineCode: "PROC-1",
		cause: "MACHINE_FAILURE",
		description,
		unavailableFrom: createdAt,
		expectedAvailableAt: null,
		machineStatusAfter: "DOWN",
		resolvedAt,
		affectedOrderCount: 1,
		scheduleChanges: [],
		createdAt,
	};
}

test("keeps every open incident returned by the machine API after reload", () => {
	const older = incident(1, "2026-12-07T08:00:00.000Z");
	const newer = incident(2, "2026-12-07T09:00:00.000Z");

	assert.deepEqual(mergeIncidentResults([older, newer], []).map((item) => item.id), [2, 1]);
});

test("prefers the latest session result for an incident and retains other open incidents", () => {
	const openIncident = incident(1, "2026-12-07T08:00:00.000Z", null, "before");
	const updatedIncident = incident(1, "2026-12-07T08:00:00.000Z", null, "after");
	const otherIncident = incident(2, "2026-12-07T09:00:00.000Z");

	const result = mergeIncidentResults([openIncident, otherIncident], [updatedIncident]);

	assert.deepEqual(result.map((item) => item.id), [2, 1]);
	assert.equal(result[1].description, "after");
});

test("excludes resolved incidents from API open incidents but keeps recent resolution results in-session", () => {
	const resolvedApiIncident = incident(1, "2026-12-07T08:00:00.000Z", "2026-12-07T10:00:00.000Z");
	const resolvedRecentIncident = incident(2, "2026-12-07T09:00:00.000Z", "2026-12-07T10:30:00.000Z");
	const stillOpenIncident = incident(3, "2026-12-07T10:00:00.000Z");

	assert.deepEqual(
		mergeIncidentResults([resolvedApiIncident, stillOpenIncident], [resolvedRecentIncident]).map((item) => item.id),
		[3, 2],
	);
});
