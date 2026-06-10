export type ArtistSearchResult = {
  id: string;
  name: string;
  sortName: string;
  type?: string;
  country?: string;
  disambiguation?: string;
  lifeSpan?: {
    begin?: string;
    end?: string;
    ended?: boolean | null;
  };
  score?: number;
  tags: string[];
};

export type ReleaseGroup = {
  id: string;
  title: string;
  primaryType: "Album" | "EP" | "Single" | string;
  secondaryTypes: string[];
  firstReleaseDate: string;
  year: string;
  isCore: boolean;
};

export type DiscographyResponse = {
  artist: ArtistSearchResult;
  releaseGroups: ReleaseGroup[];
  counts: {
    total: number;
    core: number;
    albums: number;
    eps: number;
    singles: number;
  };
};

export function releaseYear(date: string | undefined) {
  const match = date?.match(/^\d{4}/);
  return match?.[0] ?? "unknown";
}

const noisySecondaryTypes = new Set([
  "Compilation",
  "Live",
  "Remix",
  "Demo",
  "DJ-mix",
  "Bootleg",
  "Mixtape/Street",
  "Interview",
  "Audiobook",
  "Audio drama",
  "Broadcast",
]);

export function isCoreReleaseGroup(
  group: Pick<ReleaseGroup, "primaryType" | "secondaryTypes">,
) {
  if (!["Album", "EP", "Single"].includes(group.primaryType)) return false;
  return !group.secondaryTypes.some((type) => noisySecondaryTypes.has(type));
}
