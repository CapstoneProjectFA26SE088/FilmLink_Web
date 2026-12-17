import styles from "./home-section.module.css";

/** Đơn vị chủ quản, đặt ở cuối trang chủ (cả khi chưa và đã đăng nhập). */
export function SiteOwner() {
	return (
		<div className={styles.owner}>
			<address>
				<h2>Đơn vị chủ quản</h2>
				<strong>Tô Thanh Hải (SE184086)</strong>
				<span>Sinh viên Trường Đại học FPT</span>
				<span>Trường Thạnh, Thủ Đức, TP. Hồ Chí Minh</span>
			</address>
			<p>© {new Date().getFullYear()} FilmLink</p>
		</div>
	);
}
