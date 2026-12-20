"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { AdminApiError, adminApi } from "@/lib/admin-api";

export type ApiPage<T> = {
	content: T[];
	page: number;
	size: number;
	totalElements: number;
	totalPages: number;
	hasNext: boolean;
};

/** Mọi truy vấn của khu quản trị dùng khóa này để làm mới cùng lúc sau khi xử lý xong một việc. */
export const ADMIN_QUERY_KEY = "admin";

/** Đọc một endpoint. `path = null` thì chưa gọi. Đổi bộ lọc vẫn giữ dữ liệu cũ tới khi có dữ liệu mới. */
export function useAdminQuery<T>(path: string | null, options: { keepPrevious?: boolean } = {}) {
	return useQuery({
		queryKey: [ADMIN_QUERY_KEY, path],
		queryFn: ({ signal }) => adminApi<T>(path as string, { signal }),
		enabled: path !== null,
		placeholderData: options.keepPrevious ? keepPreviousData : undefined,
		retry: (count, error) => count < 1 && !(error instanceof AdminApiError && error.status < 500),
	});
}

/** Chỉ lấy tổng số bản ghi của một danh sách có phân trang. */
export function useAdminCount(path: string | null) {
	const query = useAdminQuery<ApiPage<unknown>>(path && `${path}${path.includes("?") ? "&" : "?"}page=0&size=1`);
	return query.data?.totalElements;
}

/** Máy chủ đang chạy bản cũ, chưa có endpoint này (Spring trả 404 "No static resource"). */
export const isMissingApi = (cause: unknown) =>
	cause instanceof AdminApiError && cause.status === 404 && cause.message.startsWith("No static resource");

export function errorMessage(cause: unknown, fallback = "Yêu cầu chưa thể thực hiện.") {
	if (isMissingApi(cause)) return "Máy chủ đang dùng chưa có API này. Cập nhật backend rồi thử lại.";
	return cause instanceof Error && cause.message ? cause.message : fallback;
}
