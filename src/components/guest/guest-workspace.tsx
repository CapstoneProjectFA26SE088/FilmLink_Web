"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { WorkspaceShell } from "@/components/shared/layout/workspace-shell";
import type { Section } from "@/components/shared/model";

/** Khung cho trang có đường dẫn riêng mà khách vẫn xem được; các mục còn lại dẫn về trang chủ. */
export function GuestWorkspace({ active, children }: { active: Section; children: ReactNode }) {
	const router = useRouter();
	return (
		<WorkspaceShell
			account={null}
			active={active}
			mode="guest"
			onNavigate={(section) => router.push(section === "home" ? "/" : `/?section=${section}`)}
		>
			{children}
		</WorkspaceShell>
	);
}
