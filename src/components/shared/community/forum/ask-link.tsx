"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useUserWorkspace } from "@/components/user/user-workspace";
import { canPostInForum } from "@/lib/forum-api";

/** Ẩn lối đăng bài với tài khoản chỉ được đọc (Admin, kiểm duyệt viên). Chỉ dùng khi đã đăng nhập. */
export function ForumMembersOnly({ children }: { children: ReactNode }) {
	const { account, accountLoaded } = useUserWorkspace();
	return accountLoaded && account && !canPostInForum(account.role) ? null : children;
}

export function ForumAskLink({ signedIn, className }: { signedIn: boolean; className: string }) {
	if (!signedIn) {
		return (
			<Link className={className} href="/login">
				Đăng nhập để hỏi
			</Link>
		);
	}
	return (
		<ForumMembersOnly>
			<Link className={className} href="/community/forum/new">
				Đặt câu hỏi
			</Link>
		</ForumMembersOnly>
	);
}
