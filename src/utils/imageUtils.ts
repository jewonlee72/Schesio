/**
 * Shared image processing utilities for Schesio
 */

/**
 * Downscales an image and converts it to a persistent JPEG DataURL
 * @param file The image file to process
 * @param maxDim Maximum width or height of the resulting image
 * @returns Promise resolving to a DataURL string
 */
export async function processImageForStorage(file: File, maxDim: number = 600): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File is not an image'));
      return;
    }

    const img = new Image();
    const url = URL.createObjectURL(file);
    img.src = url;

    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      let sw = img.width;
      let sh = img.height;

      if (sw > maxDim || sh > maxDim) {
        if (sw > sh) {
          sh = (sh * maxDim) / sw;
          sw = maxDim;
        } else {
          sw = (sw * maxDim) / sh;
          sh = maxDim;
        }
      }

      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(img, 0, 0, sw, sh);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
  });
}
