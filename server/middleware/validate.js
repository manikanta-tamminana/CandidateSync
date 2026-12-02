/** Wraps a validator from validation/authSchemas.js; replaces req.body with the sanitized value. */
const validate = (validator) => (req, res, next) => {
  const { errors, value } = validator(req.body);

  if (errors) {
    return res.status(422).json({
      success: false,
      message: "Validation failed",
      errors,
    });
  }

  req.body = value;
  next();
};

module.exports = validate;
