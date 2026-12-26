import styles from "./forum.module.css";

/** Dải phim với các khung chưa tráng trong lúc chờ dữ liệu. */
export function ReelSkeleton({ rows = 5 }: { rows?: number }) {
	return (
		<div className={styles.reel} role="status">
			<span className="sr-only">Đang tải diễn đàn…</span>
			{Array.from({ length: rows }, (_, index) => (
				<div key={index} className={`${styles.thread} ${styles.loading}`} aria-hidden="true">
					<div className={styles.frame} />
					<div className={styles.threadMain}>
						<i />
						<i />
						<i />
					</div>
				</div>
			))}
		</div>
	);
}
