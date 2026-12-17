"use client";

import { LogOut, UserRound } from "lucide-react";
import { useState } from "react";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { AccountPhoto } from "../account-photo";
import { roleLabel, type Account } from "../model";
import styles from "./workspace-shell.module.css";

function initialsOf(account: Account) {
	const words = (account.fullName || account.email || "").trim().split(/\s+/).filter(Boolean);
	return words.slice(-2).map((word) => word[0]).join("").toLocaleUpperCase("vi-VN");
}

/** Ảnh đại diện ở góc phải thanh trên cùng; bấm vào để xem tài khoản và đăng xuất. */
export function WorkspaceAccountMenu({
	account,
	initials,
	role,
	onOpenAccount,
	onLogout,
}: {
	account: Account;
	initials?: string;
	role?: string;
	onOpenAccount?: () => void;
	onLogout?: () => void | Promise<void>;
}) {
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function logout() {
		if (!onLogout || pending) return;
		setPending(true);
		setError(null);
		try {
			await onLogout();
		} catch {
			setError("Chưa thể đăng xuất. Vui lòng thử lại.");
		} finally {
			setPending(false);
		}
	}

	const name = account.fullName || account.email || "Tài khoản";

	return (
		<DropdownMenu>
			<DropdownMenuTrigger className={styles.avatarButton} aria-label={`Tài khoản của ${name}`}>
				<span className="user-avatar">
					<span>{initials || initialsOf(account) || <UserRound aria-hidden="true" />}</span>
					<AccountPhoto url={account.avatarUrl} />
				</span>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" sideOffset={10} className="min-w-60">
				<DropdownMenuGroup>
					<DropdownMenuLabel>
						<span className="block text-sm font-semibold text-foreground">{name}</span>
						<span className="block text-xs font-normal text-muted-foreground">
							{role || roleLabel(account.role)}
						</span>
					</DropdownMenuLabel>
				</DropdownMenuGroup>
				<DropdownMenuSeparator />
				{onOpenAccount && (
					<DropdownMenuItem className="min-h-10" onClick={onOpenAccount}>
						<UserRound aria-hidden="true" /> Tài khoản
					</DropdownMenuItem>
				)}
				{onLogout && (
					<DropdownMenuItem
						variant="destructive"
						className="min-h-10"
						closeOnClick={false}
						disabled={pending}
						onClick={() => void logout()}
					>
						<LogOut aria-hidden="true" /> {pending ? "Đang đăng xuất…" : "Đăng xuất"}
					</DropdownMenuItem>
				)}
				{error && (
					<InlineMessage tone="error" className="m-2">
						{error}
					</InlineMessage>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
