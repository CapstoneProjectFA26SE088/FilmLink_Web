"use client";

import { Button } from "@/components/ui/button";

export function TablePagination({
	page,
	totalPages,
	hasNext,
	onPageChange,
}: {
	page: number;
	totalPages: number;
	hasNext: boolean;
	onPageChange: (nextPage: number) => void;
}) {
	if (totalPages <= 1) return null;
	return (
		<div className="mt-3 flex items-center justify-between gap-2 text-xs">
			<Button
				type="button"
				size="sm"
				variant="outline"
				disabled={page <= 0}
				onClick={() => onPageChange(Math.max(0, page - 1))}
			>
				Trang trước
			</Button>
			<span>
				Trang {page + 1}/{totalPages}
			</span>
			<Button
				type="button"
				size="sm"
				variant="outline"
				disabled={!hasNext}
				onClick={() => onPageChange(page + 1)}
			>
				Trang sau
			</Button>
		</div>
	);
}
