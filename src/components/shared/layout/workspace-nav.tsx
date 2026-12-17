"use client";

import { Dialog } from "@base-ui/react/dialog";
import { Ellipsis, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
import styles from "./workspace-shell.module.css";

export type NavigationItem = { id: string; label: string; icon: LucideIcon };

type NavProps = {
	items: readonly NavigationItem[];
	active: string;
	onNavigate: (section: string) => void;
};

function NavButton({
	item: { id, label, icon: Icon },
	active,
	onNavigate,
	className,
}: Omit<NavProps, "items"> & { item: NavigationItem; className: string }) {
	return (
		<button
			type="button"
			className={className}
			aria-current={active === id ? "page" : undefined}
			onClick={() => onNavigate(id)}
		>
			<Icon aria-hidden="true" />
			<span>{label}</span>
		</button>
	);
}

/** Cột menu hẹp bên trái (desktop): biểu tượng nằm trên chữ. */
export function WorkspaceRail({ items, ...rest }: NavProps) {
	return (
		<nav className={styles.rail} aria-label="Điều hướng chính">
			{items.map((item) => (
				<NavButton key={item.id} item={item} className={styles.railItem} {...rest} />
			))}
		</nav>
	);
}

const MAX_TABS = 5;

/** Thanh menu dưới đáy (điện thoại). Nhiều hơn năm mục thì phần còn lại nằm trong "Thêm". */
export function WorkspaceTabs({ items, active, onNavigate }: NavProps) {
	const [open, setOpen] = useState(false);
	const overflow = items.length > MAX_TABS;
	const tabs = overflow ? items.slice(0, MAX_TABS - 1) : items;
	const rest = overflow ? items.slice(MAX_TABS - 1) : [];

	useEffect(() => {
		if (!open) return;
		const desktop = window.matchMedia("(min-width: 761px)");
		function closeOnDesktop() {
			if (desktop.matches) setOpen(false);
		}
		desktop.addEventListener("change", closeOnDesktop);
		return () => desktop.removeEventListener("change", closeOnDesktop);
	}, [open]);

	return (
		<nav className={styles.tabs} aria-label="Điều hướng chính">
			{tabs.map((item) => (
				<NavButton key={item.id} item={item} className={styles.tab} active={active} onNavigate={onNavigate} />
			))}
			{overflow && (
				<Dialog.Root open={open} onOpenChange={setOpen}>
					<Dialog.Trigger className={styles.tab} data-current={rest.some((item) => item.id === active) || undefined}>
						<Ellipsis aria-hidden="true" />
						<span>Thêm</span>
					</Dialog.Trigger>
					<Dialog.Portal>
						<Dialog.Backdrop className={styles.sheetBackdrop} />
						<Dialog.Popup className={styles.sheet}>
							<div className={styles.sheetHead}>
								<Dialog.Title>Mục khác</Dialog.Title>
								<Dialog.Close aria-label="Đóng">
									<X aria-hidden="true" />
								</Dialog.Close>
							</div>
							{rest.map((item) => (
								<NavButton
									key={item.id}
									item={item}
									className={styles.sheetItem}
									active={active}
									onNavigate={(section) => {
										setOpen(false);
										onNavigate(section);
									}}
								/>
							))}
						</Dialog.Popup>
					</Dialog.Portal>
				</Dialog.Root>
			)}
		</nav>
	);
}
