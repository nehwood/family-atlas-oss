import type { AtlasDataset, AtlasPerson } from "@/types/atlas";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function lifeSpan(p: AtlasPerson): string {
  if (p.isLiving) return p.birthYear ? `b. ${p.birthYear}` : "Living";
  if (p.birthYear && p.deathYear) return `${p.birthYear}–${p.deathYear}`;
  if (p.birthYear) return `b. ${p.birthYear}`;
  if (p.deathYear) return `d. ${p.deathYear}`;
  return "";
}

/**
 * Generates a print-ready 18x24" aspect (1800x2400 viewBox -> scales cleanly to 5400x7200 @ 300 DPI)
 * museum-archival Family Tree Wall Poster SVG ready for Prodigi giclée framing.
 */
export function renderFamilyTreePosterSvg(
  dataset: AtlasDataset,
  options: { theme?: "obsidian" | "parchment" } = {}
): string {
  const dark = (options.theme ?? "obsidian") === "obsidian";
  const bg = dark ? "#0f141e" : "#f7f2e7";
  const border = dark ? "#c8a45c" : "#8b6928";
  const textPrimary = dark ? "#f5eedc" : "#1c1914";
  const textMuted = dark ? "#a8b2c4" : "#5e574a";
  const cardBg = dark ? "#182132" : "#fffdf7";
  const lineColor = dark ? "#8f7541" : "#a88743";

  // Group persons by generation (0 = bottom/living, higher = top/oldest ancestors)
  const byGen = new Map<number, AtlasPerson[]>();
  for (const p of dataset.persons) {
    const g = Math.min(4, Math.max(0, p.generation));
    const arr = byGen.get(g) ?? [];
    arr.push(p);
    byGen.set(g, arr);
  }
  const gens = Array.from(byGen.keys()).sort((a, b) => b - a); // oldest on top

  const width = 1800;
  const height = 2400;
  const topY = 470;
  const bottomY = 1980;
  const rowStep = gens.length > 1 ? (bottomY - topY) / (gens.length - 1) : 0;

  const coords = new Map<string, { x: number; y: number }>();
  gens.forEach((gen, rowIdx) => {
    const rowPersons = (byGen.get(gen) ?? []).slice(0, 6);
    const y = topY + rowIdx * rowStep;
    const span = width - 280;
    rowPersons.forEach((p, colIdx) => {
      const x =
        rowPersons.length === 1
          ? width / 2
          : 140 + (span / (rowPersons.length - 1)) * colIdx;
      coords.set(p.id, { x, y });
    });
  });

  // Render parent-child & spouse edges
  const edgesSvg: string[] = [];
  for (const r of dataset.relationships) {
    const a = coords.get(r.personAId);
    const b = coords.get(r.personBId);
    if (!a || !b) continue;
    if (r.type === "spouse" || r.type === "engaged") {
      edgesSvg.push(
        `<line x1="${a.x.toFixed(0)}" y1="${a.y.toFixed(0)}" x2="${b.x.toFixed(0)}" y2="${b.y.toFixed(0)}" stroke="${border}" stroke-width="3" stroke-dasharray="8 6" opacity="0.85" />`
      );
    } else {
      const midY = ((a.y + b.y) / 2).toFixed(0);
      edgesSvg.push(
        `<path d="M ${a.x.toFixed(0)} ${(a.y + 48).toFixed(0)} C ${a.x.toFixed(0)} ${midY}, ${b.x.toFixed(0)} ${midY}, ${b.x.toFixed(0)} ${(b.y - 48).toFixed(0)}" fill="none" stroke="${lineColor}" stroke-width="2.5" opacity="0.72" />`
      );
    }
  }

  // Render ancestor cards
  const placeById = new Map(dataset.places.map((pl) => [pl.id, pl]));
  const cardsSvg: string[] = [];
  for (const [id, pos] of coords.entries()) {
    const p = dataset.persons.find((item) => item.id === id);
    if (!p) continue;
    const fullName = `${p.givenName} ${p.surname}`;
    const span = lifeSpan(p);
    const place = p.birthPlaceId ? placeById.get(p.birthPlaceId)?.country ?? "" : "";
    const w = 236;
    const h = 96;
    cardsSvg.push(`
      <g transform="translate(${(pos.x - w / 2).toFixed(0)}, ${(pos.y - h / 2).toFixed(0)})">
        <rect width="${w}" height="${h}" rx="10" fill="${cardBg}" stroke="${border}" stroke-width="2" />
        <text x="${w / 2}" y="35" text-anchor="middle" font-family="Georgia, serif" font-size="20" font-weight="700" fill="${textPrimary}">${escapeXml(fullName.slice(0, 22))}</text>
        <text x="${w / 2}" y="60" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="${border}">${escapeXml(span)}</text>
        <text x="${w / 2}" y="80" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" fill="${textMuted}">${escapeXml(place.slice(0, 26))}</text>
      </g>`);
  }

  const countries = Array.from(new Set(dataset.places.map((p) => p.country))).slice(0, 5).join(" · ");

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="100%" role="img" aria-label="${escapeXml(dataset.familyName)} Family Tree Poster">
  <rect width="${width}" height="${height}" fill="${bg}" />
  <rect x="44" y="44" width="${width - 88}" height="${height - 88}" fill="none" stroke="${border}" stroke-width="3" />
  <rect x="62" y="62" width="${width - 124}" height="${height - 124}" fill="none" stroke="${border}" stroke-width="1" opacity="0.55" />

  <text x="${width / 2}" y="155" text-anchor="middle" font-family="system-ui, sans-serif" font-size="18" letter-spacing="8" fill="${border}">ARCHIVAL FAMILY CHRONICLE</text>
  <text x="${width / 2}" y="238" text-anchor="middle" font-family="Georgia, serif" font-size="68" font-weight="700" fill="${textPrimary}">${escapeXml(dataset.familyName)}</text>
  <line x1="620" y1="276" x2="1180" y2="276" stroke="${border}" stroke-width="2" opacity="0.7" />
  <text x="${width / 2}" y="324" text-anchor="middle" font-family="Georgia, serif" font-size="24" font-style="italic" fill="${textMuted}">${escapeXml(dataset.tagline.slice(0, 84))}</text>

  ${edgesSvg.join("\n")}
  ${cardsSvg.join("\n")}

  <line x1="220" y1="2140" x2="${width - 220}" y2="2140" stroke="${border}" stroke-width="1.5" opacity="0.55" />
  <text x="${width / 2}" y="2200" text-anchor="middle" font-family="system-ui, sans-serif" font-size="18" letter-spacing="4" fill="${border}">${escapeXml(countries.toUpperCase() || "DOCUMENTED LINEAGE")}</text>
  <text x="${width / 2}" y="2252" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="${textMuted}">Rendered by LineageArk · ${dataset.persons.length} Documented Individuals · ${dataset.places.length} Historic Places · Archival Edition</text>
</svg>`;
}

/**
 * Generates a museum-grade 18x24" Historical Surname & Regional Heritage Crest / Sigil Poster SVG.
 * Explicitly includes scholarly provenance wording (no deceptive nobility promises).
 */
export function renderHeritageCrestPosterSvg(params: {
  surname: string;
  homeland: string;
  motto?: string;
  earliestYear?: number;
}): string {
  const surname = params.surname.trim() || "Mercer";
  const homeland = params.homeland.trim() || "Scotland & Northern Italy";
  const motto = params.motto?.trim() || "PERSEVERANCE · MEMORY · KIN";
  const initial = surname[0]?.toUpperCase() || "L";
  const subtitle = params.earliestYear
    ? `Documented Roots Since c. ${params.earliestYear} · ${homeland}`
    : `Regional Heritage & Kinship Sigil · ${homeland}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1800 2400" width="100%" height="100%" role="img" aria-label="${escapeXml(surname)} Heritage Sigil Poster">
  <rect width="1800" height="2400" fill="#0d121b" />
  <rect x="48" y="48" width="1704" height="2304" fill="none" stroke="#c8a45c" stroke-width="3" />
  <rect x="68" y="68" width="1664" height="2264" fill="none" stroke="#c8a45c" stroke-width="1" opacity="0.5" />

  <text x="900" y="210" text-anchor="middle" font-family="system-ui, sans-serif" font-size="20" letter-spacing="10" fill="#c8a45c">HISTORICAL SURNAME &amp; KINSHIP SIGIL</text>

  <!-- Heraldic Shield -->
  <g transform="translate(900, 980)">
    <circle r="440" fill="none" stroke="#c8a45c" stroke-width="2" stroke-dasharray="10 10" opacity="0.45" />
    <circle r="395" fill="none" stroke="#c8a45c" stroke-width="1.5" opacity="0.7" />
    <path d="M -270 -310 L 270 -310 L 270 40 C 270 245, 110 345, 0 405 C -110 345, -270 245, -270 40 Z" fill="#162133" stroke="#d9b76c" stroke-width="10" />
    <path d="M -235 -275 L 235 -275 L 235 30 C 235 210, 96 300, 0 356 C -96 300, -235 210, -235 30 Z" fill="none" stroke="#c8a45c" stroke-width="2.5" opacity="0.7" />
    <!-- Heraldic Chevron & Compass Star -->
    <path d="M -230 120 L 0 -95 L 230 120 L 230 185 L 0 -30 L -230 185 Z" fill="#c8a45c" opacity="0.22" />
    <line x1="0" y1="-275" x2="0" y2="356" stroke="#c8a45c" stroke-width="1.5" opacity="0.35" />
    <text x="0" y="92" text-anchor="middle" font-family="Georgia, serif" font-size="250" font-weight="700" fill="#f5e6c3">${escapeXml(initial)}</text>
    <!-- Crowned North Star -->
    <polygon points="0,-245 14,-205 56,-205 22,-180 35,-140 0,-165 -35,-140 -22,-180 -56,-205 -14,-205" fill="#d9b76c" />
  </g>

  <!-- Motto Banner -->
  <rect x="420" y="1520" width="960" height="86" rx="6" fill="#162133" stroke="#c8a45c" stroke-width="2.5" />
  <text x="900" y="1574" text-anchor="middle" font-family="system-ui, sans-serif" font-size="24" letter-spacing="7" font-weight="600" fill="#f5e6c3">${escapeXml(motto.toUpperCase().slice(0, 40))}</text>

  <text x="900" y="1775" text-anchor="middle" font-family="Georgia, serif" font-size="92" font-weight="700" fill="#f5eedc">${escapeXml(surname.toUpperCase())}</text>
  <text x="900" y="1850" text-anchor="middle" font-family="Georgia, serif" font-size="28" font-style="italic" fill="#a8b2c4">${escapeXml(subtitle.slice(0, 72))}</text>

  <line x1="300" y1="2110" x2="1500" y2="2110" stroke="#c8a45c" stroke-width="1.5" opacity="0.5" />
  <text x="900" y="2180" text-anchor="middle" font-family="system-ui, sans-serif" font-size="16" fill="#909db2">Curated Historical Regional &amp; Surname Heritage Artwork · Commissioned via LineageArk</text>
  <text x="900" y="2220" text-anchor="middle" font-family="system-ui, sans-serif" font-size="14" fill="#6f7c91">Artistic lineage commemoration honoring documented ancestral homelands (not an official heraldic patent)</text>
</svg>`;
}
