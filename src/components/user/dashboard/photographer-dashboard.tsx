"use client";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowUpRight, Check, MapPin, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { SiteOwner } from "@/components/guest/dashboard/site-owner";
import { VietnamFilmReel } from "@/components/guest/dashboard/vietnam-film-reel";
import home from "@/components/guest/dashboard/home-section.module.css";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { OrderStatusBadge } from "@/components/shared/status/status-badge";
import { isExpertRole } from "@/lib/expert-access";
import { formatDateOnly, formatMoney } from "@/lib/format";
import {
	errorMessage,
	isPhotographerRole,
	photographerApi,
	type ArchiveSummary,
	type OrderStatus,
	type OrderSummary,
} from "@/lib/photographer-api";
import { useUserWorkspace } from "../user-workspace";
import styles from "./photographer-dashboard.module.css";

const finished = new Set<OrderStatus>(["DELIVERED", "CLOSED", "CANCELLED"]);

const MILESTONES = ["Lab xác nhận đơn", "Lab nhận phim", "Tráng và scan", "Bàn giao"];

/** Chặng hiện tại của đơn trong MILESTONES. Trạng thái không có ở đây (ví dụ tạm ngưng) thì không vẽ chặng. */
const MILESTONE_BY_STATUS: Partial<Record<OrderStatus, number>> = {
	AWAITING_PAYMENT: 0,
	AWAITING_LAB_CONFIRMATION: 0,
	AWAITING_FILM: 1,
	AWAITING_MACHINE_ASSIGNMENT: 2,
	IN_PROCESSING: 2,
	AWAITING_TOP_UP: 2,
	READY_FOR_HANDOVER: 3,
};

const EXPLORE = [
	{
		href: "/archive",
		title: "Kho ảnh số",
		description: "Xem lại ảnh scan và thông số của từng cuộn.",
		image: "/images/auth/slides/instant-photos.jpg",
		focus: "50% 72%",
	},
	{
		href: "/marketplace",
		title: "Chợ ký gửi",
		description: "Tìm máy ảnh cũ hoặc ký gửi máy của bạn.",
		image: "/images/home/film-camera.jpg",
		focus: "50% 68%",
	},
	{
		href: "/community",
		title: "Cộng đồng phim",
		description: "Xem ảnh và trò chuyện với người cùng mê phim.",
		image: "/images/auth/slides/picnic-friends.jpg",
		focus: "50% 30%",
	},
	{
		href: "/ai-support",
		title: "Trợ lý FilmLink AI",
		description: "Hỏi về loại phim, push/pull và cách chụp.",
		image: "/images/auth/slides/red-pentax.jpg",
		focus: "50% 38%",
	},
];

// Ảnh minh họa cho lab chưa đăng ảnh bìa.
const LAB_FALLBACKS = [1, 2, 3].map((n) => `/images/home/lab-fallback-${n}.jpg`);

const dueDate = (order: OrderSummary) => order.promisedReturnAt || order.expectedReturnAt;
const orderPrice = (order: OrderSummary) => order.finalTotalVnd ?? order.estimatedTotalVnd;

