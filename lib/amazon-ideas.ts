import type { Criteria } from "./catalog";
import { amazonLink } from "./amazon";
import { trendScore } from "./trending";
import { supabaseAdmin } from "./supabase/server";

/**
 * "More gift ideas on Amazon": up to 10 Amazon searches that match what the
 * shopper asked for, shown under the three picks as tagged links.
 *
 * Until the Creators API is on (Amazon needs 10 qualifying sales in 30 days),
 * the app can't show Amazon products, prices or images, so each idea is a
 * kind of gift that opens Amazon's own search results. Once the API is on,
 * this can return real products instead.
 */
export type AmazonIdea = { label: string; emoji: string; url: string; kind?: "item" | "search"; image?: string | null; embed?: string | null };

// Kinds of gift for each interest (lib/types.ts INTERESTS), style and occasion.
const BY_INTEREST: Record<string, [string, string][]> = {
  cooking: [["Cast iron skillet", "🍳"], ["Chef's knife", "🔪"], ["Spice gift set", "🌶️"], ["Cookbook", "📖"]],
  coffee: [["Pour over coffee kit", "☕"], ["Burr coffee grinder", "☕"], ["Coffee sampler gift set", "🫘"], ["Insulated travel mug", "🥤"]],
  tea: [["Loose leaf tea sampler", "🍵"], ["Glass teapot with infuser", "🫖"], ["Matcha set", "🍵"]],
  outdoors: [["Camping hammock", "🏕️"], ["Headlamp", "🔦"], ["Insulated water bottle", "🧴"], ["Camp cooking set", "🔥"]],
  hiking: [["Hiking daypack", "🎒"], ["Trekking poles", "🥾"], ["Merino wool hiking socks", "🧦"]],
  fitness: [["Resistance bands set", "💪"], ["Foam roller", "🧘"], ["Smart jump rope", "⏱️"], ["Gym bag", "🎒"]],
  sports: [["Sports fan gift", "🏟️"], ["Portable stadium seat", "🪑"], ["Insulated sports bottle", "🧴"]],
  tech: [["Wireless charging stand", "🔌"], ["Bluetooth tracker tag", "📍"], ["Portable power bank", "🔋"], ["Noise canceling earbuds", "🎧"]],
  gaming: [["Gaming headset", "🎧"], ["Controller charging dock", "🎮"], ["RGB mouse pad", "🖱️"]],
  reading: [["Book light", "💡"], ["Kindle accessories", "📚"], ["Personalized bookmark", "🔖"], ["Book lover gift", "📖"]],
  music: [["Bluetooth speaker", "🔊"], ["Vinyl record cleaning kit", "💿"], ["Music lover gift", "🎵"]],
  movies: [["Popcorn maker", "🍿"], ["Movie night gift basket", "🎬"], ["Mini projector", "📽️"]],
  photography: [["Camera strap", "📷"], ["Instant camera", "📸"], ["Photo printer", "🖨️"]],
  travel: [["Packing cubes", "🧳"], ["Travel neck pillow", "✈️"], ["Scratch off world map", "🗺️"], ["Travel toiletry bag", "👜"]],
  art: [["Watercolor paint set", "🎨"], ["Sketchbook set", "✏️"], ["Art supplies gift set", "🖌️"]],
  crafts: [["Embroidery kit", "🧵"], ["Knitting starter kit", "🧶"], ["Candle making kit", "🕯️"]],
  gardening: [["Gardening tool set", "🌱"], ["Indoor herb garden kit", "🌿"], ["Gardening gloves", "🧤"]],
  home: [["Scented candle gift set", "🕯️"], ["Throw blanket", "🛋️"], ["Essential oil diffuser", "💨"]],
  pets: [["Dog lover gift", "🐶"], ["Cat lover gift", "🐱"], ["Custom pet portrait", "🖼️"]],
  fashion: [["Leather wallet", "👛"], ["Silk scarf", "🧣"], ["Jewelry box", "💍"]],
  beauty: [["Skincare gift set", "🧴"], ["Makeup brush set", "💄"], ["Hair care gift set", "💇"]],
  wellness: [["Spa gift basket", "🛁"], ["Weighted eye mask", "😴"], ["Aromatherapy gift set", "🌸"]],
  "board games": [["Board games for adults", "🎲"], ["Family board games", "🎲"], ["Puzzle 1000 pieces", "🧩"]],
  science: [["Science kit", "🔬"], ["Telescope for beginners", "🔭"], ["Crystal growing kit", "💎"]],
  "building toys": [["Building blocks set", "🧱"], ["STEM building kit", "🛠️"], ["Marble run", "🎢"]],
};
const BY_STYLE: Record<string, [string, string][]> = {
  classy: [["Luxury gift set", "✨"], ["Engraved gift", "🖋️"]],
  outdoor: [["Outdoor gift", "🌲"], ["Picnic set", "🧺"]],
  "personal care": [["Self care gift box", "🛁"], ["Bath bomb gift set", "🫧"]],
  cozy: [["Cozy socks gift set", "🧦"], ["Heated blanket", "🛋️"]],
  fun: [["Funny gift", "😂"], ["Desk toy", "🪀"]],
  practical: [["Practical gift", "🧰"], ["Multi tool", "🔧"]],
  techy: [["Gadget gift", "📱"], ["Smart home gadget", "🏠"]],
  creative: [["DIY craft kit", "✂️"], ["Creative gift", "🎨"]],
  foodie: [["Gourmet food gift basket", "🧀"], ["Chocolate gift box", "🍫"]],
};
const BY_OCCASION: Record<string, [string, string][]> = {
  birthday: [["Birthday gift box", "🎂"]],
  holiday: [["Christmas gift", "🎄"], ["Stocking stuffers", "🧦"]],
  graduation: [["Graduation gift", "🎓"]],
  wedding: [["Wedding gift", "💍"]],
  "new baby": [["New baby gift set", "🍼"], ["Baby keepsake", "👶"]],
  anniversary: [["Anniversary gift", "💞"]],
  "work anniversary": [["Work anniversary gift", "🏆"], ["Desk organizer", "🗂️"]],
  "thank you": [["Thank you gift box", "🙏"]],
  "get well": [["Get well soon gift box", "🌷"]],
  housewarming: [["Housewarming gift", "🏡"]],
};
const FALLBACK: [string, string][] = [["Unique gift idea", "🎁"], ["Gift basket", "🧺"], ["Personalized gift", "🖋️"]];

