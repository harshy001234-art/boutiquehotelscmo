/** Fit a hotel photo to the upload endpoint's dimensions and size limit. */
export async function shrinkHotelPhoto(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  try {
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser couldn’t prepare the photo.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.72, 0.6, 0.5]) {
      const webp = canvas.toDataURL("image/webp", quality);
      const data = webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality);
      if (data.length * 0.75 < 650_000) return data;
    }
    throw new Error("This photo is too large. Choose a smaller copy.");
  } finally {
    image.close();
  }
}