export function PhotographerDashboard() {
	const router = useRouter();
	const { account, accountLoaded } = useUserWorkspace();
	const canAccess = accountLoaded && isPhotographerRole(account?.role);
	const expert = isExpertRole(account?.role);

	const ordersQuery = useQuery({
		queryKey: ["photographer", "orders", { page: 0, size: 20 }],
		queryFn: () => photographerApi.orders({ page: 0, size: 20 }),
		enabled: canAccess,
	});
	const labsQuery = useQuery({
		queryKey: ["photographer", "featured-labs", { page: 0, size: 3, sort: "price" }],
		queryFn: () => photographerApi.labs({ page: 0, size: 3, sort: "price" }),
		enabled: canAccess,
	});
	const archiveQuery = useQuery({
		queryKey: ["photographer", "archive", { page: 0 }],
		queryFn: () => photographerApi.archive(0),
		enabled: canAccess,
	});

	const orders = useMemo(() => ordersQuery.data?.content ?? [], [ordersQuery.data]);
	const activeOrders = useMemo(() => orders.filter((order) => !finished.has(order.status)), [orders]);
	const labs = labsQuery.data?.content ?? [];
	const rolls = archiveQuery.data?.content ?? [];

	if (!accountLoaded) {
		return (
			<div className={home.home} data-landing>
				<p className={styles.loading} role="status">Đang tải tài khoản…</p>
			</div>
		);
	}
	if (!canAccess) {
		return (
			<div className="empty-state">
				<strong>Khu vực này chỉ dành cho tài khoản Photographer.</strong>
			</div>
		);
	}

	const fullName = account?.fullName?.trim() || "bạn";
	const currentOrder = activeOrders[0];
	const total = ordersQuery.data?.totalElements ?? 0;

	return (
		<div className={home.home} data-landing>
			{/* 1. Lời chào + cuộn phim đang xử lý */}
			<section className={`${home.band} ${home.hero}`} aria-labelledby="dash-title">
				<div className={`${home.inner} ${styles.hero}`}>
					<div>
						<h1 id="dash-title" className={`${home.title} ${styles.title}`}>
							<span>Chào {fullName},</span>
							<span className={home.accent}>hôm nay chụp gì?</span>
						</h1>
						<p className={styles.lead}>
							{currentOrder
								? "Cuộn phim của bạn đang trên đường thành ảnh. Xem nó đến đâu, hoặc gửi thêm cuộn mới."
								: "Chụp xong cuộn nào thì gửi đi tráng cuộn đó. Chọn lab, gửi phim và nhận ảnh scan ngay trong tài khoản."}
						</p>
						<div className={styles.actions}>
							<Link href="/services" className={`${home.pill} ${home.solid}`}>
								Đặt tráng phim <ArrowUpRight aria-hidden="true" />
							</Link>
							<Link href="/orders" className={`${home.pill} ${home.outline}`}>
								Đơn hàng của tôi
							</Link>
						</div>
					</div>
					<div className={currentOrder ? `${styles.desk} ${styles.deskOrder}` : styles.desk}>
						{currentOrder ? (
							<>
								<Print
									className={`${styles.deskMain} ${styles.bare}`}
									src="/images/auth/slides/coastal-walk.jpg"
									alt="Nhóm bạn đi dạo trên con đường ven biển lúc nắng chiều"
									focus="50% 20%"
									sizes="(max-width: 900px) 80vw, 22rem"
									eager
								/>
								<OrderTracker order={currentOrder} />
							</>
						) : (
							<>
								<Print
									className={styles.deskMain}
									src="/images/auth/slides/canon-beach.jpg"
									alt="Máy ảnh phim đặt trên cát dưới chân cầu cảng"
									caption="nhớ mang theo máy"
									sizes="(max-width: 900px) 70vw, 24rem"
									eager
								/>
								<Print
									className={styles.deskSmall}
									src="/images/auth/slides/coastal-walk.jpg"
									alt="Nhóm bạn đi dạo trên con đường ven biển lúc nắng chiều"
									caption="nắng chiều"
									sizes="(max-width: 900px) 40vw, 13rem"
									eager
								/>
							</>
						)}
					</div>
				</div>
			</section>

			{/* 2. Ảnh scan của chính người dùng; chưa có thì mời xem dải phim Việt Nam */}
			{archiveQuery.isSuccess && rolls.length === 0 ? (
				<section className={`${home.band} ${home.tint}`} aria-labelledby="dash-rolls">
					<div className={home.inner}>
						<h2 id="dash-rolls">Khung hình đầu tiên đang chờ bạn</h2>
						<p>
							Ảnh scan của bạn sẽ nằm ở đây khi lab bàn giao cuộn đầu tiên. Trong
							lúc đó, mời bạn xem một cuộn chụp khắp Việt Nam.
						</p>
					</div>
					<VietnamFilmReel onCta={() => router.push("/services")} />
				</section>
			) : (
				<section className={`${home.band} ${home.filmBand}`} aria-labelledby="dash-rolls">
					<div className={home.inner}>
						<div className={home.heading}>
							<div>
								<h2 id="dash-rolls">Những cuộn vừa scan xong</h2>
								<p>Ảnh mới nhất trong kho của bạn.</p>
							</div>
							<Link href="/archive" className={`${home.pill} ${home.light}`}>
								Mở kho ảnh <ArrowUpRight aria-hidden="true" />
							</Link>
						</div>
						{archiveQuery.isError ? (
							<LoadError message={errorMessage(archiveQuery.error)} onRetry={() => void archiveQuery.refetch()} />
						) : archiveQuery.isPending ? (
							<p className={home.status} role="status">Đang tải kho ảnh…</p>
						) : (
							<ul className={styles.frames}>
								{rolls.slice(0, 4).map((roll) => (
									<li key={roll.archiveRollId}>
										<RollFrame roll={roll} />
									</li>
								))}
							</ul>
						)}
					</div>
				</section>
			)}

			{/* 3. Đơn gần đây */}
			<section className={home.band} aria-labelledby="dash-orders">
				<div className={`${home.inner} ${styles.orders}`}>
					<div>
						<h2 id="dash-orders">{orders.length ? "Đơn gần đây" : "Đơn tráng phim"}</h2>
						{ordersQuery.isError ? (
							<LoadError message={errorMessage(ordersQuery.error)} onRetry={() => void ordersQuery.refetch()} />
						) : ordersQuery.isPending ? (
							<p role="status">Đang tải đơn hàng…</p>
						) : orders.length ? (
							<>
								<p>
									{total} đơn tất cả,{" "}
									{activeOrders.length
										? `${activeOrders.length} đơn đang xử lý${ordersQuery.data.hasNext ? ` trong ${orders.length} đơn gần nhất` : ""}.`
										: "không có đơn nào đang xử lý."}
								</p>
								<ul className={styles.orderList}>
									{orders.slice(0, 3).map((order) => (
										<li key={order.id}>
											<Link href={`/orders/${order.id}`}>
												<span>
													<strong>{order.labName || "Film Lab"}</strong>
													<small>
														{order.orderCode}, {order.rollCount} cuộn
													</small>
												</span>
												<span className={styles.orderEnd}>
													<OrderStatusBadge value={order.status} />
													<small className="tabular-nums">
														{orderPrice(order) == null ? "Chưa chốt giá" : formatMoney(orderPrice(order))}
													</small>
												</span>
											</Link>
										</li>
									))}
								</ul>
								<Link href="/orders" className={`${home.pill} ${home.outline}`}>
									Xem tất cả đơn <ArrowUpRight aria-hidden="true" />
								</Link>
							</>
						) : (
							<>
								<p>
									Bạn chưa có đơn nào. Chọn một Film Lab, gửi cuộn phim và theo dõi
									từng chặng ngay tại đây.
								</p>
								<Link href="/services" className={`${home.pill} ${home.outline} ${styles.after}`}>
									Chọn Film Lab <ArrowUpRight aria-hidden="true" />
								</Link>
							</>
						)}
					</div>
					<Print
						className={styles.tilt}
						src="/images/home/darkroom.jpg"
						alt="Phòng tối sáng đèn đỏ, hai người đang tráng ảnh"
						caption="bên trong phòng tối"
						focus="50% 62%"
						sizes="(max-width: 900px) 100vw, 28rem"
					/>
				</div>
			</section>

			{/* 4. Film Lab */}
			<section className={`${home.band} ${home.tint}`} aria-labelledby="dash-labs">
				<div className={home.inner}>
					<div className={home.heading}>
						<div>
							<h2 id="dash-labs">Film Lab giá tốt</h2>
							<p>Sắp xếp theo giá khởi điểm.</p>
						</div>
						<Link href="/services" className={`${home.pill} ${home.outline}`}>
							Xem tất cả lab <ArrowUpRight aria-hidden="true" />
						</Link>
					</div>
					{labsQuery.isError ? (
						<LoadError message={errorMessage(labsQuery.error)} onRetry={() => void labsQuery.refetch()} />
					) : labsQuery.isPending ? (
						<p className={home.status} role="status">Đang tải danh sách Film Lab…</p>
					) : labs.length ? (
						<ul className={home.rail}>
							{labs.map((lab, index) => (
								<li key={lab.id}>
									<Link href={`/services?lab=${lab.id}`} className={`${home.card} ${styles.labCard}`}>
										<span className={home.cardMedia}>
											<SignedMediaImage
												src={lab.coverImageUrl}
												alt=""
												decorative
												className="absolute inset-0"
												sizes="(max-width: 760px) 80vw, 22rem"
												fallback={
													<>
														<Image src={LAB_FALLBACKS[index % LAB_FALLBACKS.length]} alt="" fill sizes="(max-width: 760px) 80vw, 22rem" />
														<em>Ảnh minh họa</em>
													</>
												}
											/>
										</span>
										<strong>{lab.labName}</strong>
										<small>
											<MapPin aria-hidden="true" />
											{[lab.district, lab.province].filter(Boolean).join(", ") || "Đang cập nhật địa chỉ"}
										</small>
										<b className="tabular-nums">Từ {formatMoney(lab.minPriceVnd)}</b>
									</Link>
								</li>
							))}
						</ul>
					) : (
						<p className={home.status}>Chưa có Film Lab nào đang nhận phim. Bạn quay lại sau nhé.</p>
					)}
				</div>
			</section>

			{/* 5. Các khu vực khác */}
			<section className={home.band} aria-labelledby="dash-explore">
				<div className={home.inner}>
					<h2 id="dash-explore">Khám phá FilmLink</h2>
					<ul className={styles.explore}>
						{EXPLORE.map((item) => (
							<li key={item.href}>
								<Link href={item.href}>
									<span className={styles.exploreMedia}>
										<Image src={item.image} alt="" fill sizes="(max-width: 900px) 50vw, 17rem" style={{ objectPosition: item.focus }} />
									</span>
									<strong>{item.title}</strong>
									<small>{item.description}</small>
								</Link>
							</li>
						))}
					</ul>
				</div>
			</section>

			{/* 6. Chuyên gia */}
			<section className={`${home.band} ${home.marigoldBand}`} aria-labelledby="dash-expert">
				<div className={`${home.inner} ${home.media}`}>
					<Print
						className={home.tiltRight}
						src="/images/auth/slides/smile-camera.jpg"
						alt="Nhiếp ảnh gia cầm máy ảnh, mỉm cười nhìn ra xa"
						sizes="(max-width: 900px) 100vw, 32rem"
					/>
					<div>
						<h2 id="dash-expert">{expert ? "Không gian chuyên gia của bạn" : "Bạn chụp phim đã lâu?"}</h2>
						<p>
							{expert
								? "Viết bài, mở sự kiện và cập nhật hồ sơ chuyên gia."
								: "Đăng ký làm chuyên gia nhiếp ảnh để viết bài và mở workshop cho cộng đồng."}
						</p>
						<Link href={expert ? "/expert" : "/expert-application"} className={`${home.pill} ${home.inkPill}`}>
							{expert ? "Mở không gian chuyên gia" : "Đăng ký chuyên gia"} <ArrowUpRight aria-hidden="true" />
						</Link>
					</div>
				</div>
			</section>

			<footer className={`${home.band} ${home.filmBand}`}>
				<div className={home.inner}>
					<SiteOwner />
				</div>
			</footer>
		</div>
	);
}

