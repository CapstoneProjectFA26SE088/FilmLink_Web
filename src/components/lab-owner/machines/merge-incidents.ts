import type { MachineIncident } from "@/lib/lab-owner-api";

export function mergeIncidentResults(
	openIncidents: readonly MachineIncident[],
	recentIncidents: readonly MachineIncident[],
): MachineIncident[] {
	const byId = new Map<number, MachineIncident>();

	for (const incident of openIncidents) {
		if (!incident.resolvedAt) byId.set(incident.id, incident);
	}
	for (const incident of recentIncidents) {
		byId.set(incident.id, incident);
	}

	return [...byId.values()].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt));
}
