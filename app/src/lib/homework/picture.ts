// A teacher's own picture for a question, made small enough to send: the API
// takes PNG or JPEG up to 900 KB. Drawings stay PNG when they fit; a photo
// becomes a JPEG, smaller until it fits.

const MOST = 900 * 1024;
const SIDE = 1600;

export async function smallPicture(file: File): Promise<Blob> {
  if (file.size <= MOST && (file.type === 'image/png' || file.type === 'image/jpeg')) return file;
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const draw = (side: number, type: string, quality?: number) => {
    const k = Math.min(1, side / Math.max(image.width, image.height));
    canvas.width = Math.max(1, Math.round(image.width * k));
    canvas.height = Math.max(1, Math.round(image.height * k));
    const g = canvas.getContext('2d')!;
    g.fillStyle = '#fff'; // a see-through picture on white, as it is shown
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(image, 0, 0, canvas.width, canvas.height);
    return new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
  };
  const png = await draw(SIDE, 'image/png');
  if (png && png.size <= MOST) return png;
  for (const [side, quality] of [[SIDE, 0.85], [1200, 0.8], [900, 0.75]] as const) {
    const jpeg = await draw(side, 'image/jpeg', quality);
    if (jpeg && jpeg.size <= MOST) return jpeg;
  }
  throw new Error('too large');
}
