import formidable from "formidable";

export const config = {
  api: {
    bodyParser: false,
  },
};

export function parseMultipart(req) {
  const form = formidable({
    multiples: false,
    keepExtensions: true,
    maxFileSize: 15 * 1024 * 1024,
  });

  return new Promise((resolve, reject) => {
    form.parse(req, (err, fields, files) => {
      if (err) return reject(err);
      resolve({ fields, files });
    });
  });
}

export function getSingleFile(files, key) {
  const value = files?.[key];
  if (!value) return null;
  return Array.isArray(value) ? value[0] : value;
}

export function getSingleField(fields, key) {
  const value = fields?.[key];
  if (value == null) return "";
  return Array.isArray(value) ? String(value[0] ?? "") : String(value);
}
