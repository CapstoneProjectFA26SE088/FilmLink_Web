type Roll = { rollSequence: number; status: string; filmProcessId: number; filmFormatId: number };
type Machine = { machineType: string; status: string; filmProcessIds: number[]; filmFormatIds: number[] };

/** UX preflight only. The backend must enforce this atomically with the stage change. */
export function stageMachineBlockReason(stage: string, rolls: Roll[], machines: Machine[]) {
	const type = stage === "DEVELOPING" ? "PROCESSOR" : stage === "SCANNING" ? "SCANNER" : null;
	if (!type) return null;
	const missing = rolls.filter((roll) => roll.status === "RECEIVED" && !machines.some((machine) =>
		machine.machineType === type && machine.status === "ACTIVE"
		&& (type === "SCANNER" || machine.filmProcessIds.includes(roll.filmProcessId))
		&& machine.filmFormatIds.includes(roll.filmFormatId),
	));
	if (!missing.length) return null;
	const label = type === "PROCESSOR" ? "máy tráng" : "máy scan";
	return `Chưa thể ghi công đoạn: không có ${label} đang hoạt động phù hợp cho cuộn ${missing.map((roll) => roll.rollSequence).join(", ")}. Kiểm tra máy và giải quyết sự cố trước khi tiếp tục.`;
}
