import { RASTER } from './picture.constants.mjs';

const scaleFor = ({ width, height }) =>
  Math.min(RASTER.SCALE, RASTER.MAX_SIDE / Math.max(width, height), Math.sqrt(RASTER.MAX_AREA / (width * height)));

/** Paints an SVG picture on a canvas and returns it as an image file of the given type. */
export async function rasterOf(picture, type) {
  const scale = scaleFor(picture);
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(picture.markup)}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, type, RASTER.JPEG_QUALITY));
  if (!blob) throw new DOMException('the browser could not make a picture this big', 'EncodingError');
  return { blob, width: canvas.width, height: canvas.height };
}
