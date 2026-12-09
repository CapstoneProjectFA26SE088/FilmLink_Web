export const LOGIN_LOCKOUT_SECONDS = 900;
export const OTP_EXPIRY_SECONDS = 300;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_SECONDS = 60;

export const VN_PHONE_REGEX = /^(0[35789]\d{8}|\+84[35789]\d{8})$/;

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = String(Math.floor(safe / 60)).padStart(2, "0");
  const seconds = String(safe % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

export function normalizeOptionalPhone(value: string): string | null {
  const cleaned = value.trim().replace(/[\s.-]/g, "");
  return cleaned.length > 0 ? cleaned : null;
}

export function isValidOptionalVnPhone(value: string): boolean {
  const normalized = normalizeOptionalPhone(value);
  return normalized === null || VN_PHONE_REGEX.test(normalized);
}

export function isUnverifiedAccountError(errorCode?: string | null): boolean {
  return errorCode === "ACCOUNT_NOT_VERIFIED" || errorCode === "EMAIL_NOT_VERIFIED";
}

export function isTemporaryLockoutError(errorCode?: string | null): boolean {
  return errorCode === "ACCOUNT_TEMPORARILY_LOCKED";
}

export function mapAuthProblemMessage(errorCode?: string | null, fallback?: string | null): string {
  switch (errorCode) {
    case "ACCOUNT_INVALID_CREDENTIALS":
      return "Email hoặc mật khẩu không chính xác.";
    case "ACCOUNT_NOT_VERIFIED":
    case "EMAIL_NOT_VERIFIED":
      return "Tài khoản chưa xác thực email qua mã OTP.";
    case "ACCOUNT_TEMPORARILY_LOCKED":
      return "Tài khoản tạm khóa 15 phút do đăng nhập sai nhiều lần.";
    case "ACCOUNT_LOCKED":
      return fallback || "Tài khoản đã bị quản trị viên khóa.";
    case "ACCOUNT_EMAIL_ALREADY_EXISTS":
      return "Email này đã được đăng ký. Vui lòng đăng nhập hoặc dùng email khác.";
    case "ACCOUNT_OTP_INVALID":
      return "Mã OTP không đúng, đã hết hạn hoặc đã vượt quá số lần thử.";
    case "ACCOUNT_OTP_RESEND_TOO_FAST":
      return "Vui lòng chờ 60 giây trước khi yêu cầu gửi lại mã OTP.";
    case "ACCOUNT_OTP_RESEND_LIMIT_EXCEEDED":
      return "Đã vượt quá giới hạn gửi lại mã OTP. Vui lòng thử lại sau 15 phút.";
    default:
      return fallback || "Không thể xử lý yêu cầu. Vui lòng thử lại.";
  }
}
