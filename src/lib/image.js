/** Longest side and quality: keeps document text sharp and uploads small. */
const MAX_DIM = 1920;
const QUALITY = 0.85;

async function decode(blob) {
  // createImageBitmap also decodes HEIC on Safari, where <img> may not.
  try {
    return await createImageBitmap(blob);
  } catch {
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export const canvasToJpeg = (canvas, quality = QUALITY) =>
  new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("JPEG encode failed")),
      "image/jpeg",
      quality,
    ),
  );

/**
 * A JPEG no larger than MAX_DIM. A JPEG that already fits is returned unchanged,
 * and so is one this browser cannot decode. Any other unreadable picture throws.
 */
export async function toUploadJpeg(blob) {
  try {
    const source = await decode(blob);
    const scale = Math.min(1, MAX_DIM / Math.max(source.width, source.height));
    if (scale === 1 && blob.type === "image/jpeg") {
      source.close?.();
      return blob;
    }
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(source.width * scale);
    canvas.height = Math.round(source.height * scale);
    canvas
      .getContext("2d")
      .drawImage(source, 0, 0, canvas.width, canvas.height);
    source.close?.();
    return await canvasToJpeg(canvas);
  } catch (err) {
    if (blob.type !== "image/jpeg") throw err;
    return blob;
  }
}

export const readAsDataURL = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () =>
      reject(reader.error || new Error("FileReader failed"));
    reader.readAsDataURL(blob);
  });
