"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { ChevronDown } from "lucide-react";
import { Input } from "@/components/ui/input";
import { isFilmStockCompatibleWithProcess } from "@/lib/film-stock-compatibility";
import type { FilmStock } from "@/lib/photographer-api";
import { filmStockName, findExactFilmStock, searchFilmStocks } from "@/lib/roll-booking";
import styles from "./booking.module.css";

type Option =
	| { kind: "stock"; key: string; stock: FilmStock; disabled: boolean }
	| { kind: "custom"; key: string; name: string; disabled: false };

/** Một ô duy nhất: gõ để tìm trong danh mục, hoặc giữ nguyên tên vừa gõ nếu danh mục không có. */
export function FilmStockField({
	id,
	stocks,
	processId,
	stock,
	customName,
	disabled,
	describedBy,
	invalid,
	onSelectStock,
	onCustomName,
}: {
	id: string;
	stocks: FilmStock[];
	processId: number;
	stock: FilmStock | null;
	customName: string;
	disabled: boolean;
	describedBy?: string;
	invalid?: boolean;
	onSelectStock: (stock: FilmStock) => void;
	onCustomName: (name: string) => void;
}) {
	const listId = useId();
	const [open, setOpen] = useState(false);
	// null: không đang gõ, ô hiện lựa chọn đã lưu.
	const [query, setQuery] = useState<string | null>(null);
	const [active, setActive] = useState(-1);

	const compatible = (item: FilmStock) => isFilmStockCompatibleWithProcess(item, processId);
	const typed = query?.trim() ?? "";
	const matches = searchFilmStocks(stocks, typed);
	const options: Option[] = matches
		.filter(compatible)
		.map((item) => ({ kind: "stock", key: String(item.id), stock: item, disabled: false }));
	if (typed) {
		for (const item of matches) {
			if (!compatible(item)) options.push({ kind: "stock", key: String(item.id), stock: item, disabled: true });
		}
		if (!findExactFilmStock(stocks, typed)) {
			options.push({ kind: "custom", key: "custom", name: typed, disabled: false });
		}
	}

	const optionId = (index: number) => `${listId}-${index}`;
	const firstEnabled = options.findIndex((option) => !option.disabled);
	const activeIndex = active >= 0 && active < options.length && !options[active].disabled ? active : firstEnabled;

	function close() {
		setOpen(false);
		setQuery(null);
		setActive(-1);
	}

	function choose(option: Option) {
		if (option.disabled) return;
		if (option.kind === "stock") onSelectStock(option.stock);
		else onCustomName(option.name);
		close();
	}

	/** Rời ô khi đang gõ dở: nhận phim trùng tên (kể cả khác quy trình, để phiếu báo lỗi), không thì giữ tên đã gõ. */
	function commitTyped() {
		if (query !== null) {
			const exact = findExactFilmStock(stocks, typed);
			if (exact) onSelectStock(exact);
			else onCustomName(typed);
		}
		close();
	}

	function move(step: 1 | -1) {
		if (firstEnabled < 0) return;
		let next = activeIndex;
		do next = (next + step + options.length) % options.length;
		while (options[next].disabled);
		setActive(next);
		document.getElementById(optionId(next))?.scrollIntoView({ block: "nearest" });
	}

	function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
		if (event.key === "ArrowDown" || event.key === "ArrowUp") {
			event.preventDefault();
			if (open) move(event.key === "ArrowDown" ? 1 : -1);
			else setOpen(true);
		} else if (event.key === "Enter") {
			event.preventDefault();
			if (open && activeIndex >= 0) choose(options[activeIndex]);
		} else if (event.key === "Escape" && open) {
			event.preventDefault();
			close();
		}
	}

	return (
		<div className={styles.combobox}>
			<Input
				id={id}
				role="combobox"
				autoComplete="off"
				maxLength={100}
				disabled={disabled}
				aria-expanded={open}
				aria-controls={listId}
				aria-autocomplete="list"
				aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
				aria-describedby={describedBy}
				aria-invalid={invalid || undefined}
				placeholder="Ví dụ: Portra 400"
				value={query ?? (stock ? filmStockName(stock) : customName)}
				onChange={(event) => {
					setQuery(event.target.value);
					setActive(-1);
					setOpen(true);
				}}
				onClick={() => setOpen(true)}
				onFocus={(event) => event.target.select()}
				onBlur={commitTyped}
				onKeyDown={handleKeyDown}
			/>
			<ChevronDown aria-hidden="true" data-open={open || undefined} />
			{open ? (
				<ul id={listId} role="listbox" aria-label="Dòng phim" className={styles.options}>
					{options.map((option, index) => (
						<li
							key={option.key}
							id={optionId(index)}
							role="option"
							aria-selected={option.kind === "stock" && option.stock.id === stock?.id}
							aria-disabled={option.disabled}
							data-active={index === activeIndex || undefined}
							onMouseDown={(event) => event.preventDefault()}
							onMouseEnter={() => setActive(index)}
							onClick={() => choose(option)}
						>
							{option.kind === "stock" ? (
								<>
									<span>{filmStockName(option.stock)}</span>
									<small>
										{option.disabled
											? `Cần gói ${option.stock.defaultFilmProcessName ?? "khác"}`
											: option.stock.iso
												? `ISO ${option.stock.iso}`
												: null}
									</small>
								</>
							) : (
								<span>
									Không có trong danh mục, ghi “<b>{option.name}</b>”
								</span>
							)}
						</li>
					))}
					{options.length === 0 ? <li className={styles.noOption}>Gõ tên phim để ghi vào đơn.</li> : null}
				</ul>
			) : null}
		</div>
	);
}
