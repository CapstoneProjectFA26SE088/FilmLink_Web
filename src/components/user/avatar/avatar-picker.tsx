"use client";

import { useEffect, useRef, useState, type DragEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Tabs } from "@base-ui/react/tabs";
import { ChevronLeft, ChevronRight, Film, ImageUp, RefreshCw, Undo2 } from "lucide-react";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import type { Account } from "@/components/shared/model";
import { Button } from "@/components/ui/button";
import { useHydrated } from "@/hooks/use-hydrated";
import {
	BACKDROPS,
	characterUrl,
	HAIR_COLORS,
	INITIAL_CROP,
	loadSeedParts,
	MAX_SOURCE_BYTES,
	MAX_ZOOM,
	PARTS,
	rememberAvatarSkipped,
	SKIN_TONES,
	zoomCrop,
	type CharacterColors,
	type CharacterParts,
	type Crop,
	type PartId,
	type Size,
	type Swatch,
} from "@/lib/avatar";
import { characterFile, croppedFile, loadImage } from "@/lib/avatar-image";
import { accountHome } from "@/lib/expert-access";
import { CharacterImage } from "./character-image";
import { PhotoCropper } from "./photo-cropper";
import styles from "./avatar-picker.module.css";

type Mode = "character" | "photo";
type Photo = { url: string; size: Size };
type ApiError = { message?: string };

const FRAMES_PER_STRIP = 4;
const FRAMES_PER_SHEET = 12;
/** Tờ in thử hiện 12 nhân vật khác nhau, hoặc các kiểu của một nét trên nhân vật đang chọn. */
type Sheet = "characters" | PartId;
const SHEETS: readonly { value: Sheet; label: string }[] = [
	{ value: "characters", label: "Nhân vật" },
	...PARTS.map(({ id, label }) => ({ value: id, label })),
];
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PHOTO_HINT = "Hãy chọn ảnh JPG, PNG hoặc WebP.";

