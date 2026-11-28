"use client";

import { useEffect, useState } from "react";
import { Radio } from "lucide-react";
import { proxiedFavicon } from "@/lib/media/favicon";

export function StationFavicon({
  src,
  alt = "",
  size = 40,
  className = "h-full w-full object-cover",
}: {
  src?: string;
  alt?: string;
  size?: number;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset fallback when src changes
    setFailed(false);
  }, [src]);

  const faviconSrc = proxiedFavicon(src);
  if (!faviconSrc || failed) {
    return <Radio size={size} aria-hidden="true" />;
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={faviconSrc} alt={alt} className={className} loading="lazy" decoding="async" onError={() => setFailed(true)} />
  );
}
