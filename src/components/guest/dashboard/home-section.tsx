"use client";

import {
	AlertCircle,
	ArrowRight,
	ArrowUpRight,
	Camera,
	Check,
	MapPin,
	Plus,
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
import { SiteOwner } from "./site-owner";
import { VietnamFilmReel } from "./vietnam-film-reel";
import { REEL_PHOTOS, type ReelPhoto } from "./vietnam-film-reel-data";

const HERO_PRINTS: { photo: ReelPhoto; caption: string }[] = [
	{ photo: REEL_PHOTOS.muiNe, caption: "đồi cát Mũi Né" },
	{ photo: REEL_PHOTOS.fansipan, caption: "biển mây Fansipan" },
	{ photo: REEL_PHOTOS.phuQuoc, caption: "hoàng hôn Phú Quốc" },
];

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
		title: "Trợ lý FPT-Film AI",
		description: "Được gợi ý về phim và cách chụp. Cần đăng nhập để dùng.",
		icon: Sparkles,
	},
] as const;

const STEPS = [
	{
		title: "Chọn lab và gói tráng",
		description:
			"So sánh giá, quy trình C-41, đen trắng, ECN-2 và thời gian trả ảnh giữa các lab.",
	},
	{
		title: "Gửi phim và theo dõi",
		description:
			"Cập nhật từng chặng từ lúc lab nhận cuộn đến khi tráng và scan hoàn tất.",
	},
	{
		title: "Nhận ảnh và lưu trữ",
		description:
			"Tải ảnh scan, lưu thông số cuộn phim và chia sẻ cùng cộng đồng.",
	},
];

// Thẻ minh họa hành trình một cuộn phim (không phải dữ liệu thật).
const TRACKING = [
	{ label: "Đã gửi phim", done: true },
	{ label: "Lab đã nhận cuộn", done: true },
	{ label: "Đang tráng", done: true },
	{ label: "Đang scan", current: true },
	{ label: "Ảnh sẵn sàng để tải" },
];

const PROCESSES = [
	{
		code: "C-41",
		name: "Phim màu âm bản",
		description:
			"Quy trình phổ biến nhất, dành cho phần lớn phim màu bạn mua ở tiệm. Gần như lab nào cũng nhận.",
		examples: "Kodak Gold, Kodak Portra, Fujifilm 200",
		tone: "marigold",
	},
	{
		code: "B&W",
		name: "Phim đen trắng",
		description:
			"Tráng bằng hóa chất riêng cho phim đen trắng. Nhiều lab tráng theo mẻ nên thời gian trả ảnh có thể lâu hơn.",
		examples: "Ilford HP5 Plus, Kodak Tri-X",
		tone: "ink",
	},
	{
		code: "ECN-2",
		name: "Phim điện ảnh",
		description:
			"Phim quay phim được cắt ra cuộn 35mm, cần tẩy lớp remjet trước khi tráng. Không phải lab nào cũng nhận.",
		examples: "Kodak Vision3 250D, 500T",
		tone: "persimmon",
	},
] as const;