// Searches for children, by age: good-quality, educational, fun toys (the Kidstuff
// idea), so a 4-year-old isn't offered candles or a charging stand.
const KIDS_SEARCHES: [number, [string, string][]][] = [
  [2, [["Montessori toys for toddlers", "🧸"], ["Wooden stacking toy", "🪵"], ["Busy board", "🔘"], ["Shape sorter", "🔺"], ["Push walker toy", "🚶"], ["Toddler musical instruments", "🥁"]]],
  [5, [["Magnetic tiles", "🧲"], ["Wooden play kitchen", "🍳"], ["Wooden puzzles", "🧩"], ["Doctor play set", "🩺"], ["Art easel", "🎨"], ["Balance bike", "🚲"]]],
  [9, [["Science kit", "🧪"], ["Marble run", "🌀"], ["STEM building set", "⚙️"], ["LEGO set", "🧱"], ["Kids microscope", "🔬"], ["Craft kit", "✂️"]]],
  [12, [["Coding robot", "🤖"], ["Snap Circuits kit", "⚡"], ["Kids telescope", "🔭"], ["LEGO Technic set", "🧱"], ["Model building kit", "✈️"], ["Strategy board game", "♟️"]]],
];

/** Up to `n` Amazon searches that fit the finder's criteria and the picks just shown. */
export function amazonIdeas(c: Criteria, pickTags: string[] = [], n = 10): AmazonIdea[] {
  const avoid = new Set(c.avoid ?? []);
  if (c.age != null && c.age < 13) {
    const age = c.age;
    const list = (KIDS_SEARCHES.find(([upTo]) => age <= upTo) ?? KIDS_SEARCHES[KIDS_SEARCHES.length - 1])[1];
    return list.slice(0, n).map(([label, emoji]) => ({ label, emoji, url: amazonLink({ query: label }), kind: "search" as const }));
  }
  const sources: [string, string][][] = [];
  // Their chosen styles lead, then what they like, then what the picks above are about.
  for (const s of c.styles ?? []) if (BY_STYLE[s]) sources.push(BY_STYLE[s]);
  for (const t of [...new Set([...(c.likes ?? []), ...(c.boost ?? []), ...pickTags])]) if (!avoid.has(t) && BY_INTEREST[t]) sources.push(BY_INTEREST[t]);
  if (c.occasion && BY_OCCASION[c.occasion]) sources.push(BY_OCCASION[c.occasion]);
  sources.push(FALLBACK);

  // Take one from each list in turn, so ten ideas cover several interests.
  const out: [string, string][] = [];
  const seen = new Set<string>();
  for (let i = 0; out.length < n && i < 6; i++) {
    for (const list of sources) {
      const x = list[i];
      if (x && !seen.has(x[0])) { seen.add(x[0]); out.push(x); }
      if (out.length >= n) break;
    }
  }
  const forWho = c.age != null && c.age < 13 ? " for kids" : c.age != null && c.age < 18 ? " for teens" : c.sex === "f" ? " for her" : c.sex === "m" ? " for him" : "";
  return out.map(([label, emoji]) => ({ label, emoji, url: amazonLink({ query: `${label}${forWho}` }), kind: "search" as const }));
}

