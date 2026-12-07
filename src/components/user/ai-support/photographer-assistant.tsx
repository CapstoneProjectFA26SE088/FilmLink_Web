"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Film, History, LoaderCircle, MessageSquarePlus, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FilmSimulationStudio } from "./film-simulation-studio";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "@/components/ui/sheet";
import {
	CHAT_SUGGESTED_PROMPTS,
	loadChatHistory,
	saveChatHistory,
	toChatAccountKey,
	upsertChatSessionItem,
	type ChatSessionHistoryItem,
} from "@/lib/chat-history";
import { formatDate } from "@/lib/format";
import { useUserWorkspace } from "../user-workspace";
import { errorMessage, isPhotographerRole, photographerApi, type ChatMessage, type Citation } from "@/lib/photographer-api";

type DisplayMessage = Omit<ChatMessage, "id"> & { id: number | string; fallback?: boolean };

export function PhotographerAssistant() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const { account, accountLoaded } = useUserWorkspace();
	const activeTab = searchParams.get("tab") === "simulation" ? "simulation" : "chat";
	const rawSession = searchParams.get("session");
	const initialSession = rawSession && /^\d+$/.test(rawSession) && Number(rawSession) > 0 ? Number(rawSession) : null;
	const accountKey = toChatAccountKey(account?.id ?? account?.email);

	const [sessionId, setSessionId] = useState<number | null>(initialSession);
	const [sessions, setSessions] = useState<ChatSessionHistoryItem[]>([]);
	const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
	const [messages, setMessages] = useState<DisplayMessage[]>([]);
	const [prompt, setPrompt] = useState("");
	const [loading, setLoading] = useState(Boolean(initialSession));
	const [pending, setPending] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const historyVersion = useRef(0);
	const createdSession = useRef<number | null>(null);
	const sending = useRef(false);
	const localMsgSeq = useRef(0);

	useEffect(() => {
		if (!accountLoaded || !isPhotographerRole(account?.role)) return;
		const timer = setTimeout(() => {
			setSessions(loadChatHistory(accountKey));
		}, 0);
		return () => clearTimeout(timer);
	}, [account?.role, accountKey, accountLoaded]);

	const loadHistory = useCallback(
		async (id: number) => {
			const version = ++historyVersion.current;
			setLoading(true);
			setError(null);
			try {
				const history: ChatMessage[] = [];
				for (let page = 0; ; page += 1) {
					const response = await photographerApi.messages(id, page);
					if (version !== historyVersion.current) return;
					history.push(...response.content);
					if (!response.hasNext) break;
				}
				setMessages(history);
				setSessionId(id);
				const firstUser = history.find((item) => item.sender === "USER");
				const lastMsg = history[history.length - 1];
				if (lastMsg) {
					setSessions((current) =>
						saveChatHistory(
							accountKey,
							upsertChatSessionItem(current, {
								sessionId: id,
								question: firstUser?.content || `Phiên #${id}`,
								preview: lastMsg.content,
								messageCount: history.length,
								updatedAt: lastMsg.createdAt,
							}),
						),
					);
				}
			} catch (cause) {
				if (version === historyVersion.current) {
					setError(errorMessage(cause));
					setMessages([]);
				}
			} finally {
				if (version === historyVersion.current) setLoading(false);
			}
		},
		[accountKey],
	);

	useEffect(() => {
		if (!accountLoaded || !isPhotographerRole(account?.role)) return;
		const timer = setTimeout(() => {
			if (initialSession && initialSession !== createdSession.current) {
				void loadHistory(initialSession);
			}
			createdSession.current = null;
		}, 0);
		return () => {
			clearTimeout(timer);
			historyVersion.current += 1;
		};
	}, [account?.role, accountLoaded, initialSession, loadHistory]);

	function startNewSession() {
		historyVersion.current += 1;
		createdSession.current = null;
		setSessionId(null);
		setMessages([]);
		setError(null);
		setLoading(false);
		setMobileHistoryOpen(false);
		router.replace("/ai-support", { scroll: false });
	}

	function selectSession(id: number) {
		setMobileHistoryOpen(false);
		if (id === sessionId) return;
		router.replace(`/ai-support?session=${id}`, { scroll: false });
	}

	async function askQuestion(questionText: string) {
		const question = questionText.trim();
		if (question.length < 5 || question.length > 1000 || loading || sending.current) return;
		sending.current = true;
		setPending(true);
		setError(null);
		setPrompt("");
		const localId = `local-${++localMsgSeq.current}`;
		const nowIso = new Date().toISOString();
		setMessages((current) => [
			...current,
			{ id: localId, sender: "USER", content: question, citations: [], createdAt: nowIso },
		]);
		try {
			const answer = await photographerApi.ask(question, sessionId || undefined);
			setMessages((current) => [
				...current,
				{
					id: `${localId}-answer`,
					sender: "ASSISTANT",
					content: answer.answer,
					citations: answer.citations,
					fallback: answer.fallback,
					createdAt: new Date().toISOString(),
				},
			]);
			setSessions((current) =>
				saveChatHistory(
					accountKey,
					upsertChatSessionItem(current, {
						sessionId: answer.sessionId,
						question,
						preview: answer.answer,
						updatedAt: new Date().toISOString(),
					}),
				),
			);
			if (answer.sessionId !== sessionId) {
				createdSession.current = answer.sessionId;
				setSessionId(answer.sessionId);
				router.replace(`/ai-support?session=${answer.sessionId}`, { scroll: false });
			}
		} catch (cause) {
			setMessages((current) => current.filter((message) => message.id !== localId));
			setPrompt((current) => current || question);
			setError(errorMessage(cause));
		} finally {
			sending.current = false;
			setPending(false);
		}
	}

	function submit(event: FormEvent) {
		event.preventDefault();
		void askQuestion(prompt);
	}

	if (!accountLoaded) {
		return (
			<div className="photographer-loading">
				<LoaderCircle className="photographer-spin" /> Đang tải...
			</div>
		);
	}
	if (!isPhotographerRole(account?.role)) {
		return (
			<div className="empty-state">
				<strong>Khu vực này chỉ dành cho tài khoản Photographer.</strong>
			</div>
		);
	}

	const switchMode = (mode: "chat" | "simulation") => {
		if (mode === "simulation") {
			router.replace("/ai-support?tab=simulation", { scroll: false });
			return;
		}
		router.replace(sessionId ? `/ai-support?session=${sessionId}` : "/ai-support", { scroll: false });
	};

	const modeTabs = (
		<div className="mb-4 flex flex-wrap gap-2 rounded-xl border border-border bg-surface p-1.5" role="tablist">
			<button
				type="button"
				role="tab"
				aria-selected={activeTab === "chat"}
				onClick={() => switchMode("chat")}
				className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
					activeTab === "chat"
						? "bg-[var(--brand)] text-white"
						: "text-muted-foreground hover:bg-surface-hover"
				}`}
			>
				<Sparkles className="size-4" aria-hidden="true" /> Trợ lý hỏi đáp AI
			</button>
			<button
				type="button"
				role="tab"
				aria-selected={activeTab === "simulation"}
				onClick={() => switchMode("simulation")}
				className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
					activeTab === "simulation"
						? "bg-[var(--brand)] text-white"
						: "text-muted-foreground hover:bg-surface-hover"
				}`}
			>
				<Film className="size-4" aria-hidden="true" /> Giả lập màu Film
			</button>
		</div>
	);

	if (activeTab === "simulation") {
		return (
			<section className="mx-auto flex w-full max-w-5xl flex-col gap-4">
				{modeTabs}
				<FilmSimulationStudio />
			</section>
		);
	}

	const sessionListContent = (
		<div className="flex flex-col gap-3">
			<Button type="button" variant="outline" onClick={startNewSession} className="w-full justify-start">
				<MessageSquarePlus className="size-4" aria-hidden="true" /> Cuộc trò chuyện mới
			</Button>
			{sessions.length ? (
				<ul className="flex flex-col gap-1.5" aria-label="Danh sách phiên trò chuyện AI">
					{sessions.map((item) => {
						const active = item.sessionId === sessionId;
						return (
							<li key={item.sessionId}>
								<button
									type="button"
									onClick={() => selectSession(item.sessionId)}
									className={`flex w-full flex-col gap-0.5 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
										active
											? "border-brand bg-brand-soft text-foreground"
											: "border-border bg-surface hover:bg-surface-hover"
									}`}
								>
									<strong className="line-clamp-1 font-medium">{item.title}</strong>
									<span className="line-clamp-1 text-muted-foreground">{item.lastMessagePreview}</span>
									<small className="text-[11px] text-muted-foreground">{formatDate(item.updatedAt)}</small>
								</button>
							</li>
						);
					})}
				</ul>
			) : (
				<p className="text-xs text-muted-foreground">
					Chưa có lịch sử phiên trên trình duyệt này. Câu hỏi mới sẽ tự lưu tại đây.
				</p>
			)}
		</div>
	);

	return (
		<section className="mx-auto flex w-full max-w-5xl flex-col gap-4">
			{modeTabs}
			<div className="grid w-full gap-6 md:grid-cols-[17rem_minmax(0,1fr)]">
			<aside
				aria-label="Lịch sử trợ lý AI"
				className="hidden h-fit rounded-xl border border-border bg-surface p-4 md:block"
			>
				<div className="mb-3 flex items-center gap-2 text-sm font-semibold">
					<History className="size-4 text-brand" aria-hidden="true" /> Lịch sử phiên
				</div>
				{sessionListContent}
			</aside>

			<div className="assistant-page mx-0 max-w-none">
				<div className="mb-2 flex items-center justify-between gap-2">
					<div className="assistant-orb m-0">
						<Sparkles />
					</div>
					<div className="flex items-center gap-2 md:hidden">
						<Sheet open={mobileHistoryOpen} onOpenChange={setMobileHistoryOpen}>
							<SheetTrigger render={<Button type="button" variant="outline" size="sm" />}>
								<History className="size-4" aria-hidden="true" /> Lịch sử ({sessions.length})
							</SheetTrigger>
							<SheetContent side="left" className="w-80">
								<SheetHeader>
									<SheetTitle>Lịch sử trợ lý AI</SheetTitle>
									<SheetDescription>Chọn cuộc trò chuyện cũ hoặc bắt đầu phiên mới.</SheetDescription>
								</SheetHeader>
								<div className="p-4 pt-0">{sessionListContent}</div>
							</SheetContent>
						</Sheet>
						<Button type="button" variant="outline" size="sm" onClick={startNewSession}>
							<MessageSquarePlus className="size-4" aria-hidden="true" /> Mới
						</Button>
					</div>
				</div>

				<p className="eyebrow">TRỢ LÝ PHIM ẢNH</p>
				<h1>
					Chuyện phim ảnh,
					<br />
					cứ hỏi FilmLink.
				</h1>
				<p className="assistant-intro">Câu trả lời dựa trên kho kiến thức chuyên gia đã được duyệt.</p>

				<div className="chat-thread" aria-live="polite">
					{loading ? (
						<div className="photographer-loading">
							<LoaderCircle className="photographer-spin" /> Đang tải cuộc trò chuyện...
						</div>
					) : (
						messages.map((message) => (
							<div
								className={`chat-bubble chat-bubble--${message.sender === "ASSISTANT" ? "ai" : "user"}`}
								key={message.id}
							>
								{message.sender === "ASSISTANT" ? <Sparkles /> : null}
								<div>
									{message.content}
									{message.fallback ? (
										<small className="assistant-fallback">
											Câu trả lời dự phòng do AI tạm thời không khả dụng.
										</small>
									) : null}
									<Citations citations={message.citations} />
								</div>
							</div>
						))
					)}
					{messages.length === 0 && !loading ? (
						<div className="flex flex-col gap-3">
							<p className="marketplace-demo-note m-0">
								Hãy bắt đầu một câu hỏi mới hoặc chọn gợi ý bên dưới. Phiên sẽ được lưu vào lịch sử của bạn.
							</p>
							<div className="flex flex-wrap gap-2">
								{CHAT_SUGGESTED_PROMPTS.map((chip) => (
									<button
										type="button"
										key={chip}
										disabled={pending}
										onClick={() => void askQuestion(chip)}
										className="rounded-full border border-border bg-surface px-3 py-1.5 text-left text-xs transition-colors hover:border-brand hover:bg-surface-hover"
									>
										{chip}
									</button>
								))}
							</div>
						</div>
					) : null}
				</div>

				{error ? (
					<div className="assistant-error" role="alert">
						{error}
						{sessionId ? (
							<Button variant="outline" onClick={() => void loadHistory(sessionId)}>
								Tải lại
							</Button>
						) : null}
					</div>
				) : null}

				<form className="assistant-composer" onSubmit={submit}>
					<Input
						minLength={5}
						maxLength={1000}
						value={prompt}
						onChange={(event) => setPrompt(event.target.value)}
						placeholder="Ví dụ: Làm sao push Portra 400 một stop?"
						aria-label="Nhập câu hỏi cho FilmLink AI"
					/>
					<Button
						type="submit"
						size="icon"
						className="assistant-send px-0"
						disabled={pending || prompt.trim().length < 5}
						aria-label="Gửi câu hỏi"
					>
						{pending ? <LoaderCircle className="photographer-spin" /> : <Send />}
					</Button>
				</form>
				<p className="assistant-disclaimer">
					Thông tin mang tính tham khảo; hãy kiểm tra hướng dẫn của nhà sản xuất trước khi xử lý phim.
				</p>
			</div>
			</div>
		</section>
	);
}

function Citations({ citations }: { citations: Citation[] }) {
	if (!citations.length) return null;
	return (
		<ul className="assistant-citations">
			{citations.map((citation) => (
				<li key={citation.articleId}>Nguồn: {citation.title}</li>
			))}
		</ul>
	);
}
