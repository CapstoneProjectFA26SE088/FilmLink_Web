import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { addressKey, isInVietnam, matchProvince, matchWard, parseFormattedAddress, resolveGeocode } from "../src/lib/address.ts";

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

test("rejects coordinates outside Vietnam, including swapped values", () => {
	assert.equal(isInVietnam(10.7769, 106.7009), true);
	assert.equal(isInVietnam(8.64, 111.92), true);
	assert.equal(isInVietnam(106.7009, 10.7769), false);
	assert.equal(isInVietnam(35.68, 139.69), false);
});

test("an address key changes only when the address really changes", () => {
	const address = { addressLine: "20 Lê Lợi", district: "Phường Sài Gòn", province: "Hồ Chí Minh" };
	assert.equal(addressKey(address), addressKey({ ...address, addressLine: " 20  Lê Lợi " }));
	assert.notEqual(addressKey(address), addressKey({ ...address, addressLine: "22 Lê Lợi" }));
});

test("uses the province and ward the backend parsed, and drops a ward from the old boundaries", () => {
	const formatted = "20 Lê Lợi, Quận 1, Hồ Chí Minh";
	assert.deepEqual(resolveGeocode(units, { formattedAddress: formatted, province: "Hồ Chí Minh", ward: "Quận 1" }), {
		addressLine: "20 Lê Lợi, Quận 1",
		district: "",
		province: "Hồ Chí Minh",
	});
	assert.equal(resolveGeocode(units, { formattedAddress: "Công trường, Bến Thành, Quận 1, Hồ Chí Minh", province: "Hồ Chí Minh", ward: "Bến Thành" }).district, "Phường Bến Thành");
	assert.deepEqual(resolveGeocode(units, { formattedAddress: "20 Lê Lợi, Phường Sài Gòn, Hồ Chí Minh", province: "Hồ Chí Minh", ward: "Phường Sài Gòn" }), {
		addressLine: "20 Lê Lợi",
		district: "Phường Sài Gòn",
		province: "Hồ Chí Minh",
	});
	assert.deepEqual(resolveGeocode(units, { formattedAddress: "Somewhere", province: null, ward: null }), parseFormattedAddress(units, "Somewhere"));
});
