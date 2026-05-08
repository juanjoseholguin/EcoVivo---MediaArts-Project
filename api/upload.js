import { getCloudinary, getUploadFolder } from "./_lib/cloudinary.js";
import { getSafeErrorMessage, handlePreflight, sendJson, setCorsHeaders } from "./_lib/http.js";
import { config, getSingleField, getSingleFile, parseMultipart } from "./_lib/multipart.js";

export { config };

function normalizeName(name) {
  const trimmed = (name || "").trim();
  return trimmed || "Criatura marina";
}

export default async function handler(req, res) {
  setCorsHeaders(res);
  if (handlePreflight(req, res)) return;

  if (req.method !== "POST") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  try {
    const { fields, files } = await parseMultipart(req);
    const file = getSingleFile(files, "file");

    if (!file?.filepath) {
      return sendJson(res, 400, { ok: false, error: "No file uploaded" });
    }

    if (!String(file.mimetype || "").startsWith("image/")) {
      return sendJson(res, 400, { ok: false, error: "Only image files are allowed" });
    }

    const name = normalizeName(getSingleField(fields, "name"));
    const startX = getSingleField(fields, "startX");
    const startY = getSingleField(fields, "startY");
    const size = getSingleField(fields, "size");

    const cloud = getCloudinary();
    const folder = getUploadFolder();
    const uploadResult = await cloud.uploader.upload(file.filepath, {
      folder,
      resource_type: "image",
      context: {
        name,
        startX,
        startY,
        size,
      },
    });

    console.log("[upload] ok", {
      publicId: uploadResult.public_id,
      bytes: uploadResult.bytes,
      format: uploadResult.format,
    });

    return sendJson(res, 200, {
      ok: true,
      url: uploadResult.secure_url,
      image: {
        id: uploadResult.public_id,
        name,
        startX,
        startY,
        size,
      },
    });
  } catch (error) {
    console.error("[upload] error", error);
    return sendJson(res, 500, {
      ok: false,
      error: "Upload failed",
      details: getSafeErrorMessage(error),
    });
  }
}
