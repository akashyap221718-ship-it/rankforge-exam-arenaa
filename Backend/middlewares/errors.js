export function notFound(req, res) {
  res.status(404).json({ error: `Route not found: ${req.method} ${req.path}` });
}

export function errorHandler(error, _req, res, _next) {
  if (res.headersSent) return;
  if (error?.name === "ValidationError") {
    return res.status(400).json({ error: "Database validation failed", details: error.message });
  }
  if (error?.name === "CastError") return res.status(400).json({ error: "Invalid resource ID" });
  if (error?.code === 11000) return res.status(409).json({ error: "A record with these unique values already exists" });
  if (error?.type === "entity.parse.failed") return res.status(400).json({ error: "Request body must be valid JSON" });
  console.error(error);
  res.status(500).json({ error: "Internal server error" });
}
