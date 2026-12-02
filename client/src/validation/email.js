import isEmail from "validator/lib/isEmail";

export const EMAIL_ERROR_MESSAGE =
  "Please enter a valid email address, such as name@example.com.";

// Same policy as server/validation/email.js. The server is still authoritative.
export const isValidEmail = (value) =>
  typeof value === "string" &&
  value.length <= 254 &&
  !/\s/.test(value) &&
  isEmail(value, {
    require_tld: true,
    allow_ip_domain: false,
    allow_display_name: false,
    allow_utf8_local_part: false,
  });

export const getEmailError = (value) => {
  const trimmed = value.trim();
  if (!trimmed) return "Email address is required.";
  return isValidEmail(trimmed) ? "" : EMAIL_ERROR_MESSAGE;
};
