import fs from "node:fs/promises";
import crypto from "node:crypto";
import path from "node:path";
import multer from "multer";
import { UPLOADS_DIRECTORY } from "../config/uploads.js";

const allowedTypes = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
]);

const storage = multer.diskStorage({
  destination: (_request, _file, callback) => callback(null, UPLOADS_DIRECTORY),
  filename: (_request, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, `${crypto.randomUUID()}${extension}`);
  },
});

const uploadComplaintImage = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (allowedTypes.get(extension) !== file.mimetype) {
      const error = new Error("Images must be JPG, JPEG, PNG, or WEBP files.");
      error.statusCode = 400;
      callback(error);
      return;
    }
    callback(null, true);
  },
}).single("image");

export default uploadComplaintImage;

export async function validateUploadedImage(request, _response, next) {
  if (!request.file) {
    next();
    return;
  }

  let file;
  try {
    file = await fs.open(request.file.path, "r");
    const header = Buffer.alloc(12);
    const { bytesRead } = await file.read(header, 0, header.length, 0);
    await file.close();
    file = null;

    const validSignature = request.file.mimetype === "image/png"
      ? bytesRead >= 8 && header.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      : request.file.mimetype === "image/jpeg"
        ? bytesRead >= 3 && header[0] === 255 && header[1] === 216 && header[2] === 255
        : bytesRead >= 12
          && header.toString("ascii", 0, 4) === "RIFF"
          && header.toString("ascii", 8, 12) === "WEBP";

    if (!validSignature) {
      const error = new Error("The image content does not match its file type.");
      error.statusCode = 400;
      next(error);
      return;
    }
    next();
  } catch (error) {
    next(error);
  } finally {
    if (file) await file.close();
  }
}
