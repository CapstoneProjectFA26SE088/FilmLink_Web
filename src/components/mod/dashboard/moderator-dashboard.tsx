"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpenCheck, ClipboardList } from "lucide-react";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { TARGET_LABELS, moderationApi, moderationErrorMessage, moderationQueryKeys } from "@/lib/moderation-api";
import styles from "../moderator-workspace.module.css";

export function ModeratorDashboard() {
	const queue = useQuery({
		queryKey: moderationQueryKeys.queue({ page: 0, minReports: 1 }),
		queryFn: () => moderationApi.queue({ page: 0, minReports: 1 }),
	});
	const kb = useQuery({
		queryKey: moderationQueryKeys.kb("PENDING_REVIEW", 0),
		queryFn: () => moderationApi.kbArticles("PENDING_REVIEW", 0),
	});

	const openCount = queue.data?.totalElements;
	const pendingArticles = kb.data?.totalElements;

	return (
		<main className={styles.page}>
			<header className={styles.heading}>
				<div>
					<p className={styles.eyebrow}>Trung tâm kiểm duyệt</p>
					<h1>Không gian Mod</h1>
					<p>Theo dõi báo cáo cộng đồng và các đề xuất kiến thức đang chờ xử lý.</p>
				</div>
			</header>
			<section className={styles.metrics} aria-label="Tổng quan hàng đợi">
				<div className={styles.metric}>
					<span>Nội dung bị báo cáo</span>
					<strong>{openCount ?? "–"}</strong>
					<small>Đang có báo cáo mở</small>
				</div>
				<div className={styles.metric}>
					<span>Đề xuất Knowledge Base</span>
					<strong>{pendingArticles ?? "–"}</strong>
					<small>Bài của Expert chờ duyệt</small>
				</div>
			</section>
			<section className={styles.panel}>
				<div className={styles.panelHead}>
					<div><h2>Cần xử lý</h2><p>Điểm ưu tiên cao xếp trước</p></div>
					<ClipboardList aria-hidden="true" />
				</div>
				<div className={styles.panelBody}>
					{queue.isError ? (
						<StatePanel variant="error" title="Không tải được hàng đợi" description={moderationErrorMessage(queue.error)} onRetry={() => void queue.refetch()} />
					) : !queue.data ? (
						<StatePanel variant="loading" rows={3} />
					) : (
						<>
							{queue.data.content.slice(0, 5).map((item) => (
								<Link className={styles.linkCard} href="/moderation/reports" key={`${item.targetType}:${item.targetId}`}>
									<span>
										<strong>{item.excerpt || `${TARGET_LABELS[item.targetType] ?? item.targetType} #${item.targetId}`}</strong>
										<small>{TARGET_LABELS[item.targetType] ?? item.targetType} · {item.openReportCount} báo cáo</small>
									</span>
									<ArrowRight aria-hidden="true" />
								</Link>
							))}
							{pendingArticles ? (
								<Link className={styles.linkCard} href="/moderation/knowledge-base">
									<span><strong>{pendingArticles} đề xuất kiến thức chờ duyệt</strong><small>Mở hàng chờ Knowledge Base</small></span>
									<BookOpenCheck aria-hidden="true" />
								</Link>
							) : null}
							{queue.data.content.length === 0 && !pendingArticles ? <p className={styles.empty}>Hiện không có mục nào cần xử lý.</p> : null}
						</>
					)}
				</div>
			</section>
		</main>
	);
}