type AmazonItemRow = { url: string; name: string; emoji: string | null; image_src: string | null; embed_src: string | null; tags: string[]; occasions: string[]; sex: string; age_min: number; age_max: number; price_usd: number | null; rank: number | null; curated: string | null };

// Styles map to the item tags that fit them, so a "classy" or "techy" choice favors those picks.
const STYLE_TAGS: Record<string, string[]> = {
  classy: ["jewelry", "fashion", "perfume", "unique"], "personal care": ["grooming", "skincare", "beauty", "wellness", "perfume"],
  techy: ["tech", "gadgets"], outdoor: ["outdoors", "hiking", "sports"], cozy: ["home", "wellness"], creative: ["art", "crafts", "music"],
  foodie: ["cooking", "coffee", "tea", "bbq"], fun: ["gaming", "board games", "unique"], practical: ["home", "travel", "tech"],
};

const LEARNING_TAGS = new Set(["science", "building toys", "wooden toys", "puzzles", "pretend play", "art", "music", "crafts", "board games"]);

/**
 * Up to `n` real Amazon products you added on /admin (from SiteStripe links)
 * that suit this person, best match first. No prices or pictures: Amazon only
 * allows those from its own API.
 */
export async function amazonItems(c: Criteria, n = 5): Promise<(AmazonIdea & { tags: string[] })[]> {
  const { data } = await supabaseAdmin().from("amazon_items")
    .select("url, name, emoji, image_src, embed_src, tags, occasions, sex, age_min, age_max, price_usd, rank, curated").eq("active", true).limit(2000);
  const avoid = new Set(c.avoid ?? []);
  const likes = new Set([...(c.likes ?? []), ...(c.boost ?? [])]);
  const styled = new Set((c.styles ?? []).flatMap((s) => STYLE_TAGS[s] ?? []));
  // Hand-picked items carry a typical price; keep them inside the chosen budget (with a little give).
  const lo = c.minCents / 100 * 0.85, hi = c.maxCents / 100 * 1.1;
  const kid = c.age != null && c.age < 13;
  return ((data ?? []) as AmazonItemRow[])
    .filter((x) => (c.age == null || (c.age >= x.age_min && c.age <= x.age_max))
      && (!c.sex || c.sex === "any" || x.sex === "any" || x.sex === c.sex)
      && !x.tags.some((t) => avoid.has(t))
      && (!c.occasion || !x.occasions.length || x.occasions.includes(c.occasion))
      && (x.price_usd == null || !c.maxCents || (x.price_usd >= lo && x.price_usd <= hi)))
    .map((x) => ({ x, score: x.tags.filter((t) => likes.has(t)).length * 3 + x.tags.filter((t) => styled.has(t)).length * 2
      + trendScore(x.name, c.age, c.sex) + (x.sex !== "any" ? 1 : 0) + (x.rank != null ? (11 - Math.min(x.rank, 10)) * 0.2 : 0)
      // For children, good-quality learning toys come first.
      + (kid ? x.tags.filter((t) => LEARNING_TAGS.has(t)).length + (x.curated === "kidstuff-edu" ? 1.5 : 0) : 0) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map(({ x }) => ({ label: x.name, emoji: x.emoji || "🎁", url: x.url, kind: "item" as const, image: x.image_src, embed: x.embed_src, tags: x.tags }));
}

/** Five real Amazon products when you've added them, then searches to make ten. */
export async function amazonFor(c: Criteria, pickTags: string[] = []): Promise<AmazonIdea[]> {
  const items = await amazonItems(c, 5).catch(() => []);
  // The broader searches follow the hand-picked items first, since those are matched to age and budget.
  const ideas = amazonIdeas(c, [...items.flatMap((i) => i.tags), ...pickTags], 10 - items.length);
  return [...items.map(({ tags: _t, ...i }) => i), ...ideas];
}
