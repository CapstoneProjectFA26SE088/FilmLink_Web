"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Award, Camera, CheckCircle2, Clock3, MapPin, PackageCheck, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { OrderStatusBadge } from "@/components/shared/status/status-badge";
import { isExpertRole } from "@/lib/expert-access";
import { formatDate, formatMoney } from "@/lib/format";
import { useUserWorkspace } from "../user-workspace";
import { errorMessage, isPhotographerRole, photographerApi } from "@/lib/photographer-api";
import { OrderRow } from "../orders/photographer-orders";

const complete = new Set(["CLOSED", "DELIVERED"]);
const inactive = new Set(["CLOSED", "CANCELLED"]);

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

	const orders = useMemo(() => ordersQuery.data?.content ?? [], [ordersQuery.data]);
	const total = ordersQuery.data?.totalElements ?? 0;
	const featuredLabs = useMemo(() => labsQuery.data?.content ?? [], [labsQuery.data]);

	const counts = useMemo(
		() => ({
			active: orders.filter((order) => !inactive.has(order.status)).length,
			completed: orders.filter((order) => complete.has(order.status)).length,
		}),
		[orders],
	);
	const primaryActiveOrder = useMemo(
		() => orders.find((order) => !inactive.has(order.status)) ?? null,
		[orders],
	);
	const recent = useMemo(() => orders.slice(0, 3), [orders]);

	if (!accountLoaded) return <p>Đang tải tài khoản...</p>;
	if (!isPhotographerRole(account?.role)) {
		return (
			<div className="empty-state">
				<strong>Khu vực này chỉ dành cho tài khoản Photographer.</strong>
			</div>
		);
	}

	const firstName = account?.fullName?.trim().split(/\s+/).pop() || "bạn";
	const loadingOrders = ordersQuery.isLoading;
	const ordersError = ordersQuery.error ? errorMessage(ordersQuery.error) : null;

	return (
		<div className="user-dashboard-home">
			<section className="user-dashboard-welcome">
				<div>
					<div className="flex flex-wrap items-center gap-2">
						<p className="eyebrow">KHÔNG GIAN CỦA BẠN · FILMLINK</p>
						<span className="inline-flex items-center rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-foreground">
							{expert ? "Chuyên gia nhiếp ảnh" : "Nhiếp ảnh gia"}
						</span>
					</div>
					<h1>Chào {firstName}, sẵn sàng cho cuộn phim tiếp theo?</h1>
					<p className="welcome-copy">Theo dõi đơn tráng và lưu lại những khoảnh khắc analog của bạn.</p>
				</div>
				<Button onClick={() => router.push("/services")}>
					<Camera /> Đặt dịch vụ
				</Button>
			</section>

			<section className="dashboard-metrics" aria-label="Tổng quan đơn hàng">
				<article className="dashboard-metric dashboard-metric--active">
					<span className="dashboard-metric__icon">
						<Clock3 />
					</span>
					<div>
						<small>Đơn đang xử lý (trang gần nhất)</small>
						<strong>{loadingOrders ? "…" : counts.active}</strong>
					</div>
				</article>
				<article className="dashboard-metric">
					<span className="dashboard-metric__icon">
						<CheckCircle2 />
					</span>
					<div>
						<small>Đã bàn giao/hoàn tất (trang gần nhất)</small>
						<strong>{loadingOrders ? "…" : counts.completed}</strong>
					</div>
				</article>
				<article className="dashboard-metric">
					<span className="dashboard-metric__icon">
						<PackageCheck />
					</span>
					<div>
						<small>Tổng đơn</small>
						<strong>{loadingOrders ? "…" : total}</strong>
					</div>
				</article>
			</section>

			{primaryActiveOrder ? (
				<section className="dashboard-order-panel" aria-label="Đơn đang theo dõi nổi bật">
					<div className="dashboard-panel-heading">
						<div>
							<p className="eyebrow">ĐƠN ĐANG XỬ LÝ NỔI BẬT</p>
							<h2 className="flex flex-wrap items-center gap-2">
								<span>{primaryActiveOrder.orderCode}</span>
								<OrderStatusBadge value={primaryActiveOrder.status} />
							</h2>
						</div>
						<Link href={`/orders/${primaryActiveOrder.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
							Xem tiến độ <ArrowRight className="size-4" aria-hidden="true" />
						</Link>
					</div>
					<div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
						<span>
							{primaryActiveOrder.labName || "Film Lab"} · {primaryActiveOrder.rollCount} cuộn
						</span>
						<span>
							{(primaryActiveOrder.finalTotalVnd ?? primaryActiveOrder.estimatedTotalVnd) != null
								? formatMoney(primaryActiveOrder.finalTotalVnd ?? primaryActiveOrder.estimatedTotalVnd ?? 0)
								: "Đang cập nhật giá"}{" "}
							· Hẹn trả: {formatDate(primaryActiveOrder.promisedReturnAt || primaryActiveOrder.expectedReturnAt)}
						</span>
					</div>
				</section>
			) : null}

			<section className="dashboard-personal-shortcuts" aria-label="Lối tắt tính năng">
				<button type="button" onClick={() => router.push("/ai-support")}>
					<span className="dashboard-shortcut-icon dashboard-shortcut-icon--ai">
						<Sparkles aria-hidden="true" />
					</span>
					<span>
						<strong>Trợ lý AI FilmLink</strong>
						<small>Hỏi về loại phim, push/pull và công thức chụp dựa trên kho kiến thức.</small>
					</span>
					<ArrowRight aria-hidden="true" />
				</button>
				<button type="button" onClick={() => router.push(expert ? "/expert" : "/expert-application")}>
					<span className="dashboard-shortcut-icon">
						<Award aria-hidden="true" />
					</span>
					<span>
						<strong>{expert ? "Không gian Chuyên gia" : "Nâng cấp Chuyên gia"}</strong>
						<small>
							{expert
								? "Quản lý bài viết, sự kiện và hồ sơ chuyên gia của bạn."
								: "Đăng ký trở thành Chuyên gia nhiếp ảnh để chia sẻ bài viết và workshop."}
						</small>
					</span>
					<ArrowRight aria-hidden="true" />
				</button>
			</section>

			<section className="dashboard-order-panel" aria-label="Film Lab nổi bật">
				<div className="dashboard-panel-heading">
					<div>
						<p className="eyebrow">ĐẶT NHANH</p>
						<h2>Film Lab đề xuất</h2>
					</div>
					<button type="button" className="text-link" onClick={() => router.push("/services")}>
						Xem tất cả lab
					</button>
				</div>
				{labsQuery.isLoading ? (
					<div className="grid gap-3 md:grid-cols-3">
						<Skeleton className="h-36 rounded-xl" />
						<Skeleton className="h-36 rounded-xl" />
						<Skeleton className="h-36 rounded-xl" />
					</div>
				) : featuredLabs.length ? (
					<div className="grid gap-3 md:grid-cols-3">
						{featuredLabs.map((lab) => (
							<article key={lab.id} className="overflow-hidden rounded-xl border border-border bg-surface">
								<div className="relative h-24 bg-surface-muted">
									<SignedMediaImage
										src={lab.coverImageUrl}
										alt=""
										decorative
										className="absolute inset-0"
										sizes="(max-width: 760px) 100vw, 320px"
									/>
								</div>
								<div className="flex flex-col gap-1.5 p-3">
									<strong className="truncate text-sm font-semibold">{lab.labName}</strong>
									<span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
										<MapPin className="size-3.5 shrink-0" aria-hidden="true" />
										{[lab.district, lab.province].filter(Boolean).join(", ")}
									</span>
									<div className="mt-1 flex items-center justify-between gap-2">
										<strong className="text-xs font-semibold text-foreground">
											Từ {formatMoney(lab.minPriceVnd)}
										</strong>
										<Link
											href={`/services?lab=${lab.id}`}
											className={buttonVariants({ size: "sm", variant: "outline" })}
										>
											Đặt nhanh
										</Link>
									</div>
								</div>
							</article>
						))}
					</div>
				) : (
					<p className="text-sm text-muted-foreground">Chưa tải được danh sách Film Lab nổi bật.</p>
				)}
			</section>

			<section className="dashboard-order-panel">
				<div className="dashboard-panel-heading">
					<div>
						<p className="eyebrow">ĐƠN GẦN ĐÂY</p>
						<h2>Dữ liệu từ FilmLink</h2>
					</div>
					<button type="button" className="text-link" onClick={() => router.push("/orders")}>
						Tất cả đơn hàng
					</button>
				</div>
				{ordersError ? (
					<div className="empty-state">
						<strong>{ordersError}</strong>
						<Button variant="outline" onClick={() => void ordersQuery.refetch()}>
							Tải lại
						</Button>
					</div>
				) : recent.length ? (
					<div className="order-list">
						{recent.map((order) => (
							<OrderRow key={order.id} order={order} />
						))}
					</div>
				) : !loadingOrders ? (
					<div className="dashboard-empty-order">
						<PackageCheck />
						<div>
							<strong>Chưa có đơn hàng</strong>
							<span>Chọn Film Lab và tạo đơn đầu tiên.</span>
						</div>
						<Button variant="outline" onClick={() => router.push("/services")}>
							Khám phá dịch vụ
						</Button>
					</div>
				) : (
					<p>Đang tải đơn hàng...</p>
				)}
			</section>
		</div>
	);
}
