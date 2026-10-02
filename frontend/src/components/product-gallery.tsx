"use client";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/types";

export function ProductGallery({
  product,
  arabic,
}: {
  product: Product;
  arabic: boolean;
}) {
  const sources = [
    ...new Set([product.image, ...(product.images || [])].filter(Boolean)),
  ];
  // Existing one-photo products get a clearly labelled detail crop, not a fabricated extra angle.
  const slides = sources.map((src) => ({ src, detail: false }));
  if (slides.length === 1) slides.push({ src: sources[0], detail: true });
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [visible, setVisible] = useState(true);
  const [failed, setFailed] = useState<string[]>([]);
  const touchStart = useRef<number | null>(null);
  const count = slides.length;
  const active = slides[index % count];
  const autoplay = playing && !hovered && !focused && !reducedMotion && visible;
  const name = arabic ? product.nameAr : product.name;
  function select(next: number) {
    setIndex((next + count) % count);
    setPlaying(false);
  }
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setReducedMotion(media.matches);
    const visibility = () => setVisible(!document.hidden);
    motion();
    visibility();
    media.addEventListener("change", motion);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      media.removeEventListener("change", motion);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  useEffect(() => {
    if (!autoplay || count < 2) return;
    const timer = window.setInterval(
      () => setIndex((value) => (value + 1) % count),
      4000,
    );
    return () => window.clearInterval(timer);
  }, [autoplay, count]);
  return (
    <section
      className="product-gallery"
      aria-label={arabic ? "صور المنتج" : "Product photos"}
      aria-roledescription="carousel"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
          event.preventDefault();
          select(index + (event.key === "ArrowRight" ? 1 : -1));
        }
      }}
    >
      <div
        className="detail-image product-gallery__stage"
        onTouchStart={(event) => {
          touchStart.current = event.touches[0].clientX;
        }}
        onTouchEnd={(event) => {
          if (touchStart.current !== null) {
            const distance =
              event.changedTouches[0].clientX - touchStart.current;
            if (Math.abs(distance) > 45)
              select(index + (distance < 0 ? 1 : -1));
          }
          touchStart.current = null;
        }}
      >
        {failed.includes(active.src) ? (
          <div className="product-gallery__error" role="status">
            {arabic ? "الصورة غير متاحة" : "Photo unavailable"}
          </div>
        ) : (
          <Image
            key={`${index}-${active.src}`}
            src={active.src}
            alt={`${name} — ${active.detail ? (arabic ? "تكبير التفاصيل" : "Detail crop") : `${arabic ? "صورة" : "Photo"} ${index + 1}`}`}
            fill
            sizes="(max-width: 700px) 100vw, 50vw"
            priority={index === 0}
            className={
              active.detail
                ? "product-gallery__photo product-gallery__photo--detail"
                : "product-gallery__photo"
            }
            onError={() =>
              setFailed((previous) => [...new Set([...previous, active.src])])
            }
          />
        )}
        <span className="product-gallery__caption">
          {active.detail
            ? arabic
              ? "تكبير من الصورة الأصلية"
              : "Detail crop of original photo"
            : arabic
              ? "صورة المنتج"
              : "Product photo"}
        </span>
        <div className="product-gallery__controls" dir="ltr">
          <button
            type="button"
            onClick={() => select(index - 1)}
            aria-label={arabic ? "الصورة السابقة" : "Previous photo"}
          >
            ←
          </button>
          <span aria-live={autoplay ? "off" : "polite"}>
            {index + 1} / {count}
          </span>
          <button
            type="button"
            onClick={() => select(index + 1)}
            aria-label={arabic ? "الصورة التالية" : "Next photo"}
          >
            →
          </button>
        </div>
      </div>
      <div className="product-gallery__bottom">
        <div className="product-gallery__thumbs">
          {slides.map((slide, i) => (
            <button
              type="button"
              key={`${slide.src}-${i}`}
              aria-label={`${arabic ? "عرض الصورة" : "Show photo"} ${i + 1}${slide.detail ? (arabic ? " — تكبير" : " — detail crop") : ""}`}
              aria-pressed={index === i}
              onClick={() => select(i)}
            >
              <Image
                src={slide.src}
                alt=""
                fill
                sizes="72px"
                className={
                  slide.detail ? "product-gallery__thumbnail--detail" : ""
                }
              />
            </button>
          ))}
        </div>
        {!reducedMotion && (
          <button
            type="button"
            className="product-gallery__play"
            onClick={() => setPlaying((value) => !value)}
            aria-pressed={playing}
          >
            {playing
              ? arabic
                ? "إيقاف التقليب"
                : "Pause slideshow"
              : arabic
                ? "تشغيل تلقائي"
                : "Play slideshow"}
          </button>
        )}
      </div>
    </section>
  );
}
