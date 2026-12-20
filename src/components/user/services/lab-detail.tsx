"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Camera, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatePanel } from "@/components/shared/feedback/state-panel";
import { SignedMediaImage } from "@/components/shared/media/signed-media-image";
import { formatMoney } from "@/lib/format";
import type { FilmLab, ServicePackage } from "@/lib/photographer-api";
import { groupOpeningHours, openingStatus } from "@/lib/roll-booking";
import { FeedPostList } from "@/components/shared/community/feed-post-list";
import { FilmCanister } from "./film-canister";
import { LabReviews } from "./lab-reviews";
import styles from "./lab-detail.module.css";

function directionsUrl(lab: FilmLab, address: string) {
	const destination = lab.latitude != null && lab.longitude != null ? `${lab.latitude},${lab.longitude}` : address;
	return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

function LabGallery({ lab }: { lab: FilmLab }) {
	const images = [...lab.images].sort((a, b) => a.displayOrder - b.displayOrder);
	const [selectedId, setSelectedId] = useState<number | null>(null);
	const current = images.find((image) => image.id === selectedId) ?? images[0];
	const fallback = (
		<span className={styles.noPhoto}>
			<Camera aria-hidden="true" /> Lab chưa đăng ảnh
		</span>
	);

	return (
		<div className={styles.gallery}>
			<div className={styles.photo}>
				<SignedMediaImage
					src={current?.url}
					alt={`Ảnh Film Lab ${lab.labName}`}
					priority
					sizes="(max-width: 960px) 100vw, 352px"
					fallback={fallback}
				/>
			</div>
			{images.length > 1 ? (
				<ul className={styles.thumbs}>
					{images.map((image, index) => (
						<li key={image.id}>
							<button
								type="button"
								aria-label={`Xem ảnh ${index + 1} trên ${images.length}`}
								aria-pressed={image.id === current?.id}
								onClick={() => setSelectedId(image.id)}
							>
								<SignedMediaImage src={image.url} alt="" decorative sizes="96px" />
							</button>
						</li>
					))}
				</ul>
			) : null}
		</div>
	);
}

function PackageRow({ pkg, onBook }: { pkg: ServicePackage; onBook: () => void }) {
	return (
		<li className={styles.package}>
			<FilmCanister
				className={styles.canister}
				formatCode={pkg.filmFormat.code}
				processCode={pkg.filmProcess.code}
				text={`${pkg.filmFormat.displayName} ${pkg.filmProcess.displayName}`}
			/>
			<div className={styles.packageBody}>
				<h3>{pkg.packageName}</h3>
				<p>
					{pkg.serviceType.displayName} khổ {pkg.filmFormat.displayName}, quy trình {pkg.filmProcess.displayName}. Trả sau khoảng{" "}
					{pkg.turnaroundDays} ngày.
				</p>
				<dl className={styles.extras}>
					<div>
						<dt>Scan</dt>
						<dd>
							{pkg.scanOptions.length ? (
								<ul>
									{pkg.scanOptions.map((option) => (
										<li key={option.id}>
											{option.resolutionLabel} <span>+{formatMoney(option.priceVnd)}</span>
										</li>
									))}
								</ul>
							) : (
								"Không có"
							)}
						</dd>
					</div>
					<div>
						<dt>Push/pull</dt>
						<dd>
							{pkg.pushPullAvailable ? (
								<>
									Mỗi stop <span>+{formatMoney(pkg.pushPullSurchargePerStopVnd ?? 0)}</span>
								</>
							) : (
								"Không nhận"
							)}
						</dd>
					</div>
				</dl>
			</div>
			<div className={styles.buy}>
				<p>
					<strong>{formatMoney(pkg.priceVnd)}</strong>
					<span>mỗi cuộn</span>
				</p>
				<Button className={styles.choose} aria-label={`Chọn gói ${pkg.packageName}`} onClick={onBook}>
					Chọn gói
				</Button>
			</div>
		</li>
	);
}

export function LabDetail({
	lab,
	onBack,
	onBook,
}: {
	lab: FilmLab;
	onBack: () => void;
	onBook: (pkg: ServicePackage) => void;
}) {
	const pageRef = useRef<HTMLElement>(null);
	const [openedAt] = useState(() => new Date());
	const address = [lab.addressLine, lab.district, lab.province].filter(Boolean).join(", ");
	const status = openingStatus(lab.openingHours, openedAt);
	const hours = groupOpeningHours(lab.openingHours);

	// Vùng cuộn là .user-main, không phải cửa sổ, nên Next không tự đưa về đầu trang.
	useEffect(() => {
		pageRef.current?.scrollIntoView({ block: "start" });
	}, []);

	return (
		<section ref={pageRef} className={styles.page}>
			<Button variant="ghost" onClick={onBack} className={styles.back}>
				<ArrowLeft data-icon="inline-start" aria-hidden="true" /> Danh sách Film Lab
			</Button>

			<div className={styles.layout}>
				<header className={styles.intro}>
					<h1>{lab.labName}</h1>
					{status ? (
						<p className={styles.status} data-open={status.open || undefined}>
							{status.label}
						</p>
					) : null}
					<p className={styles.description}>{lab.description || "Lab chưa viết phần giới thiệu."}</p>
				</header>

				<aside className={styles.aside} aria-label="Thông tin Film Lab">
					<LabGallery lab={lab} />
					<div className={styles.visit}>
						<h2>Ghé lab</h2>
						<p>{address || "Lab chưa cập nhật địa chỉ."}</p>
						{hours.length ? (
							<dl>
								{hours.map((group) => (
									<div key={group.days} data-closed={group.closed || undefined}>
										<dt>{group.days}</dt>
										<dd>{group.time}</dd>
									</div>
								))}
							</dl>
						) : null}
						{address ? (
							<a href={directionsUrl(lab, address)} target="_blank" rel="noreferrer">
								<Navigation aria-hidden="true" /> Chỉ đường trên Google Maps
							</a>
						) : null}
					</div>
				</aside>

				<div className={styles.main}>
					<section aria-labelledby="lab-packages-title">
						<h2 id="lab-packages-title">Chọn gói tráng phim</h2>
						<p className={styles.lead}>Gửi nhiều loại phim? Chọn một gói để bắt đầu, từng cuộn vẫn đổi gói được ở bước sau.</p>
						{lab.packages.length === 0 ? (
							<StatePanel
								variant="empty"
								title="Lab chưa mở bán gói dịch vụ"
								description="Quay lại danh sách để chọn một lab khác."
							/>
						) : (
							<ul className={styles.packages}>
								{lab.packages.map((pkg) => (
									<PackageRow key={pkg.id} pkg={pkg} onBook={() => onBook(pkg)} />
								))}
							</ul>
						)}
					</section>

					{lab.printPrices.length ? (
						<section aria-labelledby="lab-prints-title">
							<h2 id="lab-prints-title">Giá in ảnh</h2>
							<p className={styles.lead}>Đặt kèm khi gửi phim. In càng nhiều tấm cùng khổ, giá mỗi tấm càng giảm.</p>
							<ul className={styles.prints}>
								{lab.printPrices.map((size) => (
									<li key={size.printSizeId}>
										<h3>
											{size.displayName} <small>{size.code}</small>
										</h3>
										<dl>
											{size.tiers.map((tier) => (
												<div key={tier.minQuantity}>
													<dt>Từ {tier.minQuantity} tấm</dt>
													<dd>{formatMoney(tier.unitPriceVnd)}</dd>
												</div>
											))}
										</dl>
									</li>
								))}
							</ul>
						</section>
					) : null}

					<LabReviews labId={lab.id} />

					<section aria-labelledby="lab-posts-title">
						<h2 id="lab-posts-title">Bài đăng của lab</h2>
						<div className="mt-4">
							<FeedPostList source={{ kind: "lab", labId: lab.id }} signedIn emptyText="Lab chưa đăng bài nào." />
						</div>
					</section>
				</div>
			</div>
		</section>
	);
}
