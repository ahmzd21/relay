import { v2 as cloudinary } from 'cloudinary';

cloudinary.config();

export default cloudinary;

export function extractPublicId(url: string): string | null {
  if (!url) return null;
  const parts = url.split('/');
  const uploadIndex = parts.findIndex((p) => p === 'upload');
  if (uploadIndex === -1) return null;
  const filePart = parts[parts.length - 1];
  // Cloudinary URL segments may include a version (e.g. /v1712345678/); it is
  // not part of the public ID and must be stripped or asset deletion fails.
  const folderPart = parts.slice(uploadIndex + 1, -1)
    .filter((segment) => !/^v\d+$/.test(segment))
    .join('/');
  const publicId = filePart ? filePart.replace(/\.[^.]+$/, '') : null;
  if (!publicId) return null;
  return folderPart ? `${folderPart}/${publicId}` : publicId;
}
