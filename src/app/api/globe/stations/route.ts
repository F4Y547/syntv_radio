import { NextResponse } from "next/server";
import { searchStations } from "@/lib/api/radio-browser";

/**
 * Compact, cacheable feed of geocoded stations for the 3D globe.
 * Coordinates come from the community Radio Browser directory; stations
 * without usable lat/lng are omitted so the globe never renders fake hubs.
 */
export async function GET() {
  try {
    const stations = await searchStations({ limit: 600, order: "clickcount", reverse: true });
    const geocoded = stations.filter(
      (station) =>
        typeof station.geoLat === "number" &&
        typeof station.geoLng === "number" &&
        !(station.geoLat === 0 && station.geoLng === 0),
    );

    return NextResponse.json(
      { stations: geocoded },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } },
    );
  } catch (error) {
    console.error("Globe stations API error", error);
    return NextResponse.json({ stations: [] }, { status: 200 });
  }
}
