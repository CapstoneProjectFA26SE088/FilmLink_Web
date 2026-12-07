"use client";

import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { StatusBadge } from "@/components/shared/status/status-badge";
import {
	fetchMyDefaultProfile,
	fetchScanPrintProfileRanges,
	LabOwnerApiError,
	updateMyDefaultProfile,
} from "@/lib/lab-owner-api";
import {
	DEFAULT_SCAN_PRINT_RANGES,
	NEUTRAL_SCAN_PRINT_PROFILE,
	PAPER_SURFACE_LABELS,
	PRINT_INT_FIELDS,
	PROFILE_FIELD_LABELS,
	SCAN_INT_FIELDS,
	validateLabDefaultProfile,
	type PaperSurface,
	type ScanPrintProfile,
	type ScanPrintProfileRanges,
} from "@/lib/scan-print-profile";
import styles from "../lab-owner-pages.module.css";

type ProfileFormStrings = {
	scan: Record<"temperature" | "tint" | "saturation" | "contrast" | "density", string>;
	print: Record<"brightness" | "cyan" | "magenta" | "yellow", string>;
	paperSurface: PaperSurface;
};

function toFormStrings(profile: ScanPrintProfile): ProfileFormStrings {
	return {
		scan: {
			temperature: String(profile.scan.temperature),
			tint: String(profile.scan.tint),
			saturation: String(profile.scan.saturation),
			contrast: String(profile.scan.contrast),
			density: String(profile.scan.density),
		},
		print: {
			brightness: String(profile.print.brightness),
			cyan: String(profile.print.cyan),
			magenta: String(profile.print.magenta),
			yellow: String(profile.print.yellow),
		},
		paperSurface: profile.print.paperSurface ?? "LUSTRE",
	};
}

function toParsedProfile(form: ProfileFormStrings): ScanPrintProfile {
	return {
		scan: {
			temperature: form.scan.temperature.trim() === "" ? Number.NaN : Number(form.scan.temperature),
			tint: form.scan.tint.trim() === "" ? Number.NaN : Number(form.scan.tint),
			saturation: form.scan.saturation.trim() === "" ? Number.NaN : Number(form.scan.saturation),
			contrast: form.scan.contrast.trim() === "" ? Number.NaN : Number(form.scan.contrast),
			density: form.scan.density.trim() === "" ? Number.NaN : Number(form.scan.density),
		},
		print: {
			brightness: form.print.brightness.trim() === "" ? Number.NaN : Number(form.print.brightness),
			cyan: form.print.cyan.trim() === "" ? Number.NaN : Number(form.print.cyan),
			magenta: form.print.magenta.trim() === "" ? Number.NaN : Number(form.print.magenta),
			yellow: form.print.yellow.trim() === "" ? Number.NaN : Number(form.print.yellow),
			paperSurface: form.paperSurface,
		},
	};
}

