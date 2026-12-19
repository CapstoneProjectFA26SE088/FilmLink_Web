"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import type { LabReview, LabReviewDraft } from "@/lib/photographer-api";
import { StarRatingInput } from "./star-rating";

export const REVIEW_MIN_CHARS = 20;
export const REVIEW_MAX_CHARS = 2000;
export const REVIEW_MAX_PHOTOS = 5;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const PHOTO_TYPES = new Set(["image/jpeg", "image/png"]);

/** Returns a Vietnamese error, or null when the draft can be sent. */
export function validateReviewDraft(draft: { rating: number; content: string; photoCount: number }) {
	if (draft.rating < 1 || draft.rating > 5) return "Vui lòng chọn từ 1 đến 5 sao.";
	const length = draft.content.trim().length;
	if (length < REVIEW_MIN_CHARS) return `Nội dung cần ít nhất ${REVIEW_MIN_CHARS} ký tự.`;
	if (length > REVIEW_MAX_CHARS) return `Nội dung tối đa ${REVIEW_MAX_CHARS} ký tự.`;
	if (draft.photoCount > REVIEW_MAX_PHOTOS) return `Chỉ đính kèm tối đa ${REVIEW_MAX_PHOTOS} ảnh.`;
	return null;
}

export function ReviewForm({
	initial,
	submitting,
	submitLabel,
	onSubmit,
	onCancel,
}: {
	/** When editing, existing photos can be kept or removed. */
	initial?: LabReview | null;
	submitting: boolean;
	submitLabel: string;
	onSubmit: (draft: LabReviewDraft) => void;
	onCancel?: () => void;
}) {
	const contentId = useId();
	const photoInputId = useId();
	const [rating, setRating] = useState(initial?.rating ?? 0);
	const [content, setContent] = useState(initial?.content ?? "");
	const [keepIds, setKeepIds] = useState<number[]>(() => initial?.photos.map((photo) => photo.id) ?? []);
	const [files, setFiles] = useState<File[]>([]);
	const [error, setError] = useState<string | null>(null);

	const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
	useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

	const photoCount = keepIds.length + files.length;
	const length = content.trim().length;

	function addFiles(list: FileList | null) {
		if (!list) return;
		const picked = Array.from(list);
		const invalid = picked.find((file) => !PHOTO_TYPES.has(file.type) || file.size > MAX_PHOTO_BYTES);
		if (invalid) {
			setError(`Ảnh "${invalid.name}" không hợp lệ. Chỉ nhận JPG/PNG, tối đa 10 MB.`);
			return;
		}
		if (photoCount + picked.length > REVIEW_MAX_PHOTOS) {
			setError(`Chỉ đính kèm tối đa ${REVIEW_MAX_PHOTOS} ảnh.`);
			return;
		}
		setError(null);
		setFiles((current) => [...current, ...picked]);
	}

	function submit() {
		const invalid = validateReviewDraft({ rating, content, photoCount });
		if (invalid) {
			setError(invalid);
			return;
		}
		setError(null);
		onSubmit({
			rating,
			content: content.trim(),
			photos: files,
			keepPhotoIds: initial ? keepIds : undefined,
		});
	}

	return (
		<form
			className="grid gap-3"
			onSubmit={(event) => {
				event.preventDefault();
				if (!submitting) submit();
			}}
		>
			<StarRatingInput value={rating} onChange={setRating} disabled={submitting} />
			<label htmlFor={contentId} className="text-sm font-medium">
				Nhận xét của bạn ({REVIEW_MIN_CHARS}–{REVIEW_MAX_CHARS} ký tự)
			</label>
			<Textarea
				id={contentId}
				value={content}
				maxLength={REVIEW_MAX_CHARS}
				onChange={(event) => setContent(event.target.value)}
				placeholder="Chất lượng tráng scan, thời gian trả, cách lab hỗ trợ bạn…"
				disabled={submitting}
				aria-invalid={length > 0 && length < REVIEW_MIN_CHARS}
				className="min-h-28"
			/>
			<p className="text-xs text-muted-foreground" aria-live="polite">
				{length < REVIEW_MIN_CHARS ? `Cần thêm ${REVIEW_MIN_CHARS - length} ký tự.` : `${length}/${REVIEW_MAX_CHARS} ký tự.`}
			</p>

			<div className="grid gap-2">
				<span className="text-sm font-medium">Ảnh đính kèm (tuỳ chọn, tối đa {REVIEW_MAX_PHOTOS} ảnh JPG/PNG)</span>
				<ul className="flex flex-wrap gap-2">
					{initial?.photos
						.filter((photo) => keepIds.includes(photo.id))
						.map((photo, index) => (
							<li key={photo.id} className="flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs">
								Ảnh cũ {index + 1}
								<button
									type="button"
									className="rounded p-0.5 hover:bg-surface-hover"
									aria-label={`Bỏ ảnh cũ ${index + 1}`}
									disabled={submitting}
									onClick={() => setKeepIds((ids) => ids.filter((id) => id !== photo.id))}
								>
									<X aria-hidden="true" className="size-3.5" />
								</button>
							</li>
						))}
					{files.map((file, index) => (
						<li key={`${file.name}-${index}`} className="relative size-16 overflow-hidden rounded-lg border border-border">
							{/* Local blob preview: never a remote URL, so a plain img is fine here. */}
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img src={previews[index]} alt={`Ảnh mới ${index + 1}`} className="size-full object-cover" draggable={false} />
							<button
								type="button"
								className="absolute right-0.5 top-0.5 rounded-full bg-background/90 p-0.5"
								aria-label={`Bỏ ảnh ${file.name}`}
								disabled={submitting}
								onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}
							>
								<X aria-hidden="true" className="size-3.5" />
							</button>
						</li>
					))}
				</ul>
				{photoCount < REVIEW_MAX_PHOTOS ? (
					<label
						htmlFor={photoInputId}
						className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-sm hover:bg-surface-hover"
					>
						<ImagePlus aria-hidden="true" className="size-4" /> Thêm ảnh
						<input
							id={photoInputId}
							type="file"
							accept="image/jpeg,image/png"
							multiple
							className="sr-only"
							disabled={submitting}
							onChange={(event) => {
								addFiles(event.target.files);
								event.target.value = "";
							}}
						/>
					</label>
				) : null}
			</div>

			{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
			<div className="flex flex-wrap gap-2">
				<Button type="submit" disabled={submitting}>
					{submitting ? "Đang gửi…" : submitLabel}
				</Button>
				{onCancel ? (
					<Button type="button" variant="ghost" disabled={submitting} onClick={onCancel}>
						Huỷ
					</Button>
				) : null}
			</div>
		</form>
	);
}
