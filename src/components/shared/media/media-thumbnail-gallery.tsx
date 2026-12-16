"use client";

import { useState, type ReactNode } from "react";
import { ImageOff } from "lucide-react";
import { MediaLightboxDialog, type MediaLightboxItem } from "@/components/shared/media/media-lightbox-dialog";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { cn } from "cn";

export type GalleryItem = MediaLightboxItem & {
	key: string | number;
	caption?: string;
	footer?: ReactNode;
};

/** Thumbnails that enlarge inside the page instead of opening the file URL. */
export function MediaThumbnailGallery({
	items,
	className = "grid-cols-[repeat(auto-fill,minmax(7rem,1fr))]",
	onRefreshUrl,
}: {
	items: readonly GalleryItem[];
	className?: string;
	onRefreshUrl?: () => Promise<void> | void;
}) {
	const [activeIndex, setActiveIndex] = useState<number | null>(null);
	return (
		<>
			<div className={cn("grid gap-2", className)}>
				{items.map((item, index) => (
					<figure key={item.key} className="m-0 overflow-hidden rounded-lg border border-border">
						<button
							type="button"
							className="relative block aspect-[3/2] w-full cursor-zoom-in bg-surface-muted"
							onClick={() => setActiveIndex(index)}
							aria-label={`Xem lớn ${item.alt}`}
						>
							<SignedMediaImage
								src={item.src}
								alt={item.alt}
								className="absolute inset-0"
								fallback={<ImageOff className="m-auto size-5 text-muted-foreground" aria-hidden="true" />}
								onRefreshUrl={onRefreshUrl}
							/>
						</button>
						{item.caption || item.footer ? (
							<figcaption className="flex items-center justify-between gap-2 p-2 text-xs">
								<span>{item.caption}</span>
								{item.footer}
							</figcaption>
						) : null}
					</figure>
				))}
			</div>
			<MediaLightboxDialog
				items={items}
				activeIndex={activeIndex}
				onIndexChange={setActiveIndex}
				onClose={() => setActiveIndex(null)}
				onRefreshUrl={onRefreshUrl}
			/>
		</>
	);
}
