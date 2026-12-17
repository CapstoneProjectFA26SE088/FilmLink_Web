"use client";

import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import styles from "./vietnam-film-reel.module.css";
import { REEL_PANELS, REEL_PHOTOS, type ReelPhoto } from "./vietnam-film-reel-data";

/** Ngôi sao vẽ tay (trang trí). */
function Star({ className }: { className?: string }) {
	return (
		<svg viewBox="0 0 40 40" className={`${styles.star} ${className ?? ""}`} aria-hidden="true">
			<path d="M20 3c1.2 8.6 4.4 12.6 16 16.4-11 3-14.6 7.2-15.6 17.2-1.6-9.6-5.4-13.8-16.8-16.8 11-3.2 15-7.6 16.4-16.8Z" />
		</svg>
	);
}

/** Hộp phim vẽ tay, mang nhãn FilmLink. */
function Canister() {
	return (
		<svg viewBox="0 0 120 210" className={styles.canister} aria-hidden="true">
			<g className={styles.rough}>
				<rect x="34" y="2" width="30" height="14" rx="3" fill="#2a2a2a" />
				<rect x="10" y="14" width="100" height="18" rx="6" fill="#2f2f2f" />
				<rect x="14" y="30" width="92" height="152" rx="4" fill="#f2b632" stroke="#2a2a2a" strokeWidth="3" />
				<rect x="10" y="178" width="100" height="22" rx="6" fill="#2f2f2f" />
				<path d="M20 44h80M20 168h80" stroke="#2a2a2a" strokeWidth="2" strokeDasharray="6 4" />
				<rect x="22" y="52" width="16" height="104" fill="#d94a1e" />
			</g>
			<text x="34" y="150" className={styles.canisterSide} transform="rotate(-90 34 150)">
				35mm · 36 EXP
			</text>
			<text x="84" y="56" className={styles.canisterBig} transform="rotate(90 84 56)">
				FILMLINK
			</text>
			<text x="52" y="122" className={styles.canisterIso} transform="rotate(90 52 122)">
				200
			</text>
		</svg>
	);
}

function Frame({ photo, eager }: { photo: ReelPhoto; eager?: boolean }) {
	return (
		<figure className={styles.frame}>
			<Image
				src={photo.src}
				alt={photo.alt}
				fill
				sizes="(max-width: 760px) 40vw, 12rem"
				loading={eager ? "eager" : "lazy"}
				style={{ objectPosition: photo.focus ?? "center" }}
			/>
		</figure>
	);
}

/** Khung phim chưa chụp: tô chì kín. */
function BlankFrame() {
	return <span className={`${styles.frame} ${styles.blank}`} aria-hidden="true" />;
}

const pad = (n: number) => String(n).padStart(2, "0");

export function VietnamFilmReel({ onCta }: { onCta: () => void }) {
	const trackRef = useRef<HTMLUListElement>(null);
	const [range, setRange] = useState<[number, number]>([1, 3]);

	function stepWidth(track: HTMLUListElement) {
		const panel = track.querySelector("li");
		const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
		return (panel?.getBoundingClientRect().width ?? track.clientWidth) + gap;
	}

	function updateRange() {
		const track = trackRef.current;
		if (!track) return;
		const step = stepWidth(track);
		const first = Math.round(track.scrollLeft / step) + 1;
		const visible = Math.max(1, Math.round((track.clientWidth + 1) / step));
		setRange([first, Math.min(REEL_PANELS.length, first + visible - 1)]);
	}

	function scrollByPanel(direction: 1 | -1) {
		const track = trackRef.current;
		if (!track) return;
		const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
		const atStart = track.scrollLeft <= 4;
		if (direction === 1 && atEnd) track.scrollTo({ left: 0, behavior: "smooth" });
		else if (direction === -1 && atStart) track.scrollTo({ left: track.scrollWidth, behavior: "smooth" });
		else track.scrollBy({ left: stepWidth(track) * direction, behavior: "smooth" });
	}

	return (
		<div className={styles.reel}>
			{/* Bộ lọc làm nét vẽ run tay cho dải phim và hộp phim. */}
			<svg width="0" height="0" className={styles.defs} aria-hidden="true" focusable="false">
				<filter id="filmlink-rough">
					<feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
					<feDisplacementMap in="SourceGraphic" scale="3.5" />
				</filter>
			</svg>

			<ul ref={trackRef} className={styles.track} aria-label="Cuộn phim ký ức Việt Nam" onScroll={updateRange}>
				{REEL_PANELS.map((panel, index) => {
					const photos = panel.photos.map((id) => REEL_PHOTOS[id]);
					const eager = index < 3;
					return (
						<li key={index} className={styles.panel}>
							{/* Hàng trên */}
							<div className={styles.top}>
								{panel.kind === "cover" && (
									<p className={`${styles.note} ${styles.swipe}`} aria-hidden="true">‹‹‹ vuốt sang trái</p>
								)}
								{panel.kind === "title" && (
									<h3 className={styles.title}>
										<small>những thước phim ta giữ lại</small>
										Ký ức
										<span>Việt Nam</span>
									</h3>
								)}
								{panel.kind === "roll" && (
									<p className={`${styles.note} ${styles.hud}`} aria-hidden="true">
										<span>FPS 23.976</span>
										<span>ISO {panel.iso ?? 200}</span>
										{panel.label && <b className={styles.label}>{panel.label}</b>}
									</p>
								)}
							</div>

							{/* Dải phim: cùng chiều cao, cùng vị trí, luôn hai khung ở mọi tấm. */}
							<div className={`${styles.strip} ${panel.kind === "end" ? styles.stripEnd : ""}`}>
								{panel.kind === "cover" && <BlankFrame />}
								{photos.map((photo) => (
									<Frame key={photo.src} photo={photo} eager={eager} />
								))}
								{panel.kind === "end" && <BlankFrame />}
							</div>
							{panel.kind === "cover" && <Canister />}

							{/* Hàng dưới */}
							<div className={styles.bottom}>
								{panel.kind === "roll" && (
									<p className={`${styles.note} ${styles.hud}`} aria-hidden="true">
										<span>BAT 12.4V</span>
										<span>8:00 COOL</span>
										<span className={styles.rec}>REC</span>
										<span>{pad(index)}:{16 + index * 7}</span>
									</p>
								)}
								{panel.kind === "end" && (
									<div className={styles.endCopy}>
										<p className={styles.endTitle}>Khung hình tiếp theo là của bạn.</p>
										<button type="button" className={styles.cta} onClick={onCta}>
											Gửi phim đi tráng <ArrowUpRight aria-hidden="true" />
										</button>
									</div>
								)}
								<p className={styles.caption}>
									{panel.kind === "cover" ? "@filmlink.vn" : photos.map((p) => p.place).join(" · ")}
								</p>
							</div>

							<Star className={styles[`s${(index % 4) * 2 + 1}`]} />
							<Star className={styles[`s${(index % 4) * 2 + 2}`]} />
						</li>
					);
				})}
			</ul>

			<div className={styles.footer}>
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
				<div className={styles.controls}>
					<span className={styles.counter} aria-live="polite">
						{pad(range[0])}
						{range[1] > range[0] && `–${pad(range[1])}`} / {pad(REEL_PANELS.length)}
					</span>
					<button type="button" onClick={() => scrollByPanel(-1)} aria-label="Tấm trước">
						<ArrowLeft aria-hidden="true" />
					</button>
					<button type="button" onClick={() => scrollByPanel(1)} aria-label="Tấm tiếp theo">
						<ArrowRight aria-hidden="true" />
					</button>
				</div>
			</div>
		</div>
	);
}
