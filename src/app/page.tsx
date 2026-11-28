import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight, Radio } from "lucide-react";
import { StationBrowser } from "@/components/station/station-browser";
import { DirectorySections } from "@/components/home/directory-sections";
import { LibrarySections } from "@/components/home/library-sections";
import { FeaturesSection } from "@/components/home/features-section";
import { FaqList } from "@/components/content/faq-list";
import {
  getCachedCountries,
  getCachedLanguages,
  getCachedTags,
  getCachedTopStations,
} from "@/lib/seo/data";
import type { Station } from "@/types/station";

/** Static shell kept in the initial HTML while the interactive globe hydrates. */
function HomeFallback({ stations }: { stations: Station[] }) {
  return (
    <section className="earthwave-hero -mx-4 w-[calc(100%+2rem)] px-4 py-12 sm:px-8 lg:px-10">
      <div className="relative z-10 mx-auto max-w-[82rem]">
        <p className="earthwave-kicker">Earthwave · The World Is Playing</p>
        <h1 className="earthwave-title mt-5 font-display text-[2.5rem] font-bold leading-[1.02] tracking-[-0.035em] sm:text-6xl">
          The World Is Playing.
        </h1>
        <p className="mt-5 max-w-xl text-sm text-foreground-muted sm:text-lg">
          Discover thousands of live radio stations from every corner of the planet.
        </p>
        {stations.length > 0 && (
          <p className="mt-6 text-sm text-muted-foreground">
            {stations.length.toLocaleString()} live stations are ready to explore.
          </p>
        )}
      </div>
    </section>
  );
}

export default async function Home() {
  // Server-render real directory data so crawlers and first-time visitors see
  // stations and counts immediately instead of a loading shell.
  const [countries, tags, languages, stations] = await Promise.all([
    getCachedCountries().catch(() => []),
    getCachedTags().catch(() => []),
    getCachedLanguages().catch(() => []),
    getCachedTopStations(24).catch(() => []),
  ]);

  return (
    <div className="space-y-16 sm:space-y-20">
      <Suspense fallback={<HomeFallback stations={stations} />}>
        <StationBrowser
          initialStations={stations}
          initialCountries={countries}
          initialTags={tags}
        />
      </Suspense>

      <DirectorySections countries={countries} tags={tags} languages={languages} />

      <LibrarySections />

      <FeaturesSection />

      <section aria-labelledby="home-faq" className="space-y-5 scroll-mt-24">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="earthwave-kicker">Questions</p>
            <h2 id="home-faq" className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Before you press play
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-foreground-muted">
              Short answers about listening, saved stations, unavailable streams, and how listings work.
            </p>
          </div>
          <Link href="/faq" className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-foreground/[0.03] px-4 py-2 text-sm font-medium text-foreground hover:border-primary/40 hover:text-primary">
            All questions <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
        <FaqList limit={5} />
      </section>

      <section aria-labelledby="editorial-note" className="earthwave-panel rounded-2xl p-5 text-sm leading-relaxed text-foreground-muted sm:p-6">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary-soft text-primary">
            <Radio size={16} aria-hidden="true" />
          </span>
          <div>
            <h2 id="editorial-note" className="font-display text-base font-semibold text-foreground">
              Editorial note and corrections
            </h2>
            <p className="mt-1.5">
              We aim to describe the service accurately and do not publish invented reviews, fake ratings, or
              made-up audience figures. If a station is mislabelled, offline, duplicated, or no longer operating, the
              station owner or a listener can ask for the listing to be reviewed. See the{" "}
              <Link href="/disclaimer" className="text-primary hover:underline">Disclaimer</Link> for how third-party
              listings work, or use the <Link href="/contact" className="text-primary hover:underline">contact form</Link>{" "}
              to report an issue.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