/** Ảnh in viền trắng, dán băng keo. */
function Print({
	src,
	alt,
	caption,
	sizes,
	focus,
	className = "",
	eager,
}: {
	src: string;
	alt: string;
	caption?: string;
	sizes: string;
	focus?: string;
	className?: string;
	eager?: boolean;
}) {
	return (
		<figure className={`${home.print} ${className}`}>
			<span className={home.photo}>
				<Image src={src} alt={alt} fill sizes={sizes} loading={eager ? "eager" : "lazy"} style={{ objectPosition: focus }} />
			</span>
			{caption && <figcaption>{caption}</figcaption>}
		</figure>
	);
}

function OrderTracker({ order }: { order: OrderSummary }) {
	const current = MILESTONE_BY_STATUS[order.status];
	const due = dueDate(order);
	return (
		<section className={`${home.tracker} ${styles.tracker}`} aria-label={`Tiến độ đơn ${order.orderCode}`}>
			<header>
				<OrderStatusBadge value={order.status} />
				<strong>{order.labName || "Film Lab"}</strong>
				<span>
					{order.orderCode}, {order.rollCount} cuộn
				</span>
			</header>
			{current !== undefined && (
				<ol>
					{MILESTONES.map((label, index) => (
						<li
							key={label}
							className={index < current ? home.done : index === current ? home.current : undefined}
							aria-current={index === current ? "step" : undefined}
						>
							<i aria-hidden="true">{index < current && <Check />}</i>
							{label}
						</li>
					))}
				</ol>
			)}
			<footer>
				<span>{due ? `Hẹn trả ${formatDateOnly(due)}` : "Chưa có ngày hẹn trả"}</span>
				<Link href={`/orders/${order.id}`}>Xem chi tiết</Link>
			</footer>
		</section>
	);
}

function RollFrame({ roll }: { roll: ArchiveSummary }) {
	const name = roll.filmStockName || `Cuộn ${roll.rollSequence}`;
	return (
		<Link href={`/archive/${roll.archiveRollId}`} className={styles.frame}>
			<span className={styles.frameMedia}>
				<SignedMediaImage
					src={roll.coverPreviewUrl}
					alt=""
					decorative
					className="absolute inset-0"
					sizes="(max-width: 900px) 50vw, 17rem"
					fallback={<em>Chưa có ảnh xem trước</em>}
				/>
			</span>
			<strong>{name}</strong>
			<small>
				{roll.labName}, {formatDateOnly(roll.deliveredAt)}
			</small>
		</Link>
	);
}

function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
	return (
		<div className={home.status} role="alert">
			<AlertCircle aria-hidden="true" />
			<span>{message}</span>
			<button type="button" className={`${home.pill} ${home.outline}`} onClick={onRetry}>
				Thử lại <RefreshCw aria-hidden="true" />
			</button>
		</div>
	);
}
