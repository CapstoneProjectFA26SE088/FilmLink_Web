"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ImageOff, Images } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { MediaLightboxDialog } from "@/components/shared/media/media-lightbox-dialog";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { formatDate, formatDateOnly, formatFileSize } from "@/lib/format";
import { useUserWorkspace } from "../user-workspace";
import { NegativeConversionArchive } from "./negative-conversion-archive";
import {
	errorMessage,
	isPhotographerRole,
	photographerApi,
	type ArchiveRoll,
	type ArchiveSummary,
} from "@/lib/photographer-api";
import styles from "./archive-roll.module.css";
import { RollImageAnalysis } from "./roll-image-analysis";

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
					<p>Các cuộn phim đã bàn giao scan cùng metadata và ảnh xem trước.</p>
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
					description="Ảnh xem trước sẽ xuất hiện sau khi Film Lab giao scan."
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

			<NegativeConversionArchive />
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

	if (!accountLoaded) {
		return <StatePanel variant="loading" label="Đang tải thông tin tài khoản…" />;
	}
	if (!isPhotographerRole(account?.role)) {
		return <StatePanel variant="empty" title={NOT_PHOTOGRAPHER_TITLE} />;
	}

	const backLink = (
		<Link className={`${buttonVariants({ variant: "ghost" })} ${styles.back}`} href="/archive">
			<ArrowLeft aria-hidden="true" /> Kho ảnh số
		</Link>
	);

	if (!roll) {
		return (
			<section className={styles.page}>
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

	const stockName = roll.filmStockName || "Cuộn phim chưa rõ loại";
	const shotDetails = [
		["Máy ảnh", roll.camera],
		["Ống kính", roll.lens],
		["Ngày chụp", roll.shotOn ? formatDateOnly(roll.shotOn) : null],
		["Địa điểm", roll.location],
		["Ghi chú", roll.note],
	].filter(([, value]) => value);

	return (
		<article className={styles.page}>
			{backLink}
			<header className={styles.head}>
				<h1>{stockName}</h1>
				<p>
					{[roll.filmFormatName, `${roll.exposureCount} kiểu`].filter(Boolean).join(", ")}. {roll.labName} giao ảnh lúc{" "}
					{formatDate(roll.deliveredAt)}.
				</p>
				<p>
					Cuộn {roll.rollSequence} của <Link href={`/orders/${roll.serviceOrderId}`}>đơn {roll.orderCode}</Link>
				</p>
			</header>

			{error ? <InlineMessage tone="error">Chưa cập nhật được cuộn phim. {error}</InlineMessage> : null}

			{shotDetails.length ? (
				<dl className={styles.facts}>
					{shotDetails.map(([label, value]) => (
						<div key={label}>
							<dt>{label}</dt>
							<dd>{value}</dd>
						</div>
					))}
				</dl>
			) : null}

			<section aria-labelledby="archive-frames-heading">
				<h2 id="archive-frames-heading">{roll.previews.length ? `${roll.previews.length} ảnh xem trước` : "Ảnh xem trước"}</h2>
				{roll.frameCountDiscrepancyNote ? (
					<InlineMessage tone="warning" className={styles.notice}>
						Số ảnh khác số kiểu đã khai báo. Lab ghi chú: {roll.frameCountDiscrepancyNote}
					</InlineMessage>
				) : null}
				{roll.previews.length ? (
					<>
						<p className={styles.lead}>Bấm vào khung để xem lớn. Mỗi ảnh được đóng dấu tên bạn để giữ bản quyền.</p>
						<ul
							className={styles.sheet}
							data-few={roll.previews.length <= 3 || undefined}
							data-unperforated={/120/.test(roll.filmFormatName ?? "") || undefined}
						>
							{roll.previews.map((preview, index) => (
								<li key={preview.id}>
									<button type="button" onClick={() => setLightboxIndex(index)} aria-label={`Xem lớn khung ${preview.frameNumber}`}>
										<span className={styles.frame}>
											<SignedMediaImage
												src={preview.url}
												alt=""
												decorative
												imgClassName="object-contain"
												sizes="(max-width: 760px) 50vw, 25vw"
												fallback={<ImageOff aria-hidden="true" />}
												onRefreshUrl={load}
											/>
										</span>
										<span className={styles.number}>{preview.frameNumber}</span>
									</button>
								</li>
							))}
						</ul>
					</>
				) : (
					<StatePanel
						variant="empty"
						icon={Images}
						title="Chưa có ảnh xem trước"
						description={`${roll.labName} chưa đăng ảnh xem trước cho cuộn này.`}
					/>
				)}
			</section>

			<RollImageAnalysis roll={roll} />

			<MediaLightboxDialog
				items={roll.previews.map((preview) => ({
					src: preview.url,
					alt: `Khung ${preview.frameNumber}`,
					title: `Khung ${preview.frameNumber}`,
					meta: stockName,
					frameLabel: String(preview.frameNumber),
					details: [
						{ label: "Kích thước", value: `${preview.widthPx} × ${preview.heightPx} px` },
						{ label: "Dung lượng", value: formatFileSize(preview.sizeBytes) },
						{ label: "Đơn hàng", value: roll.orderCode },
						{
							label: "Mã SHA-256",
							value: preview.checksumSha256,
							hint: "Dùng để chứng minh file ảnh chưa bị chỉnh sửa.",
							copyable: true,
						},
					],
				}))}
				activeIndex={lightboxIndex}
				prevLabel="Khung trước"
				nextLabel="Khung sau"
				onIndexChange={setLightboxIndex}
				onClose={() => setLightboxIndex(null)}
				onRefreshUrl={load}
			/>
		</article>
	);
}
