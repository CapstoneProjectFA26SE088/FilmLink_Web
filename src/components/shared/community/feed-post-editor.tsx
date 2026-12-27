"use client";

import { useCallback, useEffect, useId, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, ImagePlus, List, X } from "lucide-react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { CAPTION_MAX, FILM_TEXT_MAX, feedApi, feedErrorMessage, type FeedPost } from "@/lib/feed-api";
import { addFeedImages, FEED_IMAGES_MAX } from "@/lib/feed-images";
import { photographerApi } from "@/lib/photographer-api";
import pageStyles from "./community-section.module.css";
import cardStyles from "./feed-post-card.module.css";
import styles from "./feed-post-editor.module.css";

const OTHER_FILM = "other";
/** The caption counter only shows up when the limit is getting close. */
const CAPTION_WARN = CAPTION_MAX - 200;

/** Some catalogue names already start with the maker ("Kentmere Pan 400"). */
function filmLabel({ manufacturer, stockName }: { manufacturer: string; stockName: string }) {
	return stockName.toLowerCase().startsWith(manufacturer.toLowerCase()) ? stockName : `${manufacturer} ${stockName}`;
}

/** Create a post (caption + 1–10 photos) or edit an existing one (text fields only; photos stay as they are). */
export function FeedPostEditor({
	post,
	avatar,
	initialFiles = [],
	onDone,
	onCancel,
}: {
	post?: FeedPost;
	avatar: ReactNode;
	initialFiles?: File[];
	onDone: () => void;
	onCancel: () => void;
}) {
	const id = useId();
	const [caption, setCaption] = useState(post?.caption ?? "");
	const [filmChoice, setFilmChoice] = useState(post?.filmStock ? String(post.filmStock.id) : post?.filmStockNameText ? OTHER_FILM : "");
	const [filmText, setFilmText] = useState(post?.filmStockNameText ?? "");
	const [camera, setCamera] = useState(post?.camera ?? "");
	const [{ files, notice }, setPhotos] = useState(() => addFeedImages([], initialFiles));
	const [dragging, setDragging] = useState(false);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const captionRef = useRef<HTMLTextAreaElement>(null);
	const stripRef = useRef<HTMLOListElement>(null);
	const fileInputRef = useRef<HTMLInputElement>(null);
	const filmTextRef = useRef<HTMLInputElement>(null);
	const filmSelectRef = useRef<HTMLSelectElement>(null);

	const stocks = useQuery({ queryKey: ["film-stocks", ""], queryFn: () => photographerApi.filmStocks(""), staleTime: 5 * 60_000 });
	const chosenStock = stocks.data?.find((stock) => String(stock.id) === filmChoice);
	const savedStock = post?.filmStock && String(post.filmStock.id) === filmChoice ? post.filmStock.name : null;
	const filmName = filmChoice === OTHER_FILM
		? filmText.trim()
		: chosenStock ? filmLabel(chosenStock) : savedStock;

	// Start writing right away; scroll only as far as needed to show the whole box.
	useEffect(() => {
		captionRef.current?.focus({ preventScroll: true });
		const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		captionRef.current?.form?.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
	}, []);

	function addFiles(list: FileList | null) {
		if (!list?.length || pending) return;
		const incoming = Array.from(list);
		setPhotos((current) => addFeedImages(current.files, incoming));
		setError(null);
	}

	function removeFile(file: File) {
		setPhotos((current) => ({ files: current.files.filter((added) => added !== file), notice: null }));
		requestAnimationFrame(() => {
			fileInputRef.current?.focus({ preventScroll: true });
			showNextFrame();
		});
	}

	/** Keeps the next empty frame in view, e.g. once a new photo has taken its real width. */
	function showNextFrame() {
		const strip = stripRef.current;
		const next = strip?.querySelector<HTMLElement>("[data-next]");
		if (!strip) return;
		const end = next ? next.offsetLeft + next.offsetWidth : strip.scrollWidth;
		if (end > strip.scrollLeft + strip.clientWidth) strip.scrollTo({ left: end - strip.clientWidth });
	}

	function changeFilm(value: string) {
		setFilmChoice(value);
		requestAnimationFrame(() => (value === OTHER_FILM ? filmTextRef : filmSelectRef).current?.focus());
	}

	function dropFiles(event: DragEvent<HTMLFormElement>) {
		if (post || !event.dataTransfer.types.includes("Files")) return;
		event.preventDefault();
		setDragging(false);
		addFiles(event.dataTransfer.files);
	}

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (pending) return;
		if (!post && files.length === 0) {
			setError("Bài đăng cần ít nhất 1 ảnh. Chọn ảnh cho khung số 1 rồi đăng lại.");
			fileInputRef.current?.focus();
			return;
		}
		const draft = {
			caption,
			filmStockId: filmChoice && filmChoice !== OTHER_FILM ? Number(filmChoice) : null,
			filmStockNameText: filmChoice === OTHER_FILM ? filmText : null,
			camera,
		};
		setPending(true);
		setError(null);
		try {
			if (post) await feedApi.updatePost(post.id, draft);
			else await feedApi.createPost(draft, files);
			onDone();
		} catch (cause) {
			setError(feedErrorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	return (
		<form
			className={`${cardStyles.card} ${styles.sheet}`}
			onSubmit={(event) => void submit(event)}
			onDragOver={(event) => {
				if (post || !event.dataTransfer.types.includes("Files")) return;
				event.preventDefault();
				if (dragging) return;
				setDragging(true);
				showNextFrame();
			}}
			onDragLeave={(event) => {
				if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
			}}
			onDrop={dropFiles}
			aria-label={post ? "Sửa bài đăng" : "Bài đăng mới"}
			aria-busy={pending}
		>
			<div className={styles.writing}>
				{avatar}
				<div>
					<textarea
						ref={captionRef}
						maxLength={CAPTION_MAX}
						value={caption}
						onChange={(event) => setCaption(event.target.value)}
						placeholder="Hôm nay bạn chụp được gì?"
						aria-label="Nội dung bài đăng"
						disabled={pending}
					/>
					{caption.length >= CAPTION_WARN ? <small>Còn {CAPTION_MAX - caption.length} ký tự</small> : null}
				</div>
			</div>

			<div className={styles.film}>
				<p className={styles.edge} aria-hidden="true">{filmName}</p>
				<ol ref={stripRef} className={styles.strip} aria-label="Ảnh trong bài">
					{post
						? post.images.map((image, index) => (
							<li key={image.id} className={styles.saved}>
								<SignedMediaImage src={image.url} alt={`Ảnh ${index + 1} trong bài`} sizes="200px" />
							</li>
						))
						: Array.from({ length: FEED_IMAGES_MAX }, (_, index) => {
							const file = files[index];
							if (file) {
								return (
									<li key={`${file.name}-${file.size}-${file.lastModified}`} className={styles.exposed}>
										<LocalPhoto file={file} onReady={showNextFrame} />
										<button type="button" onClick={() => removeFile(file)} aria-label={`Bỏ ảnh ${index + 1}, ${file.name}`} disabled={pending}>
											<X aria-hidden="true" />
										</button>
									</li>
								);
							}
							if (index > files.length) return <li key={index} aria-hidden="true" onClick={() => fileInputRef.current?.click()} />;
							return (
								<li key="next" data-next>
									<label className={styles.add} data-first={files.length === 0 || undefined} data-dragging={dragging || undefined}>
										<ImagePlus aria-hidden="true" />
										{dragging ? "Thả ảnh vào đây" : files.length ? "Thêm ảnh" : "Chọn ảnh"}
										<input
											ref={fileInputRef}
											type="file"
											accept="image/jpeg,image/png"
											multiple
											aria-describedby={`${id}-photos`}
											onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }}
											disabled={pending}
										/>
									</label>
								</li>
							);
						})}
				</ol>
			</div>

			<div className={styles.details}>
				<p id={`${id}-photos`} className={styles.hint}>
					{post
						? "Ảnh của bài giữ nguyên khi sửa."
						: `Từ 1 đến ${FEED_IMAGES_MAX} ảnh JPG hoặc PNG, mỗi ảnh tối đa 10\u00a0MB.`}
				</p>
				{notice ? <InlineMessage tone="warning">{notice}</InlineMessage> : null}

				<div className={styles.fields}>
					<div className={styles.field}>
						<label htmlFor={`${id}-film`}>Loại phim</label>
						{filmChoice === OTHER_FILM ? (
							<span>
								<input
									ref={filmTextRef}
									id={`${id}-film`}
									maxLength={FILM_TEXT_MAX}
									value={filmText}
									onChange={(event) => setFilmText(event.target.value)}
									placeholder="Ví dụ: Lomography 400"
									disabled={pending}
								/>
								<button type="button" onClick={() => changeFilm("")} aria-label="Chọn phim từ danh sách" title="Chọn từ danh sách" disabled={pending}>
									<List aria-hidden="true" />
								</button>
							</span>
						) : (
							<span>
								<select
									ref={filmSelectRef}
									id={`${id}-film`}
									value={filmChoice}
									onChange={(event) => changeFilm(event.target.value)}
									disabled={pending}
									data-empty={filmChoice === "" || undefined}
								>
									<option value="">Không ghi</option>
									{stocks.isPending ? <option disabled>Đang tải danh sách phim…</option> : null}
									{savedStock && !chosenStock ? <option value={filmChoice}>{savedStock}</option> : null}
									{stocks.data?.map((stock) => (
										<option key={stock.id} value={stock.id}>{filmLabel(stock)}</option>
									))}
									<option value={OTHER_FILM}>Loại khác (tự nhập)</option>
								</select>
								<ChevronDown aria-hidden="true" />
							</span>
						)}
					</div>
					<div className={styles.field}>
						<label htmlFor={`${id}-camera`}>Máy ảnh</label>
						<span>
							<input
								id={`${id}-camera`}
								maxLength={FILM_TEXT_MAX}
								value={camera}
								onChange={(event) => setCamera(event.target.value)}
								placeholder="Ví dụ: Canon AE-1"
								disabled={pending}
							/>
						</span>
					</div>
				</div>

				{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
				<div className={styles.footer}>
					<button type="button" className={styles.cancel} disabled={pending} onClick={onCancel}>Huỷ</button>
					<button type="submit" className={pageStyles.post} disabled={pending}>
						{post ? (pending ? "Đang lưu…" : "Lưu bài") : pending ? "Đang đăng…" : "Đăng bài"}
					</button>
				</div>
			</div>
		</form>
	);
}

function LocalPhoto({ file, onReady }: { file: File; onReady: () => void }) {
	const show = useCallback((img: HTMLImageElement | null) => {
		if (!img) return;
		const url = URL.createObjectURL(file);
		img.src = url;
		return () => URL.revokeObjectURL(url);
	}, [file]);
	// eslint-disable-next-line @next/next/no-img-element -- local blob preview
	return <img ref={show} alt={file.name} onLoad={onReady} />;
}
