"use client";

import { Dialog } from "@base-ui/react/dialog";
import { ArrowRight, Menu, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { type ReactNode, useEffect, useState } from "react";
import { OfflineBanner } from "../feedback/offline-banner";
import { navigation, type Account, type Section } from "../model";
import { WorkspaceNotifications } from "./workspace-notifications";
import { WorkspaceSidebar } from "./workspace-sidebar";
import { useSidebarCollapsed } from "./use-sidebar-collapsed";

type NavigationItem = { id: string; label: string; icon: LucideIcon };

export function WorkspaceShell<T extends string = Section>({
	account,
	active,
	mode,
	orderCount,
	homeHref,
	accountRoleLabel,
	accountInitials,
	navigationItems,
	communityNote = true,
	onLogout,
	onNavigate,
	children,
}: {
	account: Account | null;
	active: T;
	mode: "guest" | "user" | "expert" | "lab-owner" | "admin";
	orderCount?: number;
	homeHref?: string;
	accountRoleLabel?: string;
	accountInitials?: string;
	navigationItems?: readonly NavigationItem[];
	communityNote?: boolean;
	onLogout?: () => void;
	onNavigate: (section: T) => void;
	children: ReactNode;
}) {
	const [communityNoteVisible, setCommunityNoteVisible] = useState(true);
	const [mobileMenu, setMobileMenu] = useState(false);
	const [collapsed, toggleCollapsed] = useSidebarCollapsed();
	const [logoutPending, setLogoutPending] = useState(false);
	const [logoutError, setLogoutError] = useState<string | null>(null);

	async function handleLogout() {
		if (!onLogout || logoutPending) return;
		setLogoutPending(true);
		setLogoutError(null);
		try {
			await onLogout();
		} catch {
			setLogoutError("Chưa thể đăng xuất. Vui lòng thử lại.");
		} finally {
			setLogoutPending(false);
		}
	}

	const sectionLabel = (navigationItems ?? navigation).find((item) => item.id === active)?.label;

	useEffect(() => {
		if (!mobileMenu) return;
		const desktop = window.matchMedia("(min-width: 761px)");
		function closeOnDesktop() {
			if (desktop.matches) setMobileMenu(false);
		}
		desktop.addEventListener("change", closeOnDesktop);
		return () => desktop.removeEventListener("change", closeOnDesktop);
	}, [mobileMenu]);

	function sidebar(onClose?: () => void, desktopToggle?: { collapsed: boolean; onToggle: () => void }) {
		return (
			<WorkspaceSidebar
				active={active}
				account={account}
				homeHref={homeHref ?? (mode === "user" || mode === "expert" ? "/dashboard" : mode === "lab-owner" ? "/lab-owner" : mode === "admin" ? "/admin" : "/")}
				orderCount={orderCount}
				showOrderCount={(mode === "user" || mode === "expert") && orderCount !== undefined}
				navigationItems={navigationItems}
				accountRoleLabel={accountRoleLabel}
				accountInitials={accountInitials}
				onLogout={mode !== "guest" ? handleLogout : undefined}
				logoutPending={logoutPending}
				logoutError={logoutError}
				marketplaceEnabled={mode === "user" || mode === "expert"}
				onClose={onClose}
				collapsed={desktopToggle?.collapsed}
				onToggleCollapsed={desktopToggle?.onToggle}
				onNavigate={(section) => onNavigate(section as T)}
				onDismissCommunityNote={() => setCommunityNoteVisible(false)}
				communityNoteVisible={communityNote && communityNoteVisible}
			/>
		);
	}

	return (
		<div className={collapsed ? "user-app user-app--collapsed" : "user-app"}>
			<a href="#workspace-content" className="workspace-skip">Đi đến nội dung chính</a>
			<aside className="user-sidebar">{sidebar(undefined, { collapsed, onToggle: toggleCollapsed })}</aside>

			<main className="user-main">
				<header className="user-topbar">
					<Dialog.Root open={mobileMenu} onOpenChange={setMobileMenu}>
						<Dialog.Trigger className="mobile-menu-trigger" aria-label="Mở điều hướng">
							<Menu aria-hidden="true" />
						</Dialog.Trigger>
						<Dialog.Portal>
							<Dialog.Backdrop className="mobile-menu-layer" />
							<Dialog.Popup className="mobile-menu-panel">
								<div className="mobile-menu-top">
									<Dialog.Title>Điều hướng</Dialog.Title>
									<Dialog.Close className="mobile-menu-close" aria-label="Đóng điều hướng">
										<X aria-hidden="true" />
									</Dialog.Close>
								</div>
								{sidebar(() => setMobileMenu(false))}
							</Dialog.Popup>
						</Dialog.Portal>
					</Dialog.Root>
					{mode === "guest" && (
						<Link href="/" className="topbar-brand" onClick={() => onNavigate("home" as T)}>
							Film<span>Link</span>
						</Link>
					)}
					{sectionLabel && <span className="workspace-location">{sectionLabel}</span>}
					<div className="topbar-actions">
						{account ? (
							<>
								<WorkspaceNotifications enabled={mode !== "guest"} accountRole={account.role} />
								<span className="topbar-signin">Xin chào, {account.fullName || account.email}</span>
							</>
						) : mode === "guest" ? (
							<>
								<Link className="topbar-signin" href="/login">
									Đăng nhập
								</Link>
								<Link className="topbar-signup" href="/register">
									<span className="topbar-signup__long">Tạo tài khoản</span>
									<span className="topbar-signup__short">Đăng ký</span>
									<ArrowRight aria-hidden="true" />
								</Link>
							</>
						) : null}
					</div>
				</header>
				<OfflineBanner />
				<div id="workspace-content" tabIndex={-1} className="page-content">{children}</div>
			</main>
		</div>
	);
}
