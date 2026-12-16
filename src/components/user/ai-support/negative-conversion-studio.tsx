"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, Save, Wand2 } from "lucide-react";
import { FilePicker } from "@/components/shared/feedback/file-picker";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { MediaLightboxDialog } from "@/components/shared/media/media-lightbox-dialog";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { Button } from "@/components/ui/button";
import { formatDate, formatFileSize } from "@/lib/format";
import {
	errorMessage,
	photographerApi,
	PhotographerApiError,
	type NegativeConversion,
	type NegativeFilmType,
} from "@/lib/photographer-api";

const MAX_BYTES = 20 * 1024 * 1024;

function conversionError(error: unknown) {
	if (error instanceof PhotographerApiError) {
		if (error.status === 410) return "Bản chuyển đã hết hạn, vui lòng tải ảnh lên lại.";
		if (error.status === 404) return "Không tìm thấy bản chuyển.";
	}
	return errorMessage(error);
}

function validateFile(file: File) {
	if (!/\.(jpe?g|png|tiff?)$/i.test(file.name)) return "Chỉ hỗ trợ ảnh JPG, PNG hoặc TIFF.";
	if (file.size === 0) return "Tệp ảnh bị rỗng.";
	if (file.size > MAX_BYTES) return "Ảnh không được vượt quá 20 MB.";
	return null;
}

export function NegativeConversionStudio({ initialId }: { initialId: number | null }) {
	const queryClient = useQueryClient();
	const [conversionId, setConversionId] = useState<number | null>(initialId);
	const [file, setFile] = useState<File | null>(null);
	const [filmType, setFilmType] = useState<NegativeFilmType>("C41");
	const [fileError, setFileError] = useState<string | null>(null);

	const conversion = useQuery({
		queryKey: ["ai", "negative-conversions", "detail", conversionId],
		queryFn: () => photographerApi.negativeConversion(conversionId as number),
		enabled: conversionId !== null,
		retry: false,
		staleTime: 60_000,
	});

	const create = useMutation({
		mutationFn: (input: { file: File; filmType: NegativeFilmType }) => photographerApi.createNegativeConversion(input),
		onSuccess: (created) => {
			queryClient.setQueryData(["ai", "negative-conversions", "detail", created.id], created);
			setConversionId(created.id);
		},
	});

	function pickFile(event: ChangeEvent<HTMLInputElement>) {
		const next = event.currentTarget.files?.[0] ?? null;
		const problem = next ? validateFile(next) : null;
		setFileError(problem);
		setFile(problem ? null : next);
		create.reset();
	}

	function submit(event: FormEvent) {
		event.preventDefault();
		if (!file || create.isPending) return;
		create.mutate({ file, filmType });
	}

	return (
		<div className="flex flex-col gap-5">
			<div className="rounded-xl border border-border bg-surface p-5">
				<p className="eyebrow">CHUYỂN ÂM BẢN</p>
				<h2 className="mt-1 text-xl font-semibold">Biến ảnh âm bản thành dương bản</h2>
				<p className="mt-1 text-sm text-muted-foreground">
					Tải ảnh chụp bằng điện thoại hoặc scan tại nhà (JPG, PNG, TIFF, tối đa 20 MB). Ảnh tạm được xoá sau 24 giờ
					nếu bạn không lưu.
				</p>

				<form className="mt-4 flex flex-col gap-4" onSubmit={submit}>
					<div className="flex flex-col gap-1.5">
						<label htmlFor="negative-file" className="text-sm font-medium">1. Ảnh âm bản</label>
						<FilePicker
							id="negative-file"
							accept="image/jpeg,image/png,image/tiff,.jpg,.jpeg,.png,.tif,.tiff"
							buttonLabel="Chọn ảnh âm bản"
							emptyLabel="Chưa chọn ảnh"
							onChange={pickFile}
						/>
						{file ? <span className="text-xs text-muted-foreground">{file.name} ({formatFileSize(file.size)})</span> : null}
					</div>
					<fieldset className="m-0 flex flex-wrap gap-4 border-0 p-0">
						<legend className="mb-1 text-sm font-medium">2. Loại phim</legend>
						{([["C41", "Âm bản màu (C-41)"], ["BW", "Đen trắng"]] as const).map(([value, label]) => (
							<label key={value} className="flex min-h-10 items-center gap-2 text-sm">
								<input type="radio" name="filmType" value={value} checked={filmType === value} onChange={() => setFilmType(value)} />
								{label}
							</label>
						))}
					</fieldset>
					<div>
						<Button type="submit" disabled={!file || create.isPending}>
							{create.isPending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Wand2 className="size-4" aria-hidden="true" />}
							{create.isPending ? "Đang chuyển đổi…" : "Chuyển đổi"}
						</Button>
					</div>
				</form>
				{fileError ? <InlineMessage tone="error" className="mt-3">{fileError}</InlineMessage> : null}
				{create.isError ? <InlineMessage tone="error" className="mt-3">{conversionError(create.error)}</InlineMessage> : null}
			</div>

			{conversionId === null ? null : conversion.data ? (
				<ConversionResult key={conversion.data.id} conversion={conversion.data} onRefresh={async () => { await conversion.refetch(); }} />
			) : conversion.isError ? (
				<StatePanel variant="error" title="Không tải được bản chuyển" description={conversionError(conversion.error)} onRetry={() => void conversion.refetch()} />
			) : (
				<StatePanel variant="loading" label="Đang tải bản chuyển…" />
			)}
		</div>
	);
}

