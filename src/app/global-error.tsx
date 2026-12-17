"use client";

import { useEffect } from "react";

type GlobalError = Error & { digest?: string };

export default function GlobalErrorPage({
	error,
	retry,
}: {
	error: GlobalError;
	retry: () => void;
}) {
	useEffect(() => {
		console.error(error);
	}, [error]);

	return (
		<html lang="vi">
			<head>
				<style>{`
					:root { color-scheme: light; font-family: Arial, sans-serif; color: #2f2c28; background: #fdf7ec; }
					* { box-sizing: border-box; }
					body { display: grid; min-height: 100vh; margin: 0; place-items: center; padding: 1.5rem; }
					main { width: min(100%, 36rem); }
					section { padding: 1.5rem; border: 1px solid #e6dccb; border-radius: 14px; background: #fffdf8; }
					.mark { display: grid; width: 2rem; height: 2rem; place-items: center; border-radius: 50%; color: #911e1b; background: #fff0f0; font-weight: 700; }
					h1 { margin: 1rem 0 .4rem; font-size: 1.25rem; line-height: 1.4; }
					p { margin: 0; color: #5f5446; line-height: 1.5; }
					button { min-height: 2.75rem; margin-top: 1.25rem; padding: .6rem 1rem; border: 0; border-radius: 10px; color: #fff; background: #d93d14; cursor: pointer; font: inherit; font-weight: 600; }
					button:focus-visible { outline: 2px solid #2f2c28; outline-offset: 2px; }
				`}</style>
			</head>
			<body>
				<main>
					<section role="alert">
						<span className="mark" aria-hidden="true">!</span>
						<h1>FPT-Film đang gặp sự cố</h1>
						<p>Không thể tải giao diện. Vui lòng thử lại.</p>
						<button type="button" onClick={retry}>Thử lại</button>
					</section>
				</main>
			</body>
		</html>
	);
}
