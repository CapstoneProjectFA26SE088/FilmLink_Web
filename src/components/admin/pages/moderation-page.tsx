"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { roleLabel } from "@/components/shared/model";
import type { EnumLabelMap } from "@/components/shared/status/labels";
import { EnumStatusBadge } from "@/components/shared/status/status-badge";
import { adminApi } from "@/lib/admin-api";
import { formatDate } from "@/lib/format";
import { DataTable, DetailSheet, Facts, formatCount, FormField, PageHeader, Pager, Section, StatusTabs } from "../shared/admin-ui";
import { ADMIN_QUERY_KEY, errorMessage, useAdminCount, useAdminQuery, type ApiPage } from "../shared/use-admin-query";
import styles from "../admin.module.css";

type QueueItem = {
	targetType: string;
	targetId: number;
	contentStatus: string;
	excerpt: string | null;
	author: { accountId: number; displayName: string };
	openReportCount: number;
	weightedScore: number;
	violationTypes: Record<string, number>;
	firstReportedAt: string;
	lastReportedAt: string;
};
type ModerationAction = {
	id: number;
	decision: string;
	reason: string | null;
	moderator: { displayName: string } | null;
	createdAt: string;
};
type TargetDetail = {
	contentStatus: string;
	contentRevision: string;
	content: { text: string | null; imageUrls: string[]; createdAt: string };
	context: { postExcerpt?: string; labName?: string; rating?: number } | null;
	author: {
		displayName: string;
		role: string;
		activeSuspensionUntil: string | null;
		sanctionsLast90Days: { warnings: number; locks: number };
		suggestedSanction: string | null;
	};
	openReports: {
		id: number;
		reporter: { displayName: string; dismissedLast90Days: number };
		violationType: string;
		description: string | null;
		createdAt: string;
	}[];
	history: ModerationAction[];
};

const TARGET_LABELS: Record<string, string> = {
	PHOTO_FEED_POST: "Bài đăng",
	PHOTO_FEED_COMMENT: "Bình luận",
	LAB_REVIEW: "Đánh giá lab",
	FORUM_THREAD: "Chủ đề diễn đàn",
	FORUM_ANSWER: "Câu trả lời",
	CONSIGNMENT_LISTING: "Tin ký gửi",
};
const VIOLATION_LABELS: Record<string, string> = {
	SPAM: "Spam",
	FRAUD: "Lừa đảo",
	INAPPROPRIATE_CONTENT: "Không phù hợp",
	MISINFORMATION: "Sai sự thật",
	COPYRIGHT_INFRINGEMENT: "Vi phạm bản quyền",
	OTHER: "Lý do khác",
};
const CONTENT_STATUS_MAP: EnumLabelMap = {
	VISIBLE: { label: "Đang hiển thị", tone: "info" },
	HIDDEN: { label: "Đã ẩn", tone: "warning" },
	REMOVED: { label: "Đã gỡ", tone: "danger" },
};
const DECISIONS = [
	{ value: "KEEP", label: "Giữ", hint: "Không vi phạm" },
	{ value: "HIDE", label: "Ẩn", hint: "Không hiện công khai" },
	{ value: "REMOVE", label: "Gỡ", hint: "Vi phạm rõ ràng" },
] as const;
type Decision = (typeof DECISIONS)[number]["value"];
const DECISION_LABELS: Record<string, string> = {
	KEEP: "Giữ nội dung",
	HIDE: "Ẩn nội dung",
	REMOVE: "Gỡ nội dung",
	RESTORE: "Khôi phục nội dung",
};
const DECISION_DONE: Record<Decision, string> = { KEEP: "Đã giữ nội dung", HIDE: "Đã ẩn nội dung", REMOVE: "Đã gỡ nội dung" };
const SANCTION_LABELS: Record<string, string> = {
	NONE: "Không phạt",
	WARNING: "Cảnh cáo",
	LOCK_7_DAYS: "Khóa 7 ngày",
	LOCK_30_DAYS: "Khóa 30 ngày",
};
const REASON_MIN = 10;

const keyOf = (item: QueueItem) => `${item.targetType}/${item.targetId}`;
const targetLabel = (type: string) => TARGET_LABELS[type] ?? "Nội dung khác";
const violationLabel = (type: string) => VIOLATION_LABELS[type] ?? VIOLATION_LABELS.OTHER;

