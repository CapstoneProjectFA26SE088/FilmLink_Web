"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { incidentCauseLabel, stepAppliedLabel } from "@/components/shared/status/labels";
import { MachineStatusBadge } from "@/components/shared/status/status-badge";
import { fetchMachineIncidents, formatDate, type Machine } from "@/lib/lab-owner-api";

export function MachineIncidentsDialog({
	machine,
	onClose,
	busy,
	resolveError,
	onResolveIncident,
}: {
	machine: Machine | null;
	onClose: () => void;
	busy: boolean;
	resolveError?: string;
	onResolveIncident: (machineId: number, incidentId: number) => Promise<void>;
}) {
	const [openOnly, setOpenOnly] = useState(true);
	const queryClient = useQueryClient();

	const incidentsQuery = useQuery({
		queryKey: ["lab-owner", "machine-incidents", machine?.id ?? 0, openOnly],
		queryFn: () => fetchMachineIncidents(machine!.id, openOnly),
		enabled: Boolean(machine),
		staleTime: 15_000,
	});

	const items = incidentsQuery.data ?? [];

	async function handleResolve(incidentId: number) {
		if (!machine) return;
		await onResolveIncident(machine.id, incidentId);
		void queryClient.invalidateQueries({ queryKey: ["lab-owner", "machine-incidents", machine.id] });
	}

	return (
		<Dialog open={machine !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
			<DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Lịch sử sự cố máy {machine?.machineCode ?? ""}</DialogTitle>
					<DialogDescription>Theo dõi sự cố đang mở, kết quả tái xếp lịch đơn hàng và đóng sự cố khi máy sẵn sàng.</DialogDescription>
				</DialogHeader>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div className="flex gap-2">
						<Button type="button" size="sm" variant={openOnly ? "default" : "outline"} onClick={() => setOpenOnly(true)}>
							Sự cố đang mở
						</Button>
						<Button type="button" size="sm" variant={!openOnly ? "default" : "outline"} onClick={() => setOpenOnly(false)}>
							Tất cả lịch sử
						</Button>
					</div>
					<Button
						type="button"
						size="sm"
						variant="ghost"
						disabled={incidentsQuery.isFetching}
						onClick={() => void incidentsQuery.refetch()}
					>
						Tải lại
					</Button>
				</div>
				{resolveError ? <InlineMessage tone="error">{resolveError}</InlineMessage> : null}
				{incidentsQuery.isError ? (
					<InlineMessage tone="error">
						{incidentsQuery.error instanceof Error ? incidentsQuery.error.message : "Không tải được lịch sử sự cố."}
					</InlineMessage>
				) : null}
				{incidentsQuery.isLoading ? (
					<StatePanel variant="loading" rows={3} label="Đang tải danh sách sự cố…" />
				) : items.length === 0 ? (
					<StatePanel
						variant="empty"
						title={openOnly ? "Không có sự cố nào đang mở" : "Chưa có sự cố nào được ghi nhận"}
						description="Máy này hiện chưa có bản ghi gián đoạn phù hợp với bộ lọc."
					/>
				) : (
					<div className="flex flex-col gap-3">
						{items.map((incident) => (
							<article className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3" key={incident.id}>
								<div className="flex flex-wrap items-center justify-between gap-2">
									<div className="flex flex-wrap items-center gap-2">
										<strong className="text-sm">{incidentCauseLabel(incident.cause)}</strong>
										<MachineStatusBadge value={incident.machineStatusAfter} />
										<span className="text-xs text-muted-foreground">#{incident.id}</span>
									</div>
									{!incident.resolvedAt ? (
										<Button type="button" size="sm" disabled={busy} onClick={() => void handleResolve(incident.id)}>
											Giải quyết sự cố
										</Button>
									) : (
										<span className="text-xs font-medium text-muted-foreground">
											Đã xử lý lúc {formatDate(incident.resolvedAt)}
										</span>
									)}
								</div>
								<p className="text-xs text-muted-foreground">
									Bắt đầu: {formatDate(incident.unavailableFrom)}
									{incident.expectedAvailableAt ? ` · Dự kiến xong: ${formatDate(incident.expectedAvailableAt)}` : ""}
									{` · Ảnh hưởng ${incident.affectedOrderCount} đơn`}
								</p>
								{incident.description ? <p className="text-sm text-foreground">{incident.description}</p> : null}
								{incident.scheduleChanges.length > 0 ? (
									<ul className="flex flex-col gap-1 border-t border-border pt-2 text-xs text-muted-foreground">
										{incident.scheduleChanges.map((change) => (
											<li key={change.id}>
												Đơn #{change.serviceOrderId} ({stepAppliedLabel(change.stepApplied)}): {formatDate(change.oldPromisedAt)} → {formatDate(change.newPromisedAt)}
												{change.requiresResponse ? " · Chờ khách phản hồi" : ""}
											</li>
										))}
									</ul>
								) : null}
							</article>
						))}
					</div>
				)}
			</DialogContent>
		</Dialog>
	);
}
