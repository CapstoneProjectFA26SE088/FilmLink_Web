import Link from "next/link"
import type { ReactNode } from "react"
import { ArrowLeft, Film } from "lucide-react"
import { MEMORY_SLIDES, PORTRAIT_SLIDES } from "./auth-slides"
import { AuthSlideshow } from "./auth-slideshow"
import styles from "./auth-page-shell.module.css"

const SCENES = {
  login: {
    slides: PORTRAIT_SLIDES,
    frame: 12,
    title: "Mỗi cuộn phim đều có một hành trình.",
    text: "Theo dõi từng chặng, từ lúc lab nhận cuộn đến khi scan xong.",
  },
  setup: {
    slides: MEMORY_SLIDES,
    frame: 1,
    title: "Một bước nữa là bắt đầu nhận phim.",
    text: "Đặt mật khẩu của riêng bạn để quản lý lab an toàn.",
  },
  recover: {
    slides: MEMORY_SLIDES,
    frame: 24,
    title: "Lấy lại quyền truy cập trong vài bước.",
    text: "Mã xác nhận sẽ được gửi tới email bạn đã đăng ký.",
  },
} as const

export function AuthPageShell({
  backHref,
  backLabel,
  scene = "login",
  children,
}: {
  backHref: string
  backLabel: string
  scene?: keyof typeof SCENES
  children: ReactNode
}) {
  const art = SCENES[scene]
  return (
    <div className={styles.shell}>
      <div className={styles.formSide}>
        <header className={styles.header}>
          <Link href="/" className={styles.brand} aria-label="FilmLink, về trang chủ">
            <span className={styles.brandMark}>
              <Film aria-hidden="true" />
            </span>
            <span>
              Film<em>Link</em>
            </span>
          </Link>
          <Link href={backHref} className={styles.back}>
            <ArrowLeft aria-hidden="true" />
            {backLabel}
          </Link>
        </header>
        <main className={styles.slot}>{children}</main>
      </div>

      <aside className={styles.art} aria-label="Hình minh họa">
        <AuthSlideshow
          slides={art.slides}
          firstFrame={art.frame}
          title={art.title}
          text={art.text}
        />
      </aside>
    </div>
  )
}
