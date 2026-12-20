"use client";

import { useId, useState } from "react";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquareReply, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { ReviewCard } from "@/components/shared/reviews/review-card";
import { LabReviewPageSchema, LabReviewSchema } from "@/lib/api-schemas";
import { buildQuery } from "@/lib/format";
import { LabOwnerApiError, labOwnerApi } from "@/lib/lab-owner-api";
import type { LabReview } from "@/lib/photographer-api";
import styles from "../lab-owner-pages.module.css";

const REPLY_MAX = 1000;
const FILTERS = [
	{ value: "false", label: "Chưa trả lời" },
	{ value: "true", label: "Đã trả lời" },
	{ value: "", label: "Tất cả" },
] as const;
type Filter = (typeof FILTERS)[number]["value"];

const reviewsKey = (replied: Filter, page: number) => ["lab-owner", "reviews", replied, page] as const;

function replyError(error: unknown) {
	if (error instanceof LabOwnerApiError) {
		if (error.details?.errorCode === "REVIEW_NOT_VISIBLE") return "Đánh giá đang bị ẩn hoặc gỡ nên không thể trả lời.";
		if (error.status === 404) return "Không tìm thấy đánh giá này.";
		return error.message;
	}
	return "Không thể kết nối FPT-Film. Vui lòng thử lại.";
}

/** UC38: the lab reads its reviews and replies once (the reply can be edited later). */
export function LabReviewsPage() {
	const [replied, setReplied] = useState<Filter>("false");
	const [page, setPage] = useState(0);

	const query = useQuery({
		queryKey: reviewsKey(replied, page),
		queryFn: () =>
			labOwnerApi(`lab/reviews${buildQuery({ replied, page, size: 10 })}`, {}, LabReviewPageSchema),
		placeholderData: keepPreviousData,
	});

	return (
		<div className={styles.page}>
			<header className={styles.heading}>
				<div>
					<p className={styles.eyebrow}>Phản hồi khách hàng</p>
					<h1>Đánh giá</h1>
					<p>Đọc đánh giá của photographer và trả lời công khai trên trang của lab.</p>
				</div>
			</header>

			<div className="flex flex-wrap gap-2" role="group" aria-label="Lọc đánh giá">
				{FILTERS.map((filter) => (
					<Button
						key={filter.value || "all"}
						type="button"
						size="sm"
						variant={replied === filter.value ? "default" : "outline"}
						aria-pressed={replied === filter.value}
						onClick={() => {
							setReplied(filter.value);
							setPage(0);
						}}
					>
						{filter.label}
					</Button>
				))}
			</div>

			{query.isError ? (
				<StatePanel
					variant="error"
					title="Không thể tải đánh giá"
					description={query.error instanceof Error ? query.error.message : undefined}
					onRetry={() => void query.refetch()}
				/>
			) : !query.data ? (
				<StatePanel variant="loading" rows={3} label="Đang tải đánh giá…" />
			) : query.data.content.length === 0 ? (
				<StatePanel
					variant="empty"
					icon={MessageSquareText}
					title={replied === "false" ? "Không còn đánh giá chờ trả lời" : "Chưa có đánh giá"}
					description="Đánh giá xuất hiện khi photographer hoàn tất đơn và chấm điểm lab."
				/>
			) : (
				<div className="grid gap-3" aria-busy={query.isFetching}>
					{query.data.content.map((review) => (
						<ReviewWithReply key={review.id} review={review} onRefreshUrl={() => void query.refetch()} />
					))}
					{page > 0 || query.data.hasNext ? (
						<div className="flex items-center justify-between gap-2">
							<Button type="button" variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
								Trang trước
							</Button>
							<span className="text-sm text-muted-foreground">Trang {page + 1}</span>
							<Button type="button" variant="outline" size="sm" disabled={!query.data.hasNext} onClick={() => setPage((p) => p + 1)}>
								Trang sau
							</Button>
						</div>
					) : null}
				</div>
			)}
		</div>
	);
}

function ReviewWithReply({ review, onRefreshUrl }: { review: LabReview; onRefreshUrl: () => void }) {
	const queryClient = useQueryClient();
	const fieldId = useId();
	const [open, setOpen] = useState(false);
	const [reply, setReply] = useState(review.labReply ?? "");
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const visible = !review.status || review.status === "VISIBLE";

	async function save() {
		const text = reply.trim();
		if (!text) {
			setError("Vui lòng nhập nội dung trả lời.");
			return;
		}
		setSaving(true);
		setError(null);
		try {
			await labOwnerApi(
				`lab/reviews/${review.id}/reply`,
				{ method: "PUT", body: JSON.stringify({ reply: text }) },
				LabReviewSchema,
			);
			setOpen(false);
			await queryClient.invalidateQueries({ queryKey: ["lab-owner", "reviews"] });
		} catch (cause) {
			setError(replyError(cause));
		} finally {
			setSaving(false);
		}
	}

	return (
		<ReviewCard
			review={review}
			onRefreshUrl={onRefreshUrl}
			actions={
				visible && !open ? (
					<Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
						<MessageSquareReply data-icon="inline-start" /> {review.labReply ? "Sửa trả lời" : "Trả lời"}
					</Button>
				) : null
			}
			footer={
				open ? (
					<form
						className="grid gap-2"
						onSubmit={(event) => {
							event.preventDefault();
							if (!saving) void save();
						}}
					>
						<label htmlFor={fieldId} className="text-sm font-medium">
							Trả lời công khai (tối đa {REPLY_MAX} ký tự)
						</label>
						<Textarea
							id={fieldId}
							value={reply}
							maxLength={REPLY_MAX}
							onChange={(event) => setReply(event.target.value)}
							disabled={saving}
							className="min-h-20"
						/>
						<p className="text-xs text-muted-foreground">{reply.trim().length}/{REPLY_MAX} ký tự</p>
						{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
						<div className="flex gap-2">
							<Button type="submit" size="sm" disabled={saving}>
								{saving ? "Đang lưu…" : "Gửi trả lời"}
							</Button>
							<Button
								type="button"
								size="sm"
								variant="ghost"
								disabled={saving}
								onClick={() => {
									setOpen(false);
									setReply(review.labReply ?? "");
									setError(null);
								}}
							>
								Huỷ
							</Button>
						</div>
					</form>
				) : null
			}
		/>
	);
}
