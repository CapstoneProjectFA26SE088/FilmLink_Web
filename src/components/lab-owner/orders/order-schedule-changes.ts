import type { MachineIncident } from "@/lib/lab-owner-api";
import type { ScheduleChange } from "@/lib/schedule-change";

export function scheduleChangesForOrder(incidents: readonly MachineIncident[], orderId: string): ScheduleChange[] {
	const byId = new Map<number, ScheduleChange>();

	for (const incident of incidents) {
		for (const change of incident.scheduleChanges ?? []) {
			if (String(change.serviceOrderId) === orderId) byId.set(change.id, change);
		}
	}

	return [...byId.values()].sort((left, right) => right.id - left.id);
}
