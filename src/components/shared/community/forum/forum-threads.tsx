"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { MessagesSquare, Search, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { forumApi, forumErrorMessage, forumQueryKeys } from "@/lib/forum-api";
import { FORUM_QUERY_MAX, FORUM_QUERY_MIN, FORUM_TOPICS, parseForumTopic } from "@/lib/forum-rules";
import { CommunityTabs } from "../community-tabs";
import { ForumAskLink, ForumMembersOnly } from "./ask-link";
import { FilmRoll } from "./film-roll";
import { ForumPagination } from "./forum-pagination";
import { ReelSkeleton } from "./reel-skeleton";
import { ThreadRow } from "./thread-row";
import styles from "./forum.module.css";

const SHELF = [{ value: undefined, label: "Tất cả" }, ...FORUM_TOPICS];

/** Danh sách câu hỏi. Bộ lọc nằm trên URL để chia sẻ được và bấm Quay lại vẫn còn. */
export function ForumThreads({ signedIn }: { signedIn: boolean }) {
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const listRef = useRef<HTMLElement>(null);
	const shelfRef = useRef<HTMLDivElement>(null);

	const topic = parseForumTopic(searchParams.get("topic"));
	const unansweredOnly = searchParams.get("unanswered") === "1";
	const queryText = (searchParams.get("q") ?? "").trim().slice(0, FORUM_QUERY_MAX);
	const q = queryText.length >= FORUM_QUERY_MIN ? queryText : undefined;
	const page = Math.max(0, (Number.parseInt(searchParams.get("page") ?? "1", 10) || 1) - 1);

	const filter = { topic, unansweredOnly, q, page };
	const query = useQuery({
		queryKey: forumQueryKeys.list(filter, !signedIn),
		queryFn: () => forumApi.threads(filter, !signedIn),
		placeholderData: keepPreviousData,
	});

	// Màn hình hẹp: kệ cuộn ngang, đưa cuộn đang chọn vào giữa để mở từ link vẫn thấy.
	useEffect(() => {
		const shelf = shelfRef.current;
		const selected = shelf?.querySelector('[aria-pressed="true"]');
		if (!shelf || !selected) return;
		const from = shelf.getBoundingClientRect();
		const to = selected.getBoundingClientRect();
		shelf.scrollLeft += to.left + to.width / 2 - (from.left + from.width / 2);
	}, [topic]);

	/** Đổi bộ lọc thì về trang đầu. Dùng history trực tiếp để bộ lọc phản hồi ngay, không chờ server dựng lại trang. */
	function update(changes: Record<string, string | null>) {
		const next = new URLSearchParams(searchParams.toString());
		next.delete("page");
		for (const [key, value] of Object.entries(changes)) {
			if (value) next.set(key, value);
			else next.delete(key);
		}
		const qs = next.toString();
		window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
	}

	function goToPage(next: number) {
		update({ page: next > 0 ? String(next + 1) : null });
		listRef.current?.scrollIntoView({ block: "start" });
	}

	const threads = query.data?.content ?? [];
	const filtered = Boolean(topic || unansweredOnly || q);

	return (
		<section className={styles.page}>
			<CommunityTabs active="forum" signedIn={signedIn} />
			<header className={styles.header}>
				<div>
					<h1>Diễn đàn</h1>
					<p>Hỏi về phim, máy và cách tráng. Câu hay nhất được người hỏi khoanh đỏ.</p>
				</div>
				<div className={styles.headerTools}>
					<ForumSearch initial={queryText} onSearch={(value) => update({ q: value || null })} />
					<ForumAskLink signedIn={signedIn} className={styles.ask} />
				</div>
			</header>

			<div ref={shelfRef} className={styles.shelf} role="group" aria-label="Lọc theo chủ đề">
				{SHELF.map((item) => (
					<button
						key={item.label}
						type="button"
						aria-pressed={topic === item.value}
						onClick={() => update({ topic: item.value ?? null })}
					>
						<FilmRoll topic={item.value} open={topic === item.value} />
						<span>{item.label}</span>
					</button>
				))}
			</div>

			<section ref={listRef} className={styles.list} aria-labelledby="forum-list-heading" aria-busy={query.isFetching}>
				<div className={styles.listHead}>
					<h2 id="forum-list-heading" aria-live="polite">
						{query.data ? `${query.data.totalElements} câu hỏi` : "Câu hỏi"}
						{q ? ` có “${q}” trong tiêu đề` : ""}
					</h2>
					<div className={styles.listTools}>
						<label className={styles.toggle}>
							<input
								type="checkbox"
								checked={unansweredOnly}
								onChange={(event) => update({ unanswered: event.target.checked ? "1" : null })}
							/>
							Chỉ hiện câu chưa ai trả lời
						</label>
						{signedIn ? (
							<ForumMembersOnly>
								<Link href="/community/forum/mine">Câu hỏi của tôi</Link>
							</ForumMembersOnly>
						) : null}
					</div>
				</div>

				{query.isError && !query.data ? (
					<StatePanel
						variant="error"
						title="Không tải được diễn đàn"
						description={forumErrorMessage(query.error)}
						onRetry={() => void query.refetch()}
					/>
				) : query.isPending ? (
					<ReelSkeleton />
				) : threads.length ? (
					<ul className={styles.reel} data-stale={query.isPlaceholderData || undefined}>
						{threads.map((thread) => (
							<ThreadRow key={thread.id} thread={thread} />
						))}
					</ul>
				) : (
					<StatePanel
						variant="empty"
						icon={MessagesSquare}
						title={filtered ? "Không có câu hỏi nào khớp" : "Diễn đàn chưa có câu hỏi"}
						description={filtered ? "Thử từ khóa ngắn hơn hoặc chọn cuộn khác trên kệ." : "Bạn có thể là người hỏi đầu tiên."}
						action={
							filtered ? (
								<Button variant="outline" onClick={() => window.history.replaceState(null, "", pathname)}>
									Xem tất cả câu hỏi
								</Button>
							) : (
								<ForumAskLink signedIn={signedIn} className={buttonVariants()} />
							)
						}
					/>
				)}

				{query.data ? <ForumPagination page={page} data={query.data} disabled={query.isPlaceholderData} onChange={goToPage} /> : null}
			</section>
		</section>
	);
}

