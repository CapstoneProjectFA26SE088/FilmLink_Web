"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ChevronLeft, ChevronRight, Copy, Download, ExternalLink, Images } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { formatDate, formatFileSize, shortSha256 } from "@/lib/format";
import { useUserWorkspace } from "../user-workspace";
import {
	errorMessage,
	isPhotographerRole,
	isSafeHttpUrl,
	photographerApi,
	type ArchiveRoll,
	type ArchiveSummary,
} from "@/lib/photographer-api";

const NOT_PHOTOGRAPHER_TITLE = "Khu vực này chỉ dành cho tài khoản Photographer.";

export function PhotographerArchive() {
	const { account, accountLoaded } = useUserWorkspace();
	const [rolls, setRolls] = useState<ArchiveSummary[]>([]);
	const [page, setPage] = useState(0);
	const [hasNext, setHasNext] = useState(false);
	const [total, setTotal] = useState(0);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(async () => {
		if (!accountLoaded || !isPhotographerRole(account?.role)) return;
		setLoading(true);
		setError(null);
		try {
			const result = await photographerApi.archive(page);
			setRolls(result.content);
			setPage(result.page);
			setHasNext(result.hasNext);
			setTotal(result.totalElements);
		} catch (cause) {
			setError(errorMessage(cause));
		} finally {
			setLoading(false);
		}
	}, [account?.role, accountLoaded, page]);

	useEffect(() => {
		const timer = setTimeout(() => {
			void load();
		}, 0);
		return () => clearTimeout(timer);
	}, [load]);

	if (!accountLoaded) {
		return <StatePanel variant="loading" label="Đang tải thông tin tài khoản…" />;
	}
	if (!isPhotographerRole(account?.role)) {
		return <StatePanel variant="empty" title={NOT_PHOTOGRAPHER_TITLE} />;
	}

	return (
		<section className="subpage-section">
			<p className="eyebrow photographer-eyebrow">Kho lưu trữ cuộn phim</p>
			<div className="subpage-title-row">
				<div>
					<h1>Kho ảnh số</h1>
					<p>Các cuộn phim đã bàn giao scan cùng metadata và link tải file gốc.</p>
				</div>
				<span className="service-total">{total} cuộn</span>
			</div>

			{error ? (
				<StatePanel
					variant="error"
					title="Không thể tải kho ảnh số"
					description={error}
					onRetry={() => void load()}
				/>
			) : loading ? (
				<StatePanel variant="loading" rows={4} label="Đang tải kho ảnh số…" />
			) : rolls.length ? (
				<div className="archive-grid">
					{rolls.map((roll) => (
						<ArchiveCard key={roll.archiveRollId} roll={roll} />
					))}
				</div>
			) : (
				<StatePanel
					variant="empty"
					icon={Images}
					title="Chưa có cuộn phim nào trong kho ảnh"
					description="Ảnh xem trước và link file gốc sẽ xuất hiện sau khi Film Lab giao scan."
				/>
			)}

			<div className="photographer-pagination">
				<Button variant="outline" disabled={page === 0 || loading} onClick={() => setPage((value) => value - 1)}>
					Trang trước
				</Button>
				<span>Trang {page + 1}</span>
				<Button variant="outline" disabled={!hasNext || loading} onClick={() => setPage((value) => value + 1)}>
					Trang sau
				</Button>
			</div>
		</section>
	);
}

function ArchiveCard({ roll }: { roll: ArchiveSummary }) {
	const stockName = roll.filmStockName || "Dòng phim không còn trong danh mục";
	return (
		<Link
			href={`/archive/${roll.archiveRollId}`}
			className="archive-card"
			aria-label={`Cuộn ${roll.rollSequence} · ${stockName} · đơn ${roll.orderCode}`}
		>
			<div className="archive-cover relative overflow-hidden">
				<SignedMediaImage
					src={roll.coverPreviewUrl}
					alt={`Ảnh bìa cuộn ${roll.rollSequence} (${stockName})`}
					className="absolute inset-0"
					sizes="(max-width: 760px) 100vw, 240px"
					fallback={<Images aria-hidden="true" />}
				/>
			</div>
			<div>
				<strong>{stockName}</strong>
				<span>
					{roll.filmFormatName || "Khổ phim chưa xác định"} · cuộn {roll.rollSequence}
				</span>
				<span>
					{roll.labName} · {roll.orderCode}
				</span>
				<small>
					{roll.previewCount} ảnh xem trước · giao {formatDate(roll.deliveredAt)}
				</small>
			</div>
		</Link>
	);
}

