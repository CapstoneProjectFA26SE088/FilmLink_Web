"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Film, History, LoaderCircle, MessageSquarePlus, Send, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineMessage } from "@/components/shared/feedback/inline-message";
import { Input } from "@/components/ui/input";
import {
	Sidebar,
	SidebarContent,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarInset,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarProvider,
	SidebarRail,
	SidebarSeparator,
	SidebarTrigger,
	useSidebar,
} from "@/components/ui/sidebar";
import { FilmSimulationStudio } from "./film-simulation-studio";
import { NegativeConversionStudio } from "./negative-conversion-studio";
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

type AssistantTab = "chat" | "simulation" | "negative";

const TAB_TITLES: Record<AssistantTab, string> = {
	chat: "Trợ lý hỏi đáp AI",
	simulation: "Giả lập màu Film",
	negative: "Chuyển âm bản",
};

type DisplayMessage = Omit<ChatMessage, "id"> & { id: number | string; fallback?: boolean };

export function PhotographerAssistant() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const { account, accountLoaded } = useUserWorkspace();
	const tabParam = searchParams.get("tab");
	const activeTab: AssistantTab = tabParam === "simulation" || tabParam === "negative" ? tabParam : "chat";
	const rawConversion = searchParams.get("id");
	const conversionId = rawConversion && /^[1-9]\d*$/.test(rawConversion) ? Number(rawConversion) : null;
	const rawSession = searchParams.get("session");
	const initialSession = rawSession && /^\d+$/.test(rawSession) && Number(rawSession) > 0 ? Number(rawSession) : null;
	const accountKey = toChatAccountKey(account?.id ?? account?.email);

	const [sessionId, setSessionId] = useState<number | null>(initialSession);
	const [sessions, setSessions] = useState<ChatSessionHistoryItem[]>([]);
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
		router.replace("/ai-support", { scroll: false });
	}

	function selectSession(id: number) {
		if (id === sessionId && activeTab === "chat") return;
		router.replace(`/ai-support?session=${id}`, { scroll: false });
	}

	function switchMode(mode: AssistantTab) {
		if (mode !== "chat") {
			router.replace(`/ai-support?tab=${mode}`, { scroll: false });
			return;
		}
		router.replace(sessionId ? `/ai-support?session=${sessionId}` : "/ai-support", { scroll: false });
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

	return (
		<SidebarProvider
			defaultOpen={false}
			className="mx-auto min-h-[calc(100svh-8.5rem)] w-full max-w-6xl items-stretch overflow-x-clip rounded-2xl border border-border bg-surface shadow-xs"
		>
			<AssistantSidebar
				activeTab={activeTab}
				sessionId={sessionId}
				sessions={sessions}
				onSwitchMode={switchMode}
				onStartNewSession={startNewSession}
				onSelectSession={selectSession}
			/>

			<SidebarInset className="min-w-0 bg-surface">
				<header className="sticky top-0 z-10 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface/95 px-3 backdrop-blur-xs md:px-4">
					<div className="flex items-center gap-2">
						<SidebarTrigger
							title="Mở hoặc thu gọn thanh tính năng & lịch sử AI"
							aria-label="Mở hoặc thu gọn thanh tính năng & lịch sử AI"
						/>
						<span className="text-sm font-medium text-foreground">
							{TAB_TITLES[activeTab]}
						</span>
						<span className="hidden text-xs text-muted-foreground sm:inline">
							· Chế độ &amp; lịch sử ở thanh bên
						</span>
					</div>
					{activeTab === "chat" ? (
						<Button type="button" variant="outline" size="sm" onClick={startNewSession}>
							<MessageSquarePlus className="size-3.5" aria-hidden="true" />
							<span className="hidden sm:inline">Cuộc trò chuyện mới</span>
							<span className="sm:hidden">Mới</span>
						</Button>
					) : null}
				</header>

				{activeTab !== "chat" ? (
					<div className="p-4 md:p-6">
						{activeTab === "simulation" ? (
							<FilmSimulationStudio />
						) : (
							<NegativeConversionStudio key={conversionId ?? "new"} initialId={conversionId} />
						)}
					</div>
				) : (
					<div className="flex min-h-[calc(100svh-12rem)] flex-col px-4 pt-5 md:px-6">
						<div className="mx-auto flex w-full max-w-[37rem] flex-1 flex-col items-center pb-6 text-center">
							<div className="assistant-orb">
								<Sparkles aria-hidden="true" />
							</div>
							<p className="eyebrow">TRỢ LÝ PHIM ẢNH</p>
							<h1 className="m-0 text-[clamp(1.7rem,3.6vw,2.4rem)] font-semibold tracking-[-0.05em] leading-[1.12]">
								Chuyện phim ảnh,
								<br />
								cứ hỏi FilmLink.
							</h1>
							<p className="assistant-intro">
								Câu trả lời dựa trên kho kiến thức chuyên gia đã được duyệt.
							</p>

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
										<div className="flex flex-wrap justify-center gap-2">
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
								<InlineMessage tone="error" className="assistant-error mt-4">
									{error}
									{sessionId ? (
										<Button variant="outline" size="sm" onClick={() => void loadHistory(sessionId)}>
											Tải lại
										</Button>
									) : null}
								</InlineMessage>
							) : null}
						</div>

						<div className="sticky bottom-0 z-20 mx-auto mt-auto w-full max-w-[37rem] bg-gradient-to-t from-surface via-surface/95 to-transparent pt-3 pb-4">
							<form className="assistant-composer w-full" onSubmit={submit}>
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
							<p className="assistant-disclaimer text-center">
								Thông tin mang tính tham khảo; hãy kiểm tra hướng dẫn của nhà sản xuất trước khi xử lý phim.
							</p>
						</div>
					</div>
				)}
			</SidebarInset>
		</SidebarProvider>
	);
}

