"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Columns2, Film, LoaderCircle, RefreshCw, Sparkles, Upload } from "lucide-react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { FilePicker } from "@/components/shared/feedback/file-picker";
import { MediaDownloadButton } from "@/components/shared/media/media-download-button";
import { MediaLightboxDialog } from "@/components/shared/media/media-lightbox-dialog";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import {
	formatPushPullLabel,
	formatSimulationFormatLabel,
	isSimulationExpired,
	mapSimulationErrorCode,
	SIMULATION_FORMAT_OPTIONS,
	SIMULATION_PUSH_PULL_OPTIONS,
	validateSimulationImageMeta,
} from "@/lib/film-simulation";
import { formatDate, formatFileSize, shortSha256 } from "@/lib/format";
import {
	errorMessage,
	isSafeHttpUrl,
	photographerApi,
	PhotographerApiError,
	type FilmSimulation,
	type SimulationFilmStock,
	type SimulationFormatPreset,
} from "@/lib/photographer-api";

function mapSimulationErrorMessage(error: unknown): string {
	if (error instanceof PhotographerApiError) {
		return mapSimulationErrorCode(error) ?? errorMessage(error);
	}
	return errorMessage(error);
}

function formatStockOptionLabel(stock: SimulationFilmStock): string {
	const isoLabel = stock.iso ? `ISO ${stock.iso}` : "ISO —";
	const monoLabel = stock.monochrome ? "Đen trắng" : "Màu";
	return `${stock.manufacturer} ${stock.stockName} · ${isoLabel} · ${monoLabel}`;
}

const SIGNED_PREVIEW_TTL_MS = 15 * 60_000;

type SimulationEntry = {
	simulation: FilmSimulation;
	signedUrlExpiresAt: string;
};

function createSimulationEntry(simulation: FilmSimulation): SimulationEntry {
	return {
		simulation,
		signedUrlExpiresAt: new Date(Date.now() + SIGNED_PREVIEW_TTL_MS).toISOString(),
	};
}

type SimulationCardProps = {
	title: string;
	entry: SimulationEntry;
	refreshing: boolean;
	isPinned?: boolean;
	onRefresh: () => void;
	onPinCompare?: () => void;
};

