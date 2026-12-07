"use client";

import type { FormEvent, ReactNode } from "react";
import { LocateFixed, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import { cn } from "cn";

export type LabFilterCatalogItem = {
	id: number;
	displayName: string;
};

export type LabFilterBarProps = {
	ariaLabel?: string;
	processes: LabFilterCatalogItem[];
	formats: LabFilterCatalogItem[];
	serviceTypes: LabFilterCatalogItem[];
	processValue: string;
	formatValue: string;
	serviceTypeValue: string;
	sortValue: string;
	canSortByDistance: boolean;
	onProcessChange: (value: string) => void;
	onFormatChange: (value: string) => void;
	onServiceTypeChange: (value: string) => void;
	onSortChange: (value: string) => void;
	onUseLocation: () => void;
	locationLabel?: string;
	onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
	submitLabel?: string;
	submitDisabled?: boolean;
	searchValue?: string;
	onSearchChange?: (value: string) => void;
	searchPlaceholder?: string;
	note?: ReactNode;
};

function FilterSelectField({
	label,
	value,
	items,
	onChange,
	className,
}: {
	label: string;
	value: string;
	items: LabFilterCatalogItem[];
	onChange: (value: string) => void;
	className?: string;
}) {
	return (
		<StitchDropdown
			label={label}
			value={value}
			onValueChange={onChange}
			options={[
				{ value: "", label: "Tất cả" },
				...items.map((item) => ({
					value: String(item.id),
					label: item.displayName,
				})),
			]}
			className={className}
		/>
	);
}

export function LabFilterBar({
	ariaLabel = "Bộ lọc tìm kiếm lab",
	processes,
	formats,
	serviceTypes,
	processValue,
	formatValue,
	serviceTypeValue,
	sortValue,
	canSortByDistance,
	onProcessChange,
	onFormatChange,
	onServiceTypeChange,
	onSortChange,
	onUseLocation,
	locationLabel = "Gần tôi",
	onSubmit,
	submitLabel,
	submitDisabled = false,
	searchValue,
	onSearchChange,
	searchPlaceholder = "Tìm tên Film Lab, địa chỉ, quận hoặc tỉnh/thành…",
	note,
}: LabFilterBarProps) {
	const hasSearch = typeof onSearchChange === "function";

	return (
		<section
			aria-label={ariaLabel}
			className="!box-border mb-5 rounded-2xl border border-border bg-surface p-6"
		>
			<form
				className="flex flex-col gap-4"
				onSubmit={(event) => {
					if (onSubmit) {
						onSubmit(event);
					} else {
						event.preventDefault();
					}
				}}
			>
				{hasSearch ? (
					<div className="flex items-center gap-2">
						<div className="relative flex-1">
							<Search
								aria-hidden="true"
								className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
							/>
							<Input
								value={searchValue ?? ""}
								onChange={(event) => onSearchChange(event.target.value)}
								placeholder={searchPlaceholder}
								aria-label="Tìm kiếm Film Lab"
								className="!box-border h-11 rounded-xl border-border bg-surface-hover pl-10 text-sm hover:border-primary dark:bg-surface-muted"
							/>
						</div>
						{searchValue ? (
							<Button
								type="button"
								variant="ghost"
								size="sm"
								className="h-11 rounded-full px-4"
								onClick={() => onSearchChange("")}
							>
								Xoá từ khoá
							</Button>
						) : null}
					</div>
				) : null}

				<div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-12">
					<FilterSelectField
						label="Quy trình"
						value={processValue}
						items={processes}
						onChange={onProcessChange}
						className="lg:col-span-2"
					/>
					<FilterSelectField
						label="Khổ phim"
						value={formatValue}
						items={formats}
						onChange={onFormatChange}
						className="lg:col-span-2"
					/>
					<FilterSelectField
						label="Dịch vụ"
						value={serviceTypeValue}
						items={serviceTypes}
						onChange={onServiceTypeChange}
						className="lg:col-span-2"
					/>
					<StitchDropdown
						label="Sắp xếp"
						value={sortValue}
						onValueChange={onSortChange}
						options={[
							{ value: "price", label: "Giá thấp trước" },
							{
								value: "distance",
								label: "Gần nhất",
								disabled: !canSortByDistance,
							},
						]}
						className="lg:col-span-3"
					/>

					<div className="flex min-w-0 items-center gap-2 sm:col-span-2 lg:col-span-3">
						{submitLabel ? (
							<Button
								type="submit"
								disabled={submitDisabled}
								className="!box-border h-11 flex-1 rounded-full px-4 text-sm font-normal"
							>
								<Search aria-hidden="true" className="size-4" />
								{submitLabel}
							</Button>
						) : null}
						<Button
							type="button"
							variant="outline"
							onClick={onUseLocation}
							className={cn(
								"!box-border h-11 rounded-full border-border bg-surface px-4 text-sm font-normal hover:border-primary hover:bg-surface-muted",
								!submitLabel && "w-full",
							)}
						>
							<LocateFixed aria-hidden="true" className="size-4" />
							{locationLabel}
						</Button>
					</div>
				</div>
			</form>
			{note ? (
				<p className="mt-3 text-xs text-muted-foreground">{note}</p>
			) : null}
		</section>
	);
}
