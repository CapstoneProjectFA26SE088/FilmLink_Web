import type { AuthSlide } from "./auth-slideshow"

const slide = (name: string, alt: string, position?: string, mobilePosition?: string): AuthSlide => ({
  src: `/images/auth/slides/${name}.jpg`,
  alt,
  position,
  mobilePosition,
})

// Đăng nhập: chân dung người cầm máy ảnh, tươi sáng.
export const PORTRAIT_SLIDES = [
  slide("smile-camera", "Cô gái cười rạng rỡ dưới nắng, tay cầm máy ảnh", "55% 35%", "50% 31%"),
  slide("rollei-portrait", "Người ngồi trước cửa cuốn, cầm máy ảnh phim hai ống kính", "50% 30%", "50% 38%"),
  slide("autumn-steps", "Cô gái ngồi trên bậc thang phủ lá vàng, cười và cầm máy ảnh", "50% 40%", "50% 30%"),
  slide("instant-laugh", "Cô gái cười lớn, tay cầm máy ảnh lấy liền", "50% 35%", "50% 28%"),
  slide("red-pentax", "Cô gái trên nền đỏ đưa máy ảnh phim Pentax lên ngắm", "50% 30%", "50% 30%"),
] as const

// Đăng ký/OTP: người cầm máy phim, bạn bè, du lịch dã ngoại.
export const JOURNEY_SLIDES = [
  slide("film-camera-man", "Người đàn ông đeo kính đang chỉnh máy ảnh phim", "50% 35%", "50% 36%"),
  slide("picnic-friends", "Nhóm bạn nằm cười trên tấm thảm dã ngoại", "50% 40%", "50% 40%"),
  slide("road-trip-car", "Hai cô gái ngồi cười trong cốp xe trên chuyến đi chơi", "50% 45%", "50% 40%"),
  slide("coastal-walk", "Gia đình đi dạo trên con đường ven biển lúc nắng chiều", "50% 50%", "50% 45%"),
  slide("dunes-camera", "Hai người bạn đứng trên đồi cát, một người cầm máy ảnh", "50% 60%", "50% 62%"),
  slide("canon-beach", "Máy ảnh phim Canon AE-1 đặt trên bãi cát dưới cầu tàu", "50% 60%", "50% 62%"),
] as const

// Quên mật khẩu: kỷ niệm, ảnh in, thiên nhiên.
export const MEMORY_SLIDES = [
  slide("yashica-hand", "Bàn tay cầm máy ảnh phim Yashica", "50% 55%", "50% 55%"),
  slide("picnic-meadow", "Bạn bè ăn uống vui vẻ trong buổi picnic trên đồi cỏ", "50% 35%", "50% 30%"),
  slide("instant-photos", "Những tấm ảnh lấy liền đặt trên bờ tường", "50% 50%", "50% 55%"),
  slide("beach-sunset", "Nhóm bạn quây quần bên bếp lửa trên bãi biển lúc hoàng hôn", "50% 45%", "50% 45%"),
  slide("lake-trees", "Hồ nước trong xanh phản chiếu hàng cây và mây trời", "50% 50%", "50% 55%"),
  slide("sunny-tree", "Cái cây trên đồi cỏ xanh dưới nắng sáng", "50% 50%", "50% 55%"),
] as const
