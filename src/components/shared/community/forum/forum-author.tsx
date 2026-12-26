import { AccountPhoto } from "@/components/shared/account-photo";
import type { ForumAuthor } from "@/lib/forum-api";
import { initialsOf } from "../feed-post-card";
import styles from "./forum.module.css";
import detail from "./thread-detail.module.css";

type AuthorProps = { author: ForumAuthor | null | undefined };

function authorName(author: AuthorProps["author"]) {
	return author?.displayName?.trim() || "Thành viên FPT-Film";
}

export function ForumAvatar({ author }: AuthorProps) {
	return (
		<span className={detail.avatar} aria-hidden="true">
			{initialsOf(authorName(author))}
			<AccountPhoto url={author?.avatarUrl} />
		</span>
	);
}

export function ForumAuthorName({ author }: AuthorProps) {
	return (
		<>
			<b>{authorName(author)}</b>
			{author?.expert ? <span className={styles.badge}>Chuyên gia</span> : null}
			{author?.role === "FILM_LAB_OWNER" ? <span className={styles.badge}>Film Lab</span> : null}
		</>
	);
}
