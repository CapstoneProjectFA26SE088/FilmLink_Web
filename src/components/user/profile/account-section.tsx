"use client";

import { useState, type ReactNode } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { AccountPhoto } from "@/components/shared/account-photo";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { roleLabel, type Account } from "@/components/shared/model";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { accountApi, accountQueryKeys, initialsOf, maskBankNumber } from "@/lib/account-api";
import { consignmentApi, consignmentQueryKeys } from "@/lib/consignment-api";
import { isExpertRole } from "@/lib/expert-access";
import { formatDateOnly } from "@/lib/format";
import { errorMessage, isPhotographerRole } from "@/lib/photographer-api";
import { ChangePasswordForm } from "./change-password-form";
import { FeedPostList } from "@/components/shared/community/feed-post-list";
import { MyReports } from "./my-reports";
import { MyReviews } from "./my-reviews";
import { hasNotificationSettings, NotificationSettings } from "./notification-settings";
import { ProfileDetails } from "./profile-details";
import styles from "./account-section.module.css";

type AccountChange = (change: Partial<Account>) => void;

const ACTIVITY = [
	{ path: "orders", label: "đơn hàng", href: "/orders" },
	{ path: "me/archive", label: "cuộn đã lưu", href: "/archive" },
	{ path: "me/feed/posts", label: "bài đăng", href: "/community" },
];
/** API ký gửi chỉ mở cho vai trò nhiếp ảnh gia. */
const CONSIGNMENTS = { path: "consignments/items", label: "món ký gửi", href: "/marketplace/my-hub" };

export function AccountSection({ account, loaded, onAccountChange }: {
	account: Account | null;
	loaded: boolean;
	onAccountChange: AccountChange;
}) {
	if (!account) {
		return (
			<section className={styles.account}>
				{loaded ? (
					<StatePanel
						variant="error"
						title="Chưa tải được tài khoản"
						description="Kiểm tra kết nối mạng rồi thử lại."
						onRetry={() => window.location.reload()}
					/>
				) : (
					<StatePanel variant="loading" rows={4} label="Đang tải tài khoản…" />
				)}
			</section>
		);
	}

	const seller = account.role === "PHOTOGRAPHER";
	return (
		<section className={styles.account}>
			<Identity account={account} onAccountChange={onAccountChange} />
			<Activity seller={seller} />

			<div className={styles.settings}>
				<Setting title="Thông tin cá nhân" description="Tên hiện ở cộng đồng và trên đơn gửi lab.">
					<ProfileDetails account={account} onSaved={onAccountChange} />
				</Setting>
				<Setting title="Mật khẩu" description="Sau khi đổi, mọi thiết bị đều phải đăng nhập lại.">
					<Password />
				</Setting>
				{hasNotificationSettings(account) && (
					<Setting title="Thông báo" description="Chọn nơi nhận tin về đơn hàng và cuộn phim.">
						<NotificationSettings account={account} onSaved={onAccountChange} />
					</Setting>
				)}
				{isPhotographerRole(account.role) && (
					<Setting title="Đánh giá của tôi" description="Đánh giá bạn đã viết cho các Film Lab; sửa được trong 7 ngày.">
						<MyReviews />
					</Setting>
				)}
				<Setting title="Bài đăng của tôi" description="Ảnh bạn đã chia sẻ trên Cộng đồng, kể cả bài đang bị ẩn.">
					<FeedPostList source={{ kind: "mine" }} signedIn emptyText="Bạn chưa đăng bài nào." />
				</Setting>
				<Setting title="Báo cáo của tôi" description="Nội dung bạn đã báo cáo và kết quả xử lý.">
					<MyReports />
				</Setting>
				{seller && (
					<Setting title="Nhận tiền ký gửi" description="FPT-Film chuyển tiền bán đồ ký gửi vào tài khoản này.">
						<Payout />
					</Setting>
				)}
				{!isExpertRole(account.role) && (
					<Setting title="Vai trò chuyên gia" description="Viết bài chia sẻ kiến thức cho cộng đồng.">
						<Expert />
					</Setting>
				)}
			</div>
		</section>
	);
}

function Setting({ title, description, children }: { title: string; description: string; children: ReactNode }) {
	return (
		<section className={styles.setting}>
			<header>
				<h2>{title}</h2>
				<p>{description}</p>
			</header>
			<div className={styles.settingBody}>{children}</div>
		</section>
	);
}

