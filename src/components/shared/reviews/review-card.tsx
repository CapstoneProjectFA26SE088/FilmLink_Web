"use client";

import { useState, type ReactNode } from "react";
import { Images, MessageSquareReply } from "lucide-react";
import { MediaLightboxDialog } from "@/components/shared/media/media-lightbox-dialog";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { formatDate } from "@/lib/format";
import type { LabReview } from "@/lib/photographer-api";
import { StarRating } from "./star-rating";

const STATUS_LABEL: Record<string, string> = {
	HIDDEN: "Đang bị ẩn",
	REMOVED: "Đã bị gỡ",
};

export function ReviewCard({
	review,
	heading,
	actions,
	footer,
	onRefreshUrl,
}: {
	review: LabReview;
	/** Defaults to the author's name; pass the lab name on "my reviews" lists. */
	heading?: string;
	actions?: ReactNode;
	footer?: ReactNode;
	onRefreshUrl?: () => Promise<void> | void;
}) {
	const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
	const title = heading ?? review.author?.displayName ?? "Người dùng FPT-Film";
	const statusLabel = review.status ? STATUS_LABEL[review.status] : undefined;

	return (
		<article className="grid gap-3 rounded-xl border border-border bg-surface p-4">
			<header className="flex flex-wrap items-start justify-between gap-2">
				<div className="grid gap-1">
					<strong>{title}</strong>
					<span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
						<StarRating value={review.rating} />
						<span>{formatDate(review.createdAt)}</span>
						{review.orderCode ? <span>· Đơn {review.orderCode}</span> : null}
						{statusLabel ? <span className="font-medium text-warning">· {statusLabel}</span> : null}
					</span>
				</div>
				{actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
			</header>
			<p className="whitespace-pre-line text-sm leading-relaxed">{review.content}</p>
			{review.photos.length ? (
				<ul className="flex flex-wrap gap-2" aria-label="Ảnh đính kèm">
					{review.photos.map((photo, index) => (
						<li key={photo.id}>
							<button
								type="button"
								onClick={() => setLightboxIndex(index)}
								className="relative block size-20 overflow-hidden rounded-lg border border-border"
								aria-label={`Xem ảnh đính kèm ${index + 1}`}
							>
								<SignedMediaImage
									src={photo.url}
									alt={`Ảnh đánh giá ${index + 1}`}
									className="absolute inset-0"
									sizes="80px"
									fallback={<Images aria-hidden="true" />}
									onRefreshUrl={onRefreshUrl}
								/>
							</button>
						</li>
					))}
				</ul>
			) : null}
			{review.labReply ? (
				<div className="grid gap-1 rounded-lg bg-surface-muted p-3 text-sm">
					<span className="flex items-center gap-1 font-medium">
						<MessageSquareReply aria-hidden="true" className="size-4" /> Phản hồi từ {review.labName || "Film Lab"}
						{review.labRepliedAt ? <span className="font-normal text-muted-foreground">· {formatDate(review.labRepliedAt)}</span> : null}
					</span>
					<p className="whitespace-pre-line">{review.labReply}</p>
				</div>
			) : null}
			{footer}
			<MediaLightboxDialog
				items={review.photos.map((photo, index) => ({
					src: photo.url,
					alt: `Ảnh đánh giá ${index + 1}`,
					title: `Ảnh đánh giá ${index + 1}`,
					meta: title,
				}))}
				activeIndex={lightboxIndex}
				fallbackTitle="Ảnh đánh giá"
				prevLabel="Ảnh trước"
				nextLabel="Ảnh sau"
				onIndexChange={setLightboxIndex}
				onClose={() => setLightboxIndex(null)}
				onRefreshUrl={onRefreshUrl}
			/>
		</article>
	);
}
