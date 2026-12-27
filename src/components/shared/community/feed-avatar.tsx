import { Building2 } from "lucide-react";
import { AccountPhoto } from "@/components/shared/account-photo";
import styles from "./community-section.module.css";

const TONES = ["marigold", "pink", "mint", "sky", "persimmon"] as const;

function toneFor(seed: string) {
	let hash = 0;
	for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
	return TONES[hash % TONES.length];
}

export function initialsOf(name: string) {
	return name.split(/\s+/).filter(Boolean).slice(-2).map((part) => part[0]).join("").toLocaleUpperCase("vi-VN") || "FF";
}

/** Initials on a colour that stays the same for each name, covered by the account photo when there is one. */
export function FeedAvatar({ name, photoUrl, lab, small }: { name: string; photoUrl?: string | null; lab?: boolean; small?: boolean }) {
	return (
		<span className={`${styles.avatar} ${styles[toneFor(name)]} ${small ? styles.small : ""}`} aria-hidden="true">
			{lab ? <Building2 className="size-4" /> : initialsOf(name)}
			<AccountPhoto url={photoUrl} />
		</span>
	);
}
