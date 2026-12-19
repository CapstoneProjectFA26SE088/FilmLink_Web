"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Heart, MapPin, MessageCircle, Search, Send, Sparkles } from "lucide-react";
import { posts as initialPosts } from "@/components/shared/model";
import { expertApi } from "@/lib/expert-api";
import { ARTICLE_CATEGORY_LABELS } from "@/lib/moderation-api";
import styles from "./community-section.module.css";

type FeedPost = {
	id: string;
	initials: string;
	name: string;
	time: string;
	title: string;
	copy: string;
	film: string;
	color: string;
	likes: number;
	comments: number;
	expert?: boolean;
};

// Màu avatar / khung phim: xoay vòng theo tên để mỗi người giữ một màu.
const TONES = ["marigold", "pink", "mint", "sky", "persimmon"] as const;
const BW_FILM = /ilford|hp5|tri-?x|fomapan|kentmere|đen trắng|b&w|bw/i;

function toneFor(seed: string) {
	let hash = 0;
	for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
	return TONES[hash % TONES.length];
}

export function CommunitySection({
	likedPosts,
	onLike,
	accountName,
	isExpert = false,
	onExploreLabs,
	onOpenAssistant,
}: {
	likedPosts: string[];
	onLike: (id: string) => void;
	accountName?: string;
	isExpert?: boolean;
	onExploreLabs?: () => void;
	onOpenAssistant?: () => void;
}) {
	const [search, setSearch] = useState("");
	const [film, setFilm] = useState<string | null>(null);
	const [draft, setDraft] = useState("");
	const [localPosts, setLocalPosts] = useState<FeedPost[]>([]);
	const publicArticles = useQuery({
		queryKey: ["public", "expert-articles", { page: 0, size: 10 }],
		queryFn: () => expertApi.publicArticles({ page: 0, size: 10 }),
		staleTime: 60_000,
	});
	const expertArticles = useMemo<FeedPost[]>(
		() =>
			(publicArticles.data?.content ?? []).map((article) => {
				const author = article.author?.displayName ?? "Chuyên gia FPT-Film";
				return {
					id: `article-${article.id}`,
					initials: author.split(/\s+/).slice(-2).map((part) => part[0]).join("").toUpperCase(),
					name: author,
					time: "Bài viết Expert",
					title: article.title,
					copy: article.excerpt ?? "",
					film: ARTICLE_CATEGORY_LABELS[article.category] ?? article.category.replaceAll("_", " "),
					color: "community-photo-one",
					likes: 0,
					comments: 0,
					expert: true,
				};
			}),
		[publicArticles.data],
	);

	const allPosts = useMemo(() => [...localPosts, ...expertArticles, ...initialPosts], [expertArticles, localPosts]);
	const films = useMemo(() => [...new Set(allPosts.map((post) => post.film))], [allPosts]);
	const feedPosts = useMemo<FeedPost[]>(() => {
		const query = search.trim().toLocaleLowerCase("vi-VN");
		return allPosts.filter((post) =>
			(!film || post.film === film) &&
			(!query || `${post.name} ${post.title} ${post.copy} ${post.film}`.toLocaleLowerCase("vi-VN").includes(query)),
		);
	}, [allPosts, film, search]);
	const userInitials = accountName?.split(/\s+/).slice(-2).map((word) => word[0]).join("").toLocaleUpperCase("vi-VN") || "FF";

	function publishPost(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const content = draft.trim();
		if (!content || !accountName) return;
		setLocalPosts((current) => [{
			id: `post-${Date.now()}`,
			initials: userInitials,
			name: accountName,
			time: "Vừa xong",
			title: content,
			copy: "",
			film: "Chia sẻ cộng đồng",
			color: "community-photo-new",
			likes: 0,
			comments: 0,
		}, ...current]);
		setDraft("");
		setFilm(null);
	}

	return (
		<section className={`subpage-section ${styles.page}`}>
			<header className={styles.header}>
				<div>
					<h1>Cộng đồng</h1>
					<p>Khoe cuộn phim mới tráng, hỏi mẹo chụp và gặp người cùng mê phim.</p>
				</div>
				<Link href="/community/events" className={styles.ticket}>
					<CalendarDays aria-hidden="true" />
					<span>
						<strong>Workshop & Photowalk</strong>
						<small>Xem buổi chụp chung sắp tới</small>
					</span>
					<ArrowUpRight aria-hidden="true" />
				</Link>
			</header>

			<div className={styles.layout}>
				<div className={styles.column}>
					<div className={styles.tools}>
						<label className={styles.search}>
							<Search aria-hidden="true" />
							<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm bài viết, thành viên hoặc loại phim" aria-label="Tìm trong cộng đồng" />
						</label>
						<div className={styles.chips} role="group" aria-label="Lọc theo loại phim">
							<button type="button" aria-pressed={film === null} onClick={() => setFilm(null)}>Tất cả</button>
							{films.map((name) => (
								<button key={name} type="button" aria-pressed={film === name} onClick={() => setFilm(film === name ? null : name)}>
									{name}
								</button>
							))}
						</div>
					</div>

					{accountName ? (
						<form className={styles.composer} onSubmit={publishPost}>
							<span className={`${styles.avatar} ${styles[toneFor(accountName)]}`} aria-hidden="true">{userInitials}</span>
							<input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Hôm nay bạn chụp được gì?" aria-label="Nội dung bài viết" maxLength={500} />
							<button type="submit" className={styles.post} disabled={!draft.trim()}><Send aria-hidden="true" /> Đăng</button>
						</form>
					) : (
						<div className={styles.composer}>
							<span className={`${styles.avatar} ${styles.marigold}`} aria-hidden="true">FF</span>
							<span className={styles.prompt}>Hôm nay bạn chụp được gì?</span>
							<Link href="/login" className={styles.post}>Đăng nhập<span className={styles.wide}>&nbsp;để đăng</span></Link>
						</div>
					)}

					<div className={styles.feed} aria-label="Bài viết cộng đồng">
						{feedPosts.map((post) => {
							const liked = likedPosts.includes(post.id);
							const tone = BW_FILM.test(post.film) ? "ink" : toneFor(post.film);
							return (
								<article className={styles.card} key={post.id}>
									<header className={styles.author}>
										<span className={`${styles.avatar} ${styles[toneFor(post.name)]}`} aria-hidden="true">{post.initials}</span>
										<div>
											<strong>
												{post.name}
												{(post.expert || (isExpert && post.name === accountName)) && <span className={styles.expert}>Expert</span>}
											</strong>
											<small>{post.time}</small>
										</div>
									</header>
									<div className={styles.copy}>
										<h2>{post.title}</h2>
										{post.copy && <p>{post.copy}</p>}
									</div>
									<div className={`${styles.frame} ${styles[tone]}`} role="img" aria-label={`Minh họa cuộn phim ${post.film}`}>
										<span>{post.film}</span>
										{!post.expert && post.color !== "community-photo-new" && <small aria-hidden="true">36 kiểu</small>}
									</div>
									<footer className={styles.actions}>
										<button type="button" className={`${styles.action} ${liked ? styles.liked : ""}`} onClick={() => onLike(post.id)} aria-pressed={liked} aria-label={`Thích, ${post.likes + (liked ? 1 : 0)} lượt`}>
											<Heart aria-hidden="true" /> {post.likes + (liked ? 1 : 0)}
										</button>
										<span className={styles.action} aria-label={`${post.comments} bình luận`}>
											<MessageCircle aria-hidden="true" /> {post.comments}
										</span>
									</footer>
								</article>
							);
						})}
						{feedPosts.length === 0 && (
							<div className={styles.empty}>
								<Search aria-hidden="true" />
								<strong>Chưa có bài viết phù hợp</strong>
								<span>Thử từ khóa khác, hoặc chọn Tất cả để xem mọi loại phim.</span>
							</div>
						)}
					</div>
					<p className={styles.footnote}>Một góc nhỏ cho người mê phim, không phải cho thuật toán.</p>
				</div>

				<aside className={styles.aside}>
					<section className={styles.note}>
						<h2>Tìm lab gần bạn</h2>
						<p>Chọn khu vực để xem lab tráng phim, giá và quy trình từng nơi.</p>
						<span className={styles.pin} aria-hidden="true"><MapPin /></span>
						{onExploreLabs && (
							<button type="button" className={styles.post} onClick={onExploreLabs}>
								Khám phá Film Lab <ArrowUpRight aria-hidden="true" />
							</button>
						)}
					</section>
					{onOpenAssistant && (
						<button type="button" className={styles.assistant} onClick={onOpenAssistant}>
							<Sparkles aria-hidden="true" />
							<span>
								<strong>Hỏi Trợ lý FPT-Film AI</strong>
								<small>Gợi ý phim, cách chụp, cách gửi lab</small>
							</span>
						</button>
					)}
				</aside>
			</div>
		</section>
	);
}
