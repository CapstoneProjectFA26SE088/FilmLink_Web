import assert from "node:assert/strict";
import { test } from "node:test";
import { stageMachineBlockReason } from "../src/components/lab-owner/orders/stage-machine-availability.ts";
const roll = { rollSequence: 1, status: "RECEIVED", filmProcessId: 2, filmFormatId: 1 };
const processor = { machineType: "PROCESSOR", status: "ACTIVE", filmProcessIds: [2], filmFormatIds: [1] };
const scanner = { ...processor, machineType: "SCANNER", filmProcessIds: [] };
test("developing requires an active processor matching both process and format", () => {
 assert.equal(stageMachineBlockReason("DEVELOPING", [roll], [processor]), null);
 for (const machine of [{...processor,status:"MAINTENANCE"},{...processor,status:"DOWN"},{...processor,filmProcessIds:[1]},{...processor,filmFormatIds:[2]},scanner]) {
  assert.match(stageMachineBlockReason("DEVELOPING", [roll], [machine]), /máy tráng.*cuộn 1/);
 }
});
test("scanning requires a compatible active scanner, independently of processors", () => {
 assert.equal(stageMachineBlockReason("SCANNING", [roll], [scanner]), null);
 assert.match(stageMachineBlockReason("SCANNING", [roll], [processor,{...scanner,status:"DOWN"}]), /máy scan/);
});
test("washing, drying and QC stay available during machine downtime", () => {
 for (const stage of ["WASHING","DRYING","QC"]) assert.equal(stageMachineBlockReason(stage,[roll],[]),null);
});
test("every received roll needs coverage; damaged and missing rolls do not", () => {
 assert.match(stageMachineBlockReason("DEVELOPING",[roll,{...roll,rollSequence:2,filmProcessId:3}],[processor]),/cuộn 2/);
 assert.equal(stageMachineBlockReason("DEVELOPING",[{...roll,status:"DAMAGED"},{...roll,status:"NOT_RECEIVED"}],[]),null);
 assert.equal(stageMachineBlockReason("DEVELOPING",[roll],[{...processor,status:"DOWN"},processor]),null);
});
