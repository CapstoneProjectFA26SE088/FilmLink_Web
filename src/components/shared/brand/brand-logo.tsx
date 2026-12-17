import styles from "./brand-logo.module.css"

export const BRAND_NAME = "FPT-Film"

/**
 * Chữ F ghép từ một đoạn phim có lỗ răng cưa (cam) và hai khung hình (xanh dương, xanh lá).
 * Hình này cũng nằm ở src/app/icon.svg; sửa ở đây thì sửa cả ở đó.
 */
export function BrandMark() {
  return (
    <svg viewBox="0 0 48 48" className={styles.mark} aria-hidden="true">
      <rect x="4" y="4" width="44" height="44" rx="12" fill="#2f2c28" />
      <rect x="1.5" y="1.5" width="42" height="42" rx="11" fill="#fffdf8" stroke="#2f2c28" strokeWidth="3" />
      <rect x="9" y="7.5" width="11.5" height="30" rx="2" fill="#f26f21" />
      <path d="M12.5 11h4.5v4.5h-4.5zM12.5 20.25h4.5v4.5h-4.5zM12.5 29.5h4.5v4.5h-4.5z" fill="#fffdf8" />
      <rect x="22" y="7.5" width="15" height="10" rx="2" fill="#1f5fae" />
      <rect x="22" y="19" width="10.5" height="9" rx="2" fill="#35964a" />
    </svg>
  )
}

/** Logo đầy đủ: hình và tên. Đặt bên trong liên kết về trang chủ. */
export function BrandLogo() {
  return (
    <span className={styles.logo}>
      <BrandMark />
      <span className={styles.name} data-brand-name>{BRAND_NAME}</span>
    </span>
  )
}
