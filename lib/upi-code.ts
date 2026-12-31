import { prepareZXingModule, writeBarcode } from 'zxing-wasm/writer';

const writerFile = new URL(
  '../node_modules/zxing-wasm/dist/writer/zxing_writer.wasm',
  import.meta.url,
).href;

/** What a UPI app reads from the QR code: who gets the money, how much, and for which bill. */
export const upiAddress = (
  shop: { name: string; upiId: string },
  paise: number,
  billNumber: string,
) =>
  `upi://pay?${[
    // The @ stays as it is: not every UPI app reads %40.
    `pa=${encodeURIComponent(shop.upiId).replace('%40', '@')}`,
    `pn=${encodeURIComponent(shop.name)}`,
    `am=${(paise / 100).toFixed(2)}`,
    'cu=INR',
    `tn=${encodeURIComponent(billNumber)}`,
  ].join('&')}`;

/** Makes the QR code on the phone, as an address for an <img>. */
export async function qrCode(text: string) {
  prepareZXingModule({ overrides: { locateFile: () => writerFile } });
  const { svg } = await writeBarcode(text, { format: 'QRCode' });
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
