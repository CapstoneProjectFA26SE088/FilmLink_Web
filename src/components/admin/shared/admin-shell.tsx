"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Menu, Search } from "lucide-react";
import { cn } from "cn";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { BrandLogo } from "@/components/shared/brand/brand-logo";
import { OfflineBanner } from "@/components/shared/feedback/offline-banner";
import { WorkspaceAccountMenu } from "@/components/shared/layout/workspace-account-menu";
import { WorkspaceNotifications } from "@/components/shared/layout/workspace-notifications";
import type { Account } from "@/components/shared/model";
import { formatCount } from "./admin-ui";
import { ADMIN_NAVIGATION, type PendingKey } from "./navigation";
import styles from "../admin.module.css";

type Pending = Partial<Record<PendingKey, number>>;

function Navigation({ pending, onNavigate }: { pending: Pending; onNavigate?: () => void }) {
	const pathname = usePathname();
	return (
		<nav className={styles.nav} aria-label="Điều hướng quản trị">
			{ADMIN_NAVIGATION.map((group) => (
				<div className={styles.navGroup} key={group.title ?? "overview"}>
					{group.title ? <h2>{group.title}</h2> : null}
					{group.items.map(({ href, label, icon: Icon, pending: key }) => {
						const count = key ? pending[key] : undefined;
						return (
							<Link key={href} href={href} className={styles.navLink} aria-current={pathname === href ? "page" : undefined} onClick={onNavigate}>
								<Icon aria-hidden="true" />
								<span>{label}</span>
								{count ? <b aria-label={`${count} mục chờ xử lý`}>{count > 99 ? "99+" : formatCount(count)}</b> : null}
							</Link>
						);
					})}
				</div>
			))}
		</nav>
	);
}

export function AdminShell({ account, pending, onLogout, children }: {
	account: Account;
	pending: Pending;
	onLogout: () => Promise<void>;
	children: ReactNode;
}) {
	const router = useRouter();
	const [menuOpen, setMenuOpen] = useState(false);
	const [query, setQuery] = useState("");

	function findOrder(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const value = query.trim();
		if (value.length < 2) return;
		setQuery("");
		router.push(`/admin/orders?q=${encodeURIComponent(value)}`);
	}

	return (
		<div className={styles.app}>
			<a href="#workspace-content" className="workspace-skip">Đi đến nội dung chính</a>
			<aside className={styles.sidebar}>
				<Link href="/admin" className={styles.brand} aria-label="FPT-Film, về trang tổng quan"><BrandLogo /></Link>
				<Navigation pending={pending} />
			</aside>
			<div className={styles.main}>
				<header className={styles.topbar}>
					<button type="button" className={styles.menuButton} aria-label="Mở menu quản trị" onClick={() => setMenuOpen(true)}>
						<Menu aria-hidden="true" />
					</button>
					<form className={styles.jump} role="search" onSubmit={findOrder}>
						<Search aria-hidden="true" />
						<input
							type="search"
							value={query}
							maxLength={100}
							placeholder="Tìm đơn theo mã, tên hoặc email khách"
							aria-label="Tìm đơn dịch vụ theo mã, tên hoặc email khách"
							onChange={(event) => setQuery(event.target.value)}
						/>
					</form>
					<div className={styles.topActions}>
						<WorkspaceNotifications enabled accountRole={account.role} />
						<WorkspaceAccountMenu account={account} role="Quản trị viên" onLogout={onLogout} />
					</div>
				</header>
				<main id="workspace-content" tabIndex={-1} className={styles.content}>
					<OfflineBanner />
					{children}
				</main>
			</div>
			<Sheet open={menuOpen} onOpenChange={setMenuOpen}>
				<SheetContent side="left" className={cn(styles.drawer, "gap-0 data-[side=left]:w-[17.5rem]")}>
					<SheetTitle className="sr-only">Menu quản trị</SheetTitle>
					<div className={styles.brand}><BrandLogo /></div>
					<Navigation pending={pending} onNavigate={() => setMenuOpen(false)} />
				</SheetContent>
			</Sheet>
		</div>
	);
}
