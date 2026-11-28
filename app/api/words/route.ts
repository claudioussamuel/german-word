import { promises as fs } from "fs";
import path from "path";
import { DatabaseSync } from "node:sqlite";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const WORDS_DIR = path.join(process.cwd(), "public", "words");
const DB_DIR = path.join(process.cwd(), ".cache");
const DB_FILE = path.join(DB_DIR, "image-index.sqlite");
const IMAGE_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;
const COUNT = 50;

await fs.mkdir(DB_DIR, { recursive: true });
const db = new DatabaseSync(DB_FILE);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS images (
    name TEXT PRIMARY KEY,
    image_index INTEGER NOT NULL UNIQUE,
    reviews INTEGER NOT NULL DEFAULT 0,
    last_reviewed INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX IF NOT EXISTS images_review_priority
    ON images(reviews, last_reviewed, image_index);
`);

const insertImage = db.prepare(`
  INSERT OR IGNORE INTO images(name, image_index, reviews, last_reviewed)
  VALUES (?, ?, 0, 0)
`);

const nextIndex = db.prepare(`SELECT COALESCE(MAX(image_index), 0) + 1 AS next_index FROM images`);
const recordReview = db.prepare(`
  UPDATE images
  SET reviews = reviews + 1, last_reviewed = ?
  WHERE name = ?
`);

async function listImages(): Promise<string[]> {
  try {
    return (await fs.readdir(WORDS_DIR)).filter((file) => IMAGE_EXT.test(file));
  } catch {
    return [];
  }
}

function syncImages(files: string[]): void {
  const fileSet = new Set(files);

  db.exec("BEGIN");
  try {
    const existing = db.prepare("SELECT name FROM images").all() as Array<{ name: string }>;
    const removeImage = db.prepare("DELETE FROM images WHERE name = ?");

    for (const row of existing) {
      if (!fileSet.has(row.name)) removeImage.run(row.name);
    }

    for (const file of files) {
      const existingImage = db.prepare("SELECT 1 FROM images WHERE name = ?").get(file);
      if (!existingImage) {
        const row = nextIndex.get() as { next_index: number };
        insertImage.run(file, row.next_index);
      }
    }

    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

export async function GET() {
  const files = await listImages();
  syncImages(files);

  const rows = db.prepare(`
    SELECT name, image_index AS imageIndex
    FROM images
    ORDER BY
      CASE WHEN reviews = 0 THEN 0 ELSE 1 END,
      CASE WHEN reviews = 0 THEN random() ELSE last_reviewed END,
      random()
    LIMIT ?
  `).all(COUNT) as Array<{ name: string; imageIndex: number }>;

  return NextResponse.json(
    {
      total: files.length,
      images: rows.map((row) => ({
        name: row.name,
        index: row.imageIndex,
        thumb: `/api/img?f=${encodeURIComponent(row.name)}&w=600`,
        large: `/api/img?f=${encodeURIComponent(row.name)}&w=1200`,
      })),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const names = Array.isArray(body?.names)
    ? body.names.filter((name: unknown): name is string => typeof name === "string")
    : [];

  if (names.length === 0) return NextResponse.json({ ok: true });

  const files = await listImages();
  syncImages(files);
  const now = Date.now();

  db.exec("BEGIN");
  try {
    for (const name of names) recordReview.run(now, name);
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }

  return NextResponse.json({ ok: true });
}
