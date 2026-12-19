"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpenText, CalendarDays, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { eventFixtures, readDemoEvents } from "@/components/shared/expert-demo/demo-session";
import { expertApi } from "@/lib/expert-api";
import styles from "../expert-workspace.module.css";

export function ExpertDashboardSummary({ onOpen }: { onOpen?: () => void }) {
	// Articles come from the API; events have no backend API yet and stay as session demo data.
	const articles = useQuery({ queryKey: ["expert", "my-articles", 0], queryFn: () => expertApi.myArticles(0) });
	const [upcomingEvents, setUpcomingEvents] = useState(eventFixtures.length);
	useEffect(() => {
		const now = Date.now();
		setUpcomingEvents(readDemoEvents().filter((event) => new Date(event.date).getTime() > now).length);
	}, []);
	const items = articles.data?.content ?? [];
	const summary = {
		publishedArticles: articles.data ? items.filter((article) => article.status === "PUBLISHED").length : "–",
		pendingKnowledgeBase: articles.data ? items.filter((article) => article.kbStatus === "PENDING_REVIEW").length : "–",
		upcomingEvents,
	};
	return <section className={styles.panel} aria-labelledby="expert-dashboard-summary-title">
		<div className={styles.panelHead}><div><p className={styles.eyebrow}>KHU VỰC CHUYÊN GIA</p><h2 id="expert-dashboard-summary-title">Tóm tắt hoạt động Expert</h2></div><Sparkles size={18} aria-hidden="true"/></div>
		<div className={styles.metrics}>
			<div className={styles.metric}><span><BookOpenText size={15} aria-hidden="true"/> Bài viết công khai</span><strong>{summary.publishedArticles}</strong></div>
			<div className={styles.metric}><span>Knowledge Base chờ duyệt</span><strong>{summary.pendingKnowledgeBase}</strong></div>
			<div className={styles.metric}><span><CalendarDays size={15} aria-hidden="true"/> Sự kiện sắp tới</span><strong>{summary.upcomingEvents}</strong></div>
		</div>
		<div className={styles.panelBody}><p style={{ margin: 0, color: "var(--text-muted)", fontSize: ".7rem" }}>Số sự kiện là dữ liệu minh họa trong phiên; bài viết lấy từ máy chủ.</p>{onOpen ? <Button type="button" variant="outline" onClick={onOpen}>Mở Không gian chuyên gia <ArrowRight data-icon="inline-end"/></Button> : null}</div>
	</section>;
}
