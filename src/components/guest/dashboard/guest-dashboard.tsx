"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CommunitySection } from "@/components/shared/community/community-section";
import { HomeSection } from "./home-section";
import { LoginRequiredSection } from "../auth/login-required-section";
import type { Section } from "@/components/shared/model";
import { ServicesSection } from "../services/services-section";
import { WorkspaceShell } from "@/components/shared/layout/workspace-shell";

export function GuestDashboard() {
	const router = useRouter();
	const [active, setActive] = useState<Section>("home");
	const [likedPosts, setLikedPosts] = useState<string[]>([]);

	return (
		<WorkspaceShell
			account={null}
			active={active}
			mode="guest"
			onNavigate={setActive}
		>
			{active === "home" && (
				<HomeSection
					account={null}
					guest
					onSelect={(section) => {
						setActive(section);
						// Nút ở cuối trang: đưa mục mới về đầu (khung cuộn desktop và mobile).
						document.querySelector(".user-main")?.scrollTo(0, 0);
						window.scrollTo(0, 0);
					}}
					onBook={() => router.push("/login")}
				/>
			)}
			{active === "services" && (
				<ServicesSection
					onBook={() => router.push("/login")}
					onSelect={setActive}
				/>
			)}
			{active === "orders" && <LoginRequiredSection section="orders" />}
			{active === "community" && (
				<CommunitySection
					likedPosts={likedPosts}
					onExploreLabs={() => setActive("services")}
					onOpenAssistant={() => setActive("assistant")}
					onLike={(id) =>
						setLikedPosts((current) =>
							current.includes(id)
								? current.filter((item) => item !== id)
								: [...current, id],
						)
					}
				/>
			)}
			{active === "assistant" && <LoginRequiredSection section="assistant" />}
			{active === "account" && <LoginRequiredSection section="account" />}
		</WorkspaceShell>
	);
}