/** Approximates the server colour balance while the sliders move; the saved file is rendered by the server. */
function balanceMatrix(temperature: number, tint: number) {
	const red = 1 + temperature / 400;
	const green = 1 - tint / 400;
	const blue = 1 - temperature / 400;
	return `${red} 0 0 0 0  0 ${green} 0 0 0  0 0 ${blue} 0 0  0 0 0 1 0`;
}

function ConversionResult({ conversion, onRefresh }: { conversion: NegativeConversion; onRefresh: () => Promise<void> }) {
	const queryClient = useQueryClient();
	const initial = conversion.savedBalance ?? conversion.suggestedBalance;
	const [temperature, setTemperature] = useState(initial?.temperature ?? 0);
	const [tint, setTint] = useState(initial?.tint ?? 0);
	const [zoomIndex, setZoomIndex] = useState<number | null>(null);
	const isColour = conversion.filmType === "C41";
	const canSave = Boolean(conversion.neutralUrl);

	const save = useMutation({
		mutationFn: () => photographerApi.saveNegativeConversion(conversion.id, { temperature, tint }),
		onSuccess: (saved) => {
			queryClient.setQueryData(["ai", "negative-conversions", "detail", saved.id], saved);
			void queryClient.invalidateQueries({ queryKey: ["ai", "negative-conversions", "list"] });
		},
	});

	const images = [
		{ src: conversion.neutralUrl, label: "Bản trung tính", filtered: false },
		{ src: conversion.suggestedUrl, label: "Bản gợi ý", filtered: false },
		{ src: conversion.neutralUrl, label: "Xem trước gần đúng", filtered: true },
		{ src: conversion.savedUrl, label: "Dương bản đã lưu", filtered: false },
	].filter((image) => image.src && (isColour || (!image.filtered && image.label !== "Bản gợi ý")));
	const lightboxImages = images.filter((image) => !image.filtered);

	return (
		<div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5">
			{conversion.balanceSource === "AUTO_WHITE_BALANCE" || conversion.messageCode === "MSG29" ? (
				<InlineMessage tone="warning">
					AI tạm thời không khả dụng, đã dùng cân bằng trắng tự động. Bạn vẫn chỉnh tay được.
				</InlineMessage>
			) : null}
			{!conversion.frameDetected ? (
				<InlineMessage tone="info">Không tìm thấy viền phim, đã dùng toàn bộ ảnh.</InlineMessage>
			) : null}

			<svg width="0" height="0" aria-hidden="true" className="absolute">
				<filter id={`balance-${conversion.id}`} colorInterpolationFilters="sRGB">
					<feColorMatrix type="matrix" values={balanceMatrix(temperature, tint)} />
				</filter>
			</svg>

			<div className="grid gap-3 sm:grid-cols-2">
				{images.map((image) => (
					<figure key={image.label} className="m-0">
						<button
							type="button"
							disabled={image.filtered}
							onClick={() => setZoomIndex(lightboxImages.findIndex((item) => item.label === image.label))}
							aria-label={image.filtered ? image.label : `Xem lớn ${image.label}`}
							className="relative block aspect-[3/2] w-full cursor-zoom-in overflow-hidden rounded-lg border border-border bg-surface-muted disabled:cursor-default"
							style={image.filtered ? { filter: `url(#balance-${conversion.id})` } : undefined}
						>
							<SignedMediaImage src={image.src} alt={image.label} className="absolute inset-0" imgClassName="object-contain" onRefreshUrl={onRefresh} />
						</button>
						<figcaption className="mt-1 text-xs text-muted-foreground">{image.label}</figcaption>
					</figure>
				))}
			</div>

			{isColour && canSave ? (
				<div className="grid gap-3 sm:grid-cols-2">
					{([["Nhiệt độ màu", temperature, setTemperature], ["Sắc thái (tint)", tint, setTint]] as const).map(([label, value, setValue]) => (
						<label key={label} className="flex flex-col gap-1 text-sm font-medium">
							<span>{label}: <span className="tabular-nums">{value}</span></span>
							<input type="range" min={-100} max={100} value={value} onChange={(event) => setValue(Number(event.target.value))} />
						</label>
					))}
				</div>
			) : null}
			{conversion.suggestedBalance?.explanation ? (
				<p className="m-0 text-sm text-muted-foreground">{conversion.suggestedBalance.explanation}</p>
			) : null}

			{canSave ? (
				<div className="flex flex-wrap items-center gap-3">
					<Button type="button" disabled={save.isPending} onClick={() => save.mutate()}>
						{save.isPending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Save className="size-4" aria-hidden="true" />}
						{save.isPending ? "Đang lưu…" : "Lưu dương bản"}
					</Button>
					<span className="text-xs text-muted-foreground">
						{conversion.savedAt ? "Lưu lại sẽ ghi đè bản đã lưu. " : ""}
						{conversion.expiresAt ? `Ảnh tạm bị xoá lúc ${formatDate(conversion.expiresAt)}.` : ""}
					</span>
				</div>
			) : (
				<InlineMessage tone="info">Ảnh tạm đã hết hạn nên không chỉnh thêm được. Bản đã lưu vẫn được giữ.</InlineMessage>
			)}
			{save.isError ? <InlineMessage tone="error">{conversionError(save.error)}</InlineMessage> : null}
			{save.isSuccess ? <InlineMessage tone="success">Đã lưu dương bản vào Kho ảnh số.</InlineMessage> : null}
			{conversion.savedSha256 ? (
				<p className="m-0 font-mono text-[11px] text-muted-foreground [overflow-wrap:anywhere]">SHA-256: {conversion.savedSha256}</p>
			) : null}

			<MediaLightboxDialog
				items={lightboxImages.map((image) => ({
					src: image.src,
					alt: image.label,
					title: image.label,
					downloadName: image.label === "Dương bản đã lưu" ? `filmlink-duong-ban-${conversion.id}` : null,
				}))}
				activeIndex={zoomIndex}
				onIndexChange={setZoomIndex}
				onClose={() => setZoomIndex(null)}
				onRefreshUrl={onRefresh}
			/>
		</div>
	);
}