function SimulationResultCard({
	title,
	entry,
	refreshing,
	isPinned = false,
	onRefresh,
	onPinCompare,
}: SimulationCardProps) {
	const { simulation, signedUrlExpiresAt } = entry;
	const [zoomIndex, setZoomIndex] = useState<number | null>(null);
	return (
		<article className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="flex flex-wrap items-center gap-2">
					<Badge variant={isPinned ? "secondary" : "default"}>{title}</Badge>
					<h3 className="text-base font-semibold">{simulation.filmStockName}</h3>
				</div>
				<div className="flex flex-wrap items-center gap-1.5">
					<Badge variant="outline">{formatSimulationFormatLabel(simulation.formatPreset)}</Badge>
					<Badge variant="outline">{formatPushPullLabel(simulation.pushPullStops)}</Badge>
				</div>
			</div>

			<button
				type="button"
				onClick={() => setZoomIndex(0)}
				aria-label={`Xem lớn ảnh giả lập ${simulation.filmStockName}`}
				className="relative block h-72 w-full cursor-zoom-in overflow-hidden rounded-lg border border-border bg-[var(--surface-muted)]">
				<SignedMediaImage
					src={simulation.previewUrl}
					alt={`Ảnh giả lập ${simulation.filmStockName}`}
					expiresAt={signedUrlExpiresAt}
					className="absolute inset-0"
					imgClassName="object-contain"
					sizes="(max-width: 900px) 100vw, 480px"
					onRefreshUrl={onRefresh}
					fallback={
						<div className="flex size-full flex-col items-center justify-center gap-2 p-4 text-center text-xs text-muted-foreground">
							<Film className="size-6" aria-hidden="true" />
							<span>Liên kết xem trước tạm thời không khả dụng. Hãy nhấn làm mới link.</span>
						</div>
					}
				/>
			</button>

			<MediaLightboxDialog
				items={[{ src: simulation.previewUrl, alt: `Ảnh giả lập ${simulation.filmStockName}`, title: simulation.filmStockName, downloadName: `filmlink-gia-lap-${simulation.id}` }]}
				activeIndex={zoomIndex}
				onIndexChange={setZoomIndex}
				onClose={() => setZoomIndex(null)}
				onRefreshUrl={onRefresh}
			/>

			<InlineMessage tone="info" className="text-xs">
				{simulation.notice}
			</InlineMessage>

			<dl className="grid grid-cols-1 gap-2 rounded-lg border border-border bg-[var(--surface-muted)] p-3 text-xs sm:grid-cols-2">
				<div>
					<dt className="text-muted-foreground">Kích thước ảnh</dt>
					<dd className="font-medium">
						{simulation.widthPx} × {simulation.heightPx} px
					</dd>
				</div>
				<div>
					<dt className="text-muted-foreground">Hết hạn (24 giờ)</dt>
					<dd className="font-medium">{formatDate(simulation.expiresAt)}</dd>
				</div>
				<div className="sm:col-span-2">
					<dt className="text-muted-foreground">SHA-256 tất định (cùng input → giống hệt từng byte)</dt>
					<dd className="font-mono text-[11px] [overflow-wrap:anywhere]" title={simulation.outputSha256}>
						{shortSha256(simulation.outputSha256)} ({simulation.outputSha256})
					</dd>
				</div>
			</dl>

			<div className="flex flex-wrap items-center gap-2">
				<Button type="button" variant="outline" size="sm" disabled={refreshing} onClick={onRefresh}>
					{refreshing ? <LoaderCircle className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
					Làm mới link 24h
				</Button>
				{isSafeHttpUrl(simulation.previewUrl) ? (
					<MediaDownloadButton url={simulation.previewUrl} filename={`filmlink-gia-lap-${simulation.id}`} label="Tải JPEG" />
				) : null}
				{onPinCompare ? (
					<Button type="button" variant="secondary" size="sm" onClick={onPinCompare}>
						<Columns2 className="size-4" aria-hidden="true" />
						{isPinned ? "Đang ghim so sánh" : "Ghim để so sánh"}
					</Button>
				) : null}
			</div>
		</article>
	);
}

export function FilmSimulationStudio() {
	const stocksQuery = useQuery({
		queryKey: ["ai", "simulations", "film-stocks"],
		queryFn: () => photographerApi.simulationFilmStocks(),
		staleTime: 5 * 60_000,
	});
	const stocks = stocksQuery.data ?? [];

	const [selectedStockId, setSelectedStockId] = useState<number | "">("");
	const activeStockId = selectedStockId !== "" ? selectedStockId : (stocks[0]?.filmStockId ?? "");
	const [formatPreset, setFormatPreset] = useState<SimulationFormatPreset>("35MM");
	const [pushPullStops, setPushPullStops] = useState<number>(0);

	const [selectedFile, setSelectedFile] = useState<File | null>(null);
	const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
	const objectUrlRef = useRef<string | null>(null);

	const [submitting, setSubmitting] = useState(false);
	const [refreshingTarget, setRefreshingTarget] = useState<"current" | "pinned" | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [currentEntry, setCurrentEntry] = useState<SimulationEntry | null>(null);
	const [pinnedEntry, setPinnedEntry] = useState<SimulationEntry | null>(null);

	useEffect(() => {
		return () => {
			if (objectUrlRef.current) {
				URL.revokeObjectURL(objectUrlRef.current);
				objectUrlRef.current = null;
			}
		};
	}, []);

	function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
		const nextFile = event.currentTarget.files?.[0] ?? null;
		setError(null);
		if (objectUrlRef.current) {
			URL.revokeObjectURL(objectUrlRef.current);
			objectUrlRef.current = null;
		}
		if (!nextFile) {
			setSelectedFile(null);
			setLocalPreviewUrl(null);
			return;
		}
		const fileError = validateSimulationImageMeta({
			name: nextFile.name,
			type: nextFile.type,
			size: nextFile.size,
		});
		if (fileError) {
			setSelectedFile(null);
			setLocalPreviewUrl(null);
			setError(fileError);
			return;
		}
		const preview = URL.createObjectURL(nextFile);
		objectUrlRef.current = preview;
		setSelectedFile(nextFile);
		setLocalPreviewUrl(preview);
	}

	async function handleSubmit(event: FormEvent) {
		event.preventDefault();
		if (submitting) return;
		if (!activeStockId) {
			setError("Vui lòng chọn dòng phim hỗ trợ giả lập.");
			return;
		}
		if (!selectedFile) {
			setError("Vui lòng chọn một ảnh JPG hoặc PNG (tối đa 10 MB).");
			return;
		}
		const fileError = validateSimulationImageMeta({
			name: selectedFile.name,
			type: selectedFile.type,
			size: selectedFile.size,
		});
		if (fileError) {
			setError(fileError);
			return;
		}

		setSubmitting(true);
		setError(null);
		try {
			const created = await photographerApi.createSimulation({
				filmStockId: Number(activeStockId),
				formatPreset,
				pushPullStops,
				file: selectedFile,
			});
			setCurrentEntry(createSimulationEntry(created));
		} catch (cause) {
			setError(mapSimulationErrorMessage(cause));
		} finally {
			setSubmitting(false);
		}
	}

	async function handleRefresh(simulation: FilmSimulation, target: "current" | "pinned") {
		if (isSimulationExpired(simulation.expiresAt)) {
			setError("Ảnh giả lập đã hết hạn sau 24 giờ. Hãy tạo lại.");
			if (target === "current") setCurrentEntry(null);
			else setPinnedEntry(null);
			return;
		}
		setRefreshingTarget(target);
		setError(null);
		try {
			const fresh = await photographerApi.simulation(simulation.id);
			const nextEntry = createSimulationEntry(fresh);
			if (target === "current") setCurrentEntry(nextEntry);
			else setPinnedEntry(nextEntry);
		} catch (cause) {
			const message = mapSimulationErrorMessage(cause);
			setError(message);
			if (message.includes("24 giờ")) {
				if (target === "current") setCurrentEntry(null);
				else setPinnedEntry(null);
			}
		} finally {
			setRefreshingTarget(null);
		}
	}

	const showSideBySide =
		pinnedEntry !== null &&
		currentEntry !== null &&
		pinnedEntry.simulation.id !== currentEntry.simulation.id;

	return (
		<div className="flex flex-col gap-5">
			<div className="rounded-xl border border-border bg-surface p-5">
				<div className="mb-4 flex flex-wrap items-start justify-between gap-3">
					<div>
						<p className="eyebrow">GIẢ LẬP MÀU FILM</p>
						<h2 className="mt-1 text-xl font-semibold">Phòng thử màu phim tất định</h2>
						<p className="mt-1 text-sm text-muted-foreground">
							Tải ảnh JPG/PNG (tối đa 10 MB) để xem trước màu sắc, đường cong tông, hạt và khung crop theo dòng
							phim thật. Cùng ảnh, dòng phim, khung và push/pull luôn tạo ra kết quả giống hệt từng byte, lưu
							tạm 24 giờ và không ảnh hưởng đơn hàng hay giá lab.
						</p>
					</div>
					<Badge variant="outline">
						<Sparkles className="mr-1 size-3.5" aria-hidden="true" />
						Deterministic Pipeline
					</Badge>
				</div>

				{stocksQuery.isError ? (
					<InlineMessage tone="error" className="mb-4">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<span>{mapSimulationErrorMessage(stocksQuery.error)}</span>
							<Button type="button" size="sm" variant="outline" onClick={() => void stocksQuery.refetch()}>
								Tải lại danh sách phim
							</Button>
						</div>
					</InlineMessage>
				) : null}

				{error ? (
					<InlineMessage tone="error" className="mb-4">
						{error}
					</InlineMessage>
				) : null}

				<form className="flex flex-col gap-4" onSubmit={(event) => void handleSubmit(event)}>
					<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
						<div className="flex flex-col gap-1.5">
							<label htmlFor="sim-file" className="text-sm font-medium">
								1. Ảnh gốc (JPG hoặc PNG, ≤ 10 MB)
							</label>
							<FilePicker
								id="sim-file"
								name="file"
								accept="image/jpeg,image/png,.jpg,.jpeg,.png"
								buttonLabel="Chọn ảnh JPG/PNG"
								emptyLabel="Chưa chọn ảnh mẫu"
								onChange={handleFileChange}
							/>
							{selectedFile ? (
								<span className="text-xs text-muted-foreground">
									Đã chọn: {selectedFile.name} ({formatFileSize(selectedFile.size)})
								</span>
							) : null}
						</div>

						{localPreviewUrl ? (
							<div className="relative h-40 w-full overflow-hidden rounded-lg border border-border bg-[var(--surface-muted)]">
								<Image
									src={localPreviewUrl}
									alt="Ảnh gốc chuẩn bị giả lập"
									fill
									unoptimized
									className="object-contain"
								/>
							</div>
						) : (
							<div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-border bg-[var(--surface-muted)] px-4 text-center text-xs text-muted-foreground">
								<div className="flex flex-col items-center gap-1.5">
									<Upload className="size-5" aria-hidden="true" />
									<span>Ảnh gốc xem trước tại đây để đối chiếu màu phim.</span>
								</div>
							</div>
						)}
					</div>

					<div className="grid grid-cols-1 gap-4 md:grid-cols-3">
						<div className="flex flex-col gap-1.5">
							<label htmlFor="sim-stock" className="text-sm font-medium">
								2. Dòng phim giả lập
							</label>
							<StitchDropdown
								id="sim-stock"
								ariaLabel="2. Dòng phim giả lập"
								disabled={stocksQuery.isLoading || stocks.length === 0}
								value={activeStockId ? String(activeStockId) : ""}
								onValueChange={(value) => {
									if (value) setSelectedStockId(Number(value));
								}}
								placeholder={
									stocksQuery.isLoading
										? "Đang tải dòng phim..."
										: "Chưa có dòng phim hỗ trợ giả lập"
								}
								options={stocks.map((stock) => ({
									value: String(stock.filmStockId),
									label: formatStockOptionLabel(stock),
								}))}
							/>
						</div>

						<div className="flex flex-col gap-1.5">
							<label htmlFor="sim-format" className="text-sm font-medium">
								3. Khung hình (Crop trung tâm)
							</label>
							<StitchDropdown
								id="sim-format"
								ariaLabel="3. Khung hình (Crop trung tâm)"
								value={formatPreset}
								onValueChange={(value) =>
									setFormatPreset(value as SimulationFormatPreset)
								}
								options={SIMULATION_FORMAT_OPTIONS.map((item) => ({
									value: item.value,
									label: `${item.label} (${item.aspectLabel})`,
								}))}
							/>
						</div>

						<div className="flex flex-col gap-1.5">
							<label htmlFor="sim-push-pull" className="text-sm font-medium">
								4. Đẩy / kéo (Push / Pull ISO)
							</label>
							<StitchDropdown
								id="sim-push-pull"
								ariaLabel="4. Đẩy / kéo (Push / Pull ISO)"
								value={String(pushPullStops)}
								onValueChange={(value) => setPushPullStops(Number(value))}
								options={SIMULATION_PUSH_PULL_OPTIONS.map((item) => ({
									value: String(item.value),
									label: item.label,
								}))}
							/>
						</div>
					</div>

					<div className="flex flex-wrap items-center gap-2 pt-1">
						<Button type="submit" disabled={submitting || !activeStockId || !selectedFile}>
							{submitting ? (
								<>
									<LoaderCircle className="size-4 animate-spin" /> Đang xử lý giả lập...
								</>
							) : (
								<>
									<Film className="size-4" aria-hidden="true" /> Tạo ảnh giả lập
								</>
							)}
						</Button>
						{pinnedEntry ? (
							<Button type="button" variant="outline" onClick={() => setPinnedEntry(null)}>
								Bỏ mốc so sánh
							</Button>
						) : null}
					</div>
				</form>
			</div>

			{currentEntry || pinnedEntry ? (
				<div className={showSideBySide ? "grid grid-cols-1 gap-4 lg:grid-cols-2" : "flex flex-col gap-4"}>
					{showSideBySide && pinnedEntry ? (
						<SimulationResultCard
							title="Mốc so sánh"
							entry={pinnedEntry}
							isPinned
							refreshing={refreshingTarget === "pinned"}
							onRefresh={() => void handleRefresh(pinnedEntry.simulation, "pinned")}
						/>
					) : null}
					{currentEntry ? (
						<SimulationResultCard
							title={showSideBySide ? "Kết quả mới nhất" : "Kết quả giả lập"}
							entry={currentEntry}
							isPinned={pinnedEntry?.simulation.id === currentEntry.simulation.id}
							refreshing={refreshingTarget === "current"}
							onRefresh={() => void handleRefresh(currentEntry.simulation, "current")}
							onPinCompare={() => setPinnedEntry(currentEntry)}
						/>
					) : null}
				</div>
			) : null}
		</div>
	);
}
