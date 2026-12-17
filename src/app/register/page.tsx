import type { Metadata } from "next"
import Link from "next/link"
import { Suspense } from "react"
import { ArrowLeft } from "lucide-react"
import { JOURNEY_SLIDES } from "@/components/auth-slides"
import { AuthSlideshow } from "@/components/auth-slideshow"
import { RegisterForm } from "@/components/register-form"
import { BrandLogo } from "@/components/shared/brand/brand-logo"
import styles from "@/components/register-form.module.css"

export const metadata: Metadata = {
  title: "Tạo tài khoản | FPT-Film",
  description: "Tạo tài khoản FPT-Film để chọn lab, gửi cuộn phim và theo dõi đơn tráng.",
}

export default function RegisterPage() {
  return (
    <div className={styles.page}>
      <div className={styles.formSide}>
        <header className={styles.bar}>
          <Link href="/" className={styles.brand} aria-label="FPT-Film, về trang chủ">
            <BrandLogo />
          </Link>
          <Link href="/login" className={styles.back}>
            <ArrowLeft aria-hidden="true" />
            Đăng nhập
          </Link>
        </header>
        <main className={styles.main}>
          <Suspense fallback={null}>
            <RegisterForm />
          </Suspense>
        </main>
      </div>
      <aside className={styles.art} aria-label="Ảnh chụp bằng máy phim">
        <AuthSlideshow variant="print" slides={JOURNEY_SLIDES} />
        <p className={styles.artText}>Chọn lab, gửi cuộn phim, theo dõi từng chặng tới khi nhận ảnh.</p>
      </aside>
    </div>
  )
}
