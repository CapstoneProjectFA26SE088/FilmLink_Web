import assert from "node:assert/strict";
import { test } from "node:test";
import { isFilmStockCompatibleWithProcess } from "../src/lib/film-stock-compatibility.ts";

test("accepts a catalog film stock when its default process matches the package", () => {
	assert.equal(isFilmStockCompatibleWithProcess({ defaultFilmProcessId: 3 }, 3), true);
});

test("rejects a catalog film stock when its default process differs from the package", () => {
	assert.equal(isFilmStockCompatibleWithProcess({ defaultFilmProcessId: 4 }, 3), false);
});

test("allows a catalog film stock without a default process", () => {
	assert.equal(isFilmStockCompatibleWithProcess({ defaultFilmProcessId: null }, 3), true);
});
