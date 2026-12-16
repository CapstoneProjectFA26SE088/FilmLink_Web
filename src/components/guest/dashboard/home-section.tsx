"use client";

import {
	AlertCircle,
	ArrowRight,
	ArrowUpRight,
	Camera,
	MapPin,
	RefreshCw,
	Sparkles,
	UsersRound,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import Image from "next/image";
import Link from "next/link";
import { useRef } from "react";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import type { Section } from "@/components/shared/model";
import styles from "./home-section.module.css";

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
		"/api/public/film-labs?page=0&size=8&sort=price",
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

const SERVICES = [
	{
		section: "services",
		title: "Đặt tráng phim",
		description: "So sánh lab, chọn gói phù hợp và gửi cuộn phim của bạn.",
		icon: Camera,
	},
	{
		section: "community",
		title: "Cộng đồng phim",
		description: "Xem ảnh, đọc chia sẻ và gặp những người cùng mê phim.",
		icon: UsersRound,
	},
	{
		section: "assistant",
		title: "Trợ lý FilmLink AI",
		description: "Được gợi ý về phim và cách chụp. Cần đăng nhập để dùng.",
		icon: Sparkles,
	},
] as const;

const STEPS = [
	{
		title: "Chọn lab & gói tráng",
		description:
			"So sánh giá, quy trình C-41/BW/ECN-2 và thời gian trả ảnh giữa các lab.",
	},
	{
		title: "Gửi phim & theo dõi",
		description:
			"Cập nhật từng chặng từ lúc lab nhận cuộn đến khi tráng và scan hoàn tất.",
	},
	{
		title: "Nhận ảnh & lưu trữ",
		description:
			"Tải ảnh scan, lưu thông số cuộn phim và chia sẻ cùng cộng đồng.",
	},
];

// Ảnh minh họa cho lab chưa đăng ảnh bìa.
const LAB_FALLBACKS = [1, 2, 3].map((n) => `/images/home/lab-fallback-${n}.jpg`);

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
	const railRef = useRef<HTMLUListElement>(null);

	const labs = data?.content ?? [];
	const totalLabs = data?.totalElements ?? null;
	const error = isError
		? queryError instanceof Error
			? queryError.message
			: "Không tải được danh sách Film Lab nổi bật."
		: "";

	function nextLabs() {
		const rail = railRef.current;
		if (!rail) return;
		const atEnd = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
		rail.scrollTo({
			left: atEnd ? 0 : rail.scrollLeft + rail.clientWidth * 0.8,
			behavior: "smooth",
		});
	}

	const labsStatus = loading ? (
		<p className={styles.status} role="status">
			Đang tải danh sách Film Lab…
		</p>
	) : error ? (
		<div className={styles.status} role="alert">
			<AlertCircle aria-hidden="true" />
			<span>{error}</span>
			<button type="button" className={`${styles.pill} ${styles.light}`} onClick={() => void refetch()}>
				Thử lại <RefreshCw aria-hidden="true" />
			</button>
		</div>
	) : labs.length === 0 ? (
		<p className={styles.status}>Chưa có Film Lab công khai.</p>
	) : null;

	return (
		<div className={styles.home} data-landing>
			<section className={`${styles.band} ${styles.cream} ${styles.hero}`} aria-labelledby="home-title">
				<div className={styles.inner}>
					<h1 id="home-title" className={styles.title}>
						<span>
							Tráng phim <i aria-hidden="true" className={styles.titlePill} />
						</span>
						<span className={styles.accent}>
							Trọn kỷ niệm
							<Sparkles aria-hidden="true" className={styles.spark} />
						</span>
					</h1>
					<div className={styles.heroLead}>
						<p>
							Tìm nơi tráng phim hợp gu, theo dõi hành trình từng cuộn và nhận
							ảnh thật dễ dàng.
						</p>
						<button type="button" className={`${styles.pill} ${styles.solid}`} onClick={() => onSelect("services")}>
							Tìm dịch vụ tráng phim <ArrowUpRight aria-hidden="true" />
						</button>
					</div>
					<div className={styles.collage}>
						<div className={styles.collageSmall}>
							<Image src="/images/home/film-rolls.jpg" alt="Các cuộn phim màu 35mm" fill sizes="(max-width: 760px) 50vw, 20vw" loading="eager" />
						</div>
						<div className={styles.collageSmall}>
							<Image src="/images/home/film-camera.jpg" alt="Máy ảnh phim đặt trên bàn gỗ" fill sizes="(max-width: 760px) 50vw, 20vw" loading="eager" />
						</div>
						<div className={styles.collageLarge}>
							<Image src="/images/home/negative-coil.jpg" alt="Cuộn phim âm bản sau khi tráng" fill sizes="(max-width: 760px) 100vw, 40vw" loading="eager" fetchPriority="high" />
						</div>
					</div>
				</div>
			</section>

			<section className={`${styles.band} ${styles.blue}`} aria-labelledby="home-partners">
				<div className={styles.inner}>
					<div className={styles.split}>
						<h2 id="home-partners">Film Lab trên FilmLink</h2>
						<p>
							Những lab đang nhận tráng và scan phim trên nền tảng. Chọn một lab
							để xem gói dịch vụ và giá.
						</p>
					</div>
					{labsStatus ?? (
						<ul className={styles.wordmarks}>
							{labs.map((lab) => (
								<li key={lab.id}>
									<button type="button" onClick={() => onSelect("services")}>
										{lab.labName}
									</button>
								</li>
							))}
						</ul>
					)}
				</div>
			</section>

			<section className={styles.band} aria-labelledby="home-about">
				<div className={`${styles.inner} ${styles.media}`}>
					<div className={styles.photo}>
						<Image src="/images/home/negative-strips.jpg" alt="Các dải phim âm bản đặt trên bàn sáng" fill sizes="(max-width: 900px) 100vw, 40vw" />
					</div>
					<div>
						<h2 id="home-about">Giữ trọn từng khung hình</h2>
						<p>
							Từ cuộn phim vừa chụp xong đến file scan lưu trong tài khoản,
							FilmLink giúp bạn biết phim đang ở đâu và đang được xử lý thế nào.
						</p>
						<button type="button" className={`${styles.pill} ${styles.solid}`} onClick={() => onSelect("services")}>
							Xem dịch vụ <ArrowUpRight aria-hidden="true" />
						</button>
					</div>
				</div>
			</section>

			<section className={`${styles.band} ${styles.peach}`} aria-labelledby="home-steps">
				<div className={styles.inner}>
					<div className={styles.centered}>
						<h2 id="home-steps">Cách FilmLink hoạt động</h2>
						<p>Ba bước từ cuộn phim đến bức ảnh.</p>
					</div>
					<div className={styles.media}>
						<ol className={styles.steps}>
							{STEPS.map((step, index) => (
								<li key={step.title}>
									<span className="tabular-nums">BƯỚC 0{index + 1}</span>
									<h3>{step.title}</h3>
									<p>{step.description}</p>
								</li>
							))}
						</ol>
						<div className={styles.photo}>
							<Image src="/images/home/darkroom.jpg" alt="Kỹ thuật viên làm việc trong phòng tối" fill sizes="(max-width: 900px) 100vw, 40vw" />
						</div>
					</div>
				</div>
			</section>

			<section className={`${styles.band} ${styles.violet}`} aria-labelledby="home-featured">
				<div className={styles.inner}>
					<div className={styles.heading}>
						<div>
							<h2 id="home-featured">Film Lab giá tốt</h2>
							<p>Sắp xếp theo giá khởi điểm.</p>
						</div>
						<button type="button" className={`${styles.pill} ${styles.light}`} onClick={() => onSelect("services")}>
							Xem tất cả <ArrowUpRight aria-hidden="true" />
						</button>
					</div>
					{labsStatus ?? (
						<div className={styles.railWrap}>
							<ul className={styles.rail} ref={railRef}>
								{labs.map((lab, index) => (
									<li key={lab.id}>
										<button type="button" className={styles.card} onClick={() => onSelect("services")}>
											<span className={styles.cardMedia}>
												{lab.coverImageUrl ? (
													<SignedMediaImage src={lab.coverImageUrl} alt="" className="absolute inset-0" sizes="(max-width: 760px) 80vw, 25vw" />
												) : (
													<>
														<Image src={LAB_FALLBACKS[index % LAB_FALLBACKS.length]} alt="" fill sizes="(max-width: 760px) 80vw, 25vw" />
														<em>Ảnh minh họa</em>
													</>
												)}
											</span>
											<strong>{lab.labName}</strong>
											<small>
												<MapPin aria-hidden="true" />
												{[lab.district, lab.province].filter(Boolean).join(", ") || "Đang cập nhật địa chỉ"}
											</small>
											<b className="tabular-nums">Từ {money.format(lab.minPriceVnd)}</b>
										</button>
									</li>
								))}
							</ul>
							<button type="button" className={styles.railNext} onClick={nextLabs} aria-label="Xem thêm Film Lab">
								<ArrowRight aria-hidden="true" />
							</button>
						</div>
					)}
				</div>
			</section>

			<section className={styles.band} aria-labelledby="home-services">
				<div className={styles.inner}>
					<div className={styles.centered}>
						<h2 id="home-services">FilmLink có gì cho bạn</h2>
						<p>Một nơi cho việc tráng phim, chia sẻ ảnh và hỏi đáp.</p>
					</div>
					<div className={styles.services}>
						{SERVICES.map(({ section, title, description, icon: Icon }) => (
							<button key={section} type="button" onClick={() => onSelect(section)}>
								<Icon aria-hidden="true" />
								<strong>{title}</strong>
								<small>{description}</small>
							</button>
						))}
					</div>
				</div>
			</section>

			<section className={`${styles.band} ${styles.sun}`} aria-labelledby="home-numbers">
				<div className={`${styles.inner} ${styles.numbers}`}>
					<h2 id="home-numbers">FilmLink qua vài con số</h2>
					<dl>
						<div>
							<dt>Film Lab</dt>
							<dd className="tabular-nums">{totalLabs ?? "—"}</dd>
						</div>
						<div>
							<dt>Quy trình tráng</dt>
							<dd>3</dd>
						</div>
						<div>
							<dt>Bước để nhận ảnh</dt>
							<dd>{STEPS.length}</dd>
						</div>
					</dl>
				</div>
			</section>

			<section className={`${styles.band} ${styles.sky}`} aria-labelledby="home-owner">
				<div className={`${styles.inner} ${styles.media}`}>
					<div className={styles.photo}>
						<Image src="/images/home/film-shelf.jpg" alt="Kệ trưng bày phim tại cửa hàng" fill sizes="(max-width: 900px) 100vw, 40vw" />
					</div>
					<div>
						<h2 id="home-owner">Bạn đang vận hành Film Lab?</h2>
						<p>Đăng ký trở thành đối tác để tiếp cận cộng đồng chụp phim analog.</p>
						<Link href="/open-lab" className={`${styles.pill} ${styles.solid}`}>
							Mở Film Lab <ArrowUpRight aria-hidden="true" />
						</Link>
					</div>
				</div>
			</section>

			<footer className={`${styles.band} ${styles.navy} ${styles.footer}`}>
				<div className={styles.inner}>
					<div className={styles.footerTop}>
						<div>
							<h2>Sẵn sàng tráng cuộn phim tiếp theo?</h2>
							<Link href="/register" className={`${styles.pill} ${styles.light}`}>
								Tạo tài khoản <ArrowUpRight aria-hidden="true" />
							</Link>
						</div>
						<nav aria-label="Khám phá">
							<strong>Khám phá</strong>
							{SERVICES.map(({ section, title }) => (
								<button key={section} type="button" onClick={() => onSelect(section)}>
									{title}
								</button>
							))}
						</nav>
						<nav aria-label="Tài khoản và đối tác">
							<strong>Tham gia</strong>
							<Link href="/login">Đăng nhập</Link>
							<Link href="/register">Tạo tài khoản</Link>
							<Link href="/open-lab">Mở Film Lab</Link>
						</nav>
					</div>
					<p className={styles.copyright}>© {new Date().getFullYear()} FilmLink</p>
				</div>
			</footer>
		</div>
	);
}
