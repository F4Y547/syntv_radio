import Link from "next/link";
import { InfoPage, InfoSection } from "@/components/content/info-page";
import { infoPageMetadata } from "@/lib/seo/metadata";
import { jsonLd } from "@/lib/seo/json-ld";
import { absoluteUrl, siteName, siteUrl } from "@/lib/seo/site";

export const metadata = infoPageMetadata({
  title: "Internet Radio Learning Center",
  description:
    "In-depth, practical resources about internet radio streaming, audio formats, data use, global broadcasting, accessibility, troubleshooting, and responsible station discovery.",
  path: "/resources",
});

const articles = [
  {
    id: "how-streaming-travels",
    title: "How an internet radio stream travels to your device",
    paragraphs: [
      "An internet radio broadcast begins at a station. A studio or automation system supplies programme audio to an encoder, which converts the sound into a digital format and sends it to a streaming server. The server makes that stream available to listeners over the internet, often through a content delivery network or a hosted radio platform.",
      "When you press Play on a station listing, your browser requests the station's public stream address. It receives audio data, stores a short buffer, decodes the supported format, and sends the sound to your selected output device. SYNTV RADIO provides discovery and a player interface; the station and its streaming provider remain responsible for the broadcast and stream availability.",
      "This is why a directory page can load correctly while a particular station does not play. The page and the audio stream are separate services. A station can change its server, restrict access by region, exceed its connection capacity, or stop broadcasting without the directory page itself becoming unavailable."
    ],
    bullets: [
      "Studio or automation system produces the programme audio.",
      "An encoder compresses and packages the audio.",
      "A streaming server publishes a public listening address.",
      "The browser buffers, decodes, and plays the received audio."
    ]
  },
  {
    id: "audio-formats",
    title: "MP3, AAC, Ogg and Opus: understanding radio audio formats",
    paragraphs: [
      "A codec describes how audio is encoded and decoded. MP3 remains common because it is supported by a wide range of browsers, devices, and radio platforms. AAC is also widely used and can provide good quality at relatively modest bitrates. Ogg Vorbis and Opus are open formats with useful technical characteristics, although support can vary by browser, container, and delivery method.",
      "The format name alone does not tell you whether a station will sound good. The source recording, encoder settings, bitrate, processing chain, and the listener's equipment all affect the result. A well-produced 96 kbps stream can be more pleasant than a poorly encoded stream at a higher bitrate.",
      "If one station fails while others play, its codec or stream container may not be supported by the current browser. Try the station's own website or another up-to-date browser. If the stream fails everywhere, the station may have changed its address or be temporarily offline."
    ],
    bullets: [
      "MP3: broad compatibility and common use in legacy and current radio streams.",
      "AAC: efficient compression and common use in web and mobile delivery.",
      "Ogg Vorbis: an open format found in some internet radio services.",
      "Opus: a modern low-latency codec, with support depending on the delivery setup."
    ]
  },
  {
    id: "bitrate-and-data",
    title: "How much mobile data does online radio use?",
    paragraphs: [
      "Bitrate is the amount of encoded audio data sent each second. It is usually shown in kilobits per second (kbps). A rough estimate of hourly data use is bitrate multiplied by 0.45 megabytes per hour for each kbps. This is an estimate before network overhead and reconnects.",
      "At 64 kbps, a continuous stream uses about 28.8 MB per hour. At 96 kbps, it uses about 43.2 MB per hour. At 128 kbps, it uses about 57.6 MB per hour. At 192 kbps, it uses about 86.4 MB per hour, and at 320 kbps it uses about 144 MB per hour.",
      "Choose a lower-bitrate stream when conserving mobile data matters, especially for spoken-word programmes. For music, a higher bitrate may preserve more detail, but the actual difference depends on the codec and source. Your mobile carrier may count usage differently, and background playback continues to use data."
    ],
    bullets: [
      "64 kbps: approximately 28.8 MB per hour.",
      "96 kbps: approximately 43.2 MB per hour.",
      "128 kbps: approximately 57.6 MB per hour.",
      "192 kbps: approximately 86.4 MB per hour.",
      "320 kbps: approximately 144 MB per hour."
    ]
  },
  {
    id: "global-radio-cultures",
    title: "Discovering local culture through international radio",
    paragraphs: [
      "Radio can offer a useful introduction to the everyday sound of a place. Local broadcasters may carry regional music, community announcements, interviews, public-service information, sports, and programmes in languages that are less visible on global streaming charts. Listening across regions can reveal how musical styles travel, overlap, and develop.",
      "Use country, language, and genre as complementary discovery tools rather than strict labels. A station based in one country may broadcast in several languages or serve listeners living abroad. A genre tag may describe only part of its schedule. Read the station's own description and visit its official website when you need programme details or current schedules.",
      "A directory listing is a starting point, not an endorsement or a guarantee that every programme is suitable for every listener. Broadcasters have their own editorial policies, schedules, licensing arrangements, and audience communities. SYNTV RADIO does not control or independently verify every programme carried by a third-party station."
    ]
  },
  {
    id: "troubleshoot-playback",
    title: "A practical checklist when a radio stream will not play",
    paragraphs: [
      "First check whether the problem affects one station or every station. If one station fails, its stream may be offline, moved, restricted in your region, or using an unsupported format. If all stations fail, check your internet connection, browser audio permissions, device output, and any network restrictions.",
      "Press Play yourself rather than expecting audio to start automatically. Browsers commonly block autoplay with sound until a visitor interacts with the page. Check the device volume and make sure audio is not routed to Bluetooth headphones or another output you are not using. A private or corporate network may also block some streaming hosts.",
      "If the issue continues, record the station name, its SYNTV RADIO page URL, your browser and device, the approximate time, and whether the station works on its own official website. Send those details through the contact form. Never include passwords, payment information, or private network credentials in a support report."
    ],
    bullets: [
      "Test another station to isolate a station-specific problem.",
      "Start playback with a deliberate click or tap.",
      "Check device volume, mute state, and audio output.",
      "Try an updated browser and a different network if available.",
      "Report the station URL, device, browser, time, and observed error."
    ]
  },
  {
    id: "accessibility-listening",
    title: "Making online radio easier to use on phones and computers",
    paragraphs: [
      "A comfortable listening setup starts with clear controls. Play and pause should be easy to find, controls should have understandable labels, and keyboard users should be able to reach interactive elements in a logical order. Text should remain readable when zoomed, and important status messages should not rely on color alone.",
      "On a phone, use a stable network where possible and remember that continuous playback consumes mobile data and battery. If your browser supports background audio, playback may continue when the screen is locked, but behavior varies by operating system, browser, power-saving settings, and the stream format.",
      "For longer listening sessions, save a small collection of stations you already know. SYNTV RADIO stores favorites and collections locally in the browser, so they are specific to that browser and device. Export a collection before clearing site data or changing devices if you want to keep a copy."
    ]
  },
  {
    id: "directory-data",
    title: "How to interpret station listings and community-maintained metadata",
    paragraphs: [
      "A station listing can contain a station name, country, language, tags, homepage, logo, stream address, codec, bitrate, and an online-status field. In a community-maintained directory, those details may be submitted by contributors or updated by automated checks. They can be useful, but they are not a formal certification of the broadcaster.",
      "An online status usually means a directory check reached a stream recently. It does not guarantee that the stream will work from every country or on every device. Tags may be broad, duplicated, or inconsistent, and a missing field does not necessarily mean the station lacks that characteristic.",
      "Listener activity shown by SYNTV RADIO is limited to playback sessions registered on this website. It is not the station's worldwide audience, an official audience measurement, or a verified popularity ranking. We avoid presenting directory click counts as live listeners because they measure different things."
    ]
  },
  {
    id: "responsible-discovery",
    title: "Responsible listening and respecting radio station ownership",
    paragraphs: [
      "Radio stations, programme makers, musicians, and rights holders retain their rights in their names, logos, recordings, programmes, and broadcasts. A directory listing links listeners to a public stream; it does not transfer ownership of that material to the directory or its visitors.",
      "Use public listening links provided by broadcasters or directories and respect any regional restrictions or terms shown by the station. If a station's official website provides programme schedules, licensing information, or an alternative player, consult that source for authoritative details.",
      "SYNTV RADIO does not host third-party audio streams or claim to operate the listed broadcasters. Rights holders and station representatives can use the contact page to request a listing correction or review. Include the listing URL, the specific material at issue, and enough public information for the operator to understand the request."
    ]
  }
];

