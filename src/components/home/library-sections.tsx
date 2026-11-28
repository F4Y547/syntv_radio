"use client";

import Link from "next/link";
import { ArrowRight, Clock3, Heart, Radio } from "lucide-react";
import { StationCard } from "@/components/station/station-card";
import { usePlayer } from "@/components/player/player-provider";

/** Local-only listening history and favorites. No account, no extra requests. */
export function LibrarySections() {
  const { recents, favorites } = usePlayer();

  return (
    <>
      <section id="recents" aria-labelledby="recents-heading" className="scroll-mt-24">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="earthwave-kicker">Jump back in</p>
            <h2 id="recents-heading" className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Recently played
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-foreground-muted">
              Stations you listened to on this device, ready to start again.
            </p>
          </div>
        </div>
        {recents.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {recents.slice(0, 6).map((station) => (
              <StationCard key={`recent-${station.id}`} station={station} />
            ))}
          </div>
        ) : (
          <div className="earthwave-panel flex flex-wrap items-center gap-4 rounded-2xl p-6 text-sm text-muted-foreground">
            <Clock3 size={20} className="shrink-0 text-primary" aria-hidden="true" />
            <p className="min-w-0 flex-1">Play any station and it will appear here on this device.</p>
            <Link href="/stations" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
              Find a station <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>

      <section id="favorites" aria-labelledby="favorites-heading" className="scroll-mt-24">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="earthwave-kicker">Your library</p>
            <h2 id="favorites-heading" className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              Favorite stations
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-foreground-muted">
              Your saved stations stay in this browser. No sign-up, no cloud profile.
            </p>
          </div>
          <Link
            href="/collections"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-foreground/[0.03] px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Collections <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
        {favorites.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {favorites.slice(0, 6).map((station) => (
              <StationCard key={`fav-${station.id}`} station={station} />
            ))}
          </div>
        ) : (
          <div className="earthwave-panel flex flex-wrap items-center gap-4 rounded-2xl p-6 text-sm text-muted-foreground">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary-soft text-primary">
              <Heart size={18} aria-hidden="true" />
            </span>
            <p className="min-w-0 flex-1">Tap the heart on a station to keep it close for your next session.</p>
            <Link href="/stations" className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline">
              Browse stations <Radio size={14} aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>
    </>
  );
}
