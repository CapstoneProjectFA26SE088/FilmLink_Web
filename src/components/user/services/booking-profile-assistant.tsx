"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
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
	SCAN_INT_FIELDS,
	type PaperSurface,
	type ScanPrintProfile,
} from "@/lib/scan-print-profile";
import styles from "./booking.module.css";

function ProfileSlider({
	label,
	spec,
	value,
	digits = 0,
	explanation,
	disabled,
	onChange,
}: {
	label: string;
	spec: { min: number; max: number; step: number };
	value: number;
	digits?: number;
	explanation?: string;
	disabled: boolean;
	onChange: (value: number) => void;
}) {
	return (
		<label className={styles.slider}>
			<span>
				{label}
				<output>{value.toFixed(digits)}</output>
			</span>
			<input
				type="range"
				min={spec.min}
				max={spec.max}
				step={spec.step}
				disabled={disabled}
				value={value}
				onChange={(event) => onChange(Number(event.target.value))}
			/>
			{explanation ? <small>{explanation}</small> : null}
		</label>
	);
}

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

	const explanations: Record<string, string | undefined> = suggestionMeta?.explanations ?? {};

	return (
		<section className={styles.section} aria-labelledby="booking-profile-heading">
			<div className={styles.sectionHead}>
				<div>
					<h2 id="booking-profile-heading">Màu ảnh mong muốn</h2>
					<p>Không bắt buộc, không tính thêm tiền. AI đổi mô tả của bạn thành thông số scan và in gửi cho lab.</p>
				</div>
				{value ? (
					<Button
						type="button"
						variant="ghost"
						disabled={disabled}
						onClick={() => {
							setSuggestionMeta(null);
							setPromptError(null);
							onChange(null);
						}}
					>
						Bỏ thông số màu
					</Button>
				) : (
					<Button type="button" variant="ghost" disabled={disabled} onClick={enableManualMode}>
						<SlidersHorizontal aria-hidden="true" /> Tự chỉnh thông số
					</Button>
				)}
			</div>

			<div className={styles.prompt}>
				<input
					type="text"
					maxLength={300}
					disabled={disabled || suggestMutation.isPending}
					value={prompt}
					onChange={(event) => setPrompt(event.target.value)}
					onKeyDown={(event) => {
						if (event.key === "Enter" && !event.nativeEvent.isComposing) {
							event.preventDefault();
							requestSuggestion();
						}
					}}
					placeholder="Ví dụ: tông ấm nhẹ, tương phản mềm, in giấy mờ"
					aria-label="Mô tả màu ảnh mong muốn"
				/>
				<Button type="button" variant="outline" disabled={disabled || suggestMutation.isPending} onClick={requestSuggestion}>
					{suggestMutation.isPending ? "Đang gợi ý…" : "Gợi ý thông số"}
				</Button>
			</div>

			{promptError ? <InlineMessage tone="error">{promptError}</InlineMessage> : null}
			{suggestionMeta?.fallbackMessage ? (
				<InlineMessage tone="warning">{suggestionMeta.fallbackMessage}</InlineMessage>
			) : null}
			{suggestionMeta?.clampedFields?.length ? (
				<InlineMessage tone="info">
					Đã đưa về mức lab làm được:{" "}
					{suggestionMeta.clampedFields.map((field) => PROFILE_FIELD_LABELS[field] ?? field).join(", ")}.
				</InlineMessage>
			) : null}

			{value ? (
				<div className={styles.sliders}>
					<div>
						<h3>Scan</h3>
						{SCAN_INT_FIELDS.map((field) => (
							<ProfileSlider
								key={field}
								label={PROFILE_FIELD_LABELS[field]}
								spec={ranges.scan[field] ?? DEFAULT_SCAN_PRINT_RANGES.scan[field]}
								value={activeProfile.scan[field]}
								explanation={explanations[field]}
								disabled={disabled}
								onChange={(next) => updateScanField(field, next)}
							/>
						))}
						<ProfileSlider
							label={PROFILE_FIELD_LABELS.density}
							spec={ranges.scan.density ?? DEFAULT_SCAN_PRINT_RANGES.scan.density}
							value={activeProfile.scan.density}
							digits={1}
							explanation={explanations.density}
							disabled={disabled}
							onChange={(next) => updateScanField("density", next)}
						/>
					</div>
					<div>
						<h3>In ảnh</h3>
						{PRINT_INT_FIELDS.map((field) => (
							<ProfileSlider
								key={field}
								label={PROFILE_FIELD_LABELS[field]}
								spec={ranges.print[field] ?? DEFAULT_SCAN_PRINT_RANGES.print[field]}
								value={activeProfile.print[field]}
								explanation={explanations[field]}
								disabled={disabled}
								onChange={(next) => updatePrintField(field, next)}
							/>
						))}
						<div className={styles.slider}>
							<span>{PROFILE_FIELD_LABELS.paperSurface}</span>
							<StitchDropdown
								ariaLabel={PROFILE_FIELD_LABELS.paperSurface}
								disabled={disabled}
								value={activeProfile.print.paperSurface ?? ranges.defaultPaperSurface}
								onValueChange={(next) => updatePaperSurface(next as PaperSurface)}
								options={ranges.paperSurfaces.map((surface) => ({
									value: surface,
									label: PAPER_SURFACE_LABELS[surface] ?? surface,
								}))}
								triggerClassName={styles.select}
							/>
							{explanations.paperSurface ? <small>{explanations.paperSurface}</small> : null}
						</div>
					</div>
				</div>
			) : null}
		</section>
	);
}
