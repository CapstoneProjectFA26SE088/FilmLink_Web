import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { matchProvince, matchWard, parseFormattedAddress } from "../src/lib/address.ts";

const units = JSON.parse(readFileSync(new URL("../src/data/vn-admin-units.json", import.meta.url), "utf8"));

test("covers the 34 provinces and 3321 wards after the 2025 reform", () => {
	assert.equal(units.length, 34);
	assert.equal(units.reduce((sum, unit) => sum + unit.wards.length, 0), 3321);
});

test("matches province names with prefixes, abbreviations and missing marks", () => {
	for (const value of ["Thành phố Hồ Chí Minh", "TP. Hồ Chí Minh", "Ho Chi Minh"]) {
		assert.equal(matchProvince(units, value)?.name, "Hồ Chí Minh", value);
	}
	assert.equal(matchProvince(units, "Thu Duc"), null);
});

test("never treats an abolished district as a ward", () => {
	const hcm = matchProvince(units, "Hồ Chí Minh");
	assert.equal(matchWard(hcm, "Quận 1"), null);
	assert.equal(matchWard(hcm, "Phường Sài Gòn"), "Phường Sài Gòn");
});

test("splits a Google formatted address", () => {
	assert.deepEqual(parseFormattedAddress(units, "20 Lê Lợi, Phường Sài Gòn, Hồ Chí Minh 700000, Việt Nam"), {
		addressLine: "20 Lê Lợi",
		district: "Phường Sài Gòn",
		province: "Hồ Chí Minh",
	});
});

test("keeps unmatched parts in the street line for manual selection", () => {
	assert.deepEqual(parseFormattedAddress(units, "20 Lê Lợi, Quận 1, Thành phố Hồ Chí Minh, Vietnam"), {
		addressLine: "20 Lê Lợi, Quận 1",
		district: "",
		province: "Hồ Chí Minh",
	});
	assert.deepEqual(parseFormattedAddress(units, "Somewhere"), { addressLine: "Somewhere", district: "", province: "" });
});
