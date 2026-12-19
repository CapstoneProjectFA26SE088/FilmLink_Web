"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ReportContentButton } from "@/components/shared/feedback/report-content-dialog";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { ReviewCard } from "@/components/shared/reviews/review-card";
import { StarRating } from "@/components/shared/reviews/star-rating";
import { errorMessage, photographerApi } from "@/lib/photographer-api";

const FILTERS = [null, 5, 4, 3, 2, 1] as const;

/** Public reviews of a lab: score summary, star distribution and a filterable list. */
export function LabReviews({ labId, labName }: { labId: number; labName: string }) {
	const [rating, setRating] = useState<number | null>(null);
	const [page, setPage] = useState(0);

	const summaryQuery = useQuery({
		queryKey: ["public", "lab-review-summary", labId],
		queryFn: () => photographerApi.labReviewSummary(labId),
		staleTime: 60_000,
	});
	const listQuery = useQuery({
		queryKey: ["public", "lab-reviews", labId, rating, page],
		queryFn: () => photographerApi.labReviews(labId, { page, rating }),
		placeholderData: keepPreviousData,
	});

	const summary = summaryQuery.data;
	const reviews = listQuery.data;
	const total = summary?.reviewCount ?? 0;

	return (
		<section className="mt-6 grid gap-4" aria-labelledby="lab-reviews-heading">
			<div className="film-lab-package-heading">
				<div>
					<p className="eyebrow photographer-eyebrow">Đánh giá</p>
					<h2 id="lab-reviews-heading">Photographer nói gì về {labName}</h2>
				</div>
				<span>{total} đánh giá</span>
			</div>

			{summary && total > 0 ? (
				<div className="grid gap-4 rounded-xl border border-border bg-surface p-4 sm:grid-cols-[auto_1fr]">
					<div className="grid content-center justify-items-center gap-1 px-4">
						<strong className="text-4xl">{(summary.averageRating ?? 0).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}</strong>
						<StarRating value={summary.averageRating ?? 0} />
					</div>
					<ul className="grid gap-1" aria-label="Phân bố số sao">
						{[5, 4, 3, 2, 1].map((star) => {
							const count = summary.distribution?.[String(star)] ?? 0;
							const percent = total ? Math.round((count / total) * 100) : 0;
							return (
								<li key={star} className="grid grid-cols-[3rem_1fr_2.5rem] items-center gap-2 text-sm">
									<span>{star} sao</span>
									<span className="h-2 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
										<span className="block h-full bg-amber-400" style={{ width: `${percent}%` }} />
									</span>
									<span className="text-right text-muted-foreground">{count}</span>
								</li>
							);
						})}
					</ul>
				</div>
			) : null}

			{total > 0 ? (
				<div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo số sao">
					{FILTERS.map((value) => (
						<Button
							key={value ?? "all"}
							type="button"
							size="sm"
							variant={rating === value ? "default" : "outline"}
							aria-pressed={rating === value}
							onClick={() => {
								setRating(value);
								setPage(0);
							}}
						>
							{value ? `${value} sao` : "Tất cả"}
						</Button>
					))}
				</div>
			) : null}

			{listQuery.isError ? (
				<StatePanel
					variant="error"
					title="Không thể tải đánh giá"
					description={errorMessage(listQuery.error)}
					onRetry={() => void listQuery.refetch()}
				/>
			) : !reviews ? (
				<StatePanel variant="loading" rows={2} label="Đang tải đánh giá…" />
			) : reviews.content.length === 0 ? (
				<StatePanel
					variant="empty"
					icon={MessageSquareText}
					title={rating ? `Chưa có đánh giá ${rating} sao` : "Chưa có đánh giá"}
					description="Đánh giá hiện ở đây sau khi photographer hoàn tất đơn tại lab."
				/>
			) : (
				<>
					<div className="grid gap-3" aria-busy={listQuery.isFetching}>
						{reviews.content.map((review) => (
							<ReviewCard
								key={review.id}
								review={review}
								onRefreshUrl={() => void listQuery.refetch()}
								actions={<ReportContentButton targetType="LAB_REVIEW" targetId={review.id} size="xs" />}
							/>
						))}
					</div>
					{page > 0 || reviews.hasNext ? (
						<div className="flex items-center justify-between gap-2">
							<Button type="button" variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
								Trang trước
							</Button>
							<span className="text-sm text-muted-foreground">Trang {page + 1}</span>
							<Button type="button" variant="outline" size="sm" disabled={!reviews.hasNext} onClick={() => setPage((p) => p + 1)}>
								Trang sau
							</Button>
						</div>
					) : null}
				</>
			)}
		</section>
	);
}
