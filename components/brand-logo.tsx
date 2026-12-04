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
    <div className="relative h-14 w-32 sm:h-20 sm:w-44">
      <Image
        src={current}
        alt={name}
        fill
        className="object-contain"
        sizes="176px"
        onError={() => {
          // remote logo broke -> try the static one, else hide it
          if (fallback && current !== fallback) setCurrent(fallback);
          else setFailed(true);
        }}
      />
    </div>
  );
}
