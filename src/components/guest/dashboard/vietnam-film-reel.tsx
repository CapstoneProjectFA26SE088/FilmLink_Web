"use client";

import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useState, type CSSProperties } from "react";
import { useFilmDrift, useReducedMotion } from "./use-film-drift";
import styles from "./vietnam-film-reel.module.css";
import { REEL_FRAMES, REEL_PHOTOS, type FrameFormat, type ReelPhoto } from "./vietnam-film-reel-data";

const FRAME_SIZES: Record<FrameFormat, string> = {
	half: "(max-width: 760px) 9rem, 13rem",
	full: "(max-width: 760px) 17rem, 26rem",
	wide: "(max-width: 760px) 27rem, 41rem",
};

const FRAME_RATIO: Record<FrameFormat, number> = { half: 0.75, full: 1.5, wide: 2.4 };

/** Để CSS tính trước bề dài một vòng phim và làm tròn theo bước lỗ răng. */
const FILM_LENGTH = {
	"--ratios": REEL_FRAMES.reduce((sum, { format }) => sum + FRAME_RATIO[format], 0),
	"--cells": REEL_FRAMES.length,
} as CSSProperties;

/** Hộp phim vẽ tay, mang nhãn FPT-Film. Khe phim nằm ở cạnh phải. */
function Canister() {
	return (
		<svg viewBox="0 0 120 230" className={styles.canister} aria-hidden="true">
			<rect x="40" y="2" width="36" height="20" rx="3" fill="#5f5446" stroke="#2f2c28" strokeWidth="3" />
			<rect x="10" y="28" width="98" height="174" fill="#f3a11b" stroke="#2f2c28" strokeWidth="3" />
			<path d="M11.5 29.5h24v171h-24z" fill="#d93d14" />
			<path d="M35.5 29.5v171" stroke="#2f2c28" strokeWidth="3" />
			{/* Mép nỉ của khe phim */}
			<rect x="99" y="28" width="11" height="174" fill="#fdf7ec" stroke="#2f2c28" strokeWidth="3" />
			<rect x="2" y="14" width="116" height="18" rx="6" fill="#8b7d6b" stroke="#2f2c28" strokeWidth="3" />
			<rect x="2" y="198" width="116" height="18" rx="6" fill="#8b7d6b" stroke="#2f2c28" strokeWidth="3" />
			<text x="68" y="115" className={styles.canisterName} transform="rotate(-90 68 115)">
				FPT-Film
			</text>
		</svg>
	);
}

/** Một vòng phim. Bản `copy` chỉ để nối vòng: ẩn với trình đọc màn hình. */
function FilmLoop({ copy, eager }: { copy?: boolean; eager: boolean }) {
	return (
		<ul className={styles.film} style={FILM_LENGTH} aria-hidden={copy || undefined}>
			{REEL_FRAMES.map(({ id, format }, index) => {
				const photo: ReelPhoto = REEL_PHOTOS[id];
				return (
					<li key={id} className={styles[format]}>
						<figure>
							<span className={styles.frame}>
								<Image
									src={photo.src}
									alt={copy ? "" : photo.alt}
									fill
									sizes={FRAME_SIZES[format]}
									loading={eager || index < 4 ? "eager" : "lazy"}
									style={{ objectPosition: photo.focus }}
								/>
							</span>
							<figcaption>{photo.place}</figcaption>
						</figure>
					</li>
				);
			})}
		</ul>
	);
}

export function VietnamFilmReel() {
	const titleId = useId();
	const reduced = useReducedMotion();
	const [choice, setChoice] = useState<boolean | null>(null);
	const [loadAll, setLoadAll] = useState(false);
	const playing = choice ?? !reduced;
	const { viewRef, filmRef, glide } = useFilmDrift(playing);

	// Ảnh sau khe hộp phải tải xong trước khi phim kéo tới; chờ trang lên hình rồi mới tải.
	useEffect(() => {
		const timer = setTimeout(() => setLoadAll(true), 1500);
		return () => clearTimeout(timer);
	}, []);

	const wind = (direction: 1 | -1) => glide((viewRef.current?.clientWidth ?? 0) * 0.6 * direction);

	return (
		<div className={styles.reel}>
			{/* Hộp phim đứng yên; phim tự kéo chậm ra khỏi khe hộp, vẫn lướt tay được. */}
			<div className={styles.stage}>
				<Canister />
				<div ref={viewRef} className={styles.window} role="region" aria-labelledby={titleId} tabIndex={0}>
					<div ref={filmRef} className={styles.strip}>
						<FilmLoop copy eager={loadAll} />
						<FilmLoop eager={loadAll} />
					</div>
				</div>
			</div>

			<div className={styles.head}>
				<div>
					<h3 id={titleId} className={styles.title}>Ký ức Việt Nam</h3>
					<p>Chợ nổi, làng nghề, ngày Tết: những khung hình đáng giữ lại trên phim.</p>
				</div>
				<div className={styles.controls}>
					<button type="button" onClick={() => setChoice(!playing)} aria-label={playing ? "Tạm dừng cuộn phim" : "Cho cuộn phim chạy"}>
						{playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
					</button>
					<button type="button" onClick={() => wind(-1)} aria-label="Xem ảnh trước">
						<ArrowLeft aria-hidden="true" />
					</button>
					<button type="button" onClick={() => wind(1)} aria-label="Xem ảnh tiếp theo">
						<ArrowRight aria-hidden="true" />
					</button>
				</div>
			</div>

			<details className={styles.credits}>
				<summary>Nguồn ảnh</summary>
				<ul>
					{Object.values(REEL_PHOTOS).map((photo) => (
						<li key={photo.src}>
							{photo.place}: <a href={photo.source} target="_blank" rel="noreferrer">{photo.author}</a>, {photo.license}
						</li>
					))}
				</ul>
			</details>
		</div>
	);
}
