import { notFound } from "next/navigation";
import { ConsignmentBalance } from "@/components/user/marketplace/consignment-balance";
import { ConsignmentBookingForm } from "@/components/user/marketplace/consignment-booking-form";
import { ConsignmentTrackingPanel } from "@/components/user/marketplace/consignment-mine-dashboard";
import { ConsignmentOfferAcceptPanel } from "@/components/user/marketplace/consignment-offer-accept-panel";
import { isConsignmentHubSection } from "@/lib/consignment-hub";

export default async function ConsignmentHubSectionPage({
	params,
}: {
	params: Promise<{ section: string }>;
}) {
	const { section } = await params;
	if (!isConsignmentHubSection(section)) {
		notFound();
	}

	if (section === "booking") {
		return <ConsignmentBookingForm />;
	}
	if (section === "offers") {
		return <ConsignmentOfferAcceptPanel />;
	}
	if (section === "balance") {
		return <ConsignmentBalance />;
	}

	return <ConsignmentTrackingPanel section={section} />;
}
