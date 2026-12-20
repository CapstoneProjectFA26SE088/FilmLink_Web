"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ImagePlus, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import {
	CAPTION_MAX,
	FEED_IMAGES_MAX,
	FILM_TEXT_MAX,
	feedApi,
	feedErrorMessage,
	validateFeedImages,
	type FeedPost,
} from "@/lib/feed-api";
import { photographerApi } from "@/lib/photographer-api";
import styles from "./community-section.module.css";

const OTHER_FILM = "other";

/** Create a post (caption + 1–10 photos) or edit an existing one (text fields only; photos stay as they are). */
export function FeedPostEditor({ post, onDone, onCancel }: { post?: FeedPost; onDone: () => void; onCancel: () => void }) {
	const [caption, setCaption] = useState(post?.caption ?? "");
	const [filmChoice, setFilmChoice] = useState(post?.filmStock ? String(post.filmStock.id) : post?.filmStockNameText ? OTHER_FILM : "");
	const [filmText, setFilmText] = useState(post?.filmStockNameText ?? "");
	const [camera, setCamera] = useState(post?.camera ?? "");
	const [files, setFiles] = useState<File[]>([]);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const stocks = useQuery({ queryKey: ["film-stocks", ""], queryFn: () => photographerApi.filmStocks(""), staleTime: 5 * 60_000 });
	const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
	useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

	function addFiles(list: FileList | null) {
		if (!list) return;
		setFiles((current) => [...current, ...Array.from(list)].slice(0, FEED_IMAGES_MAX));
		setError(null);
	}

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (pending) return;
		if (!post) {
			const invalid = validateFeedImages(files);
			if (invalid) {
				setError(invalid);
				return;
			}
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
		<form className={`${styles.card} grid gap-3`} onSubmit={(event) => void submit(event)} aria-label={post ? "Sửa bài đăng" : "Bài đăng mới"}>
			<strong>{post ? "Sửa bài đăng" : "Chia sẻ cuộn phim của bạn"}</strong>
			<label className="grid gap-1 text-sm">
				Nội dung
				<textarea
					className="min-h-24 rounded-lg border border-border bg-surface p-3"
					maxLength={CAPTION_MAX}
					value={caption}
					onChange={(event) => setCaption(event.target.value)}
					placeholder="Hôm nay bạn chụp được gì?"
					disabled={pending}
				/>
				<small className="text-muted-foreground">{caption.length}/{CAPTION_MAX}</small>
			</label>
			<div className="grid gap-3 sm:grid-cols-2">
				<label className="grid gap-1 text-sm">
					Loại phim
					<select
						className="h-9 rounded-lg border border-border bg-surface px-2"
						value={filmChoice}
						onChange={(event) => setFilmChoice(event.target.value)}
						disabled={pending}
					>
						<option value="">Không ghi</option>
						{(stocks.data ?? []).map((stock) => (
							<option key={stock.id} value={stock.id}>{stock.manufacturer ? `${stock.manufacturer} ` : ""}{stock.stockName}</option>
						))}
						<option value={OTHER_FILM}>Loại khác (tự nhập)</option>
					</select>
				</label>
				<label className="grid gap-1 text-sm">
					Máy ảnh
					<input
						className="h-9 rounded-lg border border-border bg-surface px-3"
						maxLength={FILM_TEXT_MAX}
						value={camera}
						onChange={(event) => setCamera(event.target.value)}
						placeholder="Ví dụ: Canon AE-1"
						disabled={pending}
					/>
				</label>
			</div>
			{filmChoice === OTHER_FILM ? (
				<label className="grid gap-1 text-sm">
					Tên phim
					<input
						className="h-9 rounded-lg border border-border bg-surface px-3"
						maxLength={FILM_TEXT_MAX}
						value={filmText}
						onChange={(event) => setFilmText(event.target.value)}
						placeholder="Ví dụ: Lomography 400"
						disabled={pending}
					/>
				</label>
			) : null}
			{!post ? (
				<div className="grid gap-2 text-sm">
					<span>Ảnh ({files.length}/{FEED_IMAGES_MAX}, JPG/PNG, tối đa 10 MB mỗi ảnh)</span>
					{files.length ? (
						<ul className="flex flex-wrap gap-2">
							{files.map((file, index) => (
								<li key={`${file.name}-${index}`} className="relative size-20 overflow-hidden rounded-lg border border-border">
									{/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
									<img src={previews[index]} alt={file.name} className="size-full object-cover" />
									<button
										type="button"
										className="absolute right-1 top-1 rounded-full bg-surface p-0.5"
										onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
										aria-label={`Bỏ ảnh ${file.name}`}
										disabled={pending}
									>
										<X className="size-3" />
									</button>
								</li>
							))}
						</ul>
					) : null}
					{files.length < FEED_IMAGES_MAX ? (
						<label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2">
							<ImagePlus aria-hidden="true" className="size-4" /> Chọn ảnh
							<input
								type="file"
								accept="image/jpeg,image/png"
								multiple
								className="sr-only"
								onChange={(event) => { addFiles(event.target.files); event.target.value = ""; }}
								disabled={pending}
							/>
						</label>
					) : null}
				</div>
			) : (
				<small className="text-muted-foreground">Ảnh của bài không thay đổi khi sửa.</small>
			)}
			{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
			<div className="flex justify-end gap-2">
				<Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>Huỷ</Button>
				<Button type="submit" disabled={pending}><Send data-icon="inline-start" />{pending ? "Đang lưu…" : post ? "Lưu" : "Đăng"}</Button>
			</div>
		</form>
	);
}
