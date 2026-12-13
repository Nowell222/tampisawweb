'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Eye, Maximize2, Sofa, Users } from 'lucide-react';
import { formatPHP } from '@/lib/pricing';
import { StatusBadge } from '@/components/StatusBadge';
import type { Cottage } from '@/types/resort';

interface CottageCardProps {
  cottage: Cottage;
  startingPrice: number;
  availabilityLabel?: { isAvailable: boolean; reason: string } | null;
  large?: boolean;
}

export function CottageCard({
  cottage,
  startingPrice,
  availabilityLabel = null,
  large = false,
}: CottageCardProps) {
  const images = cottage.images.length > 0 ? cottage.images : ['/images/springfront-pavilion.jpg'];
  const [imgIdx, setImgIdx] = useState(0);

  function prevImage(e: React.MouseEvent) {
    e.preventDefault();
    setImgIdx((i) => (i === 0 ? images.length - 1 : i - 1));
  }

  function nextImage(e: React.MouseEvent) {
    e.preventDefault();
    setImgIdx((i) => (i === images.length - 1 ? 0 : i + 1));
  }

  return (
    <article className="flex flex-col border border-stone-line/80 bg-white">
      {/* Inline Photo Slider (Exact Banyan Tree Villa Card Pattern) */}
      <div className={`relative w-full overflow-hidden bg-teal-deep ${large ? 'aspect-[7/4]' : 'aspect-[16/10]'}`}>
        <Image
          src={images[imgIdx]}
          alt={cottage.name}
          fill
          sizes={large ? '(max-width: 1024px) 100vw, 50vw' : '(max-width: 1024px) 100vw, 33vw'}
          className="object-cover transition-transform duration-500 hover:scale-[1.02]"
        />

        {/* Top-left Category & Availability Badges */}
        <div className="absolute left-3 top-3 flex flex-wrap gap-2">
          <span className="bg-teal-deep/85 px-2.5 py-1 font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-white">
            {cottage.code} · {cottage.category}
          </span>
          {availabilityLabel ? (
            <StatusBadge
              status={availabilityLabel.isAvailable ? 'available' : 'reserved'}
              className="!py-0.5"
            />
          ) : (
            <StatusBadge status={cottage.status} className="!py-0.5" />
          )}
        </div>

        {/* Inline Slider Arrows */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevImage}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-xs hover:bg-black/60 cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextImage}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-xs hover:bg-black/60 cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
              {images.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 w-1.5 rotate-45 transition ${
                    idx === imgIdx ? 'bg-white' : 'bg-white/45'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-[24px] font-medium leading-snug text-teal-deep">
            {cottage.name}
          </h3>
          <div className="text-right shrink-0">
            <span className="block text-[10px] uppercase tracking-[0.14em] text-teal-deep/60">
              From
            </span>
            <span className="font-display text-[20px] font-semibold text-teal-deep">
              {formatPHP(startingPrice)}
            </span>
          </div>
        </div>

        <p className="mt-2 text-[14px] leading-relaxed text-teal-deep/75">
          {cottage.tagline}
        </p>

        {/* Banyan 4-Row Monochrome-Icon Spec Stack */}
        <ul className="mt-5 space-y-2 border-t border-stone-line/70 pt-4 text-[13.5px] text-teal-deep/85">
          <li className="flex items-center gap-2.5">
            <Users className="h-4 w-4 text-sand-dark shrink-0" />
            <span>Up to {cottage.max_capacity} guests {cottage.strict_capacity ? '(strict capacity)' : ''}</span>
          </li>
          <li className="flex items-center gap-2.5">
            <Sofa className="h-4 w-4 text-sand-dark shrink-0" />
            <span>{cottage.seating_config}</span>
          </li>
          <li className="flex items-center gap-2.5">
            <Maximize2 className="h-4 w-4 text-sand-dark shrink-0" />
            <span>
              {cottage.size_sqm} sqm / {Math.round(cottage.size_sqm * 10.764)} sqft
            </span>
          </li>
          <li className="flex items-center gap-2.5">
            <Eye className="h-4 w-4 text-sand-dark shrink-0" />
            <span>
              {cottage.view_label} · {cottage.zone}
            </span>
          </li>
        </ul>

        {/* Amenity Chips */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {cottage.amenities.slice(0, 4).map((amenity) => (
            <span
              key={amenity}
              className="border border-stone-line bg-canvas/60 px-2 py-0.5 text-[11px] text-teal-deep/80"
            >
              {amenity}
            </span>
          ))}
          {cottage.amenities.length > 4 && (
            <span className="border border-stone-line px-2 py-0.5 text-[11px] text-teal-deep/65">
              +{cottage.amenities.length - 4} more
            </span>
          )}
        </div>

        {/* Paired Sharp CTAs */}
        <div className="mt-6 grid grid-cols-2 gap-3 pt-2">
          <Link
            href={`/cottages/${cottage.slug}`}
            className="btn-outline-sand !px-3 !py-2.5 !text-[12.5px]"
          >
            Explore
          </Link>
          <Link
            href={`/reserve?cottage=${cottage.id}`}
            className="btn-sand !px-3 !py-2.5 !text-[12.5px]"
          >
            Reserve
          </Link>
        </div>
      </div>
    </article>
  );
}