function Identity({ account, onAccountChange }: { account: Account; onAccountChange: AccountChange }) {
	const [confirming, setConfirming] = useState(false);
	const [removing, setRemoving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const joined = account.createdAt ? new Date(account.createdAt) : null;

	async function removePhoto() {
		setRemoving(true);
		setError(null);
		try {
			await accountApi.removeAvatar();
			onAccountChange({ avatarUrl: null, hasAvatar: false });
			setConfirming(false);
		} catch (cause) {
			setError(errorMessage(cause));
		} finally {
			setRemoving(false);
		}
	}

	return (
		<header className={styles.identity}>
			<div className={styles.portrait}>
				<span className={styles.photo}>
					{initialsOf(account.fullName)}
					<AccountPhoto url={account.avatarUrl} />
				</span>
			</div>
			<div className={styles.who}>
				<h1>{account.fullName || account.email}</h1>
				<p>
					{roleLabel(account.role)}
					{joined && !Number.isNaN(joined.getTime()) && `, tham gia từ tháng ${joined.getMonth() + 1}/${joined.getFullYear()}`}
				</p>
				<div className={styles.photoActions}>
					<Button variant="outline" nativeButton={false} render={<Link href="/avatar?from=profile" />}>
						{account.hasAvatar ? "Đổi ảnh đại diện" : "Chọn ảnh đại diện"}
					</Button>
					{account.hasAvatar && (
						<Button type="button" variant="ghost" onClick={() => setConfirming(true)}>Gỡ ảnh</Button>
					)}
				</div>
			</div>

			<AlertDialog
				open={confirming}
				onOpenChange={(open) => {
					if (removing) return;
					setConfirming(open);
					setError(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Gỡ ảnh đại diện?</AlertDialogTitle>
						<AlertDialogDescription>
							Ảnh sẽ bị xóa khỏi FPT-Film. Chữ viết tắt tên bạn sẽ hiện thay cho đến khi bạn chọn ảnh mới.
						</AlertDialogDescription>
					</AlertDialogHeader>
					{error && <InlineMessage tone="error">{error}</InlineMessage>}
					<AlertDialogFooter>
						<AlertDialogCancel disabled={removing}>Giữ ảnh</AlertDialogCancel>
						<AlertDialogAction variant="destructive" disabled={removing} onClick={() => void removePhoto()}>
							{removing ? "Đang gỡ…" : "Gỡ ảnh"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</header>
	);
}

/** Dải phim: mỗi ô là một phần hoạt động thật, bấm để mở. API nào lỗi thì ô đó không có số. */
function Activity({ seller }: { seller: boolean }) {
	const items = seller ? [...ACTIVITY, CONSIGNMENTS] : ACTIVITY;
	const counts = useQueries({
		queries: items.map(({ path }) => ({
			queryKey: accountQueryKeys.count(path),
			queryFn: () => accountApi.count(path),
			retry: false,
		})),
	});
	return (
		<nav className={styles.film} aria-label="Hoạt động của bạn">
			{items.map(({ path, label, href }, index) => {
				const { data, isPending } = counts[index];
				return (
					<Link key={path} href={href} aria-busy={isPending}>
						<strong>{data ?? (isPending ? "\u00a0" : "–")}</strong>
						<span>{label}</span>
					</Link>
				);
			})}
		</nav>
	);
}

function Password() {
	const [open, setOpen] = useState(false);
	if (open) return <ChangePasswordForm onCancel={() => setOpen(false)} />;
	return (
		<div>
			<Button type="button" variant="outline" onClick={() => setOpen(true)}>Đổi mật khẩu</Button>
		</div>
	);
}

function Payout() {
	const payout = useQuery({
		queryKey: consignmentQueryKeys.payoutAccount,
		queryFn: () => consignmentApi.getPayoutAccount(),
	});
	if (payout.isPending) return <Skeleton className="h-10 w-64" />;
	if (payout.isError) return <LoadError what="tài khoản nhận tiền" onRetry={() => void payout.refetch()} />;
	return (
		<>
			{payout.data ? (
				<dl className={styles.facts}>
					<div>
						<dt>Ngân hàng</dt>
						<dd>{payout.data.bankName}</dd>
					</div>
					<div>
						<dt>Số tài khoản</dt>
						<dd>{maskBankNumber(payout.data.bankAccountNumber)}</dd>
					</div>
					<div>
						<dt>Chủ tài khoản</dt>
						<dd>{payout.data.accountHolderName}</dd>
					</div>
				</dl>
			) : (
				<p>Bạn chưa thêm tài khoản ngân hàng.</p>
			)}
			<div>
				<Button variant="outline" nativeButton={false} render={<Link href="/marketplace/my-hub/balance" />}>
					{payout.data ? "Đổi tài khoản ngân hàng" : "Thêm tài khoản ngân hàng"}
				</Button>
			</div>
		</>
	);
}

function Expert() {
	const application = useQuery({
		queryKey: accountQueryKeys.expertApplication,
		queryFn: () => accountApi.expertApplication(),
		retry: false,
	});
	if (application.isPending) return <Skeleton className="h-10 w-64" />;
	if (application.isError) return <LoadError what="trạng thái hồ sơ" onRetry={() => void application.refetch()} />;

	const current = application.data;
	if (current?.status === "PENDING_REVIEW") {
		return <p>Hồ sơ gửi ngày {formatDateOnly(current.createdAt)} đang chờ quản trị viên duyệt.</p>;
	}
	if (current?.status === "APPROVED") return <p>Hồ sơ của bạn đã được duyệt.</p>;
	return (
		<>
			<p>
				{current
					? `Hồ sơ chưa được duyệt${current.rejectionReason ? `: ${current.rejectionReason}` : "."}`
					: "Gửi kinh nghiệm và portfolio để quản trị viên xem xét."}
			</p>
			<div>
				<Button variant="outline" nativeButton={false} render={<Link href="/expert-application" />}>
					{current ? "Gửi lại hồ sơ" : "Đăng ký làm chuyên gia"}
				</Button>
			</div>
		</>
	);
}

function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
	return (
		<>
			<p>Chưa tải được {what}.</p>
			<div>
				<Button type="button" variant="outline" onClick={onRetry}>Tải lại</Button>
			</div>
		</>
	);
}
