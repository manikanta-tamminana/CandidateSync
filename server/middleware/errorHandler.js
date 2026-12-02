const notFound = (req, res) =>
  res.status(404).json({ success: false, message: "Route not found" });

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ success: false, message: "Malformed JSON body" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ success: false, message: "Request body too large" });
  }
  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({ success: false, message: "Origin not allowed" });
  }

  console.error("Unhandled error:", err.message);
  const body = { success: false, message: "Internal server error" };
  if (process.env.NODE_ENV !== "production") body.detail = err.message;
  return res.status(err.statusCode || 500).json(body);
};

module.exports = { notFound, errorHandler };
