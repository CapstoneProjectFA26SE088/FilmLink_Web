import { GuestDashboard } from "@/components/guest/dashboard/guest-dashboard";

/** `?section=` mở thẳng một mục, dùng khi khách quay lại từ trang riêng như diễn đàn. */
export default async function Home({ searchParams }: PageProps<"/">) {
	const { section } = await searchParams;
	return <GuestDashboard initialSection={section === "services" || section === "community" ? section : "home"} />;
}
