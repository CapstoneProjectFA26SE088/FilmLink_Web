"use client";

import { useEffect } from "react";
import { ChevronLeft, ChevronRight, ExternalLink, Images } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { isSafeHttpUrl } from "@/lib/photographer-api";

export type MediaLightboxItem = {
	src: string | null | undefined;
	alt: string;
	title?: string | null;
	meta?: string | null;
};

type MediaLightboxDialogProps = {
	items: readonly MediaLightboxItem[];
	activeIndex: number | null;
	fallbackTitle?: string;
	prevLabel?: string;
	nextLabel?: string;
	onIndexChange: (nextIndex: number) => void;
	onClose: () => void;
	onRefreshUrl?: () => Promise<void> | void;
};

/**
 * Large popup lightbox dialog for signed archive previews and inspection photography.
 */
export function MediaLightboxDialog({
	items,
	activeIndex,
	fallbackTitle = "Ảnh xem trước",
	prevLabel = "Ảnh trước",
	nextLabel = "Ảnh sau",
	onIndexChange,
	onClose,
	onRefreshUrl,
}: MediaLightboxDialogProps) {
	const safeIndex =
		activeIndex !== null && activeIndex >= 0 && activeIndex < items.length
			? activeIndex
			: null;
	const activeItem = safeIndex !== null ? items[safeIndex] ?? null : null;

	useEffect(() => {
		if (safeIndex === null || items.length <= 1) return;
		function handleKeyDown(event: KeyboardEvent) {
			if (safeIndex === null) return;
			if (event.key === "ArrowLeft" && safeIndex > 0) {
				onIndexChange(safeIndex - 1);
			} else if (event.key === "ArrowRight" && safeIndex + 1 < items.length) {
				onIndexChange(safeIndex + 1);
			}
		}
		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [items.length, onIndexChange, safeIndex]);

	const safeExternalUrl = activeItem && activeItem.src && isSafeHttpUrl(activeItem.src) ? activeItem.src : null;

	return (
		<Dialog
			open={activeItem !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent
				overlayClassName="z-[60]"
				className="z-[60] flex max-h-[90vh] w-[95vw] flex-col overflow-hidden sm:max-w-5xl"
			>
				<DialogHeader className="shrink-0 pr-8">
					<DialogTitle>{activeItem?.title || fallbackTitle}</DialogTitle>
					{activeItem?.meta ? <DialogDescription>{activeItem.meta}</DialogDescription> : null}
				</DialogHeader>
				{activeItem && safeIndex !== null ? (
					<div className="flex min-h-0 flex-1 flex-col gap-3">
						<div className="relative h-[62vh] min-h-[280px] w-full flex-1 overflow-hidden rounded-lg border border-border bg-surface-muted sm:h-[72vh]">
							<SignedMediaImage
								src={activeItem.src}
								alt={activeItem.alt}
								className="absolute inset-0"
								imgClassName="object-contain"
								sizes="95vw"
								fallback={
									<div className="flex h-full items-center justify-center text-muted-foreground">
										<Images className="size-8" aria-hidden="true" />
									</div>
								}
								onRefreshUrl={onRefreshUrl}
							/>
						</div>
						<div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
							<div className="flex items-center gap-2">
								{items.length > 1 ? (
									<>
										<Button
											type="button"
											variant="outline"
											size="sm"
											disabled={safeIndex === 0}
											onClick={() => onIndexChange(Math.max(0, safeIndex - 1))}
										>
											<ChevronLeft className="size-4" aria-hidden="true" /> {prevLabel}
										</Button>
										<span className="px-2 font-mono text-xs text-muted-foreground tabular-nums">
											{safeIndex + 1} / {items.length}
										</span>
										<Button
											type="button"
											variant="outline"
											size="sm"
											disabled={safeIndex + 1 >= items.length}
											onClick={() => onIndexChange(Math.min(items.length - 1, safeIndex + 1))}
										>
											{nextLabel} <ChevronRight className="size-4" aria-hidden="true" />
										</Button>
									</>
								) : null}
							</div>
							{safeExternalUrl ? (
								<a
									href={safeExternalUrl}
									target="_blank"
									rel="noopener noreferrer"
									className={buttonVariants({ size: "sm", variant: "outline" })}
								>
									<ExternalLink className="size-4" aria-hidden="true" /> Mở tab mới
								</a>
							) : null}
						</div>
					</div>
				) : null}
			</DialogContent>
		</Dialog>
	);
}
