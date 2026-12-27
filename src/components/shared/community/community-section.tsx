"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, BookOpenText, CalendarDays, ImagePlus, MapPin, Search, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { expertApi } from "@/lib/expert-api";
import { feedApi, feedErrorMessage, feedFilmLabel, feedQueryKeys } from "@/lib/feed-api";
import { ARTICLE_CATEGORY_LABELS } from "@/lib/moderation-api";
import { CommunityTabs } from "./community-tabs";
import { FeedAvatar } from "./feed-avatar";
import { FeedPostCard } from "./feed-post-card";
import { FeedPostEditor } from "./feed-post-editor";
import styles from "./community-section.module.css";

const TYPE_FILTERS = [
	{ value: undefined, label: "Tất cả" },
	{ value: "USER", label: "Thành viên" },
	{ value: "LAB", label: "Film Lab" },
] as const;

export function CommunitySection({
	accountName,
	accountPhotoUrl,
	onExploreLabs,
	onOpenAssistant,
}: {
	accountName?: string;
	accountPhotoUrl?: string | null;
	onExploreLabs?: () => void;
	onOpenAssistant?: () => void;
}) {
	const queryClient = useQueryClient();
	const signedIn = Boolean(accountName);
	const [search, setSearch] = useState("");
	const [type, setType] = useState<"USER" | "LAB" | undefined>(undefined);
	/** Photos picked from the collapsed box; null while it is collapsed. */
	const [composing, setComposing] = useState<File[] | null>(null);
	const [returning, setReturning] = useState(false);

	const feed = useInfiniteQuery({
		queryKey: feedQueryKeys.list({ type, guest: signedIn ? undefined : 1 }),
		queryFn: ({ pageParam }) => feedApi.posts({ type, page: pageParam }, !signedIn),
		initialPageParam: 0,
		getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
	});
	const articles = useQuery({
		queryKey: ["public", "expert-articles", { page: 0, size: 5 }],
		queryFn: () => expertApi.publicArticles({ page: 0, size: 5 }, !signedIn),
		staleTime: 60_000,
	});

	const posts = useMemo(() => {
		const all = feed.data?.pages.flatMap((page) => page.content) ?? [];
		const query = search.trim().toLocaleLowerCase("vi-VN");
		if (!query) return all;
		return all.filter((post) =>
			`${post.author?.displayName ?? ""} ${post.lab?.name ?? ""} ${post.caption ?? ""} ${feedFilmLabel(post) ?? ""} ${post.camera ?? ""}`
				.toLocaleLowerCase("vi-VN")
				.includes(query),
		);
	}, [feed.data, search]);

	function closeComposer() {
		setComposing(null);
		setReturning(true);
	}

	const avatar = accountName ? (
		<FeedAvatar name={accountName} photoUrl={accountPhotoUrl} />
	) : (
		<span className={`${styles.avatar} ${styles.marigold}`} aria-hidden="true">FF</span>
	);

	return (
		<section className={`subpage-section ${styles.page}`}>
			<CommunityTabs active="feed" signedIn={signedIn} />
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
							<input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Tìm trong các bài đã tải: thành viên, phim, máy ảnh" aria-label="Tìm trong cộng đồng" />
						</label>
						<div className={styles.chips} role="group" aria-label="Lọc theo người đăng">
							{TYPE_FILTERS.map((filter) => (
								<button key={filter.label} type="button" aria-pressed={type === filter.value} onClick={() => setType(filter.value)}>
									{filter.label}
								</button>
							))}
						</div>
					</div>

					<div className={styles.compose}>
						{composing ? (
							<FeedPostEditor
								avatar={avatar}
								initialFiles={composing}
								onCancel={closeComposer}
								onDone={() => {
									closeComposer();
									void queryClient.invalidateQueries({ queryKey: feedQueryKeys.all });
								}}
							/>
						) : (
							<div className={styles.composer}>
								{avatar}
								{signedIn ? (
									<>
										<button type="button" className={styles.prompt} autoFocus={returning} onClick={() => setComposing([])}>Hôm nay bạn chụp được gì?</button>
										<label className={`${styles.post} ${styles.pick}`} title="Thêm ảnh">
											<ImagePlus aria-hidden="true" /><span className={styles.wide}>Thêm ảnh</span>
											<input
												type="file"
												accept="image/jpeg,image/png"
												multiple
												className="sr-only"
												aria-label="Thêm ảnh"
												onChange={(event) => { if (event.target.files?.length) setComposing(Array.from(event.target.files)); }}
											/>
										</label>
									</>
								) : (
									<>
										<span className={styles.prompt}>Hôm nay bạn chụp được gì?</span>
										<Link href="/login" className={styles.post}>Đăng nhập<span className={styles.wide}>để đăng</span></Link>
									</>
								)}
							</div>
						)}
					</div>

					<div className={styles.feed} aria-label="Bài viết cộng đồng" aria-busy={feed.isFetching}>
						{feed.isError ? (
							<StatePanel variant="error" title="Không tải được bài viết" description={feedErrorMessage(feed.error)} onRetry={() => void feed.refetch()} />
						) : feed.isPending ? (
							<StatePanel variant="loading" rows={3} label="Đang tải bài viết…" />
						) : (
							<>
								{posts.map((post) => <FeedPostCard key={post.id} post={post} signedIn={signedIn} />)}
								{posts.length === 0 ? (
									<div className={styles.empty}>
										<Search aria-hidden="true" />
										<strong>Chưa có bài viết phù hợp</strong>
										<span>{search ? "Thử từ khoá khác, hoặc tải thêm bài." : "Hãy là người đầu tiên chia sẻ cuộn phim của bạn."}</span>
									</div>
								) : null}
								{feed.hasNextPage ? (
									<Button variant="outline" disabled={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>
										{feed.isFetchingNextPage ? "Đang tải…" : "Xem thêm bài"}
									</Button>
								) : null}
							</>
						)}
					</div>
					<p className={styles.footnote}>Một góc nhỏ cho người mê phim, không phải cho thuật toán.</p>
				</div>

				<aside className={styles.aside}>
					{articles.data?.content.length ? (
						<section className={styles.note}>
							<h2>Bài viết chuyên gia</h2>
							<ul className="grid gap-2">
								{articles.data.content.map((article) => (
									<li key={article.id} className="grid gap-0.5 text-sm">
										<span className="flex items-center gap-1 font-medium"><BookOpenText aria-hidden="true" className="size-4" />{article.title}</span>
										<small className="text-muted-foreground">
											{ARTICLE_CATEGORY_LABELS[article.category] ?? article.category} · {article.author?.displayName ?? "Expert"}
										</small>
									</li>
								))}
							</ul>
						</section>
					) : null}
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
