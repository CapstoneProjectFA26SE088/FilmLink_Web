"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Images, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import {
	errorMessage,
	PhotographerApiError,
	photographerApi,
	type ArchiveRoll,
	type ImageAnalysis,
} from "@/lib/photographer-api";

/** The only tags the backend accepts on confirmation. */
const STYLE_TAGS: Record<string, string> = {
	portrait: "Chân dung",
	street: "Đường phố",
	landscape: "Phong cảnh",
	architecture: "Kiến trúc",
	night: "Ban đêm",
	"warm-tone": "Tông ấm",
	"cool-tone": "Tông lạnh",
	"high-contrast": "Tương phản cao",
	grainy: "Hạt rõ",
	"black-and-white": "Đen trắng",
	pastel: "Pastel",
	vintage: "Cổ điển",
};

const STATUS_LABEL: Record<ImageAnalysis["status"], string> = {
	PENDING: "Đang chờ phân tích",
	RETRYING: "Đang thử lại",
	COMPLETED: "Đã phân tích",
	FAILED: "Phân tích lỗi",
};

const analysesKey = (archiveRollId: number) => ["photographer", "image-analyses", archiveRollId] as const;

function analysisError(error: unknown) {
	if (error instanceof PhotographerApiError) {
		if (error.code === "AI_PROVIDER_UNAVAILABLE" || error.status === 503) {
			return "Tính năng phân tích ảnh bằng AI đang tạm tắt. Vui lòng thử lại sau.";
		}
		if (error.code === "AI_IMAGE_ANALYSIS_QUOTA_EXCEEDED") {
			return "Bạn đã dùng hết lượt phân tích ảnh hôm nay. Vui lòng thử lại vào ngày mai.";
		}
		if (error.code === "AI_IMAGE_ANALYSIS_NOT_READY") return "Ảnh chưa phân tích xong.";
	}
	return errorMessage(error);
}

