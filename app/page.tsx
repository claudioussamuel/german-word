"use client";

import { useCallback, useEffect, useState } from "react";

type View = "grid" | "cards";
type Img = { name: string; index: number; thumb: string; large: string };

export default function Home() {
  const [images, setImages] = useState<Img[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<View>("grid");
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState<string | null>(null);

  const markReviewed = useCallback(async (name?: string) => {
    if (!name) return;

    try {
      await fetch("/api/words", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names: [name] }),
      });
    } catch {}
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/words", { cache: "no-store" });
      const data = await res.json();
      setImages(data.images ?? []);
      setTotal(data.total ?? 0);
      setIndex(0);
    } finally {
      setLoading(false);
    }
  }, []);

  // New random 50 every time the site is opened, with the indexed server shuffle.
  useEffect(() => {
    load();
  }, [load]);

  // Remember the preferred view on this device.
  useEffect(() => {
    try {
      const saved = localStorage.getItem("view");
      if (saved === "grid" || saved === "cards") setView(saved);
    } catch {}
  }, []);

  const changeView = (v: View) => {
    setView(v);
    try {
      localStorage.setItem("view", v);
    } catch {}
  };

  const next = useCallback(() => {
    if (images[index]) markReviewed(images[index].name);
    setIndex((i) => Math.min(i + 1, images.length - 1));
  }, [images, index, markReviewed]);

  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  // Preload the next card so "One by one" feels instant.
  useEffect(() => {
    if (view === "cards" && images[index + 1]) {
      new Image().src = images[index + 1].large;
    }
  }, [view, index, images]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setZoom(null);
      if (view === "cards" && !zoom) {
        if (e.key === "ArrowRight") next();
        if (e.key === "ArrowLeft") prev();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, zoom, next, prev]);

  return (
    <main className="wrap">
      <header className="top">
        <h1 className="title">
          Deutsch <span>Wörter</span>
        </h1>
        {!loading && images.length > 0 && (
          <span className="count">
            {images.length} of {total}
          </span>
        )}
        <div className="seg" role="group" aria-label="View">
          <button aria-pressed={view === "grid"} onClick={() => changeView("grid")}>
            Grid
          </button>
          <button aria-pressed={view === "cards"} onClick={() => changeView("cards")}>
            One by one
          </button>
        </div>
        <button className="btn primary" onClick={load} disabled={loading}>
          Shuffle new 50
        </button>
      </header>

      {loading ? (
        <p className="empty">Loading…</p>
      ) : images.length === 0 ? (
        <div className="empty">
          <p>No images yet.</p>
          <p>
            Put your screenshots in <code>public/words</code> and refresh.
          </p>
        </div>
      ) : view === "grid" ? (
        <section className="grid">
          {images.map((im) => (
            <button
              key={im.thumb}
              className="card"
              onClick={() => {
                markReviewed(im.name);
                setZoom(im.large);
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={im.thumb} alt="German word" loading="lazy" />
            </button>
          ))}
        </section>
      ) : (
        <section className="study">
          <div className="stage">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={images[index].large} alt="German word" />
          </div>
          <div className="nav">
            <button className="btn" onClick={prev} disabled={index === 0}>
              ← Back
            </button>
            <span className="count">
              {index + 1} / {images.length}
            </span>
            <button className="btn" onClick={next} disabled={index === images.length - 1}>
              Next →
            </button>
          </div>
          <span className="hint">Arrow keys work too</span>
        </section>
      )}

      {zoom && (
        <div className="lightbox" onClick={() => setZoom(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={zoom} alt="German word enlarged" />
        </div>
      )}
    </main>
  );
}
