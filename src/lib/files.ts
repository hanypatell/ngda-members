"use client";

import { useEffect, useState } from "react";
import type { StoredFile } from "./types";
import { BUCKET, supabase } from "./supabase";

const MAX_PDF_BYTES = 1024 * 1024; // 1 MB per PDF document

function readAsDataURL(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This image could not be read."));
    img.src = src;
  });
}

/** Shrinks an image to at most `maxSide` pixels and saves it as JPEG. */
export async function compressImage(file: File, maxSide: number, quality = 0.72): Promise<StoredFile> {
  const img = await loadImage(await readAsDataURL(file));
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const data = canvas.toDataURL("image/jpeg", quality);
  return { name: file.name.replace(/\.[^.]+$/, "") + ".jpg", type: "image/jpeg", data, size: dataUrlBytes(data) };
}

/** Photos: small square-ish image. */
export function preparePhoto(file: File) {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file for the photo.");
  return compressImage(file, 480, 0.75);
}

/** Documents: images are compressed; PDFs are kept as they are if under 1 MB. */
export async function prepareDocument(file: File): Promise<StoredFile> {
  if (file.type.startsWith("image/")) return compressImage(file, 1400, 0.65);
  if (file.type === "application/pdf") {
    if (file.size > MAX_PDF_BYTES) {
      throw new Error("This PDF is larger than 1 MB. Please upload a photo of the document instead, or a smaller PDF.");
    }
    return { name: file.name, type: file.type, data: await readAsDataURL(file), size: file.size };
  }
  throw new Error("Please upload an image (JPG, PNG) or a PDF.");
}

function dataUrlBytes(dataUrl: string): number {
  return Math.round((dataUrl.length - dataUrl.indexOf(",") - 1) * 0.75);
}

export function sizeLabel(file: StoredFile): string {
  const bytes = file.size ?? (file.data ? dataUrlBytes(file.data) : 0);
  if (!bytes) return "";
  return bytes > 1024 * 1024 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export async function dataUrlToBytes(dataUrl: string): Promise<ArrayBuffer> {
  const res = await fetch(dataUrl);
  return res.arrayBuffer();
}

// ---------- private file links ----------
// Saved files live in a private bucket; the browser gets short-lived signed links.

const LINK_SECONDS = 60 * 60;
const urlCache = new Map<string, { url: string; expires: number }>();

function cached(path: string): string | undefined {
  const hit = urlCache.get(path);
  return hit && hit.expires > Date.now() + 60_000 ? hit.url : undefined;
}

export async function signedUrl(path: string): Promise<string> {
  const hit = cached(path);
  if (hit) return hit;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, LINK_SECONDS);
  if (error || !data) throw new Error("Could not open the file.");
  urlCache.set(path, { url: data.signedUrl, expires: Date.now() + LINK_SECONDS * 1000 });
  return data.signedUrl;
}

/** One request for many photos (used when the member list loads). */
export async function prefetchSignedUrls(paths: string[]) {
  const missing = paths.filter((p) => !cached(p));
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100);
    const { data } = await supabase.storage.from(BUCKET).createSignedUrls(chunk, LINK_SECONDS);
    data?.forEach((d) => {
      if (d.signedUrl && d.path) urlCache.set(d.path, { url: d.signedUrl, expires: Date.now() + LINK_SECONDS * 1000 });
    });
  }
  listeners.forEach((l) => l());
}

const listeners = new Set<() => void>();

/** A URL that an <img> or <iframe> can show, for a new upload or a saved file. */
export function useFileUrl(file?: StoredFile): string | undefined {
  const [, force] = useState(0);
  const path = file?.data ? undefined : file?.path;
  useEffect(() => {
    if (!path || cached(path)) return;
    let alive = true;
    signedUrl(path)
      .then(() => alive && force((n) => n + 1))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [path]);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  if (!file) return undefined;
  if (file.data) return file.data;
  return path ? cached(path) : undefined;
}

export async function fileBlob(file: StoredFile): Promise<Blob> {
  if (file.data) return (await fetch(file.data)).blob();
  const { data, error } = await supabase.storage.from(BUCKET).download(file.path!);
  if (error || !data) throw new Error(`Could not download ${file.name}.`);
  return data;
}

/** The file as a data URL (needed to put photos and documents inside a PDF). */
export async function fileAsDataUrl(file: StoredFile): Promise<string> {
  if (file.data) return file.data;
  return readAsDataURL(await fileBlob(file));
}
