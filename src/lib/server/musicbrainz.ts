import type {
  ArtistSearchResult,
  DiscographyResponse,
  ReleaseGroup,
} from "$lib/musicbrainz";
import { isCoreReleaseGroup, releaseYear } from "$lib/musicbrainz";

const apiRoot = "https://musicbrainz.org/ws/2";
const userAgent = "discography.krisyotam.com/0.1 ( sophia@sophiaai.dev )";
const pageLimit = 100;
const maxPages = 5;

let lastRequestAt = 0;

async function waitForRateLimit() {
  const elapsed = Date.now() - lastRequestAt;
  if (elapsed < 1100)
    await new Promise((resolve) => setTimeout(resolve, 1100 - elapsed));
  lastRequestAt = Date.now();
}

async function fetchMusicBrainz<T>(
  path: string,
  params: Record<string, string | number>,
) {
  await waitForRateLimit();

  const url = new URL(`${apiRoot}${path}`);
  for (const [key, value] of Object.entries(params))
    url.searchParams.set(key, String(value));
  url.searchParams.set("fmt", "json");

  const response = await fetch(url, {
    headers: {
      "user-agent": userAgent,
      accept: "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`MusicBrainz returned ${response.status}`);
  }

  return (await response.json()) as T;
}

type MusicBrainzArtist = {
  id: string;
  name: string;
  "sort-name"?: string;
  type?: string;
  country?: string;
  disambiguation?: string;
  score?: number | string;
  "life-span"?: {
    begin?: string;
    end?: string;
    ended?: boolean | null;
  };
  tags?: { name: string; count?: number }[];
};

type ArtistSearchPayload = {
  artists?: MusicBrainzArtist[];
};

type MusicBrainzReleaseGroup = {
  id: string;
  title: string;
  "primary-type"?: string;
  "secondary-types"?: string[];
  "first-release-date"?: string;
};

type ReleaseGroupPayload = {
  "release-groups"?: MusicBrainzReleaseGroup[];
  "release-group-count"?: number;
};

function normalizeArtist(artist: MusicBrainzArtist): ArtistSearchResult {
  return {
    id: artist.id,
    name: artist.name,
    sortName: artist["sort-name"] ?? artist.name,
    type: artist.type,
    country: artist.country,
    disambiguation: artist.disambiguation,
    lifeSpan: artist["life-span"],
    score:
      typeof artist.score === "string" ? Number(artist.score) : artist.score,
    tags: (artist.tags ?? [])
      .filter((tag) => (tag.count ?? 0) > 0)
      .sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
      .slice(0, 6)
      .map((tag) => tag.name),
  };
}

function normalizeReleaseGroup(group: MusicBrainzReleaseGroup): ReleaseGroup {
  const releaseGroup = {
    id: group.id,
    title: group.title,
    primaryType: group["primary-type"] ?? "Other",
    secondaryTypes: group["secondary-types"] ?? [],
    firstReleaseDate: group["first-release-date"] ?? "",
    year: releaseYear(group["first-release-date"]),
    isCore: false,
  };

  releaseGroup.isCore = isCoreReleaseGroup(releaseGroup);
  return releaseGroup;
}

export async function searchArtists(query: string, limit = 8) {
  const payload = await fetchMusicBrainz<ArtistSearchPayload>("/artist", {
    query: `artist:"${query.replaceAll('"', '\\"')}"`,
    limit,
  });

  return (payload.artists ?? []).map(normalizeArtist);
}

export async function getArtist(id: string) {
  const artist = await fetchMusicBrainz<MusicBrainzArtist>(`/artist/${id}`, {
    inc: "tags",
  });
  return normalizeArtist(artist);
}

export async function getDiscography(id: string): Promise<DiscographyResponse> {
  const artist = await getArtist(id);
  const releaseGroups: ReleaseGroup[] = [];
  let offset = 0;
  let total = 0;

  for (let page = 0; page < maxPages; page += 1) {
    const payload = await fetchMusicBrainz<ReleaseGroupPayload>(
      "/release-group",
      {
        artist: id,
        type: "album|ep|single",
        "release-group-status": "website-default",
        limit: pageLimit,
        offset,
      },
    );

    const groups = (payload["release-groups"] ?? []).map(normalizeReleaseGroup);
    releaseGroups.push(...groups);
    total = payload["release-group-count"] ?? releaseGroups.length;

    if (releaseGroups.length >= total || groups.length === 0) break;
    offset += groups.length;
  }

  releaseGroups.sort((left, right) => {
    if (!left.firstReleaseDate && !right.firstReleaseDate)
      return left.title.localeCompare(right.title);
    if (!left.firstReleaseDate) return 1;
    if (!right.firstReleaseDate) return -1;
    return (
      left.firstReleaseDate.localeCompare(right.firstReleaseDate) ||
      left.title.localeCompare(right.title)
    );
  });

  return {
    artist,
    releaseGroups,
    counts: {
      total: releaseGroups.length,
      core: releaseGroups.filter((group) => group.isCore).length,
      albums: releaseGroups.filter((group) => group.primaryType === "Album")
        .length,
      eps: releaseGroups.filter((group) => group.primaryType === "EP").length,
      singles: releaseGroups.filter((group) => group.primaryType === "Single")
        .length,
    },
  };
}
