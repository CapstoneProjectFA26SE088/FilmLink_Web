"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, MapPin, Sparkles, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney } from "@/lib/format";
import { errorMessage, photographerApi } from "@/lib/photographer-api";

const RADIUS_KM = 10;

export function LabRecommendationStrip({
	coordinates,
	filmFormatId,
	filmProcessId,
	onOpenLab,
}: {
	coordinates: { lat: number; lng: number } | null;
	filmFormatId: number | null;
	filmProcessId: number | null;
	onOpenLab: (labId: number) => void;
}) {
	const params = {
		lat: coordinates?.lat,
		lng: coordinates?.lng,
		radiusKm: coordinates ? RADIUS_KM : undefined,
		filmFormatId,
		filmProcessId,
	};
	const recommendations = useQuery({
		queryKey: ["photographer", "lab-recommendations", params],
		queryFn: () => photographerApi.labRecommendations(params),
		staleTime: 5 * 60_000,
		retry: false,
	});

	// Recommendations are optional: the full lab list below still works without them.
	if (recommendations.isError) return null;
	const data = recommendations.data;
	if (data && data.items.length === 0 && !data.notice) return null;

	return (
		<section aria-labelledby="lab-recommendations-title" className="mb-6">
			<h2 id="lab-recommendations-title" className="mb-2 flex items-center gap-2 text-lg font-semibold">
				<Sparkles className="size-4 text-primary" aria-hidden="true" /> Gợi ý cho bạn
			</h2>
			<RecommendationCriteria />
			{data?.notice ? <p className="mb-2 text-sm text-muted-foreground">{data.notice}</p> : null}
			{data?.radiusExpandedTo ? (
				<p className="mb-2 text-sm text-muted-foreground">Đã mở rộng bán kính tới {data.radiusExpandedTo} km.</p>
			) : null}
			{!data ? (
				<div role="status" aria-label="Đang tải gợi ý" className="flex gap-3 overflow-hidden">
					<Skeleton className="h-44 w-72 shrink-0 rounded-xl" />
					<Skeleton className="h-44 w-72 shrink-0 rounded-xl" />
				</div>
			) : (
				<ul className="m-0 flex list-none snap-x gap-3 overflow-x-auto p-0 pb-2">
					{data.items.map((lab) => (
						<li key={lab.labId} className="flex w-72 shrink-0 snap-start flex-col gap-2 rounded-xl border border-border bg-surface p-4">
							<div className="flex items-start justify-between gap-2">
								<h3 className="m-0 text-base font-semibold">{lab.name}</h3>
								<Badge variant="secondary" title="Điểm phù hợp (0–100)">{Math.round(lab.score)}/100</Badge>
							</div>
							<p className="m-0 flex items-start gap-1.5 text-xs text-muted-foreground">
								<MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
								<span>
									{lab.address || "Đang cập nhật địa chỉ"}
									{lab.distanceKm != null ? ` · ${lab.distanceKm.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} km` : ""}
								</span>
							</p>
							{lab.reason ? <p className="m-0 text-sm">{lab.reason}</p> : null}
							<p className="m-0 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
								{lab.averageRating != null ? (
									<span className="inline-flex items-center gap-1"><Star className="size-3" aria-hidden="true" />{lab.averageRating.toFixed(1)}</span>
								) : null}
								{lab.onTimeRate != null ? <span>Đúng hạn {Math.round(lab.onTimeRate * 100)}%</span> : null}
								{lab.minPriceVnd != null ? <span>Từ {formatMoney(lab.minPriceVnd)}</span> : null}
							</p>
							<Button type="button" size="sm" variant="outline" className="mt-auto self-start" aria-label={`Xem lab ${lab.name}`} onClick={() => onOpenLab(lab.labId)}>
								Xem lab <ArrowRight className="size-3.5" aria-hidden="true" />
							</Button>
						</li>
					))}
				</ul>
			)}
			{data?.fallback ? <p className="m-0 text-xs text-muted-foreground">Lý do gợi ý được tạo tự động.</p> : null}
		</section>
	);
}

/** UC18: explains how the suggestions are scored; static content, loaded only when opened. */
function RecommendationCriteria() {
	const [open, setOpen] = useState(false);
	const criteria = useQuery({
		queryKey: ["ai", "lab-recommendation-criteria"],
		queryFn: () => photographerApi.labRecommendationCriteria(),
		enabled: open,
		staleTime: Infinity,
	});
	const data = criteria.data;

	return (
		<details className="mb-3 text-sm" onToggle={(event) => setOpen(event.currentTarget.open)}>
			<summary className="cursor-pointer text-muted-foreground underline-offset-2 hover:underline">
				Gợi ý dựa trên những gì?
			</summary>
			<div className="mt-2 grid gap-2 rounded-lg border border-border bg-surface p-3">
				{criteria.isError ? (
					<p className="text-destructive">{errorMessage(criteria.error)}</p>
				) : !data ? (
					<Skeleton className="h-16 w-full" />
				) : (
					<>
						<ul className="grid gap-1.5">
							{data.criteria.map((item, index) => (
								<li key={item.code ?? index}>
									<strong>{item.label ?? item.code}</strong>
									{item.weight != null ? <span className="text-muted-foreground"> · trọng số {Math.round(item.weight)}%</span> : null}
									{item.description ? <p className="text-muted-foreground">{item.description}</p> : null}
								</li>
							))}
						</ul>
						{data.missingLocationRule ? <p className="text-muted-foreground">{data.missingLocationRule}</p> : null}
						{data.neutralRule ? <p className="text-muted-foreground">{data.neutralRule}</p> : null}
						{data.aiRole ? <p className="text-muted-foreground">{data.aiRole}</p> : null}
					</>
				)}
			</div>
		</details>
	);
}
