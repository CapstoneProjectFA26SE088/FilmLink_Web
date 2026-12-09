"use client";

import type { KeyboardEvent, ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "cn";

export type StitchDropdownOption = {
	value: string;
	label: ReactNode;
	disabled?: boolean;
};

export type StitchDropdownProps = {
	value: string;
	onValueChange: (value: string) => void;
	options: StitchDropdownOption[];
	label?: string;
	ariaLabel?: string;
	placeholder?: string;
	disabled?: boolean;
	name?: string;
	id?: string;
	className?: string;
	triggerClassName?: string;
	optionClassName?: string;
	menuClassName?: string;
};

export function StitchDropdown({
	value,
	onValueChange,
	options,
	label,
	ariaLabel,
	placeholder = "Chọn…",
	disabled = false,
	name,
	id,
	className,
	triggerClassName,
	optionClassName,
	menuClassName,
}: StitchDropdownProps) {
	const [open, setOpen] = useState(false);
	const [activeIndex, setActiveIndex] = useState(-1);
	const [placement, setPlacement] = useState<"bottom" | "top">("bottom");

	const wrapperRef = useRef<HTMLDivElement>(null);
	const triggerRef = useRef<HTMLButtonElement>(null);

	const generatedId = useId();
	const labelId = label ? `${generatedId}-label` : undefined;
	const listId = `${generatedId}-list`;

	const selectedIndex = options.findIndex((opt) => opt.value === value);
	const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

	function getOptionId(index: number) {
		return `${generatedId}-option-${index}`;
	}

	function findFirstEnabledIndex() {
		return options.findIndex((opt) => !opt.disabled);
	}

	function findLastEnabledIndex() {
		for (let i = options.length - 1; i >= 0; i--) {
			if (!options[i].disabled) {
				return i;
			}
		}
		return -1;
	}

	function findNextEnabledIndex(from: number, step: 1 | -1) {
		const count = options.length;
		if (count === 0) return -1;
		const start = from >= 0 && from < count ? from : step === 1 ? -1 : 0;
		for (let offset = 1; offset <= count; offset++) {
			const idx = (start + offset * step + count) % count;
			if (!options[idx].disabled) {
				return idx;
			}
		}
		return -1;
	}

	function scrollOptionIntoView(index: number) {
		if (index < 0) return;
		const el = document.getElementById(getOptionId(index));
		el?.scrollIntoView({ block: "nearest" });
	}

	function openMenu(initialIndex?: number) {
		if (disabled || options.length === 0) return;
		const rect = triggerRef.current?.getBoundingClientRect();
		if (rect) {
			const estimatedHeight = Math.min(options.length * 40 + 12, 288);
			const spaceBelow = window.innerHeight - rect.bottom;
			const shouldPlaceTop =
				spaceBelow < estimatedHeight && rect.top > estimatedHeight;
			setPlacement(shouldPlaceTop ? "top" : "bottom");
		}
		const targetIndex =
			typeof initialIndex === "number" &&
			initialIndex >= 0 &&
			!options[initialIndex]?.disabled
				? initialIndex
				: selectedIndex >= 0 && !options[selectedIndex]?.disabled
					? selectedIndex
					: findFirstEnabledIndex();
		setActiveIndex(targetIndex);
		setOpen(true);
	}

	function closeMenu() {
		setOpen(false);
	}

	function selectOption(index: number) {
		const opt = options[index];
		if (!opt || opt.disabled) return;
		onValueChange(opt.value);
		closeMenu();
		triggerRef.current?.focus();
	}

	function handleTriggerClick() {
		if (disabled) return;
		if (open) {
			closeMenu();
		} else {
			openMenu();
		}
	}

	function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
		if (disabled) return;

		if (!open) {
			if (
				event.key === "ArrowDown" ||
				event.key === "ArrowUp" ||
				event.key === "Enter" ||
				event.key === " "
			) {
				event.preventDefault();
				const initial =
					event.key === "ArrowUp"
						? selectedIndex >= 0 && !options[selectedIndex]?.disabled
							? selectedIndex
							: findLastEnabledIndex()
						: undefined;
				openMenu(initial);
			}
			return;
		}

		if (event.key === "ArrowDown") {
			event.preventDefault();
			const next = findNextEnabledIndex(activeIndex, 1);
			if (next >= 0) {
				setActiveIndex(next);
				scrollOptionIntoView(next);
			}
			return;
		}

		if (event.key === "ArrowUp") {
			event.preventDefault();
			const prev = findNextEnabledIndex(activeIndex, -1);
			if (prev >= 0) {
				setActiveIndex(prev);
				scrollOptionIntoView(prev);
			}
			return;
		}

		if (event.key === "Home") {
			event.preventDefault();
			const first = findFirstEnabledIndex();
			if (first >= 0) {
				setActiveIndex(first);
				scrollOptionIntoView(first);
			}
			return;
		}

		if (event.key === "End") {
			event.preventDefault();
			const last = findLastEnabledIndex();
			if (last >= 0) {
				setActiveIndex(last);
				scrollOptionIntoView(last);
			}
			return;
		}

		if (event.key === "Enter" || event.key === " ") {
			event.preventDefault();
			if (activeIndex >= 0) {
				selectOption(activeIndex);
			} else {
				closeMenu();
			}
			return;
		}

		if (event.key === "Escape") {
			event.preventDefault();
			closeMenu();
			return;
		}

		if (event.key === "Tab") {
			closeMenu();
		}
	}

	useEffect(() => {
		if (!open) return;

		function handlePointerDown(event: PointerEvent) {
			const target = event.target;
			if (
				target instanceof Node &&
				wrapperRef.current &&
				!wrapperRef.current.contains(target)
			) {
				setOpen(false);
			}
		}

		document.addEventListener("pointerdown", handlePointerDown);
		return () => {
			document.removeEventListener("pointerdown", handlePointerDown);
		};
	}, [open]);

	const activeOptionId =
		open && activeIndex >= 0 ? getOptionId(activeIndex) : undefined;

	return (
		<div
			ref={wrapperRef}
			className={cn("relative flex min-w-0 flex-col gap-1.5", className)}
		>
			{label ? (
				<span
					id={labelId}
					className="text-xs font-medium text-muted-foreground"
				>
					{label}
				</span>
			) : null}
			{name ? <input type="hidden" name={name} value={value} /> : null}
			<button
				ref={triggerRef}
				id={id}
				type="button"
				role="combobox"
				disabled={disabled}
				aria-haspopup="listbox"
				aria-expanded={open}
				aria-labelledby={labelId}
				aria-label={!labelId ? ariaLabel : undefined}
				aria-controls={listId}
				aria-activedescendant={activeOptionId}
				onClick={handleTriggerClick}
				onKeyDown={handleKeyDown}
				className={cn(
					"!box-border flex h-11 w-full min-w-0 items-center justify-between gap-2 rounded-xl border px-3.5 text-sm text-foreground transition-colors duration-150 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50",
					open
						? "border-primary bg-surface ring-2 ring-accent"
						: "border-border bg-surface-muted hover:border-primary",
					triggerClassName,
				)}
			>
				<span className="min-w-0 flex-1 truncate text-left">
					{selectedOption ? selectedOption.label : placeholder}
				</span>
				<ChevronDown
					aria-hidden="true"
					className={cn(
						"size-4 shrink-0 transition-transform duration-150",
						open ? "rotate-180 text-primary" : "text-muted-foreground",
					)}
				/>
			</button>

			{open ? (
				<ul
					role="listbox"
					id={listId}
					aria-labelledby={labelId}
					aria-label={!labelId ? ariaLabel : undefined}
					className={cn(
						"!box-border absolute left-0 z-40 flex max-h-72 min-w-[max(100%,200px)] w-max max-w-[min(360px,90vw)] flex-col gap-0.5 overflow-y-auto rounded-2xl border border-border bg-surface p-1.5 shadow-lg",
						placement === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5",
						menuClassName,
					)}
				>
					{options.map((opt, index) => {
						const isSelected = opt.value === value;
						const isActive = index === activeIndex;
						const isDisabled = Boolean(opt.disabled);

						return (
							<li
								key={`${opt.value}-${index}`}
								id={getOptionId(index)}
								role="option"
								aria-selected={isSelected}
								aria-disabled={isDisabled}
								onMouseDown={(event) => event.preventDefault()}
								onMouseEnter={() => {
									if (!isDisabled) {
										setActiveIndex(index);
									}
								}}
								onClick={() => selectOption(index)}
								className={cn(
									"!box-border flex cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-2 font-mono text-sm tabular-nums",
									isSelected
										? "bg-accent text-accent-foreground"
										: isActive
											? "bg-surface-muted text-foreground"
											: "text-foreground hover:bg-surface-muted",
									isDisabled && "cursor-not-allowed opacity-50",
									optionClassName,
								)}
							>
								<span className="truncate">{opt.label}</span>
								{isSelected ? (
									<Check aria-hidden="true" className="size-4 shrink-0" />
								) : (
									<span aria-hidden="true" className="size-4 shrink-0" />
								)}
							</li>
						);
					})}
				</ul>
			) : null}
		</div>
	);
}