const FAQ = [
	{
		q: "Lần đầu gửi phim, tôi bắt đầu từ đâu?",
		a: "Vào Đặt dịch vụ, chọn một lab gần bạn hoặc hợp giá, rồi chọn gói tráng và scan. Đơn hàng sẽ hướng dẫn cách gửi cuộn phim đến lab.",
	},
	{
		q: "Bao lâu thì tôi nhận được ảnh?",
		a: "Tùy lab và quy trình. Thời gian trả ảnh dự kiến hiện trong từng gói, nên bạn có thể so sánh trước khi đặt.",
	},
	{
		q: "Ảnh scan nằm ở đâu?",
		a: "Khi lab scan xong, ảnh nằm trong đơn hàng của bạn. Bạn tải về được và lưu lại thông số của cuộn phim đó.",
	},
	{
		q: "Phim hết hạn có tráng được không?",
		a: "Thường vẫn tráng được, nhưng màu và độ tương phản có thể lệch. Hỏi lab trước khi gửi để họ xử lý phù hợp.",
	},
	{
		q: "Tôi có cần tài khoản không?",
		a: "Xem lab và cộng đồng thì không cần. Đặt tráng phim, theo dõi đơn và dùng Trợ lý FPT-Film AI thì cần đăng nhập.",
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
			{/* 1. Hero: tiêu đề + dải phim Việt Nam */}
			<section className={`${styles.band} ${styles.hero}`} aria-labelledby="home-title">
				<div className={`${styles.inner} ${styles.heroInner}`}>
					<h1 id="home-title" className={styles.title}>
						<span>Tráng phim,</span>
						<span className={styles.accent}>trọn kỷ niệm</span>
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
					{/* Ảnh in dán băng keo, nằm gọn phía trên dải phim. */}
					<div className={styles.heroPrints}>
						{HERO_PRINTS.map(({ photo, caption }) => (
							<figure key={photo.src} className={styles.print}>
								<span className={styles.photo}>
									<Image src={photo.src} alt={photo.alt} fill sizes="(max-width: 760px) 1px, 21rem" style={{ objectPosition: photo.focus }} />
								</span>
								<figcaption>{caption}</figcaption>
							</figure>
						))}
					</div>
				</div>
				<VietnamFilmReel />
			</section>

			{/* 2. Lab trên nền tảng, xếp như khung trên dải phim */}
			<section className={`${styles.band} ${styles.filmBand}`} aria-labelledby="home-partners">
				<div className={styles.inner}>
					<div className={styles.split}>
						<h2 id="home-partners">
							{totalLabs ? `${totalLabs} Film Lab đang nhận phim` : "Film Lab trên FPT-Film"}
						</h2>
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
										<strong>{lab.labName}</strong>
										<small>{lab.province || "Đang cập nhật"}</small>
									</button>
								</li>
							))}
						</ul>
					)}
				</div>
			</section>

			{/* 3. Giới thiệu */}
			<section className={styles.band} aria-labelledby="home-about">
				<div className={`${styles.inner} ${styles.media}`}>
					<figure className={styles.print}>
						<span className={styles.photo}>
							<Image src="/images/home/negative-strips.jpg" alt="Các dải phim âm bản đặt trên bàn sáng" fill sizes="(max-width: 900px) 100vw, 40vw" />
						</span>
						<figcaption>cuộn vừa tráng xong, còn thơm mùi hóa chất</figcaption>
					</figure>
					<div>
						<h2 id="home-about">Giữ trọn từng khung hình</h2>
						<p>
							Từ cuộn phim vừa chụp xong đến file scan lưu trong tài khoản,
							FPT-Film giúp bạn biết phim đang ở đâu và đang được xử lý thế nào.
						</p>
						<button type="button" className={`${styles.pill} ${styles.solid}`} onClick={() => onSelect("services")}>
							Xem dịch vụ <ArrowUpRight aria-hidden="true" />
						</button>
					</div>
				</div>
			</section>

			{/* 4. Các bước + thẻ theo dõi cuộn phim (minh họa) */}
			<section className={`${styles.band} ${styles.tint}`} aria-labelledby="home-steps">
				<div className={`${styles.inner} ${styles.media}`}>
					<div>
						<h2 id="home-steps">Biết cuộn phim đang ở đâu</h2>
						<p>Ba bước từ cuộn phim đến bức ảnh.</p>
						<ol className={styles.steps}>
							{STEPS.map((step, index) => (
								<li key={step.title}>
									<span className="tabular-nums" aria-hidden="true">{index + 1}</span>
									<div>
										<h3>{step.title}</h3>
										<p>{step.description}</p>
									</div>
								</li>
							))}
						</ol>
					</div>
					<figure className={styles.tracker} aria-label="Minh họa theo dõi một cuộn phim">
						<figcaption>
							<small>Minh họa</small>
							<strong>Kodak Gold 200, 36 kiểu</strong>
							<span>Tráng C-41 và scan</span>
						</figcaption>
						<ol>
							{TRACKING.map((stage) => (
								<li
									key={stage.label}
									className={stage.done ? styles.done : stage.current ? styles.current : undefined}
									aria-current={stage.current ? "step" : undefined}
								>
									<i aria-hidden="true">{stage.done && <Check />}</i>
									{stage.label}
								</li>
							))}
						</ol>
					</figure>
				</div>
			</section>

			{/* 5. Quy trình tráng */}
			<section className={styles.band} aria-labelledby="home-process">
				<div className={styles.inner}>
					<div className={styles.heading}>
						<div>
							<h2 id="home-process">Chọn quy trình tráng</h2>
							<p>Mỗi loại phim cần một quy trình riêng. Xem tên in trên hộp phim của bạn.</p>
						</div>
						<button type="button" className={`${styles.pill} ${styles.outline}`} onClick={() => onSelect("services")}>
							Tìm lab theo quy trình <ArrowUpRight aria-hidden="true" />
						</button>
					</div>
					<ul className={styles.processes}>
						{PROCESSES.map((process) => (
							<li key={process.code} className={styles[process.tone]}>
								<b>{process.code}</b>
								<h3>{process.name}</h3>
								<p>{process.description}</p>
								<small>Ví dụ: {process.examples}</small>
							</li>
						))}
					</ul>
				</div>
			</section>

			{/* 6. Lab giá tốt: thẻ như ảnh in */}
			<section className={`${styles.band} ${styles.tint}`} aria-labelledby="home-featured">
				<div className={styles.inner}>
					<div className={styles.heading}>
						<div>
							<h2 id="home-featured">Film Lab giá tốt</h2>
							<p>Sắp xếp theo giá khởi điểm.</p>
						</div>
						<button type="button" className={`${styles.pill} ${styles.outline}`} onClick={() => onSelect("services")}>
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

			{/* 7. Dịch vụ */}
			<section className={styles.band} aria-labelledby="home-services">
				<div className={styles.inner}>
					<div className={styles.centered}>
						<h2 id="home-services">FPT-Film có gì cho bạn</h2>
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

			{/* 8. Hỏi đáp */}
			<section className={`${styles.band} ${styles.tint}`} aria-labelledby="home-faq">
				<div className={`${styles.inner} ${styles.faq}`}>
					<div>
						<h2 id="home-faq">Câu hỏi khi gửi cuộn đầu tiên</h2>
						<p>Chưa thấy câu trả lời? Hỏi Trợ lý FPT-Film AI sau khi đăng nhập.</p>
					</div>
					<div className={styles.faqList}>
						{FAQ.map((item) => (
							<details key={item.q}>
								<summary>
									{item.q}
									<Plus aria-hidden="true" />
								</summary>
								<p>{item.a}</p>
							</details>
						))}
					</div>
				</div>
			</section>

			{/* 9. Chủ lab */}
			<section className={`${styles.band} ${styles.marigoldBand}`} aria-labelledby="home-owner">
				<div className={`${styles.inner} ${styles.media}`}>
					<figure className={`${styles.print} ${styles.tiltRight}`}>
						<span className={styles.photo}>
							<Image src="/images/home/film-shelf.jpg" alt="Kệ trưng bày phim tại cửa hàng" fill sizes="(max-width: 900px) 100vw, 40vw" />
						</span>
					</figure>
					<div>
						<h2 id="home-owner">Bạn đang vận hành Film Lab?</h2>
						<p>Đăng ký trở thành đối tác để tiếp cận cộng đồng chụp phim analog.</p>
						<Link href="/open-lab" className={`${styles.pill} ${styles.inkPill}`}>
							Mở Film Lab <ArrowUpRight aria-hidden="true" />
						</Link>
					</div>
				</div>
			</section>

			<footer className={`${styles.band} ${styles.filmBand} ${styles.footer}`}>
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
					<SiteOwner />
				</div>
			</footer>
		</div>
	);
}
