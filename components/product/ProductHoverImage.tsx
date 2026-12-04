"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";

interface ProductHoverImageProps {
  primarySrc: string | null | undefined;
  images?: unknown;
  alt: string;
  sizes: string;
  fit?: "cover" | "contain";
  className?: string;
}

/**
 * Renders the primary product photo and smoothly cross-fades to a secondary
 * gallery image on hover or keyboard focus when the product has 2+ photos.
 * Expects to sit inside a `.group` ancestor with `position: relative`.
 */
export default function ProductHoverImage({
  primarySrc,
  images,
  alt,
  sizes,
  fit = "contain",
  className,
}: ProductHoverImageProps) {
  const primary = primarySrc || "/placeholder.svg";
  const gallery = Array.isArray(images) ? images : [];
  const secondary = gallery.find(
    (entry): entry is string =>
      typeof entry === "string" && entry.trim().length > 0 && entry !== primary
  );

  const objectFitClass = fit === "cover" ? "object-cover" : "object-contain";

  return (
    <>
      <Image
        src={primary}
        alt={alt}
        fill
        sizes={sizes}
        className={cn(
          objectFitClass,
          "transition-all duration-500 ease-out",
          secondary
            ? "opacity-100 group-hover:opacity-0 group-hover:scale-[1.03] group-focus-within:opacity-0"
            : "group-hover:scale-[1.04]",
          className
        )}
        unoptimized
      />

      {secondary && (
        <Image
          src={secondary}
          alt={`${alt} — alternate view`}
          fill
          sizes={sizes}
          loading="lazy"
          className={cn(
            objectFitClass,
            "opacity-0 scale-100 transition-all duration-500 ease-out pointer-events-none",
            "group-hover:opacity-100 group-hover:scale-[1.04] group-focus-within:opacity-100",
            className
          )}
          unoptimized
        />
      )}
    </>
  );
}
