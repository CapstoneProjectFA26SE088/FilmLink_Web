import type { ReactNode } from "react";
import Link from "next/link";
import { Check, EyeOff, Lock } from "lucide-react";
import { formatDate, formatRelative } from "@/lib/format";
import type { ForumThreadSummary } from "@/lib/forum-api";
import { forumTopicLabel } from "@/lib/forum-rules";
import { FilmRoll, GreaseRing } from "./film-roll";
import { ForumAuthorName } from "./forum-author";
import styles from "./forum.module.css";

/** Một câu hỏi trong danh sách. `actions` dành cho danh sách của chính mình, khi đó không cần ghi tên người hỏi. */
export function ThreadRow({ thread, actions }: { thread: ForumThreadSummary; actions?: ReactNode }) {
	const answered = thread.answerCount > 0;
	const hidden = thread.status === "HIDDEN";
	return (
		<li className={styles.thread}>
			<div className={styles.frame} data-exposed={answered || undefined}>
				<span>
					<b>{thread.answerCount}</b> trả lời
				</span>
				{thread.hasAcceptedAnswer ? <GreaseRing /> : null}
			</div>
			<div className={styles.threadMain}>
				<h3>{hidden ? thread.title : <Link href={`/community/forum/${thread.id}`}>{thread.title}</Link>}</h3>
				{thread.excerpt ? <p className={styles.excerpt}>{thread.excerpt}</p> : null}
				{hidden ? (
					<p className={styles.notice}>
						<EyeOff aria-hidden="true" />
						Kiểm duyệt viên đang ẩn câu hỏi này. Chỉ bạn thấy nó ở đây, và chưa sửa được.
					</p>
				) : null}
				<div className={styles.byline}>
					{actions ? null : <ForumAuthorName author={thread.author} />}
					<time dateTime={thread.createdAt} title={formatDate(thread.createdAt)}>
						{actions ? "Bạn hỏi" : "hỏi"} {formatRelative(thread.createdAt)}
					</time>
					{actions ? <div className={styles.rowActions}>{actions}</div> : null}
				</div>
			</div>
			<div className={styles.threadSide}>
				<span className={styles.topic}>
					<FilmRoll topic={thread.topic} />
					{forumTopicLabel(thread.topic)}
				</span>
				{thread.hasAcceptedAnswer ? (
					<span className={styles.solved}>
						<Check aria-hidden="true" />
						Có câu hay nhất
					</span>
				) : null}
				{thread.locked ? (
					<span>
						<Lock aria-hidden="true" />
						Đã khóa
					</span>
				) : null}
				{answered && thread.lastAnswerAt ? <span>Trả lời mới {formatRelative(thread.lastAnswerAt)}</span> : null}
			</div>
		</li>
	);
}