function AssistantSidebar({
	activeTab,
	sessionId,
	sessions,
	onSwitchMode,
	onStartNewSession,
	onSelectSession,
}: {
	activeTab: AssistantTab;
	sessionId: number | null;
	sessions: ChatSessionHistoryItem[];
	onSwitchMode: (mode: AssistantTab) => void;
	onStartNewSession: () => void;
	onSelectSession: (id: number) => void;
}) {
	const { setOpen, setOpenMobile } = useSidebar();

	return (
		<Sidebar
			collapsible="icon"
			className="[&_[data-slot=sidebar-container]]:sticky [&_[data-slot=sidebar-container]]:top-0 [&_[data-slot=sidebar-container]]:z-10 [&_[data-slot=sidebar-container]]:h-[calc(100svh-8.5rem)] [&_[data-slot=sidebar-inner]]:bg-surface-muted/40"
		>
			<SidebarHeader className="gap-2 border-b border-sidebar-border p-2.5">
				<div className="flex items-center justify-between gap-2 px-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
					<span className="truncate text-xs font-semibold uppercase tracking-wider text-muted-foreground group-data-[collapsible=icon]:hidden">
						Không gian AI
					</span>
					<Sparkles className="hidden size-4 text-brand group-data-[collapsible=icon]:block" aria-hidden="true" />
				</div>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton
							size="sm"
							variant="outline"
							tooltip="Cuộc trò chuyện mới"
							onClick={() => {
								onStartNewSession();
								setOpenMobile(false);
							}}
							className="justify-start font-medium"
						>
							<MessageSquarePlus aria-hidden="true" />
							<span>Cuộc trò chuyện mới</span>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarHeader>

			<SidebarContent>
				<SidebarGroup>
					<SidebarGroupLabel>Tính năng</SidebarGroupLabel>
					<SidebarGroupContent>
						<SidebarMenu role="tablist" aria-label="Chế độ trợ lý AI">
							<SidebarMenuItem>
								<SidebarMenuButton
									role="tab"
									aria-selected={activeTab === "chat"}
									isActive={activeTab === "chat"}
									tooltip="Trợ lý hỏi đáp AI"
									onClick={() => {
										onSwitchMode("chat");
										setOpenMobile(false);
									}}
								>
									<Sparkles aria-hidden="true" />
									<span>Trợ lý hỏi đáp AI</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
							<SidebarMenuItem>
								<SidebarMenuButton
									role="tab"
									aria-selected={activeTab === "simulation"}
									isActive={activeTab === "simulation"}
									tooltip="Giả lập màu Film"
									onClick={() => {
										onSwitchMode("simulation");
										setOpenMobile(false);
									}}
								>
									<Film aria-hidden="true" />
									<span>Giả lập màu Film</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
							<SidebarMenuItem>
								<SidebarMenuButton
									role="tab"
									aria-selected={activeTab === "negative"}
									isActive={activeTab === "negative"}
									tooltip="Chuyển âm bản"
									onClick={() => {
										onSwitchMode("negative");
										setOpenMobile(false);
									}}
								>
									<Wand2 aria-hidden="true" />
									<span>Chuyển âm bản</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>

				<SidebarSeparator />

				<SidebarGroup className="hidden group-data-[collapsible=icon]:flex">
					<SidebarGroupContent>
						<SidebarMenu>
							<SidebarMenuItem>
								<SidebarMenuButton
									tooltip={`Mở lịch sử phiên (${sessions.length})`}
									onClick={() => setOpen(true)}
								>
									<History aria-hidden="true" />
									<span>Lịch sử phiên</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
						</SidebarMenu>
					</SidebarGroupContent>
				</SidebarGroup>

				<SidebarGroup className="group-data-[collapsible=icon]:hidden">
					<SidebarGroupLabel className="gap-1.5">
						<History className="size-3.5 text-brand" aria-hidden="true" />
						Lịch sử phiên ({sessions.length})
					</SidebarGroupLabel>
					<SidebarGroupContent>
						{sessions.length ? (
							<SidebarMenu aria-label="Danh sách phiên trò chuyện AI">
								{sessions.map((item) => {
									const active = activeTab === "chat" && item.sessionId === sessionId;
									return (
										<SidebarMenuItem key={item.sessionId}>
											<SidebarMenuButton
												isActive={active}
												onClick={() => {
													onSelectSession(item.sessionId);
													setOpenMobile(false);
												}}
												className="h-auto flex-col items-start gap-0.5 py-2"
											>
												<span className="line-clamp-1 w-full text-xs font-medium">{item.title}</span>
												<span className="line-clamp-1 w-full text-[11px] text-muted-foreground">
													{item.lastMessagePreview}
												</span>
												<span className="text-[10px] text-muted-foreground">
													{formatDate(item.updatedAt)}
												</span>
											</SidebarMenuButton>
										</SidebarMenuItem>
									);
								})}
							</SidebarMenu>
						) : (
							<p className="px-2 py-1 text-xs leading-relaxed text-muted-foreground">
								Chưa có lịch sử phiên trên trình duyệt này. Câu hỏi mới sẽ tự lưu tại đây.
							</p>
						)}
					</SidebarGroupContent>
				</SidebarGroup>
			</SidebarContent>
			<SidebarRail />
		</Sidebar>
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
