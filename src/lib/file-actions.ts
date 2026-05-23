/**
 * Detect a PDF from its mime type and/or path.
 */
export function isPdf(path: string, mimeType?: string): boolean {
  if (mimeType === 'application/pdf') return true;
  return path.toLowerCase().endsWith('.pdf');
}

/**
 * Fetch an image and re-encode it rotated by N degrees onto a canvas.
 * Returns a blob URL of the rotated image. Caller is responsible for revoking.
 * Falls back to the original URL if rotation is 0 or processing fails.
 */
async function getRotatedBlobUrl(url: string, rotation: number, mimeHint = 'image/png'): Promise<string> {
  const normalized = ((Math.round(rotation) % 360) + 360) % 360;
  if (normalized === 0) return url;

  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const blob = await res.blob();
  const bitmap = await createImageBitmap(blob);

  const canvas = document.createElement('canvas');
  const swapped = normalized === 90 || normalized === 270;
  canvas.width = swapped ? bitmap.height : bitmap.width;
  canvas.height = swapped ? bitmap.width : bitmap.height;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((normalized * Math.PI) / 180);
  ctx.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
  bitmap.close();

  const outType = blob.type && blob.type.startsWith('image/') ? blob.type : mimeHint;
  const rotatedBlob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), outType, 0.92);
  });
  return URL.createObjectURL(rotatedBlob);
}

/**
 * Open a file URL in a new browser window/tab.
 * If rotation is non-zero and the file is an image (mime/path), the image is
 * re-encoded with the rotation baked in before opening.
 */
export async function openFileInNewWindow(url: string, rotation = 0, mimeType?: string): Promise<void> {
  const isImage = mimeType ? mimeType.startsWith('image/') : !isPdf(url, mimeType);
  if (rotation && isImage) {
    try {
      const blobUrl = await getRotatedBlobUrl(url, rotation, mimeType);
      const w = window.open(blobUrl, '_blank', 'noopener,noreferrer');
      // Revoke after a delay; the new window needs the URL while loading
      if (w) setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      return;
    } catch (err) {
      console.error('Rotated open failed, falling back to original:', err);
    }
  }
  window.open(url, '_blank', 'noopener,noreferrer');
}

/**
 * Print a file (image or PDF) by fetching it and loading into a hidden iframe.
 * If rotation is non-zero and the file is an image, the rotation is baked in.
 */
export async function printFile(url: string, rotation = 0, mimeType?: string): Promise<void> {
  try {
    let blobUrl: string;
    const isImage = mimeType ? mimeType.startsWith('image/') : !isPdf(url, mimeType);

    if (rotation && isImage) {
      blobUrl = await getRotatedBlobUrl(url, rotation, mimeType);
    } else {
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const blob = await res.blob();
      blobUrl = URL.createObjectURL(blob);
    }

    const iframe = document.createElement('iframe');
    iframe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;border:none;visibility:hidden;';
    iframe.src = blobUrl;
    document.body.appendChild(iframe);

    iframe.onload = () => {
      try {
        iframe.contentWindow?.print();
      } finally {
        setTimeout(() => {
          document.body.removeChild(iframe);
          URL.revokeObjectURL(blobUrl);
        }, 2000);
      }
    };
  } catch (err) {
    console.error('Print failed:', err);
    // Fallback: open the (un-rotated) file in a new tab so the user can print from there
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
