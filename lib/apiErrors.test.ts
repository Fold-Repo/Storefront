import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { describeFieldErrors, fieldErrorsOf } from "./apiErrors";

describe("API field errors", () => {
  test("reads fields copied onto the error by the API client", () => {
    const error = Object.assign(new Error("Validation errors."), { status: 409, fields: { email: "Email address already exists." } });
    assert.deepEqual(fieldErrorsOf(error), { email: "Email address already exists." });
  });

  test("reads fields from the raw response, the wrapped original and the old JSON message", () => {
    assert.deepEqual(fieldErrorsOf({ response: { data: { fields: { phone: "Invalid" } } } }), { phone: "Invalid" });
    assert.deepEqual(fieldErrorsOf({ originalError: { response: { data: { fields: { tin: ["Required"] } } } } }), { tin: "Required" });
    assert.deepEqual(fieldErrorsOf(new Error(JSON.stringify({ message: "Validation errors", fields: { city: "Required" } }))), { city: "Required" });
  });

  test("returns null when there are no field messages", () => {
    assert.equal(fieldErrorsOf(new Error("Login failed")), null);
    assert.equal(fieldErrorsOf({ fields: {} }), null);
    assert.equal(fieldErrorsOf(null), null);
  });

  test("describes one field by its message and several with their names", () => {
    assert.equal(describeFieldErrors({ email: "Email address already exists." }), "Email address already exists.");
    assert.equal(
      describeFieldErrors({ email: "Taken", business_registration_number: "Required" }, { email: "Email" }),
      "Email: Taken  ·  Business registration number: Required",
    );
  });
});
