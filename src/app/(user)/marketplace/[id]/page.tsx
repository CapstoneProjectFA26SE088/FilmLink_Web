import { notFound } from "next/navigation";
import { MarketplaceProductDetail } from "@/components/user/marketplace/product-detail";
import { getPublicConsignmentListing } from "@/lib/server/public-catalog";

export default async function MarketplaceListingDetailPage({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const { id } = await params;
	const listingId = Number(id);
	if (!Number.isInteger(listingId) || listingId <= 0) {
		notFound();
	}
	const initialListing = await getPublicConsignmentListing(listingId);
	return <MarketplaceProductDetail listingId={listingId} initialListing={initialListing} />;
}
