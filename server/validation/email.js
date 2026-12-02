const isEmail = require("validator/lib/isEmail");

const MAX_EMAIL_LENGTH = 254; // RFC 5321 path limit

const EMAIL_ERROR_MESSAGE =
  "Please enter a valid email address, such as name@example.com.";

/**
 * Policy: a public, fully-qualified address. The domain must have a dot and
 * an alphabetic TLD (so `user@gmail` and `user@example` fail), no IP-literal
 * domains, no display names ("Name <a@b.com>"), no UTF-8 local parts.
 * Any TLD is allowed (.com, .in, .co.uk, ...).
 */
// validator mutates the options object, so build a fresh one per call.
const emailOptions = () => ({
  require_tld: true,
  allow_ip_domain: false,
  allow_display_name: false,
  allow_utf8_local_part: false,
  ignore_max_length: false,
});

const isValidEmail = (value) =>
  typeof value === "string" &&
  value.length <= MAX_EMAIL_LENGTH &&
  !/\s/.test(value) &&
  isEmail(value, emailOptions());

/** Trim + lowercase. Single normalization policy used for storage and lookup. */
const normalizeEmail = (value) => value.trim().toLowerCase();

module.exports = {
  isValidEmail,
  normalizeEmail,
  EMAIL_ERROR_MESSAGE,
  MAX_EMAIL_LENGTH,
};
