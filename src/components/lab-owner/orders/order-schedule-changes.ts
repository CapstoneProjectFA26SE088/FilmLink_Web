import type { Machine } from "@/lib/lab-owner-api";
import type { ScheduleChange } from "@/lib/schedule-change";

export function scheduleChangesForOrder(machines: readonly Machine[], orderId: string): ScheduleChange[] {
	const byId = new Map<number, ScheduleChange>();

	for (const machine of machines) {
		for (const incident of machine.openIncidents ?? []) {
			if (incident.resolvedAt) continue;
			for (const change of incident.scheduleChanges ?? []) {
				if (String(change.serviceOrderId) === orderId) byId.set(change.id, change);
			}
		}
	}

	return [...byId.values()].sort((left, right) => right.id - left.id);
}
