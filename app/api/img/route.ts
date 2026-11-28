import { promises as fs } from "fs";
import path from "path";
import { createHash } from "crypto";
import sharp from "sharp";

export const dynamic = "force-dynamic";

const WORDS_DIR = path.join(process.cwd(), "public", "words");
const CACHE_DIR = path.join(process.cwd(), ".cache", "images");
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;
const SIZES = [480, 600, 900, 1200]; // only these widths are allowed

const inflight = new Map<string, Promise<Buffer>>();

async function makeResized(file: string, width: number, cachePath: string) {
  const buf = await sharp(file)
    .rotate() // respect phone EXIF orientation
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer();
  await fs.mkdir(CACHE_DIR, { recursive: true });
  await fs.writeFile(cachePath, buf);
  return buf;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const name = path.basename(searchParams.get("f") ?? "");
  const width = Number(searchParams.get("w"));

  if (!name || !IMAGE_EXT.test(name) || !SIZES.includes(width)) {
    return new Response("Bad request", { status: 400 });
  }

  const file = path.join(WORDS_DIR, name);
  let mtime: number;
  try {
    mtime = (await fs.stat(file)).mtimeMs;
  } catch {
    return new Response("Not found", { status: 404 });
  }

  // Cache key changes if the original file is replaced.
  const key = createHash("sha1").update(`${name}|${mtime}|${width}`).digest("hex");
  const cachePath = path.join(CACHE_DIR, `${key}.webp`);

  let data: Buffer;
  try {
    data = await fs.readFile(cachePath);
  } catch {
    let job = inflight.get(key);
    if (!job) {
      job = makeResized(file, width, cachePath).finally(() => inflight.delete(key));
      inflight.set(key, job);
    }
    try {
      data = await job;
    } catch {
      return new Response("Could not process image", { status: 500 });
    }
  }

  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
