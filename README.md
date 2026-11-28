# Deutsch Wörter

Opens with 50 random German word screenshots every time you visit.

## Add your images

Copy all your screenshots into `public/words/` (png, jpg, jpeg, webp, gif, avif).
Nothing is uploaded anywhere. The images live inside the project.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
```

For daily use, build once and start:

```bash
npm run build
npm start
```

Adding or removing images later needs no rebuild; the list is read from the
folder on every visit.

## Automatic resizing

Your originals in `public/words` are never changed. The first time an image is
shown, `app/api/img/route.ts` makes a smaller WebP copy (600px wide for the
grid, 1200px for one-by-one and enlarged view) and saves it in `.cache/images`.
After that it loads instantly. Replacing a file with a new one regenerates its
copy automatically. You can delete `.cache` any time; it rebuilds itself.

## How it works

- `app/api/words/route.ts` lists `public/words`, shuffles it, returns 50.
- `app/page.tsx` fetches that on load. "Shuffle new 50" draws a fresh set.
- Two views: a grid (tap to enlarge) and one-by-one (arrow keys).
