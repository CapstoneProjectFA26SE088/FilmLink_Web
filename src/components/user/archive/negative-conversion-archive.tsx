"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Wand2 } from "lucide-react";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { MediaThumbnailGallery } from "@/components/shared/media/media-thumbnail-gallery";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { errorMessage, photographerApi } from "@/lib/photographer-api";

/** Saved self-converted positives (UC78); order scans are listed separately by roll. */
export function NegativeConversionArchive() {
	const [page, setPage] = useState(0);
	const list = useQuery({
		queryKey: ["ai", "negative-conversions", "list", page],
		queryFn: () => photographerApi.negativeConversions(page),
	});

	return (
		<section aria-labelledby="negative-archive-title" className="mt-10">
			<h2 id="negative-archive-title" className="archive-section-title">Ảnh tự chuyển âm bản</h2>
			{list.isError ? (
				<StatePanel variant="error" title="Không thể tải ảnh tự chuyển" description={errorMessage(list.error)} onRetry={() => void list.refetch()} />
			) : list.isPending ? (
				<StatePanel variant="loading" rows={2} label="Đang tải ảnh tự chuyển…" />
			) : list.data.content.length === 0 ? (
				<StatePanel
					variant="empty"
					icon={Wand2}
					title="Chưa có dương bản nào"
					description="Chuyển một ảnh âm bản và lưu lại để xem ở đây."
					action={<Link className="text-link" href="/ai-support?tab=negative">Chuyển âm bản</Link>}
				/>
			) : (
				<>
					<MediaThumbnailGallery
						className="grid-cols-2 gap-3 md:grid-cols-4"
						onRefreshUrl={async () => { await list.refetch(); }}
						items={list.data.content.map((item) => ({
							key: item.id,
							src: item.savedUrl,
							alt: `Dương bản #${item.id}`,
							title: `Dương bản #${item.id}`,
							caption: item.savedAt ? formatDate(item.savedAt) : `#${item.id}`,
							downloadName: `filmlink-duong-ban-${item.id}`,
							footer: item.neutralUrl ? (
								<Link className="text-link" href={`/ai-support?tab=negative&id=${item.id}`}>Chỉnh lại</Link>
							) : null,
						}))}
					/>
					{page > 0 || list.data.hasNext ? (
						<div className="photographer-pagination">
							<Button variant="outline" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>Trang trước</Button>
							<span>Trang {page + 1}</span>
							<Button variant="outline" disabled={!list.data.hasNext} onClick={() => setPage((value) => value + 1)}>Trang sau</Button>
						</div>
					) : null}
				</>
			)}
		</section>
	);
}
