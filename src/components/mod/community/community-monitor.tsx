"use client";

import Link from "next/link";
import { useQueries } from "@tanstack/react-query";
import { Activity, MessageCircle, ShoppingBag, Star, UsersRound } from "lucide-react";
import { moderationApi, moderationQueryKeys } from "@/lib/moderation-api";
import styles from "../moderator-workspace.module.css";

const monitoredTypes: { type: string; label: string; description: string; icon: typeof UsersRound }[] = [
	{ type: "PHOTO_FEED_POST", label: "Bài viết Photo Feed", description: "Bài chia sẻ hình ảnh và câu chuyện nhiếp ảnh phim.", icon: UsersRound },
	{ type: "PHOTO_FEED_COMMENT", label: "Bình luận Photo Feed", description: "Trao đổi và phản hồi trong cộng đồng.", icon: MessageCircle },
	{ type: "FORUM_THREAD", label: "Chủ đề forum", description: "Câu hỏi, thảo luận và kinh nghiệm chụp phim.", icon: Activity },
	{ type: "FORUM_ANSWER", label: "Câu trả lời forum", description: "Câu trả lời trong các chủ đề cộng đồng.", icon: MessageCircle },
	{ type: "LAB_REVIEW", label: "Đánh giá Film Lab", description: "Phản hồi về trải nghiệm sử dụng dịch vụ lab.", icon: Star },
	{ type: "CONSIGNMENT_LISTING", label: "Tin ký gửi", description: "Sản phẩm được đăng bán trong chợ ký gửi.", icon: ShoppingBag },
];

/** Moderation overview: how many items of each content type currently have open reports. */
export function CommunityMonitor() {
	const counts = useQueries({
		queries: monitoredTypes.map(({ type }) => {
			const params = { targetType: type, page: 0, minReports: 1 };
			return {
				queryKey: moderationQueryKeys.queue(params),
				queryFn: () => moderationApi.queue(params),
			};
		}),
	});
	const total = counts.reduce((sum, query) => sum + (query.data?.totalElements ?? 0), 0);
	const loading = counts.some((query) => query.isPending);
	const failed = counts.some((query) => query.isError);

	return (
		<main className={styles.page}>
			<header className={styles.heading}>
				<div>
					<p className={styles.eyebrow}>Kiểm duyệt · Cộng đồng</p>
					<h1>Theo dõi cộng đồng</h1>
					<p>Số nội dung đang có báo cáo mở theo từng nhóm nội dung.</p>
				</div>
			</header>
			{failed ? <p className={styles.error} role="alert">Một số nhóm chưa tải được số liệu. Vui lòng tải lại trang.</p> : null}
			<section className={styles.metrics} aria-label="Tình hình kiểm duyệt cộng đồng">
				<div className={styles.metric}>
					<span>Nội dung đang bị báo cáo</span>
					<strong>{loading ? "–" : total}</strong>
					<small>Cần được Mod xem xét</small>
				</div>
				<div className={styles.metric}>
					<span>Nhóm nội dung theo dõi</span>
					<strong>{monitoredTypes.length}</strong>
					<small>Các loại có thể bị báo cáo</small>
				</div>
			</section>
			<section className={styles.panel}>
				<div className={styles.panelHead}>
					<div><h2>Phạm vi theo dõi</h2><p>Mở hàng đợi báo cáo để xử lý từng nội dung</p></div>
					<UsersRound aria-hidden="true" />
				</div>
				<div className={styles.activityGrid}>
					{monitoredTypes.map(({ type, label, description, icon: Icon }, index) => (
						<article className={styles.activityCard} key={type}>
							<Icon aria-hidden="true" className="size-4 text-primary" />
							<h3>{label}</h3>
							<p>{description}</p>
							<span className={styles.badge}>
								{counts[index].data ? `${counts[index].data.totalElements} nội dung bị báo cáo` : counts[index].isError ? "Chưa tải được" : "Đang tải…"}
							</span>
						</article>
					))}
				</div>
				<div className={styles.formActions}>
					<Link className="text-link" href="/moderation/reports">Mở hàng đợi báo cáo</Link>
				</div>
			</section>
		</main>
	);
}
