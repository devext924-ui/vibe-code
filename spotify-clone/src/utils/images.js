const MAX_IMAGE_BYTES = 1_600_000;
const MAX_IMAGE_SIZE = 640;

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('That image could not be previewed.'));
    image.src = src;
  });
}

function scaleDimensions(width, height) {
  const scale = Math.min(1, MAX_IMAGE_SIZE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export async function fileToPlaylistCover(file) {
  if (!file) return '';
  if (!file.type?.startsWith('image/')) {
    throw new Error('Choose an image file for the cover.');
  }

  const dataUrl = await readFileAsDataUrl(file);
  const image = await loadImage(dataUrl);
  const { width, height } = scaleDimensions(image.naturalWidth || image.width, image.naturalHeight || image.height);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, width, height);

  let quality = 0.88;
  let output = canvas.toDataURL('image/jpeg', quality);
  while (output.length > MAX_IMAGE_BYTES && quality > 0.55) {
    quality -= 0.08;
    output = canvas.toDataURL('image/jpeg', quality);
  }

  return output;
}

export function normalizeImageUrl(value) {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:', 'data:'].includes(parsed.protocol)) {
      throw new Error('Use an http, https, or data image URL.');
    }
    return parsed.toString();
  } catch (error) {
    throw new Error(error.message || 'Enter a valid image URL.');
  }
}
