"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowLeft, Check, ChevronLeft, ChevronRight, Copy, ImageOff, Info } from "lucide-react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { MediaDownloadButton } from "@/components/shared/media/media-download-button";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import styles from "./media-lightbox.module.css";

export type MediaLightboxDetail = {
	label: string;
	value: string;
	hint?: string;
	copyable?: boolean;
};

export type MediaLightboxItem = {
	src: string | null | undefined;
	alt: string;
	title?: string | null;
	meta?: string | null;
	/** Số in dưới ảnh nhỏ trên dải phim; mặc định là thứ tự ảnh. */
	frameLabel?: string | null;
	/** Thông số ít dùng, chỉ hiện khi bấm "Chi tiết". */
	details?: readonly MediaLightboxDetail[];
	/** Set only for files the signed-in user produced; enables in-app download. */
	downloadName?: string | null;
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

const SWIPE_MIN_PX = 48;

/** Phòng xem ảnh toàn màn hình: ảnh là chính, chuyển ảnh bằng dải phim, mũi tên, bàn phím hoặc vuốt. */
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
	const index = activeIndex !== null && activeIndex >= 0 && activeIndex < items.length ? activeIndex : null;
	const item = index !== null ? items[index] : null;
	const [detailsOpen, setDetailsOpen] = useState(false);
	const touchStart = useRef<{ x: number; y: number } | null>(null);

	// Gắn ngay trên hộp thoại: Base UI chặn phím mũi tên nên window không nhận được.
	function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
		if (index === null) return;
		if (event.key === "ArrowLeft" && index > 0) onIndexChange(index - 1);
		else if (event.key === "ArrowRight" && index + 1 < items.length) onIndexChange(index + 1);
	}

	function handleSwipe(x: number, y: number) {
		const start = touchStart.current;
		touchStart.current = null;
		if (!start || index === null) return;
		const dx = x - start.x;
		if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) < Math.abs(y - start.y)) return;
		const next = dx < 0 ? index + 1 : index - 1;
		if (next >= 0 && next < items.length) onIndexChange(next);
	}

	const details = item?.details ?? [];

	return (
		<Dialog
			open={item !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			{/* Lớp dark: nền phòng xem luôn tối nên nút và chữ bên trong lấy token của giao diện tối. */}
			<DialogContent overlayClassName="z-[60]" className={`dark ${styles.viewer}`} showCloseButton={false} onKeyDown={handleKeyDown}>
				<header className={styles.bar}>
					<DialogClose className={styles.back} aria-label="Quay lại">
						<ArrowLeft aria-hidden="true" /> <span>Quay lại</span>
					</DialogClose>
					<div className={styles.caption} aria-live="polite">
						<DialogTitle className={styles.title}>{item?.title || fallbackTitle}</DialogTitle>
						{item?.meta ? <DialogDescription className={styles.meta}>{item.meta}</DialogDescription> : null}
					</div>
					{item?.src && item.downloadName ? (
						<MediaDownloadButton key={item.src} url={item.src} filename={item.downloadName} />
					) : null}
					{details.length ? (
						<button
							type="button"
							className={styles.control}
							aria-expanded={detailsOpen}
							onClick={() => setDetailsOpen((open) => !open)}
						>
							<Info aria-hidden="true" /> Chi tiết
						</button>
					) : null}
				</header>

				<div className={styles.body}>
					<div
						className={styles.stage}
						onTouchStart={(event) => {
							const touch = event.touches.length === 1 ? event.touches[0] : null;
							touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
						}}
						onTouchEnd={(event) => handleSwipe(event.changedTouches[0].clientX, event.changedTouches[0].clientY)}
					>
						{item ? (
							<SignedMediaImage
								key={item.src}
								src={item.src}
								alt={item.alt}
								imgClassName="object-contain"
								sizes="100vw"
								fallback={
									<p className={styles.missing}>
										<ImageOff aria-hidden="true" /> Không mở được ảnh này. Hãy tải lại trang.
									</p>
								}
								onRefreshUrl={onRefreshUrl}
							/>
						) : null}
						{index !== null && items.length > 1 ? (
							<>
								<button
									type="button"
									className={styles.prev}
									aria-label={prevLabel}
									disabled={index === 0}
									onClick={() => onIndexChange(index - 1)}
								>
									<ChevronLeft aria-hidden="true" />
								</button>
								<button
									type="button"
									className={styles.next}
									aria-label={nextLabel}
									disabled={index + 1 === items.length}
									onClick={() => onIndexChange(index + 1)}
								>
									<ChevronRight aria-hidden="true" />
								</button>
							</>
						) : null}
					</div>
					{detailsOpen && details.length ? <DetailPanel details={details} /> : null}
				</div>

				{index !== null && items.length > 1 ? (
					<ThumbStrip items={items} index={index} onIndexChange={onIndexChange} />
				) : null}
			</DialogContent>
		</Dialog>
	);
}

function ThumbStrip({
	items,
	index,
	onIndexChange,
}: {
	items: readonly MediaLightboxItem[];
	index: number;
	onIndexChange: (nextIndex: number) => void;
}) {
	const current = useRef<HTMLButtonElement>(null);
	useEffect(() => {
		current.current?.scrollIntoView({ block: "nearest", inline: "center" });
	}, [index]);

	return (
		<nav className={styles.strip} aria-label="Chọn ảnh">
			<ol>
				{items.map((item, position) => (
					<li key={position}>
						<button
							ref={position === index ? current : undefined}
							type="button"
							aria-label={item.alt}
							aria-current={position === index || undefined}
							onClick={() => onIndexChange(position)}
						>
							<span className={styles.thumb}>
								<SignedMediaImage src={item.src} alt="" decorative sizes="96px" />
							</span>
							{item.frameLabel ?? position + 1}
						</button>
					</li>
				))}
			</ol>
		</nav>
	);
}

function DetailPanel({ details }: { details: readonly MediaLightboxDetail[] }) {
	return (
		<aside className={styles.details} aria-label="Chi tiết ảnh">
			<dl>
				{details.map((detail) => (
					<div key={detail.label}>
						<dt>{detail.label}</dt>
						<dd>
							{detail.value}
							{detail.copyable ? <CopyButton key={detail.value} label={detail.label} value={detail.value} /> : null}
							{detail.hint ? <small>{detail.hint}</small> : null}
						</dd>
					</div>
				))}
			</dl>
		</aside>
	);
}

function CopyButton({ label, value }: { label: string; value: string }) {
	const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

	async function copy() {
		try {
			await navigator.clipboard.writeText(value);
			setState("copied");
		} catch {
			setState("failed");
		}
	}

	return (
		<button type="button" className={styles.copy} aria-label={`Sao chép ${label}`} onClick={() => void copy()}>
			{state === "copied" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
			<span role="status">
				{state === "copied" ? "Đã sao chép" : state === "failed" ? "Không sao chép được, hãy bôi đen để chép" : "Sao chép"}
			</span>
		</button>
	);
}
