import test from "node:test";
import assert from "node:assert/strict";
import { serves, coverageSummary } from "../src/utils/serviceCoverage.ts";

const technician = { active: true, available: true, area: "KPHB, HITEC City", pins: "500072, 500081" };

test("coverage requires a whole area or PIN match", () => {
  assert.ok(serves(technician, "Hitec-City"));
  assert.ok(serves(technician, "500081"));
  assert.equal(serves(technician, "City"), false);
  assert.equal(serves(technician, "50008"), false);
});

test("directory counts unique areas and excludes inactive technicians", () => {
  const directory = [technician, { ...technician, available: false }, { ...technician, active: false, area: "Other" }];
  assert.deepEqual(coverageSummary(directory, "KPHB"), {
    total: 2, available: 1, areas: ["HITEC City", "KPHB"], nearby: 2,
  });
  assert.equal(coverageSummary(directory, "").nearby, null);
});
