const { isValidEmail, normalizeEmail, EMAIL_ERROR_MESSAGE } = require("./email");

const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72; // bcrypt ignores bytes beyond 72
const NAME_MAX = 100;
const JOB_ROLE_MAX = 100;

const isString = (v) => typeof v === "string";

/**
 * Each validator returns { value, errors } where errors is { field: message }.
 * Only strings are accepted, which also blocks NoSQL operator injection
 * such as { "email": { "$gt": "" } }.
 */
const validateRegistration = (body = {}) => {
  const errors = {};
  const { name, email, password, jobRole } = body ?? {};

  if (!isString(name) || !name.trim()) errors.name = "Full name is required.";
  else if (name.trim().length > NAME_MAX)
    errors.name = `Full name must be at most ${NAME_MAX} characters.`;

  if (!isString(email) || !email.trim()) errors.email = "Email address is required.";
  else if (!isValidEmail(email.trim())) errors.email = EMAIL_ERROR_MESSAGE;

  if (!isString(jobRole) || !jobRole.trim())
    errors.jobRole = "Applied job role is required.";
  else if (jobRole.trim().length > JOB_ROLE_MAX)
    errors.jobRole = `Job role must be at most ${JOB_ROLE_MAX} characters.`;

  if (!isString(password) || !password)
    errors.password = "Password is required.";
  else if (password.length < PASSWORD_MIN)
    errors.password = `Password must be at least ${PASSWORD_MIN} characters.`;
  else if (password.length > PASSWORD_MAX)
    errors.password = `Password must be at most ${PASSWORD_MAX} characters.`;
  else if (!password.trim())
    errors.password = "Password cannot be only whitespace.";

  if (Object.keys(errors).length) return { errors };

  return {
    errors: null,
    value: {
      name: name.trim(),
      email: normalizeEmail(email),
      password,
      jobRole: jobRole.trim(),
    },
  };
};

const validateLogin = (body = {}) => {
  const errors = {};
  const { email, password } = body ?? {};

  if (!isString(email) || !email.trim()) errors.email = "Email address is required.";
  else if (!isValidEmail(email.trim())) errors.email = EMAIL_ERROR_MESSAGE;

  if (!isString(password) || !password) errors.password = "Password is required.";

  if (Object.keys(errors).length) return { errors };
  return { errors: null, value: { email: normalizeEmail(email), password } };
};

module.exports = { validateRegistration, validateLogin };
