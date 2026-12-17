"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CommunitySection } from "@/components/shared/community/community-section";
import { HomeSection } from "./home-section";
import { LoginRequiredSection } from "../auth/login-required-section";
import type { Section } from "@/components/shared/model";
import { ServicesSection } from "../services/services-section";
import type { LabSearch } from "@/components/shared/layout/workspace-search";
import { WorkspaceShell } from "@/components/shared/layout/workspace-shell";

export function GuestDashboard() {
	const router = useRouter();
	const [active, setActive] = useState<Section>("home");
	const [likedPosts, setLikedPosts] = useState<string[]>([]);
	const [labSearch, setLabSearch] = useState<LabSearch>({});

	/** Đổi mục và đưa trang về đầu (khung cuộn desktop và mobile). */
	function goTo(section: Section) {
		setActive(section);
		document.querySelector(".user-main")?.scrollTo(0, 0);
		window.scrollTo(0, 0);
	}

	return (
		<WorkspaceShell
			account={null}
			active={active}
			mode="guest"
			onNavigate={goTo}
			onSearchLabs={(search) => {
				setLabSearch(search);
				goTo("services");
			}}
		>
			{active === "home" && (
				<HomeSection
					account={null}
					guest
					onSelect={goTo}
					onBook={() => router.push("/login")}
				/>
			)}
			{active === "services" && (
				<ServicesSection
					key={labSearch.serviceTypeId ?? "all"}
					initialServiceType={labSearch.serviceTypeId}
					query={labSearch.query ?? ""}
					onQueryChange={(query) => setLabSearch((current) => ({ ...current, query }))}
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
