import { getCloudinary, getUploadFolder } from "./_lib/cloudinary.js";
import { getSafeErrorMessage, handlePreflight, sendJson, setCorsHeaders } from "./_lib/http.js";

function parseNumber(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeImage(resource) {
  const context = resource?.context?.custom || {};
  const name = (context.name || "").trim() || "Criatura marina";

  return {
    id: resource.public_id,
    url: resource.secure_url,
    name,
    startX: parseNumber(context.startX, 50),
    startY: parseNumber(context.startY, 20),
    size: parseNumber(context.size, 80),
  };
}

export default async function handler(req, res) {
  setCorsHeaders(res);
  if (handlePreflight(req, res)) return;

  if (req.method !== "GET") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  try {
    const cloud = getCloudinary();
    const folder = getUploadFolder();

    const result = await cloud.search
      .expression(`folder:${folder} AND resource_type:image`)
      .sort_by("created_at", "desc")
      .max_results(200)
      .execute();

    const images = (result.resources || []).map(normalizeImage);
    console.log("[images] ok", { total: images.length });
    return sendJson(res, 200, { ok: true, images });
  } catch (error) {
    console.error("[images] error", error);
    return sendJson(res, 500, {
      ok: false,
      error: "Unable to load images",
      details: getSafeErrorMessage(error),
      images: [],
    });
  }
}
