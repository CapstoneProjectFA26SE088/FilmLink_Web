import { Button } from "@/components/ui/button";
import styles from "./forum.module.css";

export function ForumPagination({
	page,
	data,
	disabled,
	onChange,
}: {
	page: number;
	data: { hasNext: boolean; totalPages: number };
	disabled: boolean;
	onChange: (page: number) => void;
}) {
	if (page === 0 && !data.hasNext) return null;
	return (
		<nav className={styles.pagination} aria-label="Phân trang câu hỏi">
			<Button variant="outline" disabled={page === 0 || disabled} onClick={() => onChange(page - 1)}>
				Trang trước
			</Button>
			<span>
				Trang {page + 1}
				{data.totalPages ? ` / ${data.totalPages}` : ""}
			</span>
			<Button variant="outline" disabled={!data.hasNext || disabled} onClick={() => onChange(page + 1)}>
				Trang sau
			</Button>
		</nav>
	);
}
