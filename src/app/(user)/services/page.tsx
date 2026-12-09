import { Suspense } from "react";
import { PhotographerServices } from "@/components/user/services/photographer-services";
import { getPublicFilmCatalogs } from "@/lib/server/public-catalog";

export default async function ServicesPage() {
	const initialCatalogs = await getPublicFilmCatalogs();
	return (
		<Suspense fallback={null}>
			<PhotographerServices initialCatalogs={initialCatalogs} />
		</Suspense>
	);
}
