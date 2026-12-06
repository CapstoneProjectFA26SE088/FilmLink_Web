export const CHAT_HISTORY_MAX_SESSIONS = 50;
export const CHAT_TITLE_MAX_LENGTH = 80;
export const CHAT_PREVIEW_MAX_LENGTH = 140;

export const CHAT_SUGGESTED_PROMPTS = [
  "Cách push phim Kodak Portra 400 +1 stop khi chụp thiếu sáng?",
  "Phim màu C-41 hết hạn 3 năm nên bù sáng ở ISO bao nhiêu?",
  "So sánh tráng quy trình C-41 và ECN-2 khác nhau thế nào?",
  "Cách bảo quản âm bản sau khi nhận scan từ lab để tránh ẩm mốc?",
] as const;

export type ChatSessionHistoryItem = {
  sessionId: number;
  title: string;
  lastMessagePreview: string;
  messageCount: number;
  updatedAt: string;
};

export type ChatSessionUpsertInput = {
  sessionId: number;
  question: string;
  preview: string;
  messageCount?: number;
  updatedAt: string;
};

export function toChatAccountKey(identifier: string | number | null | undefined): string {
  const raw = String(identifier ?? "anonymous").trim().toLowerCase();
  return raw.replace(/[^a-z0-9._-]/g, "_") || "anonymous";
}

function storageKeyFor(accountKey: string): string {
  return `filmlink.chatHistory.v1.${accountKey}`;
}

export function truncateChatText(text: string, maxLength: number): string {
  const collapsed = text.replace(/\s+/g, " ").trim();
  if (collapsed.length <= maxLength) return collapsed;
  return `${collapsed.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

export function normalizeChatSessionList(
  sessions: readonly ChatSessionHistoryItem[],
): ChatSessionHistoryItem[] {
  const deduped = new Map<number, ChatSessionHistoryItem>();
  for (const item of sessions) {
    if (!Number.isInteger(item.sessionId) || item.sessionId <= 0) continue;
    const existing = deduped.get(item.sessionId);
    if (!existing || Date.parse(item.updatedAt) >= Date.parse(existing.updatedAt)) {
      deduped.set(item.sessionId, item);
    }
  }
  return Array.from(deduped.values())
    .sort((a, b) => {
      const diff = Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
      return diff !== 0 ? diff : b.sessionId - a.sessionId;
    })
    .slice(0, CHAT_HISTORY_MAX_SESSIONS);
}

export function upsertChatSessionItem(
  items: readonly ChatSessionHistoryItem[],
  input: ChatSessionUpsertInput,
): ChatSessionHistoryItem[] {
  const existing = items.find((item) => item.sessionId === input.sessionId);
  const candidateTitle = truncateChatText(input.question, CHAT_TITLE_MAX_LENGTH);
  const title =
    existing && existing.title.trim().length > 0
      ? existing.title
      : candidateTitle || `Phiên #${input.sessionId}`;
  const lastMessagePreview = truncateChatText(
    input.preview || input.question,
    CHAT_PREVIEW_MAX_LENGTH,
  );
  const messageCount = Math.max(
    input.messageCount ?? (existing ? existing.messageCount + 2 : 2),
    existing?.messageCount ?? 0,
  );

  const next: ChatSessionHistoryItem = {
    sessionId: input.sessionId,
    title,
    lastMessagePreview,
    messageCount,
    updatedAt: input.updatedAt,
  };
  return normalizeChatSessionList([next, ...items.filter((item) => item.sessionId !== input.sessionId)]);
}

export function loadChatHistory(accountKey: string): ChatSessionHistoryItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKeyFor(accountKey));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (item): item is ChatSessionHistoryItem =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as ChatSessionHistoryItem).sessionId === "number" &&
        typeof (item as ChatSessionHistoryItem).title === "string" &&
        typeof (item as ChatSessionHistoryItem).updatedAt === "string",
    );
    return normalizeChatSessionList(valid);
  } catch {
    return [];
  }
}

export function saveChatHistory(
  accountKey: string,
  sessions: readonly ChatSessionHistoryItem[],
): ChatSessionHistoryItem[] {
  const normalized = normalizeChatSessionList(sessions);
  if (typeof window === "undefined") return normalized;
  try {
    window.localStorage.setItem(storageKeyFor(accountKey), JSON.stringify(normalized));
  } catch {
    // Keep session history in component state if storage quota is unavailable.
  }
  return normalized;
}
