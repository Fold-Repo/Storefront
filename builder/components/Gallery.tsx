export interface GalleryProps {
  title: string;
  images: { url?: string; alt: string }[];
  columns: 2 | 3 | 4;
  aspect: "square" | "portrait" | "landscape";
}

const COLUMNS: Record<number, string> = { 2: "grid-cols-2", 3: "grid-cols-2 md:grid-cols-3", 4: "grid-cols-2 md:grid-cols-4" };
const ASPECTS: Record<GalleryProps["aspect"], string> = { square: "aspect-square", portrait: "aspect-[3/4]", landscape: "aspect-[4/3]" };

export function Gallery({ title, images = [], columns, aspect, isEditing }: GalleryProps & { isEditing?: boolean }) {
  const list = images.filter(i => i.url);
  if (!list.length) {
    if (!isEditing) return null;
    return (
      <section className="px-6 py-14">
        <div className="mx-auto max-w-6xl border-2 border-dashed p-10 text-center text-sm" style={{ borderColor: "var(--sf-border)", color: "var(--sf-muted)", borderRadius: "var(--sf-radius)" }}>
          Add images to this gallery in the panel on the right.
        </div>
      </section>
    );
  }
  return (
    <section className="px-6 py-14">
      <div className="mx-auto max-w-6xl">
        {title ? <h2 className="mb-8 text-2xl font-bold md:text-3xl">{title}</h2> : null}
        <div className={`grid gap-3 ${COLUMNS[columns] ?? COLUMNS[3]}`}>
          {list.map((img, i) => (
            <div key={i} className={`${ASPECTS[aspect] ?? ASPECTS.square} overflow-hidden`} style={{ borderRadius: "var(--sf-radius)", background: "var(--sf-surface)" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt={img.alt} loading="lazy" className="h-full w-full object-cover" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
