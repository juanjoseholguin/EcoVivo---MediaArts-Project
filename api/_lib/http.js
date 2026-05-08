const DEFAULT_ALLOWED_METHODS = "GET,POST,OPTIONS";

export function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", DEFAULT_ALLOWED_METHODS);
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
}

export function handlePreflight(req, res) {
  if (req.method !== "OPTIONS") return false;
  setCorsHeaders(res);
  res.status(204).end();
  return true;
}

export function sendJson(res, status, payload) {
  res.status(status).json(payload);
}

export function getSafeErrorMessage(error) {
  if (!error) return "Unknown error";
  if (typeof error === "string") return error;
  if (typeof error.message === "string") return error.message;
  return "Unexpected server error";
}
