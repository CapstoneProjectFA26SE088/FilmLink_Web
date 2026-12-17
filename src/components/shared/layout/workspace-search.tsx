"use client";

import { useQuery } from "@tanstack/react-query";
import { LayoutGrid, Search } from "lucide-react";
import { useState, type FormEvent } from "react";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import styles from "./workspace-shell.module.css";

export type LabSearch = { query?: string; serviceTypeId?: string };
type ServiceType = { id: number; displayName: string };

async function fetchServiceTypes(): Promise<ServiceType[]> {
	const response = await fetch("/api/public/service-types");
	if (!response.ok) throw new Error("Không tải được loại dịch vụ.");
	return response.json();
}

/** Ô tìm Film Lab giữa thanh trên cùng, kèm menu chọn nhanh loại dịch vụ. */
export function WorkspaceSearch({ onSearch }: { onSearch: (search: LabSearch) => void }) {
	const [open, setOpen] = useState(false);
	const { data: types, isError, refetch } = useQuery({
		queryKey: ["public-service-types"],
		queryFn: fetchServiceTypes,
		enabled: open,
		staleTime: 5 * 60_000,
	});

	function submit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const form = event.currentTarget;
		const query = String(new FormData(form).get("q") || "").trim();
		// Từ khóa hiện tiếp trong ô tìm của trang kết quả, nên ô này trở về trống.
		form.reset();
		onSearch({ query });
	}

	return (
		<>
			<form role="search" className={styles.search} onSubmit={submit}>
				<DropdownMenu open={open} onOpenChange={setOpen}>
					<DropdownMenuTrigger type="button" className={styles.category}>
						<LayoutGrid aria-hidden="true" />
						Dịch vụ
					</DropdownMenuTrigger>
					<DropdownMenuContent align="start" sideOffset={10} className="min-w-52">
						{isError ? (
							<DropdownMenuItem closeOnClick={false} onClick={() => void refetch()}>
								Chưa tải được. Bấm để thử lại
							</DropdownMenuItem>
						) : !types ? (
							<DropdownMenuItem disabled>Đang tải…</DropdownMenuItem>
						) : (
							types.map((type) => (
								<DropdownMenuItem
									key={type.id}
									className="min-h-10"
									onClick={() => onSearch({ serviceTypeId: String(type.id) })}
								>
									{type.displayName}
								</DropdownMenuItem>
							))
						)}
						<DropdownMenuItem className="min-h-10" onClick={() => onSearch({})}>
							Tất cả Film Lab
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
				<label className={styles.searchField}>
					<Search aria-hidden="true" />
					<input
						name="q"
						type="search"
						placeholder="Tìm Film Lab theo tên hoặc địa chỉ"
						aria-label="Tìm Film Lab"
						autoComplete="off"
						enterKeyHint="search"
					/>
				</label>
			</form>
			<button type="button" className={styles.searchCompact} aria-label="Tìm Film Lab" onClick={() => onSearch({})}>
				<Search aria-hidden="true" />
			</button>
		</>
	);
}
