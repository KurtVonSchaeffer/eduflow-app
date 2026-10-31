import fs from "node:fs";
import path from "node:path";
import Image from "next/image";

/** Real app screenshot from public/screenshots (see scripts/capture-screenshots.ts); a neutral placeholder until captured. */
export function Screenshot({ src, alt }: { src: string; alt: string }) {
  const exists = fs.existsSync(path.join(process.cwd(), "public", src));
  return (
    <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-low shadow-xl overflow-hidden">
      {exists ? (
        <Image src={src} alt={alt} width={1280} height={800} className="w-full h-auto" />
      ) : (
        <div className="aspect-[16/10] flex items-center justify-center p-6 text-center text-sm text-on-surface-variant">{alt}</div>
      )}
    </div>
  );
}
