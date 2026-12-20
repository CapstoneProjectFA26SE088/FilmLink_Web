"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CircleCheck, Clock3, Plus, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { useUserWorkspace } from "@/components/user/user-workspace";
import { accountQueryKeys } from "@/lib/account-api";
import {
	EXPERIENCE_MAX,
	EXPERIENCE_MIN,
	PORTFOLIO_MAX_LINKS,
	expertApi,
	expertErrorMessage,
	expertQueryKeys,
	validatePortfolioUrls,
} from "@/lib/expert-api";
import { formatDate } from "@/lib/format";
import styles from "../expert-workspace.module.css";

/** UC09: apply to become an Expert; shows the latest application and its decision. */
export function ExpertApplication() {
	const { account } = useUserWorkspace();
	const queryClient = useQueryClient();
	const [resubmitting, setResubmitting] = useState(false);

	const application = useQuery({
		queryKey: expertQueryKeys.myApplication,
		queryFn: () => expertApi.myApplication(),
		retry: false,
	});

	const current = application.data;
	const showForm = !current || (current.status === "REJECTED" && resubmitting);

	return (
		<main className={styles.page}>
			<header className={styles.heading}>
				<div>
					<p className={styles.eyebrow}>Nâng cấp vai trò</p>
					<h1>Đăng ký trở thành Expert</h1>
					<p>Gửi kinh nghiệm và portfolio để Admin xem xét. Tài khoản Expert vẫn giữ mọi chức năng Photographer.</p>
				</div>
			</header>

			{application.isError ? (
				<StatePanel variant="error" title="Không tải được hồ sơ" description={expertErrorMessage(application.error)} onRetry={() => void application.refetch()} />
			) : application.isPending ? (
				<StatePanel variant="loading" rows={3} />
			) : showForm ? (
				<ApplicationForm
					name={account?.fullName ?? ""}
					email={account?.email ?? ""}
					initial={current ?? null}
					onSubmitted={() => {
						setResubmitting(false);
						void queryClient.invalidateQueries({ queryKey: expertQueryKeys.myApplication });
						void queryClient.invalidateQueries({ queryKey: accountQueryKeys.expertApplication });
					}}
				/>
			) : current ? (
				<section className={styles.panel}>
					<div className={styles.panelBody}>
						{current.status === "PENDING_REVIEW" ? <Clock3 aria-hidden="true" /> : <CircleCheck aria-hidden="true" />}
						<h2 className="m-0">
							{current.status === "PENDING_REVIEW" ? "Hồ sơ đang chờ duyệt" : current.status === "APPROVED" ? "Hồ sơ đã được duyệt" : "Hồ sơ chưa được duyệt"}
						</h2>
						<p className="m-0 text-sm text-muted-foreground">
							Gửi ngày {formatDate(current.createdAt)}
							{current.reviewedAt ? ` · xử lý ngày ${formatDate(current.reviewedAt)}` : ""}
						</p>
						{current.status === "APPROVED" ? (
							<p className="m-0 text-sm">Bạn cần đăng nhập lại để quyền Expert có hiệu lực.</p>
						) : null}
						{current.status === "REJECTED" ? (
							<>
								{current.rejectionReason ? <InlineMessage tone="warning">Lý do: {current.rejectionReason}</InlineMessage> : null}
								<div><Button onClick={() => setResubmitting(true)}>Gửi lại hồ sơ</Button></div>
							</>
						) : (
							<Link className={buttonVariants()} href={current.status === "APPROVED" ? "/expert" : "/dashboard"}>
								{current.status === "APPROVED" ? "Mở không gian chuyên gia" : "Về trang Photographer"} <ArrowRight aria-hidden="true" />
							</Link>
						)}
					</div>
				</section>
			) : null}
		</main>
	);
}

function ApplicationForm({
	name,
	email,
	initial,
	onSubmitted,
}: {
	name: string;
	email: string;
	initial: { experienceSummary?: string | null; portfolioUrls: string[] } | null;
	onSubmitted: () => void;
}) {
	const [experience, setExperience] = useState(initial?.experienceSummary ?? "");
	const [links, setLinks] = useState<string[]>(initial?.portfolioUrls.length ? initial.portfolioUrls : [""]);
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (pending) return;
		const text = experience.trim();
		const urls = links.map((link) => link.trim()).filter(Boolean);
		if (text.length < EXPERIENCE_MIN || text.length > EXPERIENCE_MAX) {
			setError(`Phần kinh nghiệm cần ${EXPERIENCE_MIN}–${EXPERIENCE_MAX} ký tự.`);
			return;
		}
		const invalid = validatePortfolioUrls(urls);
		if (invalid) {
			setError(invalid);
			return;
		}
		setPending(true);
		setError(null);
		try {
			await expertApi.submitApplication({ portfolioUrls: urls, experienceSummary: text });
			onSubmitted();
		} catch (cause) {
			setError(expertErrorMessage(cause));
		} finally {
			setPending(false);
		}
	}

	return (
		<section className={styles.panel}>
			<div className={styles.panelHead}>
				<div>
					<h2>Thông tin hồ sơ</h2>
					<p>Tên và email lấy từ tài khoản đang đăng nhập.</p>
				</div>
			</div>
			<form className={styles.form} onSubmit={(event) => void submit(event)}>
				<label className={styles.field}>Họ và tên<input className={styles.input} value={name} readOnly /></label>
				<label className={styles.field}>Email<input className={styles.input} value={email} readOnly /></label>
				<label className={styles.field}>
					Kinh nghiệm / chuyên môn ({EXPERIENCE_MIN}–{EXPERIENCE_MAX} ký tự)
					<textarea
						className={styles.textarea}
						maxLength={EXPERIENCE_MAX}
						value={experience}
						onChange={(event) => setExperience(event.target.value)}
						placeholder="Mô tả kinh nghiệm chụp, tráng, scan, máy ảnh hoặc chuyên môn bạn muốn chia sẻ…"
						disabled={pending}
					/>
					<small>{experience.trim().length}/{EXPERIENCE_MAX} ký tự</small>
				</label>
				<fieldset className={styles.field} disabled={pending}>
					<legend>Portfolio / minh chứng (1–{PORTFOLIO_MAX_LINKS} liên kết)</legend>
					{links.map((link, index) => (
						<div key={index} className="flex items-center gap-2">
							<input
								className={styles.input}
								type="url"
								value={link}
								onChange={(event) => setLinks((current) => current.map((item, i) => (i === index ? event.target.value : item)))}
								placeholder="https://…"
								aria-label={`Liên kết ${index + 1}`}
							/>
							{links.length > 1 ? (
								<Button type="button" size="icon-xs" variant="ghost" aria-label={`Bỏ liên kết ${index + 1}`} onClick={() => setLinks((current) => current.filter((_, i) => i !== index))}>
									<X />
								</Button>
							) : null}
						</div>
					))}
					{links.length < PORTFOLIO_MAX_LINKS ? (
						<div>
							<Button type="button" size="sm" variant="outline" onClick={() => setLinks((current) => [...current, ""])}>
								<Plus data-icon="inline-start" /> Thêm liên kết
							</Button>
						</div>
					) : null}
				</fieldset>
				{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
				<div className={styles.formActions}>
					<Button type="submit" disabled={pending}>{pending ? "Đang gửi…" : "Gửi hồ sơ"}</Button>
				</div>
			</form>
		</section>
	);
}
