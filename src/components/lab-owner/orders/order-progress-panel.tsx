"use client";

import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { LabOrderProgressSchema } from "@/lib/api-schemas";
import { formatDate, labOwnerApi } from "@/lib/lab-owner-api";
import styles from "../lab-owner-pages.module.css";

const STATE_LABEL: Record<string, string> = {
	DONE: "Đã xong",
	CURRENT: "Đang làm",
	UPCOMING: "Sắp tới",
	SKIPPED: "Bỏ qua",
	CANCELLED: "Đã huỷ",
};

const STATE_CLASS: Record<string, string> = {
	DONE: "text-success",
	CURRENT: "text-brand font-semibold",
	UPCOMING: "text-muted-foreground",
	SKIPPED: "text-muted-foreground line-through",
	CANCELLED: "text-destructive",
};

/**
 * UC22 / N-10: the order's progress tree computed by the backend, with the next actions
 * and why each is unavailable. Read-only: the buttons on the page perform the actions.
 */
export function OrderProgressPanel({ orderId, refreshKey }: { orderId: number; refreshKey: string }) {
	const query = useQuery({
		queryKey: ["lab-owner", "order-progress", orderId, refreshKey],
		queryFn: () => labOwnerApi(`lab/orders/${orderId}/progress`, {}, LabOrderProgressSchema),
	});

	return (
		<article className={styles.panel}>
			<div className={styles.panelHeader}>
				<h2>Tiến độ đơn</h2>
			</div>
			<div className={styles.detailBody}>
				{query.isError ? (
					<StatePanel
						variant="error"
						title="Không tải được tiến độ"
						description={query.error instanceof Error ? query.error.message : undefined}
						onRetry={() => void query.refetch()}
					/>
				) : query.isPending ? (
					<StatePanel variant="loading" rows={3} label="Đang tải tiến độ…" />
				) : (
					<div className="grid gap-3 text-sm">
						{query.data.blocked?.reason ? (
							<p className="rounded-md bg-warning-soft p-2 text-warning">Đơn đang tạm dừng: {query.data.blocked.reason}</p>
						) : null}
						<ol className="grid gap-2">
							{query.data.steps.map((step) => (
								<li key={step.code} className="grid gap-0.5">
									<div className="flex flex-wrap items-baseline justify-between gap-2">
										<span className={cn(STATE_CLASS[step.state])}>{step.label ?? step.code}</span>
										<small className={step.overdue ? "text-destructive" : "text-muted-foreground"}>
											{step.at
												? formatDate(step.at)
												: step.dueAt
													? `Hạn ${formatDate(step.dueAt)}${step.overdue ? " · quá hạn" : ""}`
													: STATE_LABEL[step.state]}
										</small>
									</div>
									{step.note ? <small className="text-muted-foreground">{step.note}</small> : null}
									{step.children?.length ? (
										<ul className="ml-3 grid gap-0.5 border-l border-border pl-3">
											{step.children.map((child) => (
												<li key={child.code} className="flex justify-between gap-2">
													<span className={cn(STATE_CLASS[child.state])}>{child.label ?? child.code}</span>
													{child.at ? <small className="text-muted-foreground">{formatDate(child.at)}</small> : null}
												</li>
											))}
										</ul>
									) : null}
								</li>
							))}
						</ol>
						{query.data.rollSummary?.total ? (
							<p className="text-muted-foreground">
								{query.data.rollSummary.total} cuộn · đã nhận {query.data.rollSummary.received ?? 0} · chưa nhận{" "}
								{query.data.rollSummary.notReceived ?? 0} · hỏng {query.data.rollSummary.damaged ?? 0} · sẵn sàng giao{" "}
								{query.data.rollSummary.readyForDelivery ?? 0}
							</p>
						) : null}
						{query.data.actions.length ? (
							<div className="grid gap-1">
								<strong>Việc tiếp theo</strong>
								<ul className="grid gap-1">
									{query.data.actions.map((action) => (
										<li key={action.code} className={action.enabled ? "" : "text-muted-foreground"}>
											{action.label ?? action.code}
											{!action.enabled && action.disabledReason ? <small> · {action.disabledReason}</small> : null}
										</li>
									))}
								</ul>
							</div>
						) : null}
					</div>
				)}
			</div>
		</article>
	);
}
