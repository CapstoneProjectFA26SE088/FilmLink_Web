import type { FilmStock } from "@/lib/photographer-api";

export function isFilmStockCompatibleWithProcess(
	stock: Pick<FilmStock, "defaultFilmProcessId">,
	filmProcessId: number,
) {
	return stock.defaultFilmProcessId === null || stock.defaultFilmProcessId === filmProcessId;
}
