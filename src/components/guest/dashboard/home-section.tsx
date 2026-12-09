"use client";

import {
	AlertCircle,
	ArrowRight,
	ArrowUpRight,
	Camera,
	FlaskConical,
	Images,
	MapPin,
	RefreshCw,
	Sparkles,
	Store,
	Truck,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { FilmArtwork } from "@/components/shared/media/film-artwork";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import type { Section } from "@/components/shared/model";
import { Button } from "@/components/ui/button";

type PublicLabSummary = {
	id: number;
	labName: string;
	addressLine: string;
	district: string;
	province: string;
	coverImageUrl: string | null;
	minPriceVnd: number;
	distanceKm: number | null;
};

type PublicLabPage = {
	content: PublicLabSummary[];
	totalElements: number;
};

const money = new Intl.NumberFormat("vi-VN", {
	style: "currency",
	currency: "VND",
	maximumFractionDigits: 0,
});

async function fetchFeaturedLabs(): Promise<PublicLabPage> {
	const response = await fetch(
		"/api/public/film-labs?page=0&size=3&sort=price",
		{ cache: "no-store" },
	);
	const payload = (await response.json().catch(() => null)) as
		| (PublicLabPage & { message?: string })
		| null;
	if (!response.ok || !payload || !Array.isArray(payload.content)) {
		throw new Error(
			payload?.message || "Không tải được danh sách Film Lab nổi bật.",
		);
	}
	return payload;
}

export function HomeSection({
	onSelect,
}: {
	account?: unknown;
	guest?: boolean;
	onSelect: (section: Section) => void;
	onBook?: (id: string) => void;
}) {
	const {
		data,
		isPending: loading,
		isError,
		error: queryError,
		refetch,
	} = useQuery({
		queryKey: ["public-featured-labs"],
		queryFn: fetchFeaturedLabs,
	});

	const labs = data?.content.slice(0, 3) ?? [];
	const totalLabs =
		typeof data?.totalElements === "number"
			? data.totalElements
			: data?.content
				? data.content.length
				: null;
	const error = isError
		? queryError instanceof Error
			? queryError.message
			: "Không tải được danh sách Film Lab nổi bật."
		: "";

	return (
		<div className="guest-home-stack">
			<section className="welcome-row">
				<div>
					<p className="eyebrow">FILMLINK · CỘNG ĐỒNG PHIM ANALOG</p>
					<h1>
						Tráng phim dễ dàng,
						<br className="desktop-break" /> giữ kỷ niệm lâu hơn.
					</h1>
					<p className="welcome-copy">
						Tìm nơi tráng phù hợp và khám phá cộng đồng ảnh analog ngay cả khi
						chưa đăng nhập.
					</p>
				</div>
				<Link href="/login" className="welcome-profile">
					<span className="user-avatar user-avatar--large">FL</span>
					<span>
						<strong>Tham gia FilmLink</strong>
						<small>Lưu đơn hàng và cuộn phim</small>
					</span>
					<ArrowUpRight aria-hidden="true" />
				</Link>
			</section>

			<section className="guest-hero-group">
				<div className="film-hero">
					<div className="film-hero__copy">
						<span className="hero-kicker">
							<Sparkles aria-hidden="true" /> Mọi cuộn phim đều đáng được nâng
							niu
						</span>
						<h2>
							Chụp xong rồi,
							<br />
							để FilmLink lo.
						</h2>
						<p>
							Tìm nơi tráng phim hợp gu, theo dõi hành trình từng cuộn và nhận
							ảnh thật dễ dàng.
						</p>
						<Button
							type="button"
							className="hero-button"
							onClick={() => onSelect("services")}
						>
							Tìm dịch vụ tráng phim <ArrowRight data-icon="inline-end" />
						</Button>
						<span className="hero-footnote tabular-nums">
							<MapPin aria-hidden="true" />{" "}
							{totalLabs !== null
								? `${totalLabs} lab ảnh phim tại Việt Nam`
								: "Mạng lưới lab ảnh phim tại Việt Nam"}
						</span>
					</div>
					<FilmArtwork />
				</div>

				<div className="quick-section" aria-label="Lối tắt">
					<button
						className="quick-card quick-card--service"
						type="button"
						onClick={() => onSelect("services")}
					>
						<span className="quick-card__icon">
							<Camera aria-hidden="true" />
						</span>
						<span className="quick-card__body">
							<strong>Đặt tráng phim</strong>
							<small>Chọn lab và gửi cuộn phim của bạn</small>
						</span>
						<ArrowUpRight aria-hidden="true" className="quick-card__arrow" />
					</button>
					<button
						className="quick-card quick-card--ai"
						type="button"
						onClick={() => onSelect("assistant")}
					>
						<span className="quick-card__icon">
							<Sparkles aria-hidden="true" />
						</span>
						<span className="quick-card__body">
							<strong>Hỏi FilmLink AI</strong>
							<small>Đăng nhập để dùng FilmLink AI</small>
						</span>
						<ArrowUpRight aria-hidden="true" className="quick-card__arrow" />
					</button>
				</div>
			</section>

			<section className="section-block" aria-labelledby="guest-featured-labs">
				<div className="section-heading">
					<div>
						<p className="eyebrow">BẮT ĐẦU TỪ ĐÂY</p>
						<h2 id="guest-featured-labs">Dịch vụ được yêu thích</h2>
					</div>
					<button
						className="text-link"
						type="button"
						onClick={() => onSelect("services")}
					>
						Xem tất cả <ArrowRight aria-hidden="true" />
					</button>
				</div>

				{loading ? (
					<div className="guest-featured-grid" aria-busy="true">
						{[0, 1, 2].map((index) => (
							<div key={index} className="guest-lab-skeleton">
								<div className="guest-lab-skeleton__media" />
								<div className="guest-lab-skeleton__body">
									<div className="guest-lab-skeleton__line guest-lab-skeleton__line--short" />
									<div className="guest-lab-skeleton__line" />
									<div className="guest-lab-skeleton__line guest-lab-skeleton__line--mid" />
								</div>
							</div>
						))}
					</div>
				) : error ? (
					<div className="guest-featured-error" role="alert">
						<div>
							<AlertCircle aria-hidden="true" />
							<div>
								<strong>Chưa tải được Film Lab nổi bật</strong>
								<p>{error}</p>
							</div>
						</div>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => void refetch()}
						>
							<RefreshCw aria-hidden="true" /> Thử lại
						</Button>
					</div>
				) : labs.length === 0 ? (
					<div className="empty-state">
						<FlaskConical aria-hidden="true" />
						<strong>Chưa có Film Lab công khai</strong>
						<span>Vui lòng quay lại sau hoặc xem toàn bộ danh mục dịch vụ.</span>
					</div>
				) : (
					<div className="guest-featured-grid">
						{labs.map((lab) => {
							const location = [lab.addressLine, lab.district, lab.province]
								.filter(Boolean)
								.join(", ");
							return (
								<article key={lab.id} className="guest-featured-card">
									<button
										type="button"
										className="guest-featured-card__media"
										onClick={() => onSelect("services")}
										aria-label={`Xem dịch vụ tại ${lab.labName}`}
									>
										{lab.coverImageUrl ? (
											<SignedMediaImage
												src={lab.coverImageUrl}
												alt={lab.labName}
												className="absolute inset-0"
												sizes="(max-width: 760px) 100vw, 33vw"
											/>
										) : (
											<FlaskConical aria-hidden="true" />
										)}
									</button>
									<div className="guest-featured-card__body">
										<div className="guest-featured-card__meta">
											<span className="guest-featured-card__tag">
												{lab.province || "Film Lab"}
											</span>
											{lab.distanceKm != null && (
												<span className="guest-featured-card__distance tabular-nums">
													{lab.distanceKm.toFixed(1)} km
												</span>
											)}
										</div>
										<h3>{lab.labName}</h3>
										<p>
											<MapPin aria-hidden="true" />
											<span>{location || "Đang cập nhật địa chỉ"}</span>
										</p>
										<div className="guest-featured-card__footer">
											<strong className="tabular-nums">
												Từ {money.format(lab.minPriceVnd)}
											</strong>
											<button
												type="button"
												className="text-link"
												onClick={() => onSelect("services")}
											>
												Chọn gói <ArrowRight aria-hidden="true" />
											</button>
										</div>
									</div>
								</article>
							);
						})}
					</div>
				)}
			</section>

			<section
				className="section-block guest-how-it-works"
				aria-labelledby="guest-how-it-works-title"
			>
				<div className="section-heading">
					<div>
						<p className="eyebrow">QUY TRÌNH TRÁNG PHIM</p>
						<h2 id="guest-how-it-works-title">Cách FilmLink hoạt động</h2>
					</div>
					<button
						className="text-link"
						type="button"
						onClick={() => onSelect("services")}
					>
						Tìm lab ngay <ArrowRight aria-hidden="true" />
					</button>
				</div>
				<div className="guest-steps-grid">
					<article className="guest-step-card">
						<div className="guest-step-card__head">
							<span className="guest-step-card__num tabular-nums">01</span>
							<Store aria-hidden="true" />
						</div>
						<strong>Chọn lab &amp; gói tráng</strong>
						<p>
							So sánh giá, quy trình C-41/BW/ECN-2 và thời gian trả ảnh từ các
							lab uy tín.
						</p>
					</article>
					<article className="guest-step-card">
						<div className="guest-step-card__head">
							<span className="guest-step-card__num tabular-nums">02</span>
							<Truck aria-hidden="true" />
						</div>
						<strong>Gửi phim &amp; theo dõi tiến độ</strong>
						<p>
							Cập nhật từng chặng từ lúc lab nhận cuộn đến khi tráng và scan
							hoàn tất.
						</p>
					</article>
					<article className="guest-step-card">
						<div className="guest-step-card__head">
							<span className="guest-step-card__num tabular-nums">03</span>
							<Images aria-hidden="true" />
						</div>
						<strong>Nhận ảnh scan &amp; lưu trữ số</strong>
						<p>
							Tải ảnh chất lượng cao, lưu thông số cuộn phim và chia sẻ cùng
							cộng đồng.
						</p>
					</article>
				</div>
			</section>

			<section
				className="section-block guest-partner-banner"
				aria-label="Dành cho chủ Film Lab"
			>
				<div className="guest-partner-banner__copy">
					<span className="guest-partner-banner__icon">
						<FlaskConical aria-hidden="true" />
					</span>
					<div>
						<p className="eyebrow">DÀNH CHO CHỦ LAB</p>
						<strong>Bạn đang vận hành Film Lab?</strong>
						<small>
							Đăng ký trở thành đối tác để tiếp cận cộng đồng chụp phim analog.
						</small>
					</div>
				</div>
				<Link href="/open-lab" className="guest-partner-banner__cta">
					Mở Film Lab <ArrowUpRight aria-hidden="true" />
				</Link>
			</section>
		</div>
	);
}
