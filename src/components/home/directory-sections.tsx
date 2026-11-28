import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Globe2, Languages, Music2 } from "lucide-react";
import { displayTag } from "@/lib/normalize";
import { countrySlug, genreSlug } from "@/lib/seo/slugs";
import type { CountryStat } from "@/lib/geo/country-map";

interface CountedItem {
  name: string;
  stationCount: number;
}

interface DirectorySectionsProps {
  countries: CountryStat[];
  tags: CountedItem[];
  languages: CountedItem[];
}

function SectionHeader({
  id,
  kicker,
  title,
  description,
  href,
  linkLabel,
}: {
  id: string;
  kicker: string;
  title: string;
  description: string;
  href: string;
  linkLabel: string;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="earthwave-kicker">{kicker}</p>
        <h2 id={id} className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground-muted">{description}</p>
      </div>
      <Link
        href={href}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-foreground/[0.03] px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {linkLabel} <ArrowRight size={14} aria-hidden="true" />
      </Link>
    </div>
  );
}

function Tile({
  href,
  index,
  label,
  detail,
  count,
  badge,
}: {
  href: string;
  index: number;
  label: string;
  detail?: string;
  count: number;
  badge?: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="earthwave-panel group relative flex min-w-0 items-center gap-3 rounded-2xl p-4 transition duration-300 hover:-translate-y-0.5 hover:border-primary/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-soft font-display text-sm font-bold text-primary">
        {badge ?? String(index + 1).padStart(2, "0")}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-sm font-semibold text-foreground transition group-hover:text-primary">{label}</span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
          {detail ? `${detail} · ` : ""}{count > 0 ? `${count.toLocaleString()} stations` : "Station count unavailable"}
        </span>
      </span>
      <ArrowRight size={15} className="shrink-0 text-muted-foreground/60 transition group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
    </Link>
  );
}

/** Server-rendered directory sections: every count comes from Radio Browser. */
export function DirectorySections({ countries, tags, languages }: DirectorySectionsProps) {
  const topCountries = countries.filter((c) => c.stationCount > 0).slice(0, 8);
  const topGenres = tags.filter((t) => t.stationCount > 0).slice(0, 8);
  const topLanguages = languages.filter((l) => l.stationCount > 0).slice(0, 8);

  return (
    <>
      <section id="genres" aria-labelledby="genres-heading" className="scroll-mt-24">
        <SectionHeader
          id="genres-heading"
          kicker="Find your frequency"
          title="Explore by music genre"
          description="Jump straight into a sound. Each genre opens a real directory page with live stations from the Radio Browser catalogue."
          href="/genres"
          linkLabel="All genres"
        />
        {topGenres.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {topGenres.map((tag, index) => (
              <Tile
                key={tag.name}
                href={`/genre/${genreSlug(tag.name)}`}
                index={index}
                label={displayTag(tag.name)}
                count={tag.stationCount}
                badge={<Music2 size={17} aria-hidden="true" />}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Genre data is temporarily unavailable.</p>
        )}
      </section>

      <section id="popular-countries" aria-labelledby="countries-heading" className="scroll-mt-24">
        <SectionHeader
          id="countries-heading"
          kicker="The world is playing"
          title="Popular radio countries"
          description="Travel without leaving the player. Choose a country to browse its stations, or open the globe to explore them in 3D."
          href="/countries"
          linkLabel="All countries"
        />
        {topCountries.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {topCountries.map((country, index) => (
              <Tile
                key={country.code}
                href={`/country/${countrySlug(country.name, country.code)}`}
                index={index}
                label={country.name}
                detail={country.code.toUpperCase()}
                count={country.stationCount}
                badge={<Globe2 size={17} aria-hidden="true" />}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Country data is temporarily unavailable.</p>
        )}
      </section>

      <section id="languages" aria-labelledby="languages-heading" className="scroll-mt-24">
        <SectionHeader
          id="languages-heading"
          kicker="Stay close to home"
          title="Discover radio by language"
          description="Find broadcasts in the language you want to hear. Language filters narrow the same live directory used across SYNTV RADIO."
          href="/stations"
          linkLabel="Browse all"
        />
        {topLanguages.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {topLanguages.map((language, index) => (
              <Tile
                key={language.name}
                href={`/?language=${encodeURIComponent(language.name)}`}
                index={index}
                label={language.name}
                count={language.stationCount}
                badge={<Languages size={17} aria-hidden="true" />}
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Language data is temporarily unavailable.</p>
        )}
      </section>
    </>
  );
}
