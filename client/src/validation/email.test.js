import { describe, expect, it } from "vitest";
import { getEmailError, isValidEmail } from "./email";

describe("client email validation", () => {
  it.each([
    "candidate@gmail.com", "candidate@example.org", "candidate@example.in",
    "candidate@example.co.uk", "candidate+test@gmail.com",
  ])("accepts %s", (e) => expect(isValidEmail(e)).toBe(true));

  it.each([
    "candidate@gmail", "candidate@example", "candidate", "candidate@", "@gmail.com",
    "candidate@@gmail.com", "candidate@gmail..com", "candidate@gmail.", "candidate@.com",
    "candi date@gmail.com", "",
  ])("rejects %j", (e) => expect(isValidEmail(e)).toBe(false));

  it("returns the friendly message", () => {
    expect(getEmailError("candidate@gmail")).toBe(
      "Please enter a valid email address, such as name@example.com.",
    );
    expect(getEmailError("a@b.com")).toBe("");
    expect(getEmailError("   ")).toBe("Email address is required.");
  });
});
