import Link from "next/link";
import styles from "./community-tabs.module.css";

/** Chuyển giữa hai nơi trong mục Cộng đồng: bảng tin ảnh và diễn đàn hỏi đáp. */
export function CommunityTabs({ active, signedIn }: { active: "feed" | "forum"; signedIn: boolean }) {
	const tabs = [
		{ id: "feed", label: "Bảng tin", href: signedIn ? "/community" : "/?section=community" },
		{ id: "forum", label: "Diễn đàn", href: "/community/forum" },
	];
	return (
		<nav className={styles.tabs} aria-label="Các phần trong Cộng đồng">
			{tabs.map((tab) => (
				<Link key={tab.id} href={tab.href} aria-current={tab.id === active ? "page" : undefined}>
					{tab.label}
				</Link>
			))}
		</nav>
	);
}
