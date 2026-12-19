"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import type { EnumLabelMap } from "@/components/shared/status/labels";
import { EnumStatusBadge } from "@/components/shared/status/status-badge";
import { adminApi } from "@/lib/admin-api";
import { formatDate } from "@/lib/format";
import { KnowledgeBaseReindexCard } from "../knowledge-base-reindex-card";
import { DataTable, DetailSheet, Facts, FormField, PageHeader, Pager, Section, StatusTabs } from "../shared/admin-ui";
import { ADMIN_QUERY_KEY, errorMessage, useAdminCount, useAdminQuery, type ApiPage } from "../shared/use-admin-query";
import styles from "../admin.module.css";

type KbStatus = "PENDING_REVIEW" | "APPROVED" | "REJECTED" | "WITHDRAWN";
type Article = {
	id: number;
	title: string;
	category: string;
	content?: string;
	excerpt: string;
	kbStatus: KbStatus;
	kbRejectionReason?: string;
	author: { displayName: string };
	createdAt: string;
	updatedAt: string;
	version: number;
};
type Action = "approve" | "reject" | "withdraw";

const CATEGORY_LABELS: Record<string, string> = {
	TUTORIAL: "Hướng dẫn",
	FILM_REVIEW: "Đánh giá phim",
	CAMERA_REVIEW: "Đánh giá máy ảnh",
	LENS_REVIEW: "Đánh giá ống kính",
};
const STATUS_MAP: EnumLabelMap = {
	PENDING_REVIEW: { label: "Chờ duyệt", tone: "warning" },
	APPROVED: { label: "Đang dùng", tone: "success" },
	REJECTED: { label: "Đã từ chối", tone: "danger" },
	WITHDRAWN: { label: "Đã rút", tone: "neutral" },
};
const DONE: Record<Action, string> = {
	approve: "Chatbot sẽ trích dẫn được bài này sau khi lập chỉ mục.",
	reject: "Tác giả nhận được lý do và có thể gửi lại.",
	withdraw: "Bài vẫn hiển thị công khai nhưng chatbot không còn dùng.",
};
const BASE = "moderation/knowledge-base/articles";
const REASON_MIN = 10;
const categoryLabel = (value: string) => CATEGORY_LABELS[value] ?? "Khác";

function ArticleSheet({ item, onClose, onDecided }: { item: Article; onClose: () => void; onDecided: (message: string) => void }) {
	const queryClient = useQueryClient();
	const query = useAdminQuery<Article>(`public/expert-articles/${item.id}`);
	const [rejecting, setRejecting] = useState(false);
	const [reason, setReason] = useState("");
	const decide = useMutation({
		mutationFn: (action: Action) => adminApi(`${BASE}/${item.id}/${action}`, {
			method: "POST",
			// version của bản vừa đọc: backend từ chối nếu tác giả đã sửa bài trong lúc đó.
			body: JSON.stringify(action === "withdraw" ? {} : { version: query.data?.version, ...(action === "reject" ? { reason: reason.trim() } : {}) }),
		}),
		onSuccess: async (_, action) => {
			onDecided(`“${item.title}”: ${DONE[action]}`);
			await queryClient.invalidateQueries({ queryKey: [ADMIN_QUERY_KEY] });
		},
	});
	const footer = item.kbStatus === "APPROVED" ? (
		<Button variant="outline" disabled={decide.isPending} onClick={() => decide.mutate("withdraw")}>{decide.isPending ? "Đang rút…" : "Rút khỏi Knowledge Base"}</Button>
	) : item.kbStatus === "PENDING_REVIEW" && query.data ? (
		rejecting ? (
			<>
				<Button variant="ghost" disabled={decide.isPending} onClick={() => setRejecting(false)}>Quay lại</Button>
				<Button variant="destructive" disabled={decide.isPending || reason.trim().length < REASON_MIN} onClick={() => decide.mutate("reject")}>{decide.isPending ? "Đang gửi…" : "Từ chối bài"}</Button>
			</>
		) : (
			<>
				<Button variant="outline" disabled={decide.isPending} onClick={() => setRejecting(true)}>Từ chối…</Button>
				<Button disabled={decide.isPending} onClick={() => decide.mutate("approve")}>{decide.isPending ? "Đang duyệt…" : "Duyệt bài"}</Button>
			</>
		)
	) : undefined;

	return (
		<DetailSheet
			open
			locked={decide.isPending}
			onClose={onClose}
			title={item.title}
			meta={<><EnumStatusBadge map={STATUS_MAP} value={item.kbStatus} /><span>{item.author.displayName}</span></>}
			footer={footer}
		>
			{decide.isError ? <InlineMessage tone="error" title="Chưa lưu được quyết định">{errorMessage(decide.error)}</InlineMessage> : null}
			{rejecting ? (
				<FormField label="Lý do từ chối" hint={`Gửi cho tác giả. Tối thiểu ${REASON_MIN} ký tự, hiện có ${reason.trim().length}.`}>
					<textarea autoFocus className={styles.control} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
				</FormField>
			) : null}
			<Section title="Bài viết">
				<Facts
					items={[
						["Loại", categoryLabel(item.category)],
						["Đăng lúc", formatDate(item.createdAt)],
						["Sửa gần nhất", formatDate(item.updatedAt)],
						item.kbRejectionReason ? ["Lý do từ chối", item.kbRejectionReason] : null,
					]}
				/>
			</Section>
			<Section title="Nội dung">
				{query.isError ? (
					<StatePanel variant="error" title="Không tải được nội dung bài" description={errorMessage(query.error)} onRetry={() => void query.refetch()} />
				) : query.data ? (
					<p className={styles.prose}>{query.data.content || "Bài viết không có nội dung."}</p>
				) : (
					<StatePanel variant="loading" rows={6} />
				)}
			</Section>
		</DetailSheet>
	);
}