/** Tự tìm sau khi ngừng gõ; backend chỉ nhận từ 2 ký tự nên từ khóa ngắn hơn chưa được gửi. */
function ForumSearch({ initial, onSearch }: { initial: string; onSearch: (value: string) => void }) {
	const [value, setValue] = useState(initial);
	const [synced, setSynced] = useState(initial);
	const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
	const tooShort = value.trim().length === 1;

	// URL đổi từ nơi khác (nút xem tất cả, nút Quay lại) thì ô tìm đổi theo.
	if (synced !== initial) {
		setSynced(initial);
		if (value.trim() !== initial) setValue(initial);
	}

	useEffect(() => () => clearTimeout(timer.current), []);

	function change(next: string, delay = 400) {
		setValue(next);
		clearTimeout(timer.current);
		const keyword = next.trim();
		if (keyword.length === 1 || keyword === initial) return;
		timer.current = setTimeout(() => onSearch(keyword), delay);
	}

	return (
		<form
			className={styles.search}
			role="search"
			onSubmit={(event) => {
				event.preventDefault();
				change(value, 0);
			}}
		>
			<Search aria-hidden="true" />
			<input
				type="search"
				value={value}
				maxLength={FORUM_QUERY_MAX}
				onChange={(event) => change(event.target.value)}
				placeholder="Tìm trong tiêu đề"
				aria-label="Tìm câu hỏi theo tiêu đề"
				aria-describedby="forum-search-hint"
			/>
			{value ? (
				<button type="button" aria-label="Xóa từ khóa" onClick={() => change("", 0)}>
					<X aria-hidden="true" />
				</button>
			) : null}
			<small id="forum-search-hint">{tooShort ? `Gõ ít nhất ${FORUM_QUERY_MIN} ký tự để tìm` : ""}</small>
		</form>
	);
}
