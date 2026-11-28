import Link from "next/link";
import {
  ArrowRight,
  Globe2,
  Headphones,
  Heart,
  ListMusic,
  Radio,
  Search,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const features: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Search,
    title: "Search by name or detail",
    text: "Search a station name, city, language, or tag. Results update as you type, so a half-remembered name becomes a live stream quickly.",
  },
  {
    icon: Globe2,
    title: "Browse by place or style",
    text: "Use the country and genre directories when you have no station in mind. Each page shows real directory records and related places and styles.",
  },
  {
    icon: Heart,
    title: "Keep a personal shortlist",
    text: "Save favorites, build collections, and return to recently played stations. Your library lives in your browser, not in a cloud profile.",
  },
  {
    icon: Headphones,
    title: "Direct streams",
    text: "Playback connects your browser to the station's own stream. SYNTV RADIO does not re-broadcast or host the audio.",
  },
  {
    icon: Smartphone,
    title: "Phone, tablet, desktop",
    text: "A touch-friendly globe, compact player, and installable progressive web app keep discovery comfortable on every screen.",
  },
  {
    icon: ListMusic,
    title: "No account required",
    text: "There is no sign-up wall. Volume, favorites, collections, theme, language, and listening stats stay on your device.",
  },
];

/** Global discovery features, grounded in the behaviour of the real app. */
export function FeaturesSection() {
  return (
    <section id="features" aria-labelledby="features-heading" className="scroll-mt-24">
      <div className="earthwave-panel rounded-3xl p-6 sm:p-8">
        <div className="mb-8 max-w-3xl">
          <p className="earthwave-kicker">Built for global discovery</p>
          <h2 id="features-heading" className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            A world of radio, without the noise
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-foreground-muted sm:text-base">
            SYNTV RADIO is a free directory and web player built for the moment when you know roughly what you want —
            a country, a style, a language, or a station name — and want to start listening without creating an account.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <div
              key={title}
              className="group rounded-2xl border border-border/60 bg-background/25 p-5 transition hover:border-primary/30 hover:bg-background/40"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-primary/20 bg-primary-soft text-primary">
                <Icon size={18} aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-base font-semibold text-foreground">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-foreground-muted">{text}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-4 border-t border-border/60 pt-6 text-sm leading-relaxed text-foreground-muted md:grid-cols-2">
          <div className="flex items-start gap-3">
            <ShieldCheck size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <p>
              Live listener counts show active SYNTV RADIO playback sessions only. They are not official ratings or a
              station&rsquo;s global audience.
            </p>
          </div>
          <div className="flex items-start gap-3">
            <Radio size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
            <p>
              Station names, logos, and streams belong to their owners. We publish no invented reviews, fake ratings,
              or made-up audience figures; see the <Link href="/disclaimer" className="text-primary hover:underline">disclaimer</Link>.
            </p>
          </div>
        </div>

        <p className="mt-6">
          <Link href="/about" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
            Read more about the project <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </p>
      </div>
    </section>
  );
}
