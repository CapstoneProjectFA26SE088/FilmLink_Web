export type ScheduleChangeResponse = "WAIT" | "CANCEL" | "TRANSFER";

export type ScheduleChange = {
	id: number;
	serviceOrderId: number;
	stepApplied: string;
	oldPromisedAt: string | null;
	newPromisedAt: string | null;
	requiresResponse: boolean;
	responseDueAt: string | null;
	customerResponseStatus?: ScheduleChangeResponse | null;
};
