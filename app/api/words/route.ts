import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const WORDS_DIR = path.join(process.cwd(), "public", "words");
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;
const COUNT = 50;

async function listImages(): Promise<string[]> {
  try {
    const files = await fs.readdir(WORDS_DIR);
    return files.filter((file) => IMAGE_EXT.test(file)).sort();
  } catch {
    return [];
  }
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export async function GET() {
  const files = await listImages();
  const selected = shuffle(files).slice(0, COUNT);

  return NextResponse.json(
    {
      total: files.length,
      images: selected.map((name, offset) => {
        const url = `/words/${encodeURIComponent(name)}`;
        return {
          name,
          index: offset,
          thumb: url,
          large: url,
        };
      }),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST() {
  // Images are now served directly from public/words, so no server-side
  // review database or cache is required.
  return NextResponse.json({ ok: true });
}
