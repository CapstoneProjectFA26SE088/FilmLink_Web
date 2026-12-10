"use client";

import {
	useRef,
	useState,
	useSyncExternalStore,
	type CSSProperties,
	type KeyboardEvent as ReactKeyboardEvent,
	type PointerEvent as ReactPointerEvent,
	type ReactNode,
} from "react";
import { XIcon } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import {
	Sheet,
	SheetClose,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/components/ui/sheet";
import {
	CONSIGNMENT_DRAWER_DEFAULT_WIDTH,
	CONSIGNMENT_DRAWER_MIN_WIDTH,
	CONSIGNMENT_DRAWER_PRESETS,
	CONSIGNMENT_DRAWER_STORAGE_KEY,
	clampConsignmentDrawerWidth,
	getMaxConsignmentDrawerWidth,
	readStoredConsignmentDrawerWidth,
	writeStoredConsignmentDrawerWidth,
} from "./drawer-width";

const DRAWER_WIDTH_EVENT = "filmlink:drawer-width-change";
const KEYBOARD_STEP_PX = 32;

function subscribeDrawerWidth(storageKey: string) {
	return (onStoreChange: () => void) => {
		if (typeof window === "undefined") {
			return () => {};
		}
		function handleStorage(event: StorageEvent) {
			if (event.key === null || event.key === storageKey) {
				onStoreChange();
			}
		}
		function handleCustom(event: Event) {
			const detail = (event as CustomEvent<string>).detail;
			if (!detail || detail === storageKey) {
				onStoreChange();
			}
		}
		window.addEventListener("storage", handleStorage);
		window.addEventListener("resize", onStoreChange);
		window.addEventListener(DRAWER_WIDTH_EVENT, handleCustom);
		return () => {
			window.removeEventListener("storage", handleStorage);
			window.removeEventListener("resize", onStoreChange);
			window.removeEventListener(DRAWER_WIDTH_EVENT, handleCustom);
		};
	};
}

function notifyDrawerWidthChange(storageKey: string) {
	if (typeof window !== "undefined") {
		window.dispatchEvent(new CustomEvent(DRAWER_WIDTH_EVENT, { detail: storageKey }));
	}
}

export type ResizableSideSheetProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: ReactNode;
	description?: ReactNode;
	headerBadge?: ReactNode;
	footer?: ReactNode;
	storageKey?: string;
	defaultWidth?: number;
	children: ReactNode;
	contentClassName?: string;
};

/**
 * Right-side drawer built on top of Base UI Sheet with an accessible left-edge
 * drag handle, keyboard resizing, width presets, and persisted user width.
 */