const resourceJsonLd = {
  "@context": "https://schema.org",
  "@type": "CollectionPage",
  name: "SYNTV RADIO Internet Radio Learning Center",
  description: "Practical educational resources about internet radio, audio streaming, listening, and station discovery.",
  url: absoluteUrl("/resources"),
  isPartOf: { "@type": "WebSite", name: siteName, url: siteUrl },
  mainEntity: {
    "@type": "ItemList",
    itemListElement: articles.map((article, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: article.title,
      url: absoluteUrl(`/resources#${article.id}`)
    }))
  }
};

export default function ResourcesPage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(resourceJsonLd) }} />
      <InfoPage
        eyebrow="Learning center"
        title="Understand the world of internet radio"
        description="Practical, independently written resources about how online radio works, how to choose a stream, how to manage data use, and how to explore broadcasters responsibly."
        updated="Editorial resources · November 2026"
        sections={articles.map((article) => ({ id: article.id, title: article.title }))}
        related={
          <div className="space-y-2 text-sm">
            <p className="font-display font-semibold text-foreground">Explore SYNTV RADIO</p>
            <p><Link href="/guides" className="text-primary hover:underline">Quick radio guides</Link></p>
            <p><Link href="/stations" className="text-primary hover:underline">Browse stations</Link></p>
            <p><Link href="/countries" className="text-primary hover:underline">Browse countries</Link></p>
            <p><Link href="/genres" className="text-primary hover:underline">Browse genres</Link></p>
            <p><Link href="/about" className="text-primary hover:underline">How the directory works</Link></p>
          </div>
        }
      >
        <InfoSection id="editorial-method" title="How this learning center is prepared">
          <p>These resources are written to explain general internet-radio concepts and the actual behavior of this directory. They are educational articles, not station reviews, paid placements, or claims about broadcaster quality. Technical estimates are identified as estimates, and directory fields are described as community-maintained rather than independently certified.</p>
          <p>Radio technology and browser behavior change over time. If you find an explanation that needs correction, please <Link href="/contact?topic=technical" className="text-primary hover:underline">contact the SYNTV RADIO team</Link> with the article title and the specific detail that should be reviewed.</p>
        </InfoSection>
        {articles.map((article) => (
          <InfoSection key={article.id} id={article.id} title={article.title}>
            {article.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
            {article.bullets && (
              <ul>{article.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}</ul>
            )}
          </InfoSection>
        ))}
      </InfoPage>
    </>
  );
}
