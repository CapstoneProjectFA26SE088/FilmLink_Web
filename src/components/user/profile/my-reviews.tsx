"use client";

import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { ReviewCard } from "@/components/shared/reviews/review-card";
import { errorMessage, photographerApi } from "@/lib/photographer-api";

/** UC37: reviews the photographer has written, newest first. */
export function MyReviews() {
	const [page, setPage] = useState(0);
	const query = useQuery({
		queryKey: ["photographer", "my-reviews", page],
		queryFn: () => photographerApi.myReviews(page),
		placeholderData: keepPreviousData,
	});

	if (query.isError) {
		return (
			<StatePanel
				variant="error"
				title="Không thể tải đánh giá"
				description={errorMessage(query.error)}
				onRetry={() => void query.refetch()}
			/>
		);
	}
	if (!query.data) return <StatePanel variant="loading" rows={2} label="Đang tải đánh giá…" />;
	if (query.data.content.length === 0) {
		return <p>Bạn chưa viết đánh giá nào. Đơn hoàn tất sẽ có mục đánh giá trong chi tiết đơn.</p>;
	}

	return (
		<div className="grid gap-3">
			{query.data.content.map((review) => (
				<ReviewCard
					key={review.id}
					review={review}
					heading={review.labName || "Film Lab"}
					onRefreshUrl={() => void query.refetch()}
					actions={
						review.serviceOrderId ? (
							<Link className="text-link text-sm" href={`/orders/${review.serviceOrderId}`}>
								Xem đơn
							</Link>
						) : null
					}
				/>
			))}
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
