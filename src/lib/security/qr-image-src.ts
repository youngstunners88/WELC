/**
 * Turn the TOTP QR code Supabase returns into a value safe for <img src>.
 *
 * Supabase usually returns a raw `<svg …>` string. Injecting that with
 * dangerouslySetInnerHTML would execute any script or event handler inside it
 * in our origin. Loaded through <img>, an SVG is rendered as an inert image:
 * browsers never run scripts in SVG-as-image. So the raw markup is wrapped in
 * a data: URI instead (CSP img-src already allows `data:`).
 *
 * Returns null for anything that is neither an image data URI nor SVG markup,
 * so the caller renders nothing rather than something unexpected.
 */
export function qrImageSrc(qr: string | null | undefined): string | null {
  if (!qr) return null;
  const value = qr.trim();
  if (/^data:image\/(svg\+xml|png)[;,]/i.test(value)) return value;
  if (/^(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(value)) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(value)}`;
  }
  return null;
}