export function AvatarPicker({ fromProfile }: { fromProfile: boolean }) {
	const router = useRouter();
	const hydrated = useHydrated();
	const fileInput = useRef<HTMLInputElement>(null);
	const photoUrl = useRef<string | null>(null);

	const [account, setAccount] = useState<Account | null>(null);
	const [mode, setMode] = useState<Mode>("character");
	const [colors, setColors] = useState<CharacterColors>({ backdrop: BACKDROPS[0].value, skin: null, hair: null });
	const [parts, setParts] = useState<CharacterParts>({});
	const [seedParts, setSeedParts] = useState<{ seed: string; parts: CharacterParts } | null>(null);
	const [sheet, setSheet] = useState<Sheet>("characters");
	const [sheetPage, setSheetPage] = useState(0);
	const [roll, setRoll] = useState("filmlink");
	const [seed, setSeed] = useState("filmlink-1");
	const [reloads, setReloads] = useState(0);
	const [sheetFailed, setSheetFailed] = useState(false);
	const [photo, setPhoto] = useState<Photo | null>(null);
	const [crop, setCrop] = useState<Crop>(INITIAL_CROP);
	const [photoError, setPhotoError] = useState<string | null>(null);
	const [dropping, setDropping] = useState(false);
	const [saving, setSaving] = useState(false);
	const [saveError, setSaveError] = useState<string | null>(null);

	const characterSrc = characterUrl(seed, colors, parts);
	const currentParts = { ...(seedParts?.seed === seed ? seedParts.parts : {}), ...parts };
	const customized = Object.keys(parts).length > 0;
	const part = PARTS.find(({ id }) => id === sheet);
	const pageCount = part ? Math.ceil(part.choices.length / FRAMES_PER_SHEET) : 1;
	const frames = part
		? part.choices
			.slice(sheetPage * FRAMES_PER_SHEET, (sheetPage + 1) * FRAMES_PER_SHEET)
			.map(({ value, label }) => ({
				id: value,
				label,
				url: characterUrl(seed, colors, { ...parts, [part.id]: value }),
				checked: currentParts[part.id] === value,
				select: () => setParts((current) => ({ ...current, [part.id]: value })),
			}))
		: Array.from({ length: FRAMES_PER_SHEET }, (_, index) => {
			const frameSeed = `${roll}-${index + 1}`;
			return {
				id: frameSeed,
				label: `Nhân vật ${index + 1}`,
				url: characterUrl(frameSeed, colors),
				checked: seed === frameSeed && !customized,
				select: () => {
					setSeed(frameSeed);
					setParts({});
				},
			};
		});
	const strips = Array.from(
		{ length: Math.ceil(frames.length / FRAMES_PER_STRIP) },
		(_, index) => frames.slice(index * FRAMES_PER_STRIP, (index + 1) * FRAMES_PER_STRIP),
	);
	const exit = fromProfile ? "/profile" : accountHome(account?.role);

	useEffect(() => {
		const controller = new AbortController();
		fetch("/api/auth/me", { cache: "no-store", signal: controller.signal })
			.then(async (response) => {
				if (response.status === 401) {
					router.replace("/login");
					return;
				}
				if (!response.ok) return;
				const profile = (await response.json()) as Account;
				if (profile.mustChangePassword) router.replace("/change-password");
				else setAccount(profile);
			})
			// Thiếu hồ sơ chỉ làm mất tên dưới ảnh; vẫn chọn và lưu ảnh được.
			.catch(() => undefined);
		return () => controller.abort();
	}, [router]);

	useEffect(() => {
		const controller = new AbortController();
		loadSeedParts(seed, controller.signal)
			.then((loaded) => setSeedParts({ seed, parts: loaded }))
			// Chỉ mất dấu khoanh ở nét gốc; vẫn chọn nét khác được.
			.catch(() => undefined);
		return () => controller.abort();
	}, [seed]);

	useEffect(() => () => {
		if (photoUrl.current) URL.revokeObjectURL(photoUrl.current);
	}, []);

	function changeColors(change: Partial<CharacterColors>) {
		setSheetFailed(false);
		setColors((current) => ({ ...current, ...change }));
	}

	function openSheet(next: Sheet) {
		const choices = PARTS.find(({ id }) => id === next)?.choices ?? [];
		const current = choices.findIndex(({ value }) => next !== "characters" && value === currentParts[next]);
		setSheetFailed(false);
		setSheet(next);
		setSheetPage(Math.floor(Math.max(current, 0) / FRAMES_PER_SHEET));
	}

	function turnPage(step: number) {
		setSheetFailed(false);
		setSheetPage((current) => current + step);
	}

	function reloadSheet() {
		setSheetFailed(false);
		setReloads((current) => current + 1);
	}

	async function choosePhoto(file: File | undefined) {
		if (!file) return;
		setPhotoError(null);
		setSaveError(null);
		if (!PHOTO_TYPES.includes(file.type)) {
			setPhotoError(`Tệp này không phải định dạng được hỗ trợ. ${PHOTO_HINT}`);
			return;
		}
		if (file.size > MAX_SOURCE_BYTES) {
			setPhotoError("Ảnh lớn hơn 25 MB. Hãy chọn ảnh nhẹ hơn.");
			return;
		}
		const url = URL.createObjectURL(file);
		try {
			const image = await loadImage(url);
			if (photoUrl.current) URL.revokeObjectURL(photoUrl.current);
			photoUrl.current = url;
			setPhoto({ url, size: { width: image.naturalWidth, height: image.naturalHeight } });
			setCrop(INITIAL_CROP);
		} catch {
			URL.revokeObjectURL(url);
			setPhotoError(`Không mở được ảnh, có thể tệp đã hỏng. ${PHOTO_HINT}`);
		}
	}

	function dropPhoto(event: DragEvent) {
		event.preventDefault();
		setDropping(false);
		void choosePhoto(event.dataTransfer.files[0]);
	}

	async function save() {
		if (mode === "photo" && !photo) return;
		setSaving(true);
		setSaveError(null);

		let file: File;
		try {
			file = mode === "photo" && photo
				? await croppedFile(photo.url, photo.size, crop)
				: await characterFile(characterSrc);
		} catch {
			setSaveError(mode === "photo"
				? "Không xử lý được ảnh này. Hãy chọn một ảnh khác."
				: "Không tải được nhân vật từ DiceBear. Đợi vài giây rồi lưu lại, hoặc dùng ảnh của bạn.");
			setSaving(false);
			return;
		}

		try {
			const body = new FormData();
			body.append("file", file, file.name);
			const response = await fetch("/api/backend/accounts/me/avatar", { method: "PUT", body });
			if (response.status === 401) {
				router.replace("/login");
				return;
			}
			if (!response.ok) {
				const problem = (await response.json().catch(() => ({}))) as ApiError;
				setSaveError(response.status === 404 || response.status === 405
					? "Máy chủ chưa hỗ trợ đổi ảnh đại diện. Bạn có thể quay lại sau."
					: problem.message || "Chưa lưu được ảnh đại diện. Vui lòng thử lại.");
				setSaving(false);
				return;
			}
			router.replace(exit);
		} catch {
			setSaveError("Không kết nối được máy chủ. Kiểm tra mạng rồi lưu lại.");
			setSaving(false);
		}
	}

	return (
		<div className={styles.page}>
			<header className={styles.header}>
				<Link href="/" className={styles.brand} aria-label="FilmLink, về trang chủ">
					<span className={styles.brandMark}><Film aria-hidden="true" /></span>
					<span>Film<em>Link</em></span>
				</Link>
			</header>

			<main className={styles.main}>
				<div className={styles.intro}>
					<h1>{fromProfile ? "Đổi ảnh đại diện" : "Chọn ảnh đại diện"}</h1>
					<p>Ảnh hiện cạnh tên bạn ở cộng đồng và trong các bài đánh giá lab.</p>
				</div>

				<div className={styles.side}>
					<figure className={styles.print} data-mode={mode}>
						<div className={styles.printPhoto}>
							{mode === "photo" ? (
								photo
									? <PhotoCropper url={photo.url} size={photo.size} crop={crop} onChange={setCrop} />
									: <span className={styles.blank}>Ảnh của bạn sẽ hiện ở đây</span>
							) : hydrated && (
								<CharacterImage
									key={`${characterSrc}-${reloads}`}
									url={characterSrc}
									alt="Nhân vật đang chọn"
									className={styles.develop}
								/>
							)}
						</div>
						<figcaption>{account?.fullName || account?.email || "\u00a0"}</figcaption>
					</figure>

					<div className={styles.actions}>
						{saveError && <InlineMessage tone="error">{saveError}</InlineMessage>}
						<Button
							type="button"
							size="lg"
							onClick={save}
							disabled={!hydrated || saving || (mode === "photo" && !photo)}
							aria-busy={saving}
						>
							{saving ? "Đang lưu…" : "Lưu ảnh đại diện"}
						</Button>
						<Button
							type="button"
							size="lg"
							variant="ghost"
							disabled={saving}
							onClick={() => {
								if (!fromProfile) rememberAvatarSkipped(account?.id);
								router.replace(exit);
							}}
						>
							{fromProfile ? "Quay lại hồ sơ" : "Để sau"}
						</Button>
					</div>
				</div>

				<Tabs.Root
					className={styles.choices}
					value={mode}
					onValueChange={(value) => {
						setMode(value as Mode);
						setSaveError(null);
					}}
				>
					<Tabs.List className={styles.tabs} aria-label="Nguồn ảnh đại diện">
						<Tabs.Tab value="character" disabled={saving}>Tạo nhân vật</Tabs.Tab>
						<Tabs.Tab value="photo" disabled={saving}>Ảnh của bạn</Tabs.Tab>
					</Tabs.List>

					<Tabs.Panel value="character" className={styles.panel}>
						<ChipGroup name="sheet" legend="Chọn nét cần đổi" hideLegend items={SHEETS} value={sheet} onChange={openSheet} />

						<fieldset className={styles.sheet} disabled={saving}>
							<legend className="sr-only">{part ? `Chọn kiểu ${part.label.toLowerCase()}` : "Chọn một nhân vật"}</legend>
							{strips.map((strip) => (
								<div className={styles.strip} key={strip[0].id}>
									{strip.map((frame) => (
										<label className={styles.frame} key={frame.id}>
											<input
												type="radio"
												name="frame"
												checked={frame.checked}
												onChange={() => {
													frame.select();
													setSaveError(null);
												}}
												aria-label={frame.label}
											/>
											<span className={styles.framePhoto}>
												{hydrated && (
													<CharacterImage
														key={`${frame.url}-${reloads}`}
														url={frame.url}
														onFail={() => setSheetFailed(true)}
													/>
												)}
											</span>
											<GreaseMark />
										</label>
									))}
								</div>
							))}
						</fieldset>

						{sheetFailed && (
							<InlineMessage tone="warning">
								Một số nhân vật chưa tải được từ DiceBear.{" "}
								<button type="button" className={styles.inlineAction} onClick={reloadSheet}>Tải lại</button>
							</InlineMessage>
						)}

						<div className={styles.sheetFoot}>
							{!part && (
								<Button
									type="button"
									variant="outline"
									disabled={!hydrated || saving}
									onClick={() => {
										setSheetFailed(false);
										setRoll(Math.random().toString(36).slice(2, 10));
									}}
								>
									<RefreshCw aria-hidden="true" />
									Xem 12 nhân vật khác
								</Button>
							)}
							{pageCount > 1 && (
								<div className={styles.pager}>
									<Button type="button" variant="outline" size="icon" aria-label="Các kiểu trước" disabled={sheetPage === 0} onClick={() => turnPage(-1)}>
										<ChevronLeft aria-hidden="true" />
									</Button>
									<span aria-live="polite">Tờ {sheetPage + 1}/{pageCount}</span>
									<Button type="button" variant="outline" size="icon" aria-label="Các kiểu tiếp theo" disabled={sheetPage === pageCount - 1} onClick={() => turnPage(1)}>
										<ChevronRight aria-hidden="true" />
									</Button>
								</div>
							)}
							{customized && (
								<Button type="button" variant="ghost" disabled={saving} onClick={() => setParts({})}>
									<Undo2 aria-hidden="true" />
									Bỏ các nét đã đổi
								</Button>
							)}
						</div>

						<div className={styles.options}>
							<SwatchGroup
								name="skin"
								legend="Màu da"
								swatches={SKIN_TONES}
								allowAny
								value={colors.skin}
								onChange={(skin) => changeColors({ skin })}
							/>
							<SwatchGroup
								name="hair"
								legend="Màu tóc"
								swatches={HAIR_COLORS}
								allowAny
								value={colors.hair}
								onChange={(hair) => changeColors({ hair })}
							/>
							<SwatchGroup
								name="backdrop"
								legend="Phông nền"
								swatches={BACKDROPS}
								value={colors.backdrop}
								onChange={(value) => value && changeColors({ backdrop: value })}
							/>
						</div>
						<small className={styles.credit}>
							Nét vẽ Adventurer của Lisa Wischofsky (
							<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>
							), tạo bởi{" "}
							<a href="https://www.dicebear.com/styles/adventurer/" target="_blank" rel="noreferrer">DiceBear</a>
						</small>
					</Tabs.Panel>

					<Tabs.Panel value="photo" className={styles.panel}>
						<input
							ref={fileInput}
							type="file"
							accept={PHOTO_TYPES.join(",")}
							className="sr-only"
							tabIndex={-1}
							aria-hidden="true"
							onChange={(event) => {
								void choosePhoto(event.target.files?.[0]);
								event.target.value = "";
							}}
						/>
						<div
							className={styles.drop}
							data-dropping={dropping}
							onDragOver={(event) => {
								event.preventDefault();
								setDropping(true);
							}}
							onDragLeave={() => setDropping(false)}
							onDrop={dropPhoto}
						>
							<strong>{photo ? "Muốn thử ảnh khác?" : "Kéo ảnh vào đây"}</strong>
							<p>JPG, PNG hoặc WebP, tối đa 25 MB. Ảnh được cắt vuông trước khi lưu.</p>
							<Button type="button" variant="outline" disabled={saving} onClick={() => fileInput.current?.click()}>
								<ImageUp aria-hidden="true" />
								{photo ? "Chọn ảnh khác" : "Chọn ảnh từ máy"}
							</Button>
						</div>
						{photoError && <InlineMessage tone="error">{photoError}</InlineMessage>}
						{photo && (
							<label className={styles.zoom}>
								<span>Phóng to</span>
								<input
									type="range"
									min={1}
									max={MAX_ZOOM}
									step={0.01}
									value={crop.zoom}
									disabled={saving}
									aria-valuetext={`${Math.round(crop.zoom * 100)}%`}
									onChange={(event) => {
										const zoom = Number(event.target.value);
										setCrop((current) => zoomCrop(photo.size, current, zoom));
									}}
								/>
								<small>Kéo ảnh để đưa khuôn mặt vào giữa vòng tròn.</small>
							</label>
						)}
					</Tabs.Panel>
				</Tabs.Root>
			</main>
		</div>
	);
}

