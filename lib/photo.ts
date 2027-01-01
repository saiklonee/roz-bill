/** Where a picture of this shop is. The server checks who asks. */
export const photoUrl = (shopId: string, photoId: string | null) =>
  photoId ? `/api/shop/${shopId}/pictures/${photoId}` : undefined;

/**
 * Makes a photo small, on the phone. The place where it was taken, which phones write into photos,
 * is gone after this. "square" cuts a square out of the middle: 5 MB become about 20 KB.
 */
async function shrink(file: File, square: boolean) {
  const image = await createImageBitmap(file);
  const short = Math.min(image.width, image.height);
  const [cutWidth, cutHeight] = square
    ? [short, short]
    : [image.width, image.height];
  const longest = Math.max(cutWidth, cutHeight);
  // The model that reads bills makes larger photos smaller itself.
  const scale = square ? 320 / longest : Math.min(1, 1568 / longest);
  const width = Math.round(cutWidth * scale);
  const height = Math.round(cutHeight * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  // A logo can be see-through, and JPEG would make that black.
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(
    image,
    (image.width - cutWidth) / 2,
    (image.height - cutHeight) / 2,
    cutWidth,
    cutHeight,
    0,
    0,
    width,
    height,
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
    body: await shrink(file, true),
  });
  if (!response.ok) throw new Error(`photo: ${response.status}`);
  return ((await response.json()) as { id: string }).id;
}

export type ReadOutcome = 'ready' | 'tooMany' | 'unreadable' | 'notRead';

/** Sends a photo of a supplier bill to be read. The id is made here, so it is read once. */
export async function sendBillPhoto(
  shopId: string,
  id: string,
  file: File,
): Promise<ReadOutcome> {
  const response = await fetch(`/api/shop/${shopId}/supplier-bills?id=${id}`, {
    method: 'POST',
    body: await shrink(file, false),
  });
  if (!response.ok) return 'notRead';
  return ((await response.json()) as { outcome: ReadOutcome }).outcome;
}
