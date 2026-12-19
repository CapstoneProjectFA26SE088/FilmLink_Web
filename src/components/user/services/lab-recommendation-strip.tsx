"use client";

import { useQuery } from "@tanstack/react-query";
import { MapPin, Star } from "lucide-react";
import { formatMoney } from "@/lib/format";
import { photographerApi } from "@/lib/photographer-api";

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