/** Vòng bút sáp đỏ thợ ảnh dùng để đánh dấu tấm được chọn trên tờ in thử. */
function GreaseMark() {
	return (
		<svg className={styles.mark} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
			<path pathLength="1" d="M64 5C34 0 5 18 4 49c-1 30 22 47 49 46 28-1 44-22 43-48C95 20 74 3 42 8" />
		</svg>
	);
}

function ChipGroup<T extends string>({ name, legend, hideLegend = false, items, value, onChange }: {
	name: string;
	legend: string;
	hideLegend?: boolean;
	items: readonly { value: T; label: string }[];
	value: T;
	onChange: (value: T) => void;
}) {
	return (
		<fieldset className={hideLegend ? styles.sheetNav : styles.option}>
			<legend className={hideLegend ? "sr-only" : undefined}>{legend}</legend>
			<div className={styles.chips}>
				{items.map((item) => (
					<label key={item.value}>
						<input type="radio" name={name} checked={value === item.value} onChange={() => onChange(item.value)} />
						<span>{item.label}</span>
					</label>
				))}
			</div>
		</fieldset>
	);
}

function SwatchGroup({ name, legend, swatches, allowAny = false, value, onChange }: {
	name: string;
	legend: string;
	swatches: readonly Swatch[];
	allowAny?: boolean;
	value: string | null;
	onChange: (value: string | null) => void;
}) {
	return (
		<fieldset className={styles.option}>
			<legend>{legend}</legend>
			<div className={styles.chips}>
				{allowAny && (
					<label>
						<input type="radio" name={name} checked={value === null} onChange={() => onChange(null)} />
						<span>Tùy nhân vật</span>
					</label>
				)}
				{swatches.map((swatch) => (
					<label key={swatch.value} title={swatch.label}>
						<input
							type="radio"
							name={name}
							checked={value === swatch.value}
							onChange={() => onChange(swatch.value)}
							aria-label={swatch.label}
						/>
						<i style={{ background: `#${swatch.value}` }} />
					</label>
				))}
			</div>
		</fieldset>
	);
}
