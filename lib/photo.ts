/** Where a picture of this shop is. The server checks who asks. */
export const photoUrl = (shopId: string, photoId: string | null) =>
  photoId ? `/api/shop/${shopId}/pictures/${photoId}` : undefined;

const side = 320;

/**
 * Cuts a square out of the middle and makes it small, on the phone. A photo of 5 MB becomes
 * about 20 KB, and the place where it was taken, which phones write into photos, is gone.
 */
async function shrink(file: File) {
  const image = await createImageBitmap(file);
  const cut = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const context = canvas.getContext('2d')!;
  // A logo can be see-through, and JPEG would make that black.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, side, side);
  context.imageSmoothingQuality = 'high';
  context.drawImage(
    image,
    (image.width - cut) / 2,
    (image.height - cut) / 2,
    cut,
    cut,
    0,
    0,
    side,
    side,
  );
  image.close();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('No picture'))),
      'image/jpeg',
      0.85,
    ),
  );
}

/** Sends a photo and gives its id. */
export async function sendPhoto(shopId: string, file: File) {
  const response = await fetch(`/api/shop/${shopId}/pictures`, {
    method: 'POST',
    body: await shrink(file),
  });
  if (!response.ok) throw new Error(`photo: ${response.status}`);
  return ((await response.json()) as { id: string }).id;
}
