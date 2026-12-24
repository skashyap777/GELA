type Photo = { sheet: "food" | "local"; tile: number };

const saah: Photo = { sheet: "food", tile: 0 };
const riverside: Photo = { sheet: "local", tile: 0 };
const lake: Photo = { sheet: "local", tile: 3 };

const subjects: { words: RegExp; photo: Photo }[] = [
  { words: /\b(?:pizza|pizzas)\b/i, photo: { sheet: "food", tile: 2 } },
  { words: /\b(?:burger|burgers)\b/i, photo: { sheet: "food", tile: 3 } },
  { words: /\b(?:momo|momos|dumplings)\b/i, photo: { sheet: "food", tile: 4 } },
  { words: /\b(?:coffee|cafe|latte|espresso|cappuccino|cold brew)\b|\bcafé(?!\p{L})/iu, photo: { sheet: "food", tile: 1 } },
  { words: /\b(?:chai|tea|(?:dudh\s+)?saah|dudh\s+sah|lal\s+saah)\b|চাহ/i, photo: saah },
  { words: /\b(?:assamese thali|thali|bhat|maas|masor tenga)\b|ভাত/i, photo: { sheet: "food", tile: 5 } },
  { words: /\b(?:badminton|shuttlecock)\b/i, photo: { sheet: "local", tile: 4 } },
  { words: /\b(?:carrom|board games?)\b/i, photo: { sheet: "local", tile: 5 } },
  { words: /\bdighalipukhuri\b/i, photo: lake },
  { words: /\b(?:brahmaputra|riverside|kachari ghat|uzan bazaar)\b/i, photo: riverside },
  { words: /\b(?:fancy bazaar|fancy bazar|pan bazaar|pan bazar)\b/i, photo: { sheet: "local", tile: 2 } },
  { words: /\b(?:zoo road|chandmari)\b/i, photo: { sheet: "local", tile: 1 } },
];

export function addaPhoto({ content, activity, location }: { content: string; activity: string; location: string }): Photo {
  if (activity === "Chai") return saah;
  const match = (text: string) => subjects.find(({ words }) => words.test(text))?.photo;
  return match(content) ?? match(activity) ?? match(location)
    ?? (activity === "Food" ? { sheet: "food", tile: 5 } : activity === "Walk" ? lake : riverside);
}

export function journalPhotoUrl(photo: Photo | "hero") {
  const filename = photo === "hero" ? "hero" : `${photo.sheet}-${photo.tile}`;
  return `${import.meta.env.BASE_URL}journal/${filename}.jpg`;
}
