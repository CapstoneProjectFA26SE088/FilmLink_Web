"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Sparkles, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatusBadge } from "@/components/shared/status/status-badge";
import {
	errorMessage,
	photographerApi,
	type ConfirmedProfileInput,
	type ScanPrintProfileSuggestion,
} from "@/lib/photographer-api";
import {
	DEFAULT_SCAN_PRINT_RANGES,
	NEUTRAL_SCAN_PRINT_PROFILE,
	PAPER_SURFACE_LABELS,
	PRINT_INT_FIELDS,
	PROFILE_FIELD_LABELS,
	PROFILE_SOURCE_LABELS,
	SCAN_INT_FIELDS,
	type PaperSurface,
	type ProfileSource,
	type ScanPrintProfile,
} from "@/lib/scan-print-profile";

export function BookingProfileAssistant({
	labId,
	value,
	disabled,
	onChange,
}: {
	labId: number;
	value: ConfirmedProfileInput | null;
	disabled: boolean;
	onChange: (next: ConfirmedProfileInput | null) => void;
}) {
	const [prompt, setPrompt] = useState("");
	const [suggestionMeta, setSuggestionMeta] = useState<Pick<
		ScanPrintProfileSuggestion,
		"source" | "explanations" | "fallbackMessage" | "clampedFields"
	> | null>(null);
	const [promptError, setPromptError] = useState<string | null>(null);

	const rangesQuery = useQuery({
		queryKey: ["ai", "scan-print-profile-ranges"],
		queryFn: () => photographerApi.scanPrintProfileRanges(),
		staleTime: 10 * 60 * 1000,
	});

	const suggestMutation = useMutation({
		mutationFn: (description: string) => photographerApi.suggestScanPrintProfile(labId, description),
		onSuccess: (response) => {
			setPromptError(null);
			setSuggestionMeta({
				source: response.source,
				explanations: response.explanations ?? {},
				fallbackMessage: response.fallbackMessage ?? null,
				clampedFields: response.clampedFields ?? [],
			});
			onChange({
				profile: response.profile,
				source: response.source,
			});
		},
		onError: (cause) => {
			setPromptError(errorMessage(cause));
		},
	});

	const ranges = rangesQuery.data ?? DEFAULT_SCAN_PRINT_RANGES;
	const activeProfile: ScanPrintProfile = value?.profile ?? NEUTRAL_SCAN_PRINT_PROFILE;
	const activeSource: ProfileSource = value?.source ?? "MANUAL";

	function requestSuggestion() {
		const trimmed = prompt.trim();
		if (!trimmed) {
			setPromptError("Vui lòng mô tả màu hoặc phong cách ảnh mong muốn (1–300 ký tự).");
			return;
		}
		if (trimmed.length > 300) {
			setPromptError("Mô tả tối đa 300 ký tự.");
			return;
		}
		setPromptError(null);
		suggestMutation.mutate(trimmed);
	}

	function enableManualMode() {
		setSuggestionMeta(null);
		setPromptError(null);
		onChange({
			profile: value?.profile ?? NEUTRAL_SCAN_PRINT_PROFILE,
			source: "MANUAL",
		});
	}

	function updateScanField(field: (typeof SCAN_INT_FIELDS)[number] | "density", rawValue: number) {
		const current = value ?? { profile: NEUTRAL_SCAN_PRINT_PROFILE, source: "MANUAL" as const };
		onChange({
			source: current.source,
			profile: {
				...current.profile,
				scan: {
					...current.profile.scan,
					[field]: rawValue,
				},
			},
		});
	}

	function updatePrintField(field: (typeof PRINT_INT_FIELDS)[number], rawValue: number) {
		const current = value ?? { profile: NEUTRAL_SCAN_PRINT_PROFILE, source: "MANUAL" as const };
		onChange({
			source: current.source,
			profile: {
				...current.profile,
				print: {
					...current.profile.print,
					[field]: rawValue,
				},
			},
		});
	}

	function updatePaperSurface(paperSurface: PaperSurface) {
		const current = value ?? { profile: NEUTRAL_SCAN_PRINT_PROFILE, source: "MANUAL" as const };
		onChange({
			source: current.source,
			profile: {
				...current.profile,
				print: {
					...current.profile.print,
					paperSurface,
				},
			},
		});
	}

	return (
		<section className="my-4 rounded-xl border border-border bg-background p-4" aria-labelledby="booking-profile-heading">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<h2 id="booking-profile-heading" className="flex items-center gap-2 text-base font-semibold">
						<Sparkles className="size-4 text-brand" aria-hidden="true" /> AI Gợi ý Scan &amp; In (UC77 · tùy chọn)
					</h2>
					<p className="text-xs text-muted-foreground">
						Hồ sơ chỉnh màu giúp lab scan/in sát gu ảnh của bạn và không làm thay đổi giá đơn (BR-63).
					</p>
				</div>
				{value ? (
					<div className="flex items-center gap-2">
						<StatusBadge label={PROFILE_SOURCE_LABELS[activeSource]} tone={activeSource === "AI" ? "info" : "neutral"} />
						<Button
							type="button"
							size="sm"
							variant="ghost"
							disabled={disabled}
							onClick={() => {
								setSuggestionMeta(null);
								setPromptError(null);
								onChange(null);
							}}
						>
							Bỏ đính kèm
						</Button>
					</div>
				) : (
					<Button type="button" size="sm" variant="outline" disabled={disabled} onClick={enableManualMode}>
						<SlidersHorizontal className="size-3.5" aria-hidden="true" /> Tự chỉnh 10 thông số
					</Button>
				)}
			</div>

			<div className="mt-3 flex flex-col gap-2 sm:flex-row">
				<input
					type="text"
					maxLength={300}
					disabled={disabled || suggestMutation.isPending}
					value={prompt}
					onChange={(event) => setPrompt(event.target.value)}
					placeholder="Ví dụ: tông ấm nhẹ, tương phản mềm, in giấy mờ..."
					aria-label="Mô tả màu scan và in mong muốn"
					className="flex-1 rounded-md border border-border bg-surface px-3 py-2 text-sm"
				/>
				<Button
					type="button"
					variant="secondary"
					disabled={disabled || suggestMutation.isPending}
					onClick={requestSuggestion}
				>
					{suggestMutation.isPending ? "Đang gợi ý…" : "Xin gợi ý AI"}
				</Button>
			</div>

			{promptError ? (
				<InlineMessage tone="error" className="mt-2">
					{promptError}
				</InlineMessage>
			) : null}

			{suggestionMeta?.fallbackMessage ? (
				<InlineMessage tone="warning" className="mt-2">
					{suggestionMeta.fallbackMessage}
				</InlineMessage>
			) : null}

			{suggestionMeta?.clampedFields?.length ? (
				<InlineMessage tone="info" className="mt-2">
					Một số chỉ số AI vượt ngưỡng đã được kẹp an toàn về biên:{" "}
					{suggestionMeta.clampedFields.map((field) => PROFILE_FIELD_LABELS[field] ?? field).join(", ")}.
				</InlineMessage>
			) : null}

			{value ? (
				<div className="mt-4 grid gap-4 border-t border-border pt-3">
					<div className="grid gap-3 md:grid-cols-2">
						<div className="grid gap-2">
							<h3 className="text-sm font-semibold">Thông số Scan</h3>
							{SCAN_INT_FIELDS.map((field) => {
								const spec = ranges.scan[field] ?? DEFAULT_SCAN_PRINT_RANGES.scan[field];
								const val = activeProfile.scan[field];
								const explanation = suggestionMeta?.explanations?.[field];
								return (
									<label key={field} className="grid gap-1 text-xs">
										<span className="flex justify-between gap-2 font-medium">
											<span>{PROFILE_FIELD_LABELS[field]}</span>
											<strong className="tabular-nums">{val}</strong>
										</span>
										<input
											type="range"
											min={spec.min}
											max={spec.max}
											step={spec.step}
											disabled={disabled}
											value={val}
											onChange={(event) => updateScanField(field, Number(event.target.value))}
										/>
										{explanation ? <small className="text-muted-foreground">{explanation}</small> : null}
									</label>
								);
							})}
							{(() => {
								const spec = ranges.scan.density ?? DEFAULT_SCAN_PRINT_RANGES.scan.density;
								const val = activeProfile.scan.density;
								const explanation = suggestionMeta?.explanations?.density;
								return (
									<label className="grid gap-1 text-xs">
										<span className="flex justify-between gap-2 font-medium">
											<span>{PROFILE_FIELD_LABELS.density}</span>
											<strong className="tabular-nums">{val.toFixed(1)}</strong>
										</span>
										<input
											type="range"
											min={spec.min}
											max={spec.max}
											step={spec.step}
											disabled={disabled}
											value={val}
											onChange={(event) => updateScanField("density", Number(event.target.value))}
										/>
										{explanation ? <small className="text-muted-foreground">{explanation}</small> : null}
									</label>
								);
							})()}
						</div>

						<div className="grid gap-2">
							<h3 className="text-sm font-semibold">Thông số In ảnh</h3>
							{PRINT_INT_FIELDS.map((field) => {
								const spec = ranges.print[field] ?? DEFAULT_SCAN_PRINT_RANGES.print[field];
								const val = activeProfile.print[field];
								const explanation = suggestionMeta?.explanations?.[field];
								return (
									<label key={field} className="grid gap-1 text-xs">
										<span className="flex justify-between gap-2 font-medium">
											<span>{PROFILE_FIELD_LABELS[field]}</span>
											<strong className="tabular-nums">{val}</strong>
										</span>
										<input
											type="range"
											min={spec.min}
											max={spec.max}
											step={spec.step}
											disabled={disabled}
											value={val}
											onChange={(event) => updatePrintField(field, Number(event.target.value))}
										/>
										{explanation ? <small className="text-muted-foreground">{explanation}</small> : null}
									</label>
								);
							})}
							<div className="grid gap-1 text-xs">
								<span className="font-medium">{PROFILE_FIELD_LABELS.paperSurface}</span>
								<StitchDropdown
									ariaLabel={PROFILE_FIELD_LABELS.paperSurface}
									disabled={disabled}
									value={activeProfile.print.paperSurface ?? ranges.defaultPaperSurface}
									onValueChange={(value) => {
										if (value) updatePaperSurface(value as PaperSurface);
									}}
									options={ranges.paperSurfaces.map((surface) => ({
										value: surface,
										label: PAPER_SURFACE_LABELS[surface] ?? surface,
									}))}
								/>
								{suggestionMeta?.explanations?.paperSurface ? (
									<small className="text-muted-foreground">{suggestionMeta.explanations.paperSurface}</small>
								) : null}
							</div>
						</div>
					</div>
				</div>
			) : null}
		</section>
	);
}
