import test from "node:test";
import assert from "node:assert/strict";
import { age, mobile, email, errors } from "../src/services/rentalRules.ts";
test("age changes on birthday", () => {
  assert.equal(age("2008-07-12", "2026-07-11"), 17);
  assert.equal(age("2008-07-12", "2026-07-12"), 18);
});
test("invalid phone and email", () => {
  assert.equal(mobile("1234567890"), false);
  assert.equal(mobile("98765"), false);
  assert.equal(email("bad@"), false);
});
test("blank sections report validation issues for review", () => {
  assert.ok(
    errors({ fields: {}, ids: [], required: [], files: {} }, {}).every(Boolean),
  );
});
test("invalid PIN and emergency contact", () => {
  const failed = errors(
    { fields: {}, ids: [], required: [], files: {} },
    { permanentPin: "000000", contactPhone: "123" },
  );
  assert.match(failed[1], /PIN/);
  assert.match(failed[3], /trusted contact/);
});
test("return must be after pickup", () => {
  const failed = errors(
    { fields: {}, ids: [], required: [], files: {} },
    { plan: "Daily", pickup: "2099-01-01T10:00", return: "2099-01-01T09:00" },
  );
  assert.match(failed[4], /later return/);
});

import {
  dailyEstimateInput,
  bookingFields,
  canSubmitApplication,
} from "../src/services/rentalRules.ts";
test("legacy quotes exclude identity data and reject mismatched times", () => {
  const values = {
    name: "private",
    plan: "Daily",
    pickup: "2099-01-01T10:00",
    return: "2099-01-03T10:00",
  };
  const request = dailyEstimateInput("bike", values);
  assert.equal(request.returnDate, "2099-01-03");
  assert.ok(!("name" in request));
  assert.equal(dailyEstimateInput("bike", { ...values, plan: "Hourly" }), null);
  assert.equal(
    dailyEstimateInput("bike", { ...values, return: "2099-01-03T11:00" }),
    null,
  );
});
test("unsaved preparation cannot submit even with all boxes checked", () => {
  assert.equal(
    canSubmitApplication({ id: "" }, {}, undefined, Array(5).fill(true)),
    false,
  );
});

import { customerLanding } from "../src/services/rentalRules.ts";
test("customer sign-in restores only an explicit bike choice", () => {
  assert.equal(customerLanding("EV-12"), "/customer/book/EV-12");
  assert.equal(customerLanding(undefined), "/customer");
  assert.equal(customerLanding("../admin"), "/customer");
  assert.equal(customerLanding("https://example.org"), "/customer");
});

test("both addresses work without street, locality or landmark", () => {
  const fields = {};
  for (const prefix of ["permanent", "current"]) {
    for (const key of ["House", "City", "District", "State", "Pin"])
      fields[prefix + key] = key === "Pin" ? "500001" : key;
  }
  assert.equal(
    errors({ fields: {}, ids: [], required: [], files: {} }, fields)[1],
    "",
  );
});
test("old drafts cannot reapply hidden fields or charges", () => {
  const old = {
    driver: "old",
    coupon: "old",
    contactAddress: "old",
    permanentArea: "old",
    permanentStreet: "old",
    currentStreet: "old",
    currentLandmark: "old",
    plan: "Daily",
    pickup: "2099-01-01T10:00",
    return: "2099-01-02T10:00",
  };
  assert.deepEqual(Object.keys(bookingFields(old)), [
    "plan",
    "pickup",
    "return",
  ]);
  const quote = dailyEstimateInput("bike", old);
  assert.equal(quote.withDriver, false);
  assert.equal(quote.driverId, null);
  assert.equal(quote.promoCode, null);
});

import {
  identityError,
  licenceFileError,
} from "../src/services/rentalRules.ts";
test("KYC limits Aadhaar to four digits and validates PAN format", () => {
  assert.ok(identityError({ aadhaarLast4: "12345" }));
  assert.ok(identityError({ pan: "123" }));
  assert.equal(identityError({ aadhaarLast4: "0012", pan: "ABCDE1234F" }), "");
  assert.equal(identityError({}), "");
});
test("licence upload checks file type and 5 MB limit", () => {
  const file = { name: "licence.pdf", type: "application/pdf", size: 5242880 };
  assert.equal(licenceFileError(file), "");
  assert.ok(licenceFileError({ ...file, size: 5242881 }));
  assert.ok(licenceFileError({ ...file, type: "image/jpeg" }));
  assert.ok(licenceFileError({ ...file, name: "licence.exe" }));
});
