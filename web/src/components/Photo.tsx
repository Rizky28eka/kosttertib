/** Foto ilustrasi dari Unsplash (lisensi Unsplash), dimuat langsung dalam ukuran yang dibutuhkan. */
export const PHOTOS = {
  hero: "1600585154340-be6161a56a0c",
  bunk: "1555854877-bab0e564b8d5",
  lounge: "1502672260266-1c1ef2d93688",
  studio: "1522708323590-d24dbb6b0267",
  building: "1545324418-cc1a3fa10c00",
  balconies: "1460317442991-0ec209397118",
  night: "1568605114967-8130f3a36994",
} as const;

export type PhotoName = keyof typeof PHOTOS;

const src = (id: string, w: number, ratio: number) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&h=${Math.round(w / ratio)}&q=70`;

export function Photo({
  name,
  alt,
  sizes,
  ratio = 4 / 3,
  priority = false,
  className,
}: {
  name: PhotoName;
  alt: string;
  sizes: string;
  /** Perbandingan lebar:tinggi potongan yang diminta. */
  ratio?: number;
  priority?: boolean;
  className?: string;
}) {
  const id = PHOTOS[name];
  return (
    <img
      className={className}
      src={src(id, 800, ratio)}
      srcSet={[480, 960, 1600, 2000].map((w) => `${src(id, w, ratio)} ${w}w`).join(", ")}
      sizes={sizes}
      alt={alt}
      width={800}
      height={Math.round(800 / ratio)}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
    />
  );
}
