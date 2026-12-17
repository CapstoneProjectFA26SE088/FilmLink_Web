import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AvatarPicker } from "@/components/user/avatar/avatar-picker";
import { getSessionTokens } from "@/lib/server/auth-bff";

export const metadata: Metadata = { title: "Chọn ảnh đại diện | FPT-Film" };

export default async function AvatarPage({ searchParams }: PageProps<"/avatar">) {
	const { accessToken, refreshToken } = await getSessionTokens();
	if (!accessToken || !refreshToken) redirect("/login");

	const { from } = await searchParams;
	return <AvatarPicker fromProfile={from === "profile"} />;
}
