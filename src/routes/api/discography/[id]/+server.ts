import { error, json } from "@sveltejs/kit";
import { getDiscography } from "$lib/server/musicbrainz";

export async function GET({ params, setHeaders }) {
  if (!params.id) error(400, "Missing artist id");

  const discography = await getDiscography(params.id);
  setHeaders({
    "cache-control": "public, max-age=3600, s-maxage=604800",
  });

  return json(discography);
}
