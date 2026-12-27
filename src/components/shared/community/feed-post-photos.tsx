"use client";

import { useState, type CSSProperties, type SyntheticEvent } from "react";
import { ImageOff } from "lucide-react";
import { MediaLightboxDialog } from "@/components/shared/media/media-lightbox-dialog";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { feedFilmLabel, type FeedPost } from "@/lib/feed-api";
import styles from "./feed-post-card.module.css";

/** The grid never grows past this many photos; the last one says how many more are inside. */
const MAX_TILES = 5;

/** Photos of one post: a mosaic cut to 35mm frame proportions, with the film and camera printed on the edge below. */
export function FeedPostPhotos({ post, author }: { post: FeedPost; author: string }) {
	const [openIndex, setOpenIndex] = useState<number | null>(null);
	/** Width / height of the first photo, known once it has loaded; it decides how the mosaic is laid out. */
	const [ratio, setRatio] = useState<number | null>(null);
	const { images, camera } = post;
	const film = feedFilmLabel(post);
	const tiles = images.slice(0, MAX_TILES);
	const more = images.length - tiles.length;
	if (!images.length) return null;

	function measure(event: SyntheticEvent) {
		const { naturalWidth, naturalHeight } = event.target as HTMLImageElement;
		if (naturalWidth && naturalHeight) setRatio(naturalWidth / naturalHeight);
	}

	return (
		<div className={styles.photos}>
			<ul
				className={styles.mosaic}
				data-count={tiles.length}
				data-tall={(ratio !== null && ratio < 1) || undefined}
				style={ratio ? { "--ratio": ratio } as CSSProperties : undefined}
				aria-label={`${images.length} ảnh trong bài`}
			>
				{tiles.map((image, index) => {
					const last = more > 0 && index === tiles.length - 1;
					return (
						<li key={image.id} onLoadCapture={index === 0 ? measure : undefined}>
							<button
								type="button"
								onClick={() => setOpenIndex(index)}
								aria-label={last ? `Xem ảnh ${index + 1} và ${more} ảnh nữa` : `Xem ảnh ${index + 1}`}
							>
								<SignedMediaImage
									src={image.url}
									alt={`Ảnh ${index + 1} của ${author}`}
									imgClassName={tiles.length === 1 ? "object-contain" : undefined}
									sizes={index === 0 ? "(max-width: 760px) 100vw, 720px" : "(max-width: 760px) 60vw, 432px"}
									fallback={<ImageOff aria-hidden="true" />}
								/>
								{last ? <span className={styles.more} aria-hidden="true">+{more}</span> : null}
							</button>
						</li>
					);
				})}
			</ul>
			{film || camera ? (
				<p className={styles.edge}>
					{film ? <span><span className="sr-only">Phim: </span>{film}</span> : null}
					{camera ? <span><span className="sr-only">Máy ảnh: </span>{camera}</span> : null}
				</p>
			) : null}

			<MediaLightboxDialog
				items={images.map((image, index) => ({
					src: image.url,
					alt: `Ảnh ${index + 1} của ${author}`,
					title: author,
					meta: [`Ảnh ${index + 1}/${images.length}`, film, camera].filter(Boolean).join(", "),
				}))}
				activeIndex={openIndex}
				onIndexChange={setOpenIndex}
				onClose={() => setOpenIndex(null)}
			/>
		</div>
	);
}
