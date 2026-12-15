// lib/security/images.js
// Only accept images hosted in this project's own Cloudinary account, so users
// can't point the site at arbitrary (tracking, offensive or broken) URLs.
const CLOUD = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;

export function isAllowedImageUrl(url) {
  if (typeof url !== "string" || url.length > 500) return false;
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.hostname !== "res.cloudinary.com") return false;
  const [cloud, type, mode] = u.pathname.split("/").filter(Boolean);
  if (CLOUD && cloud !== CLOUD) return false;
  return type === "image" && mode === "upload";
}

/** Adds Cloudinary auto format/quality, like scripts/migrate-cloudinary-urls.js. */
export function optimiseImageUrl(url) {
  return url.includes("/image/upload/f_auto,q_auto/")
    ? url
    : url.replace("/image/upload/", "/image/upload/f_auto,q_auto/");
}

/** Square, face-centred 256 px version for profile pictures. */
export function avatarImageUrl(url) {
  const base = url.replace(/\/image\/upload\/(?:[a-z]_[^/]*\/)*/, "/image/upload/");
  return base.replace("/image/upload/", "/image/upload/c_fill,g_face,w_256,h_256/f_auto,q_auto/");
}
