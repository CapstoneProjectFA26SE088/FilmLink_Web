"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import type { Account } from "@/components/shared/model";
import { clearAppQueryCache } from "@/lib/query-provider";
import { AdminShell } from "./shared/admin-shell";
import { useAdminCount } from "./shared/use-admin-query";
import styles from "./admin.module.css";

export function AdminWorkspace({ children }: { children: ReactNode }) {
	const router = useRouter();
	const [account, setAccount] = useState<Account | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		const controller = new AbortController();
		fetch("/api/auth/me", { cache: "no-store", signal: controller.signal })
			.then(async (response) => {
				if (response.status === 401) {
					clearAppQueryCache();
					router.replace("/login");
					return null;
				}
				if (!response.ok) throw new Error("Không thể xác thực tài khoản quản trị.");
				return (await response.json()) as Account;
			})
			.then((current) => {
				if (!current) return;
				if (current.mustChangePassword) {
					router.replace("/change-password");
					return;
				}
				if (current.role !== "ADMIN") {
					router.replace(current.role === "FILM_LAB_OWNER" ? "/lab-owner" : "/dashboard");
					return;
				}
				setAccount(current);
			})
			.catch((cause) => {
				if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Không thể xác thực tài khoản.");
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [router]);

	async function logout() {
		const response = await fetch("/api/auth/logout", { method: "POST", cache: "no-store" });
		if (!response.ok) throw new Error("Chưa thể đăng xuất. Vui lòng thử lại.");
		clearAppQueryCache();
		router.replace("/login");
		router.refresh();
	}

	if (loading) return <main className={styles.gate} role="status">Đang xác thực quyền quản trị…</main>;
	if (error) return <main className={styles.gate}><InlineMessage tone="error">{error}</InlineMessage></main>;
	if (!account) return null;

	return <Workspace account={account} onLogout={logout}>{children}</Workspace>;
}

function Workspace({ account, onLogout, children }: { account: Account; onLogout: () => Promise<void>; children: ReactNode }) {
	const pending = {
		labs: useAdminCount("admin/lab-applications?status=PENDING_REVIEW"),
		experts: useAdminCount("admin/expert-applications?status=PENDING_REVIEW"),
		reports: useAdminCount("moderation/reports/queue"),
	};
	return <AdminShell account={account} pending={pending} onLogout={onLogout}>{children}</AdminShell>;
}
