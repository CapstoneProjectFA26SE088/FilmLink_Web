import type { ReactNode } from "react";
import { GuestWorkspace } from "@/components/guest/guest-workspace";
import { UserWorkspace } from "@/components/user/user-workspace";
import { hasSession } from "@/lib/server/auth-bff";

/** Diễn đàn xem được khi chưa đăng nhập, nên nằm ngoài nhóm (user) vốn bắt buộc đăng nhập. */
export default async function ForumLayout({ children }: { children: ReactNode }) {
	return (await hasSession()) ? <UserWorkspace>{children}</UserWorkspace> : <GuestWorkspace active="community">{children}</GuestWorkspace>;
}
