import type { BarcodeDetector as Detector } from 'barcode-detector/ponyfill';

/** The codes on packets. */
const formats = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] as const;

let detector: Promise<Pick<Detector, 'detect'>> | undefined;

/** Android phones can read barcodes themselves. An iPhone gets a reader from our own server. */
async function makeDetector() {
  const native = (globalThis as { BarcodeDetector?: typeof Detector })
    .BarcodeDetector;
  if (native) {
    const known = await native.getSupportedFormats().catch((): string[] => []);
    if ((known as string[]).includes('ean_13'))
      return new native({ formats: [...formats] });
  }
  const { BarcodeDetector, prepareZXingModule } =
    await import('barcode-detector/ponyfill');
  prepareZXingModule({ overrides: { locateFile: () => readerFile } });
  return new BarcodeDetector({ formats: [...formats] });
}

const readerFile = new URL(
  '../node_modules/zxing-wasm/dist/reader/zxing_reader.wasm',
  import.meta.url,
).href;

/** The barcode in this picture of the camera, if there is one. */
export async function readBarcode(video: HTMLVideoElement) {
  detector ??= makeDetector();
  const found = await (await detector).detect(video);
  return found[0]?.rawValue;
}