function DefaultProfileEditor({
	initialProfile,
	hasConfigured,
	ranges,
	dataVersion,
}: {
	initialProfile: ScanPrintProfile;
	hasConfigured: boolean;
	ranges: ScanPrintProfileRanges;
	dataVersion: string;
}) {
	const queryClient = useQueryClient();
	const [form, setForm] = useState<ProfileFormStrings>(() => toFormStrings(initialProfile));
	const [isDirty, setIsDirty] = useState(false);
	const [syncedVersion, setSyncedVersion] = useState(dataVersion);
	const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
	const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);

	if (dataVersion !== syncedVersion) {
		setSyncedVersion(dataVersion);
		if (!isDirty) {
			setForm(toFormStrings(initialProfile));
		}
	}

	const saveMutation = useMutation({
		mutationFn: (profile: ScanPrintProfile) => updateMyDefaultProfile(profile),
		onSuccess: async (saved) => {
			setIsDirty(false);
			queryClient.setQueryData(["lab-owner", "default-profile"], saved);
			await queryClient.invalidateQueries({ queryKey: ["lab-owner", "default-profile"] });
			setFieldErrors({});
			setFeedback({ tone: "success", text: "Đã lưu profile scan & in mặc định của Film Lab." });
		},
		onError: (cause) => {
			if (cause instanceof LabOwnerApiError && Array.isArray(cause.details?.errors)) {
				const mapped: Record<string, string> = {};
				for (const entry of cause.details.errors as Array<{ field?: string; message?: string }>) {
					if (entry.field && entry.message) mapped[entry.field] = entry.message;
				}
				setFieldErrors(mapped);
			}
			setFeedback({
				tone: "error",
				text: cause instanceof Error ? cause.message : "Không thể lưu profile mặc định.",
			});
		},
	});

	function handleSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setFeedback(null);
		const parsed = toParsedProfile(form);
		const violations = validateLabDefaultProfile(parsed, ranges);
		if (Object.keys(violations).length > 0) {
			setFieldErrors(violations);
			setFeedback({
				tone: "error",
				text: "Vui lòng nhập giá trị nằm trong khoảng quy định (hệ thống không tự động kẹp giá trị lab nhập).",
			});
			return;
		}
		setFieldErrors({});
		saveMutation.mutate(parsed);
	}

	const densitySpec = ranges.scan.density ?? DEFAULT_SCAN_PRINT_RANGES.scan.density;

	return (
		<form className={styles.detailBody} onSubmit={handleSubmit}>
			<div className="flex flex-wrap items-center justify-between gap-2">
				<StatusBadge
					label={hasConfigured ? "Đã thiết lập profile riêng" : "Chưa thiết lập (đang dùng Neutral)"}
					tone={hasConfigured ? "success" : "neutral"}
				/>
				<Button
					type="button"
					size="sm"
					variant="outline"
					disabled={saveMutation.isPending}
					onClick={() => {
						setIsDirty(true);
						setForm(toFormStrings(NEUTRAL_SCAN_PRINT_PROFILE));
						setFieldErrors({});
						setFeedback(null);
					}}
				>
					Đặt về trung tính (0 / LUSTRE)
				</Button>
			</div>

			{feedback ? <InlineMessage tone={feedback.tone}>{feedback.text}</InlineMessage> : null}

			<div>
				<h3 className="mb-2 text-sm font-semibold">Thông số Scan</h3>
				<div className={styles.fieldGrid}>
					{SCAN_INT_FIELDS.map((field) => {
						const spec = ranges.scan[field] ?? DEFAULT_SCAN_PRINT_RANGES.scan[field];
						const err = fieldErrors[`scan.${field}`];
						return (
							<label className={styles.fieldLabel} key={field}>
								{PROFILE_FIELD_LABELS[field]} ({spec.min}..{spec.max})
								<input
									className={styles.field}
									type="number"
									step={spec.step}
									value={form.scan[field]}
									onChange={(event) => {
										setIsDirty(true);
										setForm((cur) => ({ ...cur, scan: { ...cur.scan, [field]: event.target.value } }));
									}}
								/>
								{err ? <small className="text-destructive">{err}</small> : null}
							</label>
						);
					})}
					<label className={styles.fieldLabel}>
						{PROFILE_FIELD_LABELS.density} ({densitySpec.min}..{densitySpec.max}, bước {densitySpec.step})
						<input
							className={styles.field}
							type="number"
							step={densitySpec.step}
							value={form.scan.density}
							onChange={(event) => {
								setIsDirty(true);
								setForm((cur) => ({ ...cur, scan: { ...cur.scan, density: event.target.value } }));
							}}
						/>
						{fieldErrors["scan.density"] ? <small className="text-destructive">{fieldErrors["scan.density"]}</small> : null}
					</label>
				</div>
			</div>

			<div>
				<h3 className="mb-2 text-sm font-semibold">Thông số In ảnh</h3>
				<div className={styles.fieldGrid}>
					{PRINT_INT_FIELDS.map((field) => {
						const spec = ranges.print[field] ?? DEFAULT_SCAN_PRINT_RANGES.print[field];
						const err = fieldErrors[`print.${field}`];
						return (
							<label className={styles.fieldLabel} key={field}>
								{PROFILE_FIELD_LABELS[field]} ({spec.min}..{spec.max})
								<input
									className={styles.field}
									type="number"
									step={spec.step}
									value={form.print[field]}
									onChange={(event) => {
										setIsDirty(true);
										setForm((cur) => ({ ...cur, print: { ...cur.print, [field]: event.target.value } }));
									}}
								/>
								{err ? <small className="text-destructive">{err}</small> : null}
							</label>
						);
					})}
					<label className={styles.fieldLabel}>
						{PROFILE_FIELD_LABELS.paperSurface}
						<select
							className={styles.field}
							value={form.paperSurface}
							onChange={(event) => {
								setIsDirty(true);
								setForm((cur) => ({ ...cur, paperSurface: event.target.value as PaperSurface }));
							}}
						>
							{ranges.paperSurfaces.map((surface) => (
								<option key={surface} value={surface}>
									{PAPER_SURFACE_LABELS[surface] ?? surface}
								</option>
							))}
						</select>
						{fieldErrors["print.paperSurface"] ? <small className="text-destructive">{fieldErrors["print.paperSurface"]}</small> : null}
					</label>
				</div>
			</div>

			<div className={styles.dialogActions}>
				<Button type="submit" disabled={saveMutation.isPending}>
					{saveMutation.isPending ? "Đang lưu…" : "Lưu profile mặc định"}
				</Button>
			</div>
		</form>
	);
}

export function DefaultProfilePanel({ enabled }: { enabled: boolean }) {
	const rangesQuery = useQuery({
		queryKey: ["ai", "scan-print-profile-ranges"],
		queryFn: fetchScanPrintProfileRanges,
		enabled,
	});
	const profileQuery = useQuery({
		queryKey: ["lab-owner", "default-profile"],
		queryFn: fetchMyDefaultProfile,
		enabled,
	});

	if (!enabled) return null;

	const loading = rangesQuery.isLoading || profileQuery.isLoading;
	const error = rangesQuery.error || profileQuery.error;
	const dataVersion = `${rangesQuery.dataUpdatedAt}-${profileQuery.dataUpdatedAt}`;

	return (
		<section className={styles.panel}>
			<div className={styles.panelHeader}>
				<div>
					<h2>Profile scan & in mặc định</h2>
					<p>Dùng làm fallback (LAB_DEFAULT) khi AI gợi ý profile cho khách không khả dụng. Giá trị ngoài khoảng sẽ báo lỗi thay vì tự kẹp.</p>
				</div>
			</div>
			{loading ? (
				<StatePanel variant="loading" rows={3} label="Đang tải profile mặc định của lab…" className="p-4" />
			) : error ? (
				<StatePanel
					variant="error"
					title="Không tải được profile mặc định"
					description={error instanceof Error ? error.message : "Vui lòng thử lại."}
					onRetry={() => {
						void rangesQuery.refetch();
						void profileQuery.refetch();
					}}
					className="m-4"
				/>
			) : (
				<DefaultProfileEditor
					dataVersion={dataVersion}
					initialProfile={profileQuery.data?.profile ?? NEUTRAL_SCAN_PRINT_PROFILE}
					hasConfigured={Boolean(profileQuery.data?.profile)}
					ranges={rangesQuery.data ?? DEFAULT_SCAN_PRINT_RANGES}
				/>
			)}
		</section>
	);
}
