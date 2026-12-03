import sharp from 'sharp';

export async function preprocess(buffer, { soften = false } = {}) {
  const image = sharp(buffer).rotate().flatten({ background: '#fff' });
  const meta = await image.metadata();
  const pipeline =
    meta.width && meta.width < 1600
      ? image.resize({ width: 2000, withoutEnlargement: false, kernel: 'lanczos3' })
      : image;
  const gray = pipeline.grayscale().normalize();
  return (soften ? gray : gray.sharpen({ sigma: 1 })).png().toBuffer();
}
