"use client";

import type { ChangeEvent } from "react";
import { FilePicker } from "@/components/shared/feedback/file-picker";
import { Button } from "@/components/ui/button";
import { MediaThumbnailGallery } from "@/components/shared/media/media-thumbnail-gallery";
import { RollStatusBadge } from "@/components/shared/status/status-badge";
import { safeHttpUrl, type FilmRoll, type ScanFile } from "@/lib/lab-owner-api";
import styles from "../lab-owner-pages.module.css";

type Props = {
	roll: FilmRoll;
	filmName: string;
	disabled: boolean;
	busy: boolean;
	selectedCount: number;
	uploaded: ScanFile[] | undefined;
	link: string;
	onPick: (event: ChangeEvent<HTMLInputElement>) => void;
	onUpload: () => void;
	onLinkChange: (value: string) => void;
	onSaveLink: () => void;
};

export function ScanRollCard({ roll, filmName, disabled, busy, selectedCount, uploaded, link, onPick, onUpload, onLinkChange, onSaveLink }: Props) {
	return (
		<section className={styles.panel} aria-labelledby={`scan-roll-${roll.id}`}>
			<div className={styles.panelHeader}>
				<div>
					<h2 id={`scan-roll-${roll.id}`}>Cuộn {roll.rollSequence} · {filmName}</h2>
					<p>{roll.previewScanCount ?? 0}/100 ảnh xem trước đã tải</p>
				</div>
				<RollStatusBadge value={roll.status} />
			</div>
			<div className={styles.detailBody}>
				<label className={styles.fieldLabel}>Ảnh xem trước JPEG (1–40 ảnh, mỗi ảnh tối đa 5 MB, cạnh dài tối đa 2048 px)
					<FilePicker key={uploaded?.length ?? 0} accept="image/jpeg" multiple disabled={disabled} onChange={onPick} />
				</label>
				<Button disabled={busy || disabled || selectedCount === 0} onClick={onUpload}>Tải lên {selectedCount} ảnh xem trước</Button>
				{uploaded?.length ? (
					<div className={styles.notice}>
						<span>{uploaded.length} ảnh xem trước hiện có:</span>
						<MediaThumbnailGallery
							items={uploaded.map((item) => {
								const caption = `Khung ${item.frameNumber} (${item.widthPx}×${item.heightPx})`;
								return { key: item.id, src: safeHttpUrl(item.url), alt: `Ảnh xem trước ${caption}`, title: caption, caption };
							})}
						/>
					</div>
				) : (roll.previewScanCount ?? 0) > 0 ? (
					<p role="status" className={styles.demoNote}>Đã lưu {roll.previewScanCount} ảnh. Hiện chưa thể tải lại danh sách ảnh trên màn hình này; bạn không cần tải lại các ảnh đã lưu.</p>
				) : null}
				<label className={styles.fieldLabel}>Liên kết ảnh gốc (độ phân giải đầy đủ)
					<input className={styles.field} type="url" maxLength={1000} value={link} onChange={(event) => onLinkChange(event.target.value)} />
				</label>
				<Button variant="outline" disabled={busy || disabled} onClick={onSaveLink}>Kiểm tra và lưu liên kết</Button>
			</div>
		</section>
	);
}
