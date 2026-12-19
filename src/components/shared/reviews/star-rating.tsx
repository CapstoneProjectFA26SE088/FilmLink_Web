"use client";

import { Star } from "lucide-react";
import { cn } from "cn";

const STARS = [1, 2, 3, 4, 5] as const;

/** Read-only star row; the label carries the value for screen readers. */
export function StarRating({ value, className }: { value: number; className?: string }) {
	const rounded = Math.round(value);
	return (
		<span className={cn("inline-flex items-center gap-0.5", className)} role="img" aria-label={`${value.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} trên 5 sao`}>
			{STARS.map((star) => (
				<Star
					key={star}
					aria-hidden="true"
					className={cn("size-4", star <= rounded ? "fill-amber-400 text-amber-400" : "text-muted-foreground/40")}
				/>
			))}
		</span>
	);
}

/** Radio group of five stars, usable with the keyboard. */
export function StarRatingInput({
	value,
	onChange,
	disabled,
	name = "rating",
}: {
	value: number;
	onChange: (value: number) => void;
	disabled?: boolean;
	name?: string;
}) {
	return (
		<fieldset className="flex items-center gap-1" disabled={disabled}>
			<legend className="sr-only">Chọn số sao</legend>
			{STARS.map((star) => (
				<label key={star} className="cursor-pointer rounded p-1 focus-within:outline focus-within:outline-2 focus-within:outline-ring">
					<input
						type="radio"
						name={name}
						value={star}
						checked={value === star}
						onChange={() => onChange(star)}
						className="sr-only"
					/>
					<Star
						aria-hidden="true"
						className={cn("size-7 transition-colors", star <= value ? "fill-amber-400 text-amber-400" : "text-muted-foreground/50")}
					/>
					<span className="sr-only">{star} sao</span>
				</label>
			))}
		</fieldset>
	);
}
