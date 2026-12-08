"use client";
import { useEffect, useState } from "react";
import { idbDel, idbGet, idbPut } from "./idb";

export const DEFAULT_LOGO = "/logo.png";
const EVT = "aurenza-logo-changed";

export function useLogo() {
  const [logo, setLogo] = useState<string>(DEFAULT_LOGO);
  const [custom, setCustom] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const v = await idbGet("logo");
        if (!alive) return;
        setLogo(v || DEFAULT_LOGO);
        setCustom(!!v);
      } catch {}
    };
    load();
    window.addEventListener(EVT, load);
    return () => {
      alive = false;
      window.removeEventListener(EVT, load);
    };
  }, []);
  return { logo, custom };
}

export async function saveLogo(file: File) {
  if (!/^image\/(png|jpe?g|svg\+xml|webp)$/.test(file.type)) throw new Error("Please choose a PNG, JPG, SVG or WebP image.");
  if (file.size > 3 * 1024 * 1024) throw new Error("Logo must be smaller than 3 MB.");
  const dataUrl = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => rej(new Error("Could not read the file."));
    r.readAsDataURL(file);
  });
  const finalUrl = file.type === "image/svg+xml" ? dataUrl : await trimMargins(dataUrl).catch(() => dataUrl);
  await idbPut("logo", finalUrl);
  window.dispatchEvent(new Event(EVT));
}
export async function resetLogo() {
  await idbDel("logo");
  window.dispatchEvent(new Event(EVT));
}
export function notifyLogoChanged() {
  window.dispatchEvent(new Event(EVT));
}

/** Crops near-white / transparent margins so the logo sits flush on documents. */
async function trimMargins(src: string): Promise<string> {
  const img = await new Promise<HTMLImageElement>((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => rej(new Error("decode"));
    i.src = src;
  });
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d");
  if (!ctx) return src;
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const blank = data[i + 3] < 10 || (data[i] > 245 && data[i + 1] > 245 && data[i + 2] > 245);
      if (!blank) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return src;
  const pad = 6;
  const sx = Math.max(0, minX - pad), sy = Math.max(0, minY - pad);
  const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2), sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);
  if (sw >= width * 0.98 && sh >= height * 0.98) return src;
  const o = document.createElement("canvas");
  o.width = sw;
  o.height = sh;
  o.getContext("2d")!.drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh);
  return o.toDataURL("image/png");
}
