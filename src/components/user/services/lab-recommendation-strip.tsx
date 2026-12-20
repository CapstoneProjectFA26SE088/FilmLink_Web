"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { MapPin, Star } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatMoney } from "@/lib/format";
import { errorMessage, photographerApi } from "@/lib/photographer-api";

const RADIUS_KM = 10;

function formatKm(value: number) {
	return value.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
}

/**
 * Gợi ý lab trình bày như một dải phim: nền film base, lỗ răng cưa hai mép,
 * mỗi lab là một khung hình; chữ in mép phim (edge print) mang điểm phù hợp.
 */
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

	const notes = [
		data?.notice,
		data?.radiusExpandedTo ? `Không đủ lab trong ${RADIUS_KM} km nên đã mở rộng tới ${data.radiusExpandedTo} km.` : null,
	].filter(Boolean);

	return (
		<section aria-labelledby="lab-recommendations-title" className="lf-strip">
			<div className="lf-strip__head">
				<h2 id="lab-recommendations-title">Gợi ý cho bạn</h2>
				<p>
					{notes.length
						? notes.join(" ")
						: coordinates
							? "Dựa trên vị trí, bộ lọc đang chọn và đánh giá của photographer khác."
							: "Dựa trên bộ lọc đang chọn và đánh giá của photographer khác."}
				</p>
				<RecommendationCriteria />
			</div>

			{!data ? (
				<div role="status" aria-label="Đang tải gợi ý" className="lf-strip__reel">
					{[0, 1, 2].map((index) => (
						<div key={index} className="lf-frame" aria-hidden="true">
							<span className="lf-frame__edge">&nbsp;</span>
							<span className="lf-frame__body lf-frame__body--loading" />
						</div>
					))}
				</div>
			) : data.items.length ? (
				<ul className="lf-strip__reel">
					{data.items.map((lab) => (
						<li key={lab.labId} className="lf-frame">
							<span className="lf-frame__edge" aria-hidden="true">
								<span>KHỚP {Math.round(lab.score)}</span>
								{lab.distanceKm != null ? <span>{formatKm(lab.distanceKm)} KM</span> : null}
							</span>
							<button
								type="button"
								className="lf-frame__body"
								onClick={() => onOpenLab(lab.labId)}
								aria-label={`Xem lab ${lab.name}, điểm phù hợp ${Math.round(lab.score)} trên 100`}
							>
								<span className="lf-frame__name">{lab.name}</span>
								<span className="lf-frame__address">
									<MapPin aria-hidden="true" />
									{lab.address || "Đang cập nhật địa chỉ"}
								</span>
								{lab.reason ? <span className="lf-frame__reason">{lab.reason}</span> : null}
								<span className="lf-frame__facts">
									{lab.averageRating != null ? (
										<span>
											<Star aria-hidden="true" className="lf-star" />
											{lab.averageRating.toFixed(1)}
										</span>
									) : null}
									{lab.onTimeRate != null ? <span>Đúng hạn {Math.round(lab.onTimeRate * 100)}%</span> : null}
									{lab.minPriceVnd != null ? (
										<span className="lf-frame__price">Từ {formatMoney(lab.minPriceVnd)}</span>
									) : null}
								</span>
							</button>
						</li>
					))}
				</ul>
			) : null}

			{data?.fallback ? <p className="lf-strip__foot">Lý do gợi ý được tạo tự động.</p> : null}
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
		<details className="mt-2 text-sm" onToggle={(event) => setOpen(event.currentTarget.open)}>
			<summary className="w-fit cursor-pointer text-[color:var(--lf-film-ink)] underline underline-offset-4">
				Gợi ý dựa trên những gì?
			</summary>
			<div className="mt-2 grid gap-2 rounded-lg border border-border bg-surface p-3 text-foreground">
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
