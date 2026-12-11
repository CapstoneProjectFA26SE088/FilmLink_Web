import { Suspense } from "react";
import { redirect } from "next/navigation";
import { MarketplaceSection } from "@/components/user/marketplace/marketplace-section";
import { MarketplaceTopBar } from "@/components/user/marketplace/marketplace-top-bar";
import { resolveLegacyMarketplaceRedirect } from "@/lib/consignment-hub";
import { getPublicConsignmentListings } from "@/lib/server/public-catalog";

export default async function MarketplacePage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const resolvedParams = await searchParams;
	const rawTab = typeof resolvedParams.tab === "string" ? resolvedParams.tab : null;
	const legacyRedirect = resolveLegacyMarketplaceRedirect(rawTab);
	if (legacyRedirect) {
		redirect(legacyRedirect);
	}

	const initialListingsPage = await getPublicConsignmentListings({
		page: 0,
		size: 20,
	});

	return (
		<div className="marketplace-workspace">
			<MarketplaceTopBar activeView="catalog" />
			<Suspense fallback={null}>
				<MarketplaceSection initialListingsPage={initialListingsPage} />
			</Suspense>
		</div>
	);
}