export function PhotographerArchiveDetail({ archiveRollId }: { archiveRollId: number }) {
	const { account, accountLoaded } = useUserWorkspace();
	const [roll, setRoll] = useState<ArchiveRoll | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
	const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

	const load = useCallback(async () => {
		if (!accountLoaded || !isPhotographerRole(account?.role)) return;
		setLoading(true);
		setError(null);
		try {
			setRoll(await photographerApi.archiveRoll(archiveRollId));
		} catch (cause) {
			setError(errorMessage(cause));
		} finally {
			setLoading(false);
		}
	}, [account?.role, accountLoaded, archiveRollId]);

	useEffect(() => {
		const timer = setTimeout(() => {
			void load();
		}, 0);
		return () => clearTimeout(timer);
	}, [load]);

	async function copyFullResolutionLink(link: string) {
		try {
			await navigator.clipboard.writeText(link);
			setCopyState("copied");
		} catch {
			setCopyState("failed");
		}
	}

	if (!accountLoaded) {
		return <StatePanel variant="loading" label="Đang tải thông tin tài khoản…" />;
	}
	if (!isPhotographerRole(account?.role)) {
		return <StatePanel variant="empty" title={NOT_PHOTOGRAPHER_TITLE} />;
	}

	const backLink = (
		<Link className={`${buttonVariants({ variant: "ghost" })} order-detail-back`} href="/archive">
			<ArrowLeft aria-hidden="true" /> Quay lại kho ảnh
		</Link>
	);

	if (!roll) {
		return (
			<section className="subpage-section">
				{backLink}
				{loading ? (
					<StatePanel variant="loading" rows={3} label="Đang tải cuộn phim…" />
				) : error ? (
					<StatePanel
						variant="error"
						title="Không thể tải cuộn phim"
						description={error}
						onRetry={() => void load()}
					/>
				) : (
					<StatePanel
						variant="empty"
						icon={Images}
						title="Không tìm thấy cuộn phim"
						description="Cuộn phim không tồn tại hoặc chưa được bàn giao scan cho bạn."
					/>
				)}
			</section>
		);
	}

	const fullResolutionLink = isSafeHttpUrl(roll.fullResolutionLink) ? roll.fullResolutionLink : null;
	const activePreview =
		lightboxIndex !== null && lightboxIndex >= 0 && lightboxIndex < roll.previews.length
			? roll.previews[lightboxIndex]
			: null;

	return (
		<section className="subpage-section">
			{backLink}
			<p className="eyebrow photographer-eyebrow">
				Cuộn {roll.rollSequence} · {roll.orderCode}
			</p>
			<div className="subpage-title-row">
				<div>
					<h1>{roll.filmStockName || "Cuộn phim"}</h1>
					<p>
						{roll.filmFormatName || "Khổ phim chưa xác định"} · {roll.exposureCount} kiểu · {roll.labName}
					</p>
				</div>
				{fullResolutionLink ? (
					<div className="archive-actions">
						<a
							className={buttonVariants()}
							href={fullResolutionLink}
							target="_blank"
							rel="noopener noreferrer"
						>
							<Download aria-hidden="true" /> Mở file gốc
							<span className="sr-only"> (mở trong tab mới)</span>
						</a>
						<Button type="button" variant="outline" onClick={() => void copyFullResolutionLink(fullResolutionLink)}>
							<Copy data-icon="inline-start" /> Sao chép liên kết
						</Button>
					</div>
				) : (
					<span className="service-total">Chưa có link file gốc hợp lệ</span>
				)}
			</div>

			{copyState === "copied" ? (
				<InlineMessage tone="success" className="photographer-message">
					Đã sao chép liên kết file gốc.
				</InlineMessage>
			) : null}
			{copyState === "failed" ? (
				<InlineMessage tone="error" className="photographer-message">
					Không thể sao chép liên kết. Hãy dùng nút “Mở file gốc” và sao chép từ thanh địa chỉ.
				</InlineMessage>
			) : null}
			{error ? (
				<InlineMessage tone="error" className="photographer-message">
					{error}
				</InlineMessage>
			) : null}

			<h2 className="sr-only">Thông tin cuộn phim</h2>
			<dl className="archive-metadata">
				<div>
					<dt>Máy ảnh</dt>
					<dd>{roll.camera || "—"}</dd>
				</div>
				<div>
					<dt>Ống kính</dt>
					<dd>{roll.lens || "—"}</dd>
				</div>
				<div>
					<dt>Ngày chụp</dt>
					<dd>{roll.shotOn || "—"}</dd>
				</div>
				<div>
					<dt>Địa điểm</dt>
					<dd>{roll.location || "—"}</dd>
				</div>
				<div>
					<dt>Giao scan</dt>
					<dd>{formatDate(roll.deliveredAt)}</dd>
				</div>
				<div>
					<dt>Link kiểm tra</dt>
					<dd>{formatDate(roll.linkVerifiedAt)}</dd>
				</div>
			</dl>
			{roll.note ? <p className="archive-note">{roll.note}</p> : null}
			{roll.frameCountDiscrepancyNote ? (
				<InlineMessage tone="warning" className="photographer-message">
					Ghi chú lệch số khung: {roll.frameCountDiscrepancyNote}
				</InlineMessage>
			) : null}

			<h2 className="archive-section-title">Ảnh xem trước &amp; Chứng nhận bản quyền</h2>
			<InlineMessage tone="info" className="photographer-message">
				Ảnh xem trước gắn watermark bảo vệ bản quyền FilmLink và kèm mã băm SHA-256 kiểm chứng toàn vẹn từng khung hình.
			</InlineMessage>
			{roll.previews.length ? (
				<div className="archive-preview-grid">
					{roll.previews.map((preview, index) => (
						<button
							type="button"
							key={preview.id}
							onClick={() => setLightboxIndex(index)}
							className="archive-preview text-left"
							aria-label={`Xem lớn ảnh khung ${preview.frameNumber}, ${preview.widthPx}×${preview.heightPx}`}
						>
							<div className="relative overflow-hidden">
								<SignedMediaImage
									src={preview.url}
									alt={`Ảnh khung ${preview.frameNumber}`}
									className="absolute inset-0"
									sizes="(max-width: 760px) 100vw, 25vw"
									fallback={<Images aria-hidden="true" />}
									onRefreshUrl={load}
								/>
							</div>
							<span>
								Khung {preview.frameNumber} · {preview.widthPx}×{preview.heightPx} · {formatFileSize(preview.sizeBytes)}
							</span>
							<span className="text-[11px] font-mono text-muted-foreground" title={preview.checksumSha256}>
								SHA-256: {shortSha256(preview.checksumSha256)}
							</span>
						</button>
					))}
				</div>
			) : (
				<StatePanel
					variant="empty"
					icon={Images}
					title="Chưa có ảnh xem trước"
					description="Cuộn này chưa có ảnh xem trước hiện hành."
				/>
			)}

			<Dialog
				open={activePreview !== null}
				onOpenChange={(open) => {
					if (!open) setLightboxIndex(null);
				}}
			>
				<DialogContent className="sm:max-w-3xl">
					<DialogHeader>
						<DialogTitle>
							{activePreview
								? `Khung ${activePreview.frameNumber} · ${roll.filmStockName || "Cuộn phim"}`
								: "Ảnh xem trước"}
						</DialogTitle>
						<DialogDescription>
							{activePreview
								? `${activePreview.widthPx}×${activePreview.heightPx} px · ${formatFileSize(activePreview.sizeBytes)} · SHA-256 ${shortSha256(activePreview.checksumSha256)} · ${roll.orderCode}`
								: ""}
						</DialogDescription>
					</DialogHeader>
					{activePreview ? (
						<div className="flex flex-col gap-3">
							<div className="relative h-80 w-full overflow-hidden rounded-lg border border-border bg-surface-muted sm:h-96">
								<SignedMediaImage
									src={activePreview.url}
									alt={`Ảnh khung ${activePreview.frameNumber}`}
									className="absolute inset-0"
									imgClassName="object-contain"
									sizes="(max-width: 760px) 100vw, 760px"
									fallback={
										<div className="flex h-full items-center justify-center text-muted-foreground">
											<Images className="size-8" aria-hidden="true" />
										</div>
									}
									onRefreshUrl={load}
								/>
							</div>
							<div className="flex flex-wrap items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={lightboxIndex === 0}
										onClick={() => setLightboxIndex((idx) => (idx && idx > 0 ? idx - 1 : 0))}
									>
										<ChevronLeft className="size-4" /> Khung trước
									</Button>
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={lightboxIndex === null || lightboxIndex + 1 >= roll.previews.length}
										onClick={() =>
											setLightboxIndex((idx) =>
												idx !== null && idx + 1 < roll.previews.length ? idx + 1 : idx,
											)
										}
									>
										Khung sau <ChevronRight className="size-4" />
									</Button>
								</div>
								{isSafeHttpUrl(activePreview.url) ? (
									<a
										href={activePreview.url}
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
		</section>
	);
}