/** UC40: AI suggests the film stock and style of each preview; the photographer confirms or corrects. */
export function RollImageAnalysis({ roll }: { roll: ArchiveRoll }) {
	const queryClient = useQueryClient();
	const [requesting, setRequesting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const query = useQuery({
		queryKey: analysesKey(roll.archiveRollId),
		queryFn: () => photographerApi.imageAnalyses(roll.archiveRollId),
		refetchInterval: (state) =>
			state.state.data?.some((item) => item.status === "PENDING" || item.status === "RETRYING") ? 5_000 : false,
	});

	const byScanFile = useMemo(
		() => new Map((query.data ?? []).map((analysis) => [analysis.scanFileId, analysis])),
		[query.data],
	);
	const unfinished = roll.previews.filter((preview) => byScanFile.get(preview.id)?.status !== "COMPLETED").length;

	async function requestAnalysis() {
		setRequesting(true);
		setError(null);
		try {
			const result = await photographerApi.requestImageAnalysis(roll.archiveRollId);
			queryClient.setQueryData(analysesKey(roll.archiveRollId), result);
			void query.refetch();
		} catch (cause) {
			setError(analysisError(cause));
		} finally {
			setRequesting(false);
		}
	}

	if (roll.previews.length === 0) return null;

	return (
		<section className="mt-6 grid gap-3" aria-labelledby="roll-analysis-heading">
			<div className="flex flex-wrap items-end justify-between gap-2">
				<div>
					<h2 id="roll-analysis-heading" className="archive-section-title">Phân tích ảnh bằng AI</h2>
					<p className="text-sm text-muted-foreground">
						AI gợi ý dòng phim và phong cách của từng khung. Đây chỉ là gợi ý, bạn xác nhận hoặc sửa lại.
					</p>
				</div>
				{unfinished > 0 ? (
					<Button type="button" disabled={requesting} onClick={() => void requestAnalysis()}>
						<Sparkles data-icon="inline-start" />
						{requesting ? "Đang gửi…" : `Phân tích ${unfinished} ảnh`}
					</Button>
				) : null}
			</div>
			{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
			{query.isError ? (
				<StatePanel
					variant="error"
					title="Không thể tải kết quả phân tích"
					description={analysisError(query.error)}
					onRetry={() => void query.refetch()}
				/>
			) : query.isPending ? (
				<StatePanel variant="loading" rows={2} label="Đang tải kết quả phân tích…" />
			) : query.data.length === 0 ? (
				<p className="text-sm text-muted-foreground">Cuộn này chưa được phân tích.</p>
			) : (
				<ul className="grid gap-3">
					{roll.previews.map((preview) => {
						const analysis = byScanFile.get(preview.id);
						if (!analysis) return null;
						return (
							<li key={preview.id}>
								<AnalysisCard
									analysis={analysis}
									frameNumber={preview.frameNumber}
									previewUrl={preview.url}
									onSaved={(saved) =>
										queryClient.setQueryData<ImageAnalysis[]>(analysesKey(roll.archiveRollId), (current) =>
											current?.map((item) => (item.id === saved.id ? saved : item)),
										)
									}
								/>
							</li>
						);
					})}
				</ul>
			)}
		</section>
	);
}

function AnalysisCard({
	analysis,
	frameNumber,
	previewUrl,
	onSaved,
}: {
	analysis: ImageAnalysis;
	frameNumber: number;
	previewUrl: string;
	onSaved: (analysis: ImageAnalysis) => void;
}) {
	const initialTags = (analysis.confirmedStyleTags ?? analysis.styleTags).filter((tag) => tag in STYLE_TAGS);
	const [tags, setTags] = useState<string[]>(initialTags);
	const [filmStockId, setFilmStockId] = useState<number | null>(
		analysis.correctedFilmStock?.id ?? analysis.suggestedFilmStock?.id ?? null,
	);
	const [editingStock, setEditingStock] = useState(false);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [showSimilar, setShowSimilar] = useState(false);

	const stocksQuery = useQuery({
		queryKey: ["catalog", "film-stocks", ""],
		queryFn: () => photographerApi.filmStocks(""),
		enabled: editingStock,
		staleTime: 10 * 60_000,
	});

	const completed = analysis.status === "COMPLETED";
	const stockName = analysis.correctedFilmStock?.name ?? analysis.suggestedFilmStock?.name;

	async function confirm() {
		setSaving(true);
		setError(null);
		try {
			onSaved(await photographerApi.confirmImageAnalysis(analysis.id, { styleTags: tags, filmStockId }));
			setEditingStock(false);
		} catch (cause) {
			setError(analysisError(cause));
		} finally {
			setSaving(false);
		}
	}

	return (
		<article className="grid gap-3 rounded-xl border border-border bg-surface p-3 sm:grid-cols-[8rem_1fr]">
			<div className="relative aspect-square overflow-hidden rounded-lg border border-border">
				<SignedMediaImage src={previewUrl} alt={`Khung ${frameNumber}`} className="absolute inset-0" sizes="128px" fallback={<Images aria-hidden="true" />} />
			</div>
			<div className="grid content-start gap-2 text-sm">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<strong>Khung {frameNumber}</strong>
					<span className={analysis.status === "FAILED" ? "text-destructive" : "text-muted-foreground"}>
						{analysis.confirmed ? "Đã xác nhận" : STATUS_LABEL[analysis.status]}
					</span>
				</div>
				{completed ? (
					<>
						<p>
							Dòng phim gợi ý: <strong>{stockName || "AI không nhận ra dòng phim"}</strong>
							{analysis.confidence != null ? (
								<span className="text-muted-foreground"> · độ tin cậy {Math.round(analysis.confidence * 100)}%</span>
							) : null}
						</p>
						{analysis.lowConfidence ? (
							<InlineMessage tone="warning">AI chưa chắc chắn với gợi ý này. Bạn nên kiểm tra lại.</InlineMessage>
						) : null}
						{analysis.description ? <p className="text-muted-foreground">{analysis.description}</p> : null}

						<fieldset className="flex flex-wrap gap-1.5" disabled={saving}>
							<legend className="mb-1 text-xs font-medium">Phong cách (chọn để giữ lại)</legend>
							{Object.entries(STYLE_TAGS).map(([tag, label]) => {
								const active = tags.includes(tag);
								return (
									<Button
										key={tag}
										type="button"
										size="xs"
										variant={active ? "default" : "outline"}
										aria-pressed={active}
										onClick={() => setTags((current) => (active ? current.filter((t) => t !== tag) : [...current, tag]))}
									>
										{label}
									</Button>
								);
							})}
						</fieldset>

						{editingStock ? (
							<label className="grid gap-1">
								<span className="text-xs font-medium">Dòng phim đúng</span>
								<select
									className="marketplace-select"
									value={filmStockId ?? ""}
									onChange={(event) => setFilmStockId(event.target.value ? Number(event.target.value) : null)}
									disabled={saving || stocksQuery.isPending}
								>
									<option value="">Giữ gợi ý của AI</option>
									{stocksQuery.data?.map((stock) => (
										<option key={stock.id} value={stock.id}>
											{stock.manufacturer} {stock.stockName}
										</option>
									))}
								</select>
							</label>
						) : null}

						{error ? <InlineMessage tone="error">{error}</InlineMessage> : null}
						<div className="flex flex-wrap gap-2">
							<Button type="button" size="sm" disabled={saving} onClick={() => void confirm()}>
								{saving ? "Đang lưu…" : analysis.confirmed ? "Lưu lại" : "Xác nhận"}
							</Button>
							{!editingStock ? (
								<Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => setEditingStock(true)}>
									Sửa dòng phim
								</Button>
							) : null}
							<Button type="button" size="sm" variant="ghost" aria-expanded={showSimilar} onClick={() => setShowSimilar((v) => !v)}>
								{showSimilar ? "Ẩn ảnh tương tự" : "Ảnh tương tự"}
							</Button>
						</div>
						{showSimilar ? <SimilarImages analysisId={analysis.id} /> : null}
					</>
				) : analysis.status === "FAILED" ? (
					<p className="text-muted-foreground">Bấm &quot;Phân tích&quot; ở trên để thử lại khung này.</p>
				) : (
					<p className="text-muted-foreground">Kết quả sẽ tự cập nhật khi phân tích xong.</p>
				)}
			</div>
		</article>
	);
}

function SimilarImages({ analysisId }: { analysisId: number }) {
	const query = useQuery({
		queryKey: ["photographer", "similar-images", analysisId],
		queryFn: () => photographerApi.similarImages(analysisId),
	});
	if (query.isError) return <InlineMessage tone="error">{analysisError(query.error)}</InlineMessage>;
	if (query.isPending) return <StatePanel variant="loading" rows={1} label="Đang tìm ảnh tương tự…" />;
	if (query.data.length === 0) return <p className="text-muted-foreground">Chưa có ảnh nào tương tự trong kho của bạn.</p>;
	return (
		<ul className="flex flex-wrap gap-2" aria-label="Ảnh tương tự">
			{query.data.map((item) => (
				<li key={item.analysisId}>
					<Link
						href={`/archive/${item.archiveRollId}`}
						className="grid w-24 gap-1 text-xs"
						aria-label={`Mở cuộn chứa ảnh tương tự ${Math.round(item.similarity * 100)}%`}
					>
						<span className="relative block aspect-square overflow-hidden rounded-lg border border-border">
							<SignedMediaImage
								src={item.previewUrl}
								alt="Ảnh tương tự"
								className="absolute inset-0"
								sizes="96px"
								fallback={<Images aria-hidden="true" />}
								onRefreshUrl={() => void query.refetch()}
							/>
						</span>
						<span>{Math.round(item.similarity * 100)}% giống</span>
					</Link>
				</li>
			))}
		</ul>
	);
}