export function ResizableSideSheet({
	open,
	onOpenChange,
	title,
	description,
	headerBadge,
	footer,
	storageKey = CONSIGNMENT_DRAWER_STORAGE_KEY,
	defaultWidth = CONSIGNMENT_DRAWER_DEFAULT_WIDTH,
	children,
	contentClassName,
}: ResizableSideSheetProps) {
	const [dragWidth, setDragWidth] = useState<number | null>(null);
	const dragOriginRef = useRef<{ startX: number; startWidth: number } | null>(null);

	const storedWidth = useSyncExternalStore(
		subscribeDrawerWidth(storageKey),
		() => readStoredConsignmentDrawerWidth(storageKey),
		() => defaultWidth,
	);

	const activeWidth = dragWidth ?? storedWidth;
	const maxWidth =
		typeof window !== "undefined"
			? getMaxConsignmentDrawerWidth(window.innerWidth)
			: getMaxConsignmentDrawerWidth();

	function commitWidth(nextWidth: number) {
		writeStoredConsignmentDrawerWidth(nextWidth, storageKey);
		notifyDrawerWidthChange(storageKey);
	}

	function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
		if (event.button !== 0) return;
		event.preventDefault();
		const target = event.currentTarget;
		target.setPointerCapture(event.pointerId);
		dragOriginRef.current = {
			startX: event.clientX,
			startWidth: activeWidth,
		};
		setDragWidth(activeWidth);
	}

	function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
		const origin = dragOriginRef.current;
		if (!origin) return;
		const deltaX = origin.startX - event.clientX;
		const clamped = clampConsignmentDrawerWidth(origin.startWidth + deltaX, window.innerWidth);
		setDragWidth(clamped);
	}

	function finishPointerDrag(event: ReactPointerEvent<HTMLDivElement>) {
		const origin = dragOriginRef.current;
		if (!origin) return;
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}
		const deltaX = origin.startX - event.clientX;
		const finalWidth = clampConsignmentDrawerWidth(origin.startWidth + deltaX, window.innerWidth);
		dragOriginRef.current = null;
		setDragWidth(null);
		commitWidth(finalWidth);
	}

	function handleSeparatorKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
		if (event.key === "ArrowLeft") {
			event.preventDefault();
			commitWidth(activeWidth + KEYBOARD_STEP_PX);
		} else if (event.key === "ArrowRight") {
			event.preventDefault();
			commitWidth(activeWidth - KEYBOARD_STEP_PX);
		} else if (event.key === "Home") {
			event.preventDefault();
			commitWidth(CONSIGNMENT_DRAWER_MIN_WIDTH);
		} else if (event.key === "End") {
			event.preventDefault();
			commitWidth(maxWidth);
		}
	}

	function handleResetWidth() {
		setDragWidth(null);
		commitWidth(defaultWidth);
	}

	const drawerStyle = {
		"--drawer-width": `${activeWidth}px`,
	} as CSSProperties;

	return (
		<Sheet open={open} onOpenChange={onOpenChange}>
			<SheetContent
				side="right"
				showCloseButton={false}
				style={drawerStyle}
				className={cn(
					"resizable-side-sheet flex h-full w-full flex-col gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-none sm:max-w-none",
					dragWidth !== null && "select-none transition-none!",
					contentClassName,
				)}
			>
				{/* Left-edge drag & keyboard resize separator (hidden on mobile where drawer is full-width) */}
				<div
					role="separator"
					tabIndex={0}
					aria-orientation="vertical"
					aria-label="Điều chỉnh chiều rộng bảng chi tiết"
					aria-valuemin={CONSIGNMENT_DRAWER_MIN_WIDTH}
					aria-valuemax={maxWidth}
					aria-valuenow={activeWidth}
					title="Kéo để đổi chiều rộng • Nhấn đúp để đặt lại 768px"
					onPointerDown={handlePointerDown}
					onPointerMove={handlePointerMove}
					onPointerUp={finishPointerDrag}
					onPointerCancel={finishPointerDrag}
					onDoubleClick={handleResetWidth}
					onKeyDown={handleSeparatorKeyDown}
					className="group absolute inset-y-0 left-0 z-20 hidden w-3 -translate-x-1 cursor-ew-resize items-center justify-center focus-visible:outline-none sm:flex"
				>
					<span
						aria-hidden="true"
						className={cn(
							"h-14 w-1 rounded-full bg-border-strong/70 transition-all duration-150 group-hover:h-20 group-hover:bg-brand group-focus-visible:h-20 group-focus-visible:bg-brand",
							dragWidth !== null && "h-24 bg-brand",
						)}
					/>
				</div>

				{/* Sticky Drawer Header */}
				<SheetHeader className="shrink-0 border-b border-border bg-surface px-5 py-3.5">
					<div className="flex items-start justify-between gap-3">
						<div className="min-w-0 flex-1 space-y-1">
							<div className="flex flex-wrap items-center gap-2">
								<SheetTitle className="text-base font-semibold leading-snug text-foreground">
									{title}
								</SheetTitle>
								{headerBadge}
							</div>
							{description ? (
								<SheetDescription className="text-xs leading-relaxed text-muted-foreground">
									{description}
								</SheetDescription>
							) : null}
						</div>

						<div className="flex shrink-0 items-center gap-2">
							<div
								role="group"
								aria-label="Chọn nhanh chiều rộng bảng bên"
								className="hidden items-center rounded-lg border border-border bg-surface-muted p-0.5 sm:inline-flex"
							>
								{CONSIGNMENT_DRAWER_PRESETS.map((preset) => {
									const isActive = Math.abs(activeWidth - preset.width) <= 24;
									return (
										<button
											key={preset.id}
											type="button"
											aria-pressed={isActive}
											title={`${preset.label} (${preset.width}px)`}
											onClick={() => {
												setDragWidth(null);
												commitWidth(preset.width);
											}}
											className={cn(
												"cursor-pointer rounded-md px-2 py-1 text-xs font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
												isActive
													? "bg-surface text-brand shadow-xs ring-1 ring-brand/30"
													: "text-text-secondary hover:bg-surface-hover hover:text-foreground",
											)}
										>
											{preset.label}
										</button>
									);
								})}
							</div>

							<SheetClose
								render={
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label="Đóng bảng chi tiết"
									/>
								}
							>
								<XIcon className="size-4" aria-hidden="true" />
							</SheetClose>
						</div>
					</div>
				</SheetHeader>

				{/* Scrollable Body */}
				<div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
					{children}
				</div>

				{footer ? (
					<div className="shrink-0 border-t border-border bg-surface-muted/60 px-5 py-3">
						{footer}
					</div>
				) : null}
			</SheetContent>
		</Sheet>
	);
}
