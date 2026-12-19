"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { REPORT_TARGET_LABELS, VIOLATION_LABELS } from "@/components/shared/feedback/report-content-dialog";
import { formatDate } from "@/lib/format";
import { errorMessage, photographerApi, type MyContentReport } from "@/lib/photographer-api";

/** The backend only shares a general outcome, never the moderator's details. */
function outcomeLabel(report: MyContentReport) {
	if (report.status !== "HANDLED") return "Đang chờ xử lý";
	if (report.outcome === "CONTENT_ACTIONED") return "Đã xử lý nội dung";
	if (report.outcome === "NO_VIOLATION") return "Không phát hiện vi phạm";
	return "Đã xử lý";
}

/** UC49: reports the user has sent and their general outcome. */
export function MyReports() {
	const [page, setPage] = useState(0);
	const query = useQuery({
		queryKey: ["photographer", "my-reports", page],
		queryFn: () => photographerApi.myReports(page),
		placeholderData: keepPreviousData,
	});

	if (query.isError) {
		return (
			<StatePanel
				variant="error"
				title="Không thể tải báo cáo"
				description={errorMessage(query.error)}
				onRetry={() => void query.refetch()}
			/>
		);
	}
	if (!query.data) return <StatePanel variant="loading" rows={2} label="Đang tải báo cáo…" />;
	if (query.data.content.length === 0) return <p>Bạn chưa gửi báo cáo nào.</p>;

	return (
		<div className="grid gap-2">
			<ul className="grid gap-2">
				{query.data.content.map((report) => (
					<li key={report.id} className="grid gap-1 rounded-lg border border-border p-3 text-sm">
						<div className="flex flex-wrap justify-between gap-2">
							<strong>
								{REPORT_TARGET_LABELS[report.targetType as keyof typeof REPORT_TARGET_LABELS] ?? report.targetType} #{report.targetId}
							</strong>
							<span className={report.status === "HANDLED" ? "text-success" : "text-muted-foreground"}>
								{outcomeLabel(report)}
							</span>
						</div>
						<span className="text-muted-foreground">
							{VIOLATION_LABELS[report.violationType as keyof typeof VIOLATION_LABELS] ?? report.violationType} · Gửi{" "}
							{formatDate(report.createdAt)}
						</span>
						{report.description ? <p className="whitespace-pre-line">{report.description}</p> : null}
					</li>
				))}
			</ul>
			{page > 0 || query.data.hasNext ? (
				<div className="flex items-center justify-between gap-2">
					<Button type="button" variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
						Trang trước
					</Button>
					<Button type="button" variant="outline" size="sm" disabled={!query.data.hasNext} onClick={() => setPage((p) => p + 1)}>
						Trang sau
					</Button>
				</div>
			) : null}
		</div>
	);
}
