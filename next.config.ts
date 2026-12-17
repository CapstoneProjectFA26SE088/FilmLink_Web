import type { NextConfig } from "next";

type RemotePattern = NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number];

function parseOrigin(raw: string | undefined): URL | null {
  if (!raw?.trim()) return null;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed : null;
  } catch {
    return null;
  }
}

function parseMediaHosts(raw: string | undefined): URL[] {
  if (!raw?.trim()) return [];
  const results: URL[] = [];
  for (const token of raw.split(",")) {
    const trimmed = token.trim();
    if (!trimmed) continue;
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = parseOrigin(candidate);
    if (parsed) results.push(parsed);
  }
  return results;
}

const isDev = process.env.NODE_ENV !== "production";
const apiOrigin = parseOrigin(process.env.FILMLINK_API_BASE_URL);
const extraMediaOrigins = parseMediaHosts(process.env.NEXT_PUBLIC_MEDIA_HOSTS);

// Trang chọn ảnh đại diện hiển thị và tải SVG nhân vật trực tiếp từ DiceBear.
const DICEBEAR_ORIGIN = "https://api.dicebear.com";

const imgSources = new Set<string>([
  "'self'",
  "data:",
  "blob:",
  "https://*.blob.core.windows.net",
  DICEBEAR_ORIGIN,
]);
const connectSources = new Set<string>(["'self'", DICEBEAR_ORIGIN]);
const remotePatterns: RemotePattern[] = [
  { protocol: "https", hostname: "**.blob.core.windows.net" },
];

for (const originUrl of [apiOrigin, ...extraMediaOrigins]) {
  if (!originUrl) continue;
  imgSources.add(originUrl.origin);
  if (originUrl === apiOrigin) {
    connectSources.add(originUrl.origin);
  }
  const protocol = originUrl.protocol === "http:" ? "http" : "https";
  const alreadyAdded = remotePatterns.some(
    (item) =>
      item.protocol === protocol &&
      item.hostname === originUrl.hostname &&
      (item.port ?? "") === originUrl.port
  );
  if (!alreadyAdded) {
    remotePatterns.push({
      protocol,
      hostname: originUrl.hostname,
      ...(originUrl.port ? { port: originUrl.port } : {}),
    });
  }
}

const scriptSrc = isDev
  ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
  : "script-src 'self' 'unsafe-inline'";

const contentSecurityPolicy = [
  "default-src 'self'",
  scriptSrc,
  "style-src 'self' 'unsafe-inline'",
  `img-src ${Array.from(imgSources).join(" ")}`,
  "font-src 'self' data:",
  `connect-src ${Array.from(connectSources).join(" ")}`,
  "frame-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
];

const nextConfig: NextConfig = {
  reactCompiler: true,
  images: {
    remotePatterns,
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
