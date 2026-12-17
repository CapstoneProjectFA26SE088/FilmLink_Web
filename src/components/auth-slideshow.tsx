"use client"

import Image from "next/image"
import { Pause, Play } from "lucide-react"
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react"
import styles from "./auth-page-shell.module.css"
import printStyles from "./register-form.module.css"

export type AuthSlide = {
  src: string
  alt: string
  position?: string
  mobilePosition?: string
}

const INTERVAL_MS = 2000
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)"

function subscribeMotion(onChange: () => void) {
  const query = window.matchMedia(REDUCED_MOTION)
  query.addEventListener("change", onChange)
  return () => query.removeEventListener("change", onChange)
}

type AuthSlideshowProps = { slides: readonly AuthSlide[] } & (
  | { variant?: "film"; firstFrame: number; title: string; text: string }
  // Tấm ảnh in có viền trắng, chú thích viết tay là mô tả của chính tấm ảnh.
  | { variant: "print" }
)

export function AuthSlideshow(props: AuthSlideshowProps) {
  const { slides } = props
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  // Khi chưa biết (lúc render trên server) coi như giảm chuyển động để không tự chạy.
  const reducedMotion = useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(REDUCED_MOTION).matches,
    () => true,
  )
  const rotating = slides.length > 1 && !paused && !reducedMotion

  useEffect(() => {
    if (!rotating) return
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % slides.length)
    }, INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [rotating, slides.length])

  const images = slides.map((slide, slideIndex) => {
    const active = slideIndex === index
    return (
      <Image
        key={slide.src}
        src={slide.src}
        alt={active ? slide.alt : ""}
        aria-hidden={!active}
        fill
        sizes="(max-width: 900px) 100vw, 50vw"
        loading={slideIndex === 0 ? "eager" : "lazy"}
        fetchPriority={slideIndex === 0 ? "high" : "auto"}
        className={styles.slide}
        data-active={active}
        style={
          {
            objectPosition: slide.position ?? "50% 40%",
            "--mobile-position": slide.mobilePosition ?? "50% 35%",
          } as CSSProperties
        }
      />
    )
  })

  const toggle = slides.length > 1 && !reducedMotion && (
    <button
      type="button"
      className={styles.slideToggle}
      onClick={() => setPaused((current) => !current)}
      aria-label={paused ? "Tiếp tục tự chuyển ảnh" : "Dừng tự chuyển ảnh"}
      title={paused ? "Tiếp tục tự chuyển ảnh" : "Dừng tự chuyển ảnh"}
    >
      {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
    </button>
  )

  if (props.variant === "print") {
    return (
      <figure className={printStyles.print}>
        <div className={printStyles.photo}>{images}</div>
        <figcaption>
          <span aria-hidden="true">{slides[index].alt}</span>
          {toggle}
        </figcaption>
      </figure>
    )
  }

  return (
    <>
      {images}
      <div className={styles.sprockets} aria-hidden="true" />
      <div className={styles.artTop}>
        <span className={styles.edgeCode} aria-hidden="true">
          FILMLINK 400 ▸ {String(props.firstFrame + index).padStart(2, "0")}
        </span>
        {toggle}
      </div>
      <div className={styles.caption}>
        <p>{props.title}</p>
        <small>{props.text}</small>
      </div>
    </>
  )
}
