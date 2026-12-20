import { OrdersPage } from "@/components/admin/pages/orders-page";

type Search = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

export default async function Page({ searchParams }: { searchParams: Promise<Search> }) {
	const search = await searchParams;
	const open = Number(first(search.open));
	return (
		<OrdersPage
			key={JSON.stringify(search)}
			initialStatus={first(search.status)}
			initialQuery={first(search.q)?.slice(0, 100)}
			initialOverdue={first(search.overdue) === "1"}
			initialOpen={Number.isInteger(open) && open > 0 ? open : undefined}
		/>
	);
}
