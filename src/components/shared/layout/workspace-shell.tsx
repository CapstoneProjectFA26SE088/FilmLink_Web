"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { BrandLogo } from "../brand/brand-logo";
import { OfflineBanner } from "../feedback/offline-banner";
import { navigation, type Account, type Section } from "../model";
import { WorkspaceAccountMenu } from "./workspace-account-menu";
import { WorkspaceRail, WorkspaceTabs, type NavigationItem } from "./workspace-nav";
import { WorkspaceNotifications } from "./workspace-notifications";
import { WorkspaceSearch, type LabSearch } from "./workspace-search";
import styles from "./workspace-shell.module.css";

/** Khách chỉ thấy các mục dùng được ngay; đơn hàng, trợ lý AI và tài khoản cần đăng nhập. */
const GUEST_SECTIONS: Section[] = ["home", "services", "community"];
const guestNavigation = navigation.filter(({ id }) => GUEST_SECTIONS.includes(id));

const HOME_BY_MODE = {
	guest: "/",
	user: "/dashboard",
	expert: "/dashboard",
	"lab-owner": "/lab-owner",
	admin: "/admin",
} as const;

export function WorkspaceShell<T extends string = Section>({
	account,
	active,
	mode,
	homeHref = HOME_BY_MODE[mode],
	accountRoleLabel,
	accountInitials,
	navigationItems,
	onLogout,
	onNavigate,
	onSearchLabs,
	children,
}: {
	account: Account | null;
	active: T;
	mode: "guest" | "user" | "expert" | "lab-owner" | "admin";
	homeHref?: string;
	accountRoleLabel?: string;
	accountInitials?: string;
	navigationItems?: readonly NavigationItem[];
	onLogout?: () => void | Promise<void>;
	onNavigate: (section: T) => void;
	/** Có thì hiện ô tìm Film Lab; các trang quản lý không dùng ô này. */
	onSearchLabs?: (search: LabSearch) => void;
	children: ReactNode;
}) {
	const items: readonly NavigationItem[] = navigationItems ?? (mode === "guest" ? guestNavigation : navigation);
	const nav = { items, active, onNavigate: (section: string) => onNavigate(section as T) };

	return (
		<div className="user-app">
			<a href="#workspace-content" className="workspace-skip">Đi đến nội dung chính</a>
			<header className={styles.topbar}>
				<Link
					href={homeHref}
					className={styles.brand}
					aria-label="FPT-Film, về trang chủ"
					onClick={mode === "guest" ? () => onNavigate("home" as T) : undefined}
				>
					<BrandLogo />
				</Link>
				{onSearchLabs ? (
					<WorkspaceSearch onSearch={onSearchLabs} />
				) : (
					<span className={styles.location}>{items.find((item) => item.id === active)?.label}</span>
				)}
				<div className={styles.actions}>
					{account ? (
						<>
							<WorkspaceNotifications enabled={mode !== "guest"} accountRole={account.role} />
							<WorkspaceAccountMenu
								account={account}
								initials={accountInitials}
								role={accountRoleLabel}
								onOpenAccount={
									items.some((item) => item.id === "account") ? () => onNavigate("account" as T) : undefined
								}
								onLogout={onLogout}
							/>
						</>
					) : mode === "guest" ? (
						<>
							<Link className={styles.signup} href="/register">Đăng ký</Link>
							<Link className={styles.signin} href="/login">Đăng nhập</Link>
						</>
					) : null}
				</div>
			</header>

			<WorkspaceRail {...nav} />
			<main className="user-main">
				<OfflineBanner />
				<div id="workspace-content" tabIndex={-1} className="page-content">{children}</div>
			</main>
			<WorkspaceTabs {...nav} />
		</div>
	);
}
