import { Suspense } from "react";
import { MarketplaceSection } from "@/components/user/marketplace/marketplace-section";
import { getPublicConsignmentListings } from "@/lib/server/public-catalog";

export default async function MarketplacePage() {
	const initialListingsPage = await getPublicConsignmentListings({ page: 0, size: 20 });
	return (
		<Suspense fallback={null}>
			<MarketplaceSection initialListingsPage={initialListingsPage} />
		</Suspense>
	);
}
