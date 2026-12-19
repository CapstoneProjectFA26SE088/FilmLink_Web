"use client";

import { Search, X } from "lucide-react";
import { StitchDropdown } from "@/components/shared/stitch-dropdown";
import type { CatalogItem } from "@/lib/photographer-api";

const TRIGGER_CLASS =
	"h-9 rounded-md border-transparent bg-transparent px-0 text-[0.9375rem] font-semibold hover:border-transparent ring-0";

type FilterKey = "process" | "format" | "type" | "sort" | "q";

export function LabFinderToolbar({
	processes,
	formats,
	serviceTypes,
	processValue,
	formatValue,
	serviceTypeValue,
	sortValue,
	searchValue,
	canSortByDistance,
	onChange,
}: {
	processes: CatalogItem[];
	formats: CatalogItem[];
	serviceTypes: CatalogItem[];
	processValue: string;
	formatValue: string;
	serviceTypeValue: string;
	sortValue: string;
	searchValue: string;
	canSortByDistance: boolean;
	onChange: (key: FilterKey, value: string) => void;
}) {
	const catalogOptions = (items: CatalogItem[]) => [
		{ value: "", label: "Tất cả" },
		...items.map((item) => ({ value: String(item.id), label: item.displayName })),
	];

	return (
		<section aria-label="Bộ lọc tìm Film Lab" className="lf-toolbar">
			<div className="lf-search">
				<Search aria-hidden="true" />
				<input
					type="search"
					value={searchValue}
					onChange={(event) => onChange("q", event.target.value)}
					placeholder="Tìm tên lab hoặc khu vực"
					aria-label="Tìm kiếm Film Lab"
				/>
				{searchValue ? (
					<button
						type="button"
						className="lf-search__clear"
						aria-label="Xoá từ khoá"
						onClick={() => onChange("q", "")}
					>
						<X aria-hidden="true" />
					</button>
				) : null}
			</div>
			<div className="lf-filters">
				<StitchDropdown
					label="Quy trình tráng"
					value={processValue}
					onValueChange={(value) => onChange("process", value)}
					options={catalogOptions(processes)}
					triggerClassName={TRIGGER_CLASS}
				/>
				<StitchDropdown
					label="Khổ phim"
					value={formatValue}
					onValueChange={(value) => onChange("format", value)}
					options={catalogOptions(formats)}
					triggerClassName={TRIGGER_CLASS}
				/>
				<StitchDropdown
					label="Dịch vụ"
					value={serviceTypeValue}
					onValueChange={(value) => onChange("type", value)}
					options={catalogOptions(serviceTypes)}
					triggerClassName={TRIGGER_CLASS}
				/>
				<StitchDropdown
					label="Sắp xếp"
					value={sortValue}
					onValueChange={(value) => onChange("sort", value)}
					options={[
						{ value: "price", label: "Giá thấp trước" },
						{
							value: "distance",
							label: canSortByDistance ? "Gần tôi nhất" : "Gần tôi nhất (cần bật vị trí)",
							disabled: !canSortByDistance,
						},
					]}
					triggerClassName={TRIGGER_CLASS}
					menuClassName="right-0 left-auto"
				/>
			</div>
		</section>
	);
}
