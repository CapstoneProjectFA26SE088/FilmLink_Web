"use client";

import { useEffect } from "react";
import { StatePanel } from "@/components/shared/feedback/state-panel";

type RouteError = Error & { digest?: string };

export default function ErrorPage({
	error,
	retry,
}: {
	error: RouteError;
	retry: () => void;
}) {
	useEffect(() => {
		console.error(error);
	}, [error]);

	return (
		<main className="flex min-h-[60vh] items-center justify-center px-4 py-8">
			<StatePanel
				variant="error"
				title="Không thể hiển thị trang này"
				description="Đã có lỗi xảy ra khi mở trang. Vui lòng thử lại."
				onRetry={retry}
				className="w-full max-w-xl"
			/>
		</main>
	);
}
