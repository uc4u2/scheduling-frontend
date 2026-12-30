// Optimize a new upload in the browser. Never replace a stored original.
const MAX_UPLOAD = 5 * 1024 * 1024;
const MAX_SOURCE = 20 * 1024 * 1024;
const MAX_PIXELS = 24000000;
const targets = {
  hero: [1920, 1080, 450], feature: [1200, 900, 300],
  gallery: [1000, 1000, 200], product: [1200, 1200, 300], thumbnail: [400, 400, 80],
};

function invalidImage() {
  throw new Error("Choose a JPEG, PNG or WebP image under 20 MiB and 24 megapixels.");
}

// Read the encoded dimensions before allocating a decode surface.
export function sourceDimensions(bytes, mime) {
  const data = new DataView(bytes);
  const tag = offset => String.fromCharCode(...new Uint8Array(bytes, offset, 4));
  const uint24 = offset => data.getUint16(offset, true) + data.getUint8(offset + 2) * 65536;
  if (data.byteLength < 30) return invalidImage();
  if (mime === "image/png" && data.getUint32(0) === 0x89504e47 && data.getUint32(4) === 0x0d0a1a0a && tag(12) === "IHDR") {
    return [data.getUint32(16), data.getUint32(20)];
  }
  if (mime === "image/webp" && tag(0) === "RIFF" && tag(8) === "WEBP") {
    if (tag(12) === "VP8X" && !(data.getUint8(20) & 2)) return [1 + uint24(24), 1 + uint24(27)];
    if (tag(12) === "VP8L" && data.getUint8(20) === 47) {
      const size = data.getUint32(21, true);
      return [1 + (size & 16383), 1 + ((size >> 14) & 16383)];
    }
    if (tag(12) === "VP8 " && uint24(23) === 0x2a019d) {
      return [data.getUint16(26, true) & 16383, data.getUint16(28, true) & 16383];
    }
  }
  if (mime === "image/jpeg" && data.getUint16(0) === 0xffd8) {
    let offset = 2;
    while (offset + 9 < data.byteLength && data.getUint8(offset++) === 255) {
      while (offset < data.byteLength && data.getUint8(offset) === 255) offset++;
      if (offset + 8 >= data.byteLength) break;
      const marker = data.getUint8(offset++);
      const length = data.getUint16(offset);
      if (length < 2 || marker === 0xda || marker === 0xd9) break;
      if ([0xc0, 0xc1, 0xc2].includes(marker) && length >= 8) {
        return [data.getUint16(offset + 5), data.getUint16(offset + 3)];
      }
      offset += length;
    }
  }
  return invalidImage();
}

export async function prepareWebsiteImage(file, purpose) {
  if (!purpose && file.size <= MAX_UPLOAD) return file;
  if (!file.size || file.size > MAX_SOURCE) return invalidImage();
  const [width, height] = sourceDimensions(await file.arrayBuffer(), file.type);
  if (!width || !height || width * height > MAX_PIXELS || Math.max(width, height) > 12000) return invalidImage();
  const [maxWidth, maxHeight, kb] = targets[purpose] || targets.hero;
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const canvas = document.createElement("canvas");
  try {
    if (bitmap.width * bitmap.height > MAX_PIXELS) return invalidImage();
    const ratio = Math.min(1, maxWidth / bitmap.width, maxHeight / bitmap.height);
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let blob;
    for (const quality of [0.88, 0.8, 0.72]) {
      blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", quality));
      if (!blob || blob.type !== "image/webp") return invalidImage();
      if (blob.size <= kb * 1024) break;
    }
    if (blob.size > MAX_UPLOAD) return invalidImage();
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".webp", { type: blob.type });
  } finally {
    bitmap.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}
