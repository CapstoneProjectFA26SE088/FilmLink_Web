"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { ReviewCard } from "@/components/shared/reviews/review-card";
import { ReviewForm } from "@/components/shared/reviews/review-form";
import { formatDate } from "@/lib/format";
import {
	errorMessage,
	PhotographerApiError,
	photographerApi,
	type LabReview,
	type LabReviewDraft,
	type OrderStatus,
} from "@/lib/photographer-api";

export const orderReviewKey = (orderId: number) => ["photographer", "order-review", orderId] as const;

function reviewError(error: unknown) {
	if (error instanceof PhotographerApiError) {
		if (error.code === "REVIEW_ORDER_NOT_ELIGIBLE") return "Chỉ đánh giá được đơn đã hoàn tất.";
		if (error.code === "REVIEW_ALREADY_EXISTS") return "Đơn này đã có đánh giá. Vui lòng tải lại trang.";
		if (error.code === "REVIEW_EDIT_WINDOW_EXPIRED") return "Đã quá 7 ngày nên không thể sửa đánh giá.";
		if (error.code === "REVIEW_NOT_VISIBLE") return "Đánh giá đang bị ẩn hoặc gỡ nên không thể sửa.";
		if (error.status === 400 || error.status === 413) return error.message;
	}
	return errorMessage(error);
}

function canEdit(review: LabReview) {
	if (review.status && review.status !== "VISIBLE") return false;
	return review.editableUntil ? new Date(review.editableUntil).getTime() > Date.now() : false;
}

/** UC37: rate the lab once the order is CLOSED; editable for 7 days. */
export function OrderReview({ orderId, status }: { orderId: number; status: OrderStatus }) {
	const queryClient = useQueryClient();
	const closed = status === "CLOSED";
	const [editing, setEditing] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);

	const reviewQuery = useQuery({
		queryKey: orderReviewKey(orderId),
		queryFn: async () => {
			try {
				return await photographerApi.orderReview(orderId);
			} catch (cause) {
				if (cause instanceof PhotographerApiError && cause.code === "REVIEW_NOT_FOUND") return null;
				throw cause;
			}
		},
		enabled: closed,
	});

	if (!closed) return null;

	async function save(draft: LabReviewDraft, existing: LabReview | null) {
		setSubmitting(true);
		setError(null);
		try {
			const saved = existing
				? await photographerApi.updateReview(existing.id, draft)
				: await photographerApi.createReview(orderId, draft);
			queryClient.setQueryData(orderReviewKey(orderId), saved);
			void queryClient.invalidateQueries({ queryKey: ["photographer", "my-reviews"] });
			setEditing(false);
			setNotice(existing ? "Đã cập nhật đánh giá." : "Cảm ơn bạn đã đánh giá Film Lab.");
		} catch (cause) {
			setError(reviewError(cause));
		} finally {
			setSubmitting(false);
		}
	}

	const review = reviewQuery.data ?? null;

	return (
		<section className="order-tracking-card" aria-labelledby="order-review-heading">
			<div className="order-detail-section-heading">
				<div>
					<p className="eyebrow photographer-eyebrow">Đánh giá</p>
					<h2 id="order-review-heading">Đánh giá Film Lab</h2>
				</div>
			</div>
			{reviewQuery.isError ? (
				<StatePanel
					variant="error"
					title="Không thể tải đánh giá"
					description={errorMessage(reviewQuery.error)}
					onRetry={() => void reviewQuery.refetch()}
				/>
			) : reviewQuery.isPending ? (
				<StatePanel variant="loading" rows={1} label="Đang tải đánh giá…" />
			) : review && !editing ? (
				<ReviewCard
					review={review}
					heading="Đánh giá của bạn"
					onRefreshUrl={() => void reviewQuery.refetch()}
					actions={
						canEdit(review) ? (
							<Button type="button" variant="outline" size="sm" onClick={() => { setNotice(null); setEditing(true); }}>
								<Pencil data-icon="inline-start" /> Sửa
							</Button>
						) : null
					}
					footer={
						review.editableUntil && canEdit(review) ? (
							<p className="text-xs text-muted-foreground">Bạn có thể sửa đến {formatDate(review.editableUntil)}.</p>
						) : null
					}
				/>
			) : (
				<>
					{!review ? <p className="order-card-description">Chia sẻ trải nghiệm để giúp photographer khác chọn lab phù hợp.</p> : null}
					<ReviewForm
						key={review?.id ?? "new"}
						initial={review}
						submitting={submitting}
						submitLabel={review ? "Lưu thay đổi" : "Gửi đánh giá"}
						onSubmit={(draft) => void save(draft, review)}
						onCancel={review ? () => setEditing(false) : undefined}
					/>
				</>
			)}
			{error ? <InlineMessage tone="error" className="mt-2">{error}</InlineMessage> : null}
			{notice ? <InlineMessage tone="success" className="mt-2">{notice}</InlineMessage> : null}
		</section>
	);
}