function TargetSheet({ item, onClose, onDecided }: { item: QueueItem; onClose: () => void; onDecided: (message: string) => void }) {
	const queryClient = useQueryClient();
	const path = `moderation/targets/${keyOf(item)}`;
	const query = useAdminQuery<TargetDetail>(path);
	const target = query.data;
	const [decision, setDecision] = useState<Decision>("KEEP");
	const [sanction, setSanction] = useState("NONE");
	const [reason, setReason] = useState("");
	const keeping = decision === "KEEP";
	const decide = useMutation({
		mutationFn: () => adminApi(`${path}/decisions`, {
			method: "POST",
			body: JSON.stringify({
				decision,
				reason: keeping ? null : reason.trim(),
				authorSanction: keeping ? "NONE" : sanction,
				contentRevision: target?.contentRevision,
			}),
		}),
		onSuccess: async () => {
			onDecided(`${DECISION_DONE[decision]} và đóng ${target?.openReports.length ?? item.openReportCount} báo cáo.`);
			await queryClient.invalidateQueries({ queryKey: [ADMIN_QUERY_KEY] });
		},
	});
	const suggested = target?.author.suggestedSanction;

	return (
		<DetailSheet
			open
			locked={decide.isPending}
			onClose={onClose}
			title={`${targetLabel(item.targetType)} của ${item.author.displayName}`}
			meta={
				<>
					<EnumStatusBadge map={CONTENT_STATUS_MAP} value={target?.contentStatus ?? item.contentStatus} />
					<span>{item.openReportCount} báo cáo đang mở</span>
				</>
			}
			footer={target ? (
				<Button
					variant={keeping ? "default" : "destructive"}
					disabled={decide.isPending || (!keeping && reason.trim().length < REASON_MIN)}
					onClick={() => decide.mutate()}
				>
					{decide.isPending ? "Đang lưu…" : DECISION_LABELS[decision]}
				</Button>
			) : undefined}
		>
			{query.isError ? (
				<StatePanel variant="error" title="Không tải được nội dung" description={errorMessage(query.error)} onRetry={() => void query.refetch()} />
			) : !target ? (
				<StatePanel variant="loading" rows={6} />
			) : (
				<>
					{decide.isError ? (
						<InlineMessage tone="error" title="Chưa lưu được quyết định">
							{errorMessage(decide.error)} Nếu nội dung vừa thay đổi, đóng và mở lại để đọc bản mới.
						</InlineMessage>
					) : null}
					<div className={styles.quote}>
						{target.context?.postExcerpt ? <p className={styles.note}>Trong bài: {target.context.postExcerpt}</p> : null}
						{target.context?.labName ? (
							<p className={styles.note}>{target.context.labName}{target.context.rating ? `, ${target.context.rating}/5 sao` : ""}</p>
						) : null}
						<p className={styles.prose}>{target.content.text || "Nội dung không có chữ."}</p>
						{target.content.imageUrls.length ? (
							<div className={styles.evidence}>
								{target.content.imageUrls.map((url, index) => (
									<div key={url}><SignedMediaImage src={url} alt={`Ảnh ${index + 1} của nội dung bị báo cáo`} sizes="8rem" /></div>
								))}
							</div>
						) : null}
						<p className={styles.note}>Đăng lúc {formatDate(target.content.createdAt)}</p>
					</div>
					<Section title={`Báo cáo (${target.openReports.length})`}>
						<ul className={styles.list}>
							{target.openReports.map((report) => (
								<li key={report.id}>
									<span>
										{violationLabel(report.violationType)}
										<small>{report.description || "Không có mô tả"}</small>
										<small>
											{report.reporter.displayName}
											{report.reporter.dismissedLast90Days ? `, ${report.reporter.dismissedLast90Days} báo cáo bị bác trong 90 ngày` : ""}
										</small>
									</span>
									<small className={styles.nowrap}>{formatDate(report.createdAt)}</small>
								</li>
							))}
						</ul>
					</Section>
					<Section title="Tác giả">
						<Facts
							items={[
								["Vai trò", roleLabel(target.author.role)],
								["Vi phạm 90 ngày", `${target.author.sanctionsLast90Days.warnings} cảnh cáo, ${target.author.sanctionsLast90Days.locks} lần khóa`],
								target.author.activeSuspensionUntil ? ["Đang bị khóa tới", formatDate(target.author.activeSuspensionUntil)] : null,
							]}
						/>
					</Section>
					{target.history.length ? (
						<Section title="Đã xử lý trước đây">
							<ul className={styles.list}>
								{target.history.map((action) => (
									<li key={action.id}>
										<span>{DECISION_LABELS[action.decision] ?? "Quyết định khác"}<small>{action.reason || "Không ghi lý do"}</small></span>
										<small className={styles.nowrap}>{action.moderator?.displayName}<br />{formatDate(action.createdAt)}</small>
									</li>
								))}
							</ul>
						</Section>
					) : null}
					<Section title="Quyết định">
						<div className={styles.form}>
							<fieldset className={styles.choices} disabled={decide.isPending}>
								<legend className="sr-only">Cách xử lý nội dung</legend>
								{DECISIONS.map((option) => (
									<label key={option.value} className={styles.choice}>
										<input type="radio" name="decision" checked={decision === option.value} onChange={() => setDecision(option.value)} />
										{option.label}
										<small>{option.hint}</small>
									</label>
								))}
							</fieldset>
							{keeping ? null : (
								<>
									<FormField
										label="Hình phạt cho tác giả"
										hint={suggested && suggested !== "NONE" && suggested !== "WARNING"
											? `Tác giả đã vi phạm nhiều lần: chọn cảnh cáo sẽ bị nâng thành “${SANCTION_LABELS[suggested] ?? "mức cao hơn"}”.`
											: undefined}
									>
										<select className={styles.control} value={sanction} onChange={(event) => setSanction(event.target.value)}>
											{Object.entries(SANCTION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
										</select>
									</FormField>
									<FormField label="Lý do" hint={`Gửi cho tác giả. Tối thiểu ${REASON_MIN} ký tự, hiện có ${reason.trim().length}.`}>
										<textarea className={styles.control} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
									</FormField>
								</>
							)}
						</div>
					</Section>
				</>
			)}
		</DetailSheet>
	);
}

export function ModerationPage() {
	const [type, setType] = useState("");
	const [violation, setViolation] = useState("");
	const [minReports, setMinReports] = useState("");
	const [page, setPage] = useState(0);
	const [selected, setSelected] = useState<QueueItem | null>(null);
	const [notice, setNotice] = useState("");
	const params = new URLSearchParams({ page: String(page), size: "20" });
	if (type) params.set("targetType", type);
	if (violation) params.set("violationType", violation);
	if (minReports) params.set("minReports", minReports);
	const queue = useAdminQuery<ApiPage<QueueItem>>(`moderation/reports/queue?${params}`, { keepPrevious: true });
	const total = useAdminCount("moderation/reports/queue");
	const posts = useAdminCount("moderation/reports/queue?targetType=PHOTO_FEED_POST");
	const comments = useAdminCount("moderation/reports/queue?targetType=PHOTO_FEED_COMMENT");
	const reviews = useAdminCount("moderation/reports/queue?targetType=LAB_REVIEW");

	return (
		<div className={styles.page}>
			<PageHeader
				title="Kiểm duyệt nội dung"
				description="Nội dung bị báo cáo, mức độ cao xếp trước. Mỗi quyết định đóng mọi báo cáo của nội dung đó."
			/>
			{notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
			<section className={styles.panel} aria-label="Hàng đợi kiểm duyệt">
				<StatusTabs
					label="Lọc theo loại nội dung"
					value={type}
					onChange={(value) => { setType(value); setPage(0); }}
					items={[
						{ value: "", label: "Tất cả", count: total },
						{ value: "PHOTO_FEED_POST", label: "Bài đăng", tone: "info", count: posts },
						{ value: "PHOTO_FEED_COMMENT", label: "Bình luận", tone: "warning", count: comments },
						{ value: "LAB_REVIEW", label: "Đánh giá lab", tone: "neutral", count: reviews },
					]}
				/>
				<div className={styles.toolbar}>
					<select className={styles.control} aria-label="Lọc theo loại vi phạm" value={violation} onChange={(event) => { setViolation(event.target.value); setPage(0); }}>
						<option value="">Mọi loại vi phạm</option>
						{Object.entries(VIOLATION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
					</select>
					<select className={styles.control} aria-label="Lọc theo số báo cáo" value={minReports} onChange={(event) => { setMinReports(event.target.value); setPage(0); }}>
						<option value="">Mọi số lượng báo cáo</option>
						<option value="2">Từ 2 báo cáo</option>
						<option value="5">Từ 5 báo cáo</option>
					</select>
				</div>
				<DataTable
					label="Hàng đợi kiểm duyệt"
					rows={queue.data?.content}
					loading={queue.isPending}
					stale={queue.isPlaceholderData}
					error={queue.error}
					onRetry={() => void queue.refetch()}
					rowKey={keyOf}
					selectedKey={selected && keyOf(selected)}
					onOpen={(item) => { setNotice(""); setSelected(item); }}
					empty={type || violation || minReports
						? { title: "Không có nội dung phù hợp", description: "Thử bỏ bớt điều kiện lọc." }
						: { title: "Không có nội dung bị báo cáo", description: "Báo cáo mới từ cộng đồng sẽ hiện ở đây." }}
					columns={[
						{ header: "Nội dung", cell: (item) => <span className={styles.clip}>{item.excerpt || "Bài đăng không có chú thích"}</span> },
						{ header: "Loại", className: styles.nowrap, cell: (item) => <>{targetLabel(item.targetType)}<small>{item.author.displayName}</small></> },
						{
							header: "Vi phạm",
							cell: (item) => Object.entries(item.violationTypes).map(([key, count]) => `${violationLabel(key)} (${count})`).join(", "),
						},
						{ header: "Báo cáo", align: "end", cell: (item) => formatCount(item.openReportCount) },
						{ header: "Mức độ", align: "end", cell: (item) => Number(item.weightedScore).toLocaleString("vi-VN", { maximumFractionDigits: 1 }) },
						{ header: "Gần nhất", className: styles.nowrap, cell: (item) => formatDate(item.lastReportedAt) },
					]}
				/>
				<Pager result={queue.data} onChange={setPage} noun="nội dung" />
			</section>
			{selected ? (
				<TargetSheet
					key={keyOf(selected)}
					item={selected}
					onClose={() => setSelected(null)}
					onDecided={(message) => { setSelected(null); setNotice(message); }}
				/>
			) : null}
		</div>
	);
}