export function KnowledgeBasePage() {
	const [status, setStatus] = useState<KbStatus>("PENDING_REVIEW");
	const [page, setPage] = useState(0);
	const [selected, setSelected] = useState<Article | null>(null);
	const [notice, setNotice] = useState("");
	const articles = useAdminQuery<ApiPage<Article>>(`${BASE}?kbStatus=${status}&page=${page}&size=20`, { keepPrevious: true });
	const counts: Record<KbStatus, number | undefined> = {
		PENDING_REVIEW: useAdminCount(`${BASE}?kbStatus=PENDING_REVIEW`),
		APPROVED: useAdminCount(`${BASE}?kbStatus=APPROVED`),
		REJECTED: useAdminCount(`${BASE}?kbStatus=REJECTED`),
		WITHDRAWN: useAdminCount(`${BASE}?kbStatus=WITHDRAWN`),
	};

	return (
		<div className={styles.page}>
			<PageHeader title="Knowledge Base" description="Bài của chuyên gia mà chatbot được phép trích dẫn khi trả lời." />
			{notice ? <InlineMessage tone="success">{notice}</InlineMessage> : null}
			<section className={styles.panel} aria-label="Bài viết gửi vào Knowledge Base">
				<StatusTabs
					label="Lọc theo trạng thái"
					value={status}
					onChange={(value) => { setStatus(value as KbStatus); setPage(0); }}
					items={(Object.keys(counts) as KbStatus[]).map((value) => ({ value, ...STATUS_MAP[value], count: counts[value] }))}
				/>
				<DataTable
					label="Bài viết gửi vào Knowledge Base"
					rows={articles.data?.content}
					loading={articles.isPending}
					stale={articles.isPlaceholderData}
					error={articles.error}
					onRetry={() => void articles.refetch()}
					rowKey={(item) => item.id}
					selectedKey={selected?.id}
					onOpen={(item) => { setNotice(""); setSelected(item); }}
					empty={status === "PENDING_REVIEW"
						? { title: "Không có bài nào chờ duyệt", description: "Bài chuyên gia gửi vào Knowledge Base sẽ hiện ở đây." }
						: { title: "Chưa có bài nào ở trạng thái này" }}
					columns={[
						{ header: "Bài viết", cell: (item) => <>{item.title}<small className={styles.clip}>{item.excerpt}</small></> },
						{ header: "Loại", className: styles.nowrap, cell: (item) => categoryLabel(item.category) },
						{ header: "Tác giả", className: styles.nowrap, cell: (item) => item.author.displayName },
						{ header: "Sửa gần nhất", className: styles.nowrap, cell: (item) => formatDate(item.updatedAt) },
						{ header: "Trạng thái", cell: (item) => <EnumStatusBadge map={STATUS_MAP} value={item.kbStatus} /> },
					]}
				/>
				<Pager result={articles.data} onChange={setPage} noun="bài" />
			</section>
			<KnowledgeBaseReindexCard />
			{selected ? (
				<ArticleSheet
					key={selected.id}
					item={selected}
					onClose={() => setSelected(null)}
					onDecided={(message) => { setSelected(null); setNotice(message); }}
				/>
			) : null}
		</div>
	);
}
