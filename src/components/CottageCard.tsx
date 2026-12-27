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
}

export function CottageCard({
  cottage,
  startingPrice,
  availabilityLabel = null,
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
    <article className="flex flex-col overflow-hidden rounded-2xl border border-stone-line bg-white shadow-xs transition hover:shadow-md">
      {/* Photo Frame with Pill Badges & Compact Counter */}
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-teal-deep">
        <Image
          src={images[imgIdx]}
          alt={cottage.name}
          fill
          sizes="(max-width: 1024px) 100vw, 33vw"
          className="object-cover transition-transform duration-500 hover:scale-[1.03]"
        />

        {/* Top-left Category & Availability Pills */}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className="rounded-full bg-teal-deep/85 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-xs">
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

        {/* Inline Slider Arrows & Counter Pill */}
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={prevImage}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-teal-deep shadow-sm hover:bg-white cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={nextImage}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-white/85 text-teal-deep shadow-sm hover:bg-white cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <span className="absolute bottom-3 right-3 rounded-full bg-teal-deep/80 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-xs tabular-nums">
              {imgIdx + 1} / {images.length}
            </span>
          </>
        )}
      </div>

      {/* Card Body */}
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-display text-[22px] font-semibold leading-snug text-teal-deep">
            {cottage.name}
          </h3>
          <div className="text-right shrink-0">
            <span className="block text-[10.5px] font-medium text-teal-deep/55">From</span>
            <span className="font-display text-[20px] font-semibold text-teal-booking">
              {formatPHP(startingPrice)}
            </span>
          </div>
        </div>

        <p className="mt-1.5 text-[13.5px] leading-relaxed text-teal-deep/75">
          {cottage.tagline}
        </p>

        {/* Compact 2×2 Spec Grid */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-canvas/80 p-3 text-[12.5px] text-teal-deep/85">
          <div className="flex items-center gap-1.5 min-w-0">
            <Users className="h-3.5 w-3.5 text-teal-booking shrink-0" />
            <span className="truncate">Up to {cottage.max_capacity} guests</span>
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <Maximize2 className="h-3.5 w-3.5 text-teal-booking shrink-0" />
            <span className="truncate">{cottage.size_sqm} sqm</span>
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <Sofa className="h-3.5 w-3.5 text-teal-booking shrink-0" />
            <span className="truncate">{cottage.seating_config}</span>
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <Eye className="h-3.5 w-3.5 text-teal-booking shrink-0" />
            <span className="truncate">{cottage.zone}</span>
          </div>
        </div>

        {/* Amenity Chips */}
        <div className="mt-4 flex flex-wrap gap-1.5">
          {cottage.amenities.slice(0, 4).map((amenity) => (
            <span
              key={amenity}
              className="rounded-full border border-stone-line bg-white px-2.5 py-0.5 text-[11px] font-medium text-teal-deep/75"
            >
              {amenity}
            </span>
          ))}
          {cottage.amenities.length > 4 && (
            <span className="rounded-full border border-stone-line bg-canvas/60 px-2.5 py-0.5 text-[11px] font-medium text-teal-deep/60">
              +{cottage.amenities.length - 4} more
            </span>
          )}
        </div>

        {/* Action Footer Row */}
        <div className="mt-auto pt-5">
          <div className="grid grid-cols-2 gap-2.5 border-t border-stone-line/70 pt-4">
            <Link
              href={`/cottages/${cottage.slug}`}
              className="btn-outline-sand !px-3 !py-2 !text-[12.5px]"
            >
              Details
            </Link>
            <Link
              href={`/reserve?cottage=${cottage.id}`}
              className="btn-sand !px-3 !py-2 !text-[12.5px]"
            >
              Reserve
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
