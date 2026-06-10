import { json } from "@sveltejs/kit";
import { searchArtists } from "$lib/server/musicbrainz";

export async function GET({ url, setHeaders }) {
  const query = url.searchParams.get("q")?.trim() ?? "";
  if (query.length < 2) return json({ artists: [] });

  const artists = await searchArtists(query);
  setHeaders({
    "cache-control": "public, max-age=900, s-maxage=86400",
  });

  return json({ artists });
}
