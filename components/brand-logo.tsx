"use client";

import { useState } from "react";
import Image from "next/image";

export function BrandLogo({
  name,
  src,
  fallback,
}: {
  name: string;
  src: string;
  fallback?: string;
}) {
  const [current, setCurrent] = useState(src);
  const [failed, setFailed] = useState(false);

  if (failed) return null; // no remote image and no static one

  return (
    <div className="relative h-20 w-40 sm:h-28 sm:w-56 lg:h-32 lg:w-64">
      <Image
        src={current}
        alt={name}
        fill
        className="scale-110 object-contain"
        sizes="(min-width: 1024px) 256px, (min-width: 640px) 224px, 160px"
        onError={() => {
          // remote logo broke -> try the static one, else hide it
          if (fallback && current !== fallback) setCurrent(fallback);
          else setFailed(true);
        }}
      />
    </div>
  );
}
