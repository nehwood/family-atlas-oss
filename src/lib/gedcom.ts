import type {
  AtlasDataset,
  AtlasPerson,
  AtlasPlace,
  AtlasRelationship,
} from "@/types/atlas";

const SSN_PATTERN = /\b\d{3}-\d{2}-\d{4}\b/g;
const CURRENT_YEAR = 2026;
const LIVING_CUTOFF_YEARS = 110;

export interface GedcomParseSummary {
  dataset: AtlasDataset;
  stats: {
    personsImported: number;
    livingMasked: number;
    relationshipsImported: number;
    placesExtracted: number;
    redactedPiiMatches: number;
  };
}

function extractYear(raw?: string): number | undefined {
  if (!raw) return undefined;
  const match = raw.match(/\b(1[0-9]{3}|20[0-2][0-9])\b/);
  return match ? Number(match[1]) : undefined;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

function redactText(input: string | undefined): { value: string | undefined; hits: number } {
  if (!input) return { value: undefined, hits: 0 };
  const matches = input.match(SSN_PATTERN);
  if (!matches) return { value: input.trim(), hits: 0 };
  return {
    value: input.replace(SSN_PATTERN, "[REDACTED-ID]").trim(),
    hits: matches.length,
  };
}

function splitGedcomName(raw: string): { givenName: string; middleName?: string; surname: string } {
  const cleaned = raw.trim();
  const slashMatch = cleaned.match(/^(.*?)\/([^/]*)\/(.*)$/);
  if (slashMatch) {
    const pre = slashMatch[1].trim().split(/\s+/).filter(Boolean);
    const surname = slashMatch[2].trim() || "Unknown";
    return {
      givenName: pre[0] || "Unknown",
      middleName: pre.length > 1 ? pre.slice(1).join(" ") : undefined,
      surname,
    };
  }
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { givenName: "Unknown", surname: "Unknown" };
  if (parts.length === 1) return { givenName: parts[0], surname: "Unknown" };
  return {
    givenName: parts[0],
    middleName: parts.length > 2 ? parts.slice(1, -1).join(" ") : undefined,
    surname: parts[parts.length - 1],
  };
}

/**
 * Parses GEDCOM 5.5.1 / 7.0 files exported from Ancestry, FamilySearch, MyHeritage,
 * Gramps, or Webtrees into a normalized AtlasDataset with automatic living-person
 * detection (<110 yrs without death date) and SSN redaction.
 */
export function parseGedcom(
  gedcomText: string,
  options: { maskLiving?: boolean; familyNameOverride?: string } = {}
): GedcomParseSummary {
  const maskLiving = options.maskLiving ?? false;
  const lines = gedcomText.replace(/\r\n/g, "\n").split("\n");

  type RawIndi = {
    gedcomId: string;
    name?: string;
    sex: "M" | "F" | "U";
    birthDate?: string;
    birthPlace?: string;
    deathDate?: string;
    deathPlace?: string;
    hasDeathTag: boolean;
    occupation?: string;
    note?: string;
  };
  type RawFam = {
    husb?: string;
    wife?: string;
    children: string[];
    marrDate?: string;
  };

  const indis: RawIndi[] = [];
  const fams: RawFam[] = [];

  let currentSection: "INDI" | "FAM" | null = null;
  let currentIndi: RawIndi | null = null;
  let currentFam: RawFam | null = null;
  let subTag: string | null = null;
  let redactedPiiMatches = 0;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(/^(\d+)\s+(?:@([^@]+)@\s+)?([A-Z0-9_]+)(?:\s+(.*))?$/);
    if (!match) continue;

    const level = Number(match[1]);
    const xref = match[2];
    const tag = match[3];
    const rest = match[4]?.trim() ?? "";

    if (level === 0) {
      subTag = null;
      if (tag === "INDI" && xref) {
        currentSection = "INDI";
        currentIndi = { gedcomId: xref, sex: "U", hasDeathTag: false };
        indis.push(currentIndi);
        currentFam = null;
      } else if (tag === "FAM") {
        currentSection = "FAM";
        currentFam = { children: [] };
        fams.push(currentFam);
        currentIndi = null;
      } else {
        currentSection = null;
        currentIndi = null;
        currentFam = null;
      }
      continue;
    }

    if (currentSection === "INDI" && currentIndi) {
      if (level === 1) {
        subTag = tag;
        if (tag === "NAME") currentIndi.name = rest;
        else if (tag === "SEX") {
          currentIndi.sex = rest === "M" || rest === "F" ? rest : "U";
        } else if (tag === "DEAT") {
          currentIndi.hasDeathTag = true;
        } else if (tag === "OCCU") {
          const r = redactText(rest);
          redactedPiiMatches += r.hits;
          currentIndi.occupation = r.value;
        } else if (tag === "NOTE") {
          const r = redactText(rest);
          redactedPiiMatches += r.hits;
          currentIndi.note = r.value;
        }
      } else if (level === 2) {
        if (subTag === "BIRT" && tag === "DATE") currentIndi.birthDate = rest;
        if (subTag === "BIRT" && tag === "PLAC") currentIndi.birthPlace = rest;
        if (subTag === "DEAT" && tag === "DATE") currentIndi.deathDate = rest;
        if (subTag === "DEAT" && tag === "PLAC") currentIndi.deathPlace = rest;
      }
    } else if (currentSection === "FAM" && currentFam) {
      if (level === 1) {
        subTag = tag;
        const targetId = rest.replace(/^@|@$/g, "");
        if (tag === "HUSB" && targetId) currentFam.husb = targetId;
        else if (tag === "WIFE" && targetId) currentFam.wife = targetId;
        else if (tag === "CHIL" && targetId) currentFam.children.push(targetId);
      } else if (level === 2 && subTag === "MARR" && tag === "DATE") {
        currentFam.marrDate = rest;
      }
    }
  }

  // Extract unique places
  const placeByName = new Map<string, AtlasPlace>();
  const ensurePlace = (raw?: string): string | undefined => {
    if (!raw || !raw.trim()) return undefined;
    const name = raw.trim();
    const existing = placeByName.get(name);
    if (existing) return existing.id;
    const parts = name.split(",").map((s) => s.trim()).filter(Boolean);
    const country = parts[parts.length - 1] || "Unknown";
    const id = `pl-${placeByName.size + 1}-${slugify(name) || "place"}`;
    const place: AtlasPlace = {
      id,
      slug: slugify(name) || id,
      name,
      country,
      regionState: parts.length >= 2 ? parts[parts.length - 2] : undefined,
      latitude: 0,
      longitude: 0,
    };
    placeByName.set(name, place);
    return id;
  };

  let livingMasked = 0;
  const personIdByGedcom = new Map<string, string>();
  const persons: AtlasPerson[] = indis.map((raw, idx) => {
    const parsedName = splitGedcomName(raw.name ?? "Unknown");
    const birthYear = extractYear(raw.birthDate);
    const deathYear = extractYear(raw.deathDate);
    const isLiving =
      !raw.hasDeathTag &&
      !deathYear &&
      (birthYear === undefined || CURRENT_YEAR - birthYear < LIVING_CUTOFF_YEARS);

    const id = `p-${idx + 1}-${slugify(`${parsedName.givenName}-${parsedName.surname}`) || "person"}`;
    personIdByGedcom.set(raw.gedcomId, id);

    if (isLiving && maskLiving) {
      livingMasked++;
      return {
        id,
        gedcomId: raw.gedcomId,
        givenName: "Living",
        surname: parsedName.surname,
        sex: raw.sex,
        isLiving: true,
        primaryBranch: parsedName.surname,
        evidenceGrade: "provisional",
        generation: 0,
      };
    }

    return {
      id,
      gedcomId: raw.gedcomId,
      givenName: parsedName.givenName,
      middleName: parsedName.middleName,
      surname: parsedName.surname,
      sex: raw.sex,
      isLiving,
      birthDate: raw.birthDate,
      birthYear,
      birthPlaceId: ensurePlace(raw.birthPlace),
      deathDate: isLiving ? undefined : raw.deathDate,
      deathYear: isLiving ? undefined : deathYear,
      deathPlaceId: isLiving ? undefined : ensurePlace(raw.deathPlace),
      primaryBranch: parsedName.surname,
      occupation: raw.occupation,
      bioSummary: raw.note,
      evidenceGrade: "provisional",
      generation: 0,
    };
  });

  const relationships: AtlasRelationship[] = [];
  let relIdx = 1;
  for (const fam of fams) {
    const husbId = fam.husb ? personIdByGedcom.get(fam.husb) : undefined;
    const wifeId = fam.wife ? personIdByGedcom.get(fam.wife) : undefined;
    if (husbId && wifeId) {
      relationships.push({
        id: `r-${relIdx++}`,
        type: "spouse",
        personAId: husbId,
        personBId: wifeId,
        startYear: extractYear(fam.marrDate),
        evidenceGrade: "provisional",
      });
    }
    for (const childGed of fam.children) {
      const childId = personIdByGedcom.get(childGed);
      if (!childId) continue;
      if (husbId) {
        relationships.push({
          id: `r-${relIdx++}`,
          type: "parent_child",
          personAId: husbId,
          personBId: childId,
          evidenceGrade: "provisional",
        });
      }
      if (wifeId) {
        relationships.push({
          id: `r-${relIdx++}`,
          type: "parent_child",
          personAId: wifeId,
          personBId: childId,
          evidenceGrade: "provisional",
        });
      }
    }
  }

  // Assign generations via BFS upwards from youngest/focal person
  const focal = persons[0];
  if (focal) {
    const parentsOf = new Map<string, string[]>();
    for (const r of relationships) {
      if (r.type === "parent_child" || r.type === "adopted_parent_child") {
        const list = parentsOf.get(r.personBId) ?? [];
        list.push(r.personAId);
        parentsOf.set(r.personBId, list);
      }
    }
    const genMap = new Map<string, number>([[focal.id, 0]]);
    const queue = [focal.id];
    while (queue.length > 0) {
      const curr = queue.shift()!;
      const g = genMap.get(curr) ?? 0;
      for (const par of parentsOf.get(curr) ?? []) {
        if (!genMap.has(par)) {
          genMap.set(par, g + 1);
          queue.push(par);
        }
      }
    }
    for (const p of persons) {
      p.generation = genMap.get(p.id) ?? 0;
    }
  }

  const topSurnames = Array.from(
    new Set(persons.map((p) => p.surname).filter((s) => s && s !== "Unknown"))
  ).slice(0, 3);

  const familyName =
    options.familyNameOverride ||
    (topSurnames.length > 0 ? topSurnames.join(" · ") : "Family Archive");

  return {
    dataset: {
      familyName,
      tagline: `Imported ${persons.length} individuals across ${placeByName.size} historic places`,
      focalPersonId: focal?.id ?? "",
      places: Array.from(placeByName.values()),
      persons,
      relationships,
      sources: [],
    },
    stats: {
      personsImported: persons.length,
      livingMasked,
      relationshipsImported: relationships.length,
      placesExtracted: placeByName.size,
      redactedPiiMatches,
    },
  };
}

/**
 * Exports an AtlasDataset to clean, UTF-8 GEDCOM 5.5.1 with optional living-person masking.
 */
export function exportGedcom(
  dataset: AtlasDataset,
  options: { maskLiving?: boolean } = {}
): string {
  const maskLiving = options.maskLiving ?? true;
  const placeById = new Map(dataset.places.map((p) => [p.id, p]));
  const lines: string[] = [
    "0 HEAD",
    "1 GEDC",
    "2 VERS 5.5.1",
    "2 FORM LINEAGE-LINKED",
    "1 CHAR UTF-8",
    "1 SOUR LINEAGEARK",
    "2 NAME LineageArk / Family Atlas",
    "2 VERS 1.0",
    `1 DATE ${new Date().toISOString().slice(0, 10)}`,
  ];

  // Build families
  const fams = new Map<string, { spouses: Set<string>; children: Set<string>; marrYear?: number }>();
  const coupleKey = (a: string, b: string) => [a, b].sort().join("::");

  for (const r of dataset.relationships) {
    if (r.type === "spouse" || r.type === "engaged") {
      const k = coupleKey(r.personAId, r.personBId);
      const entry = fams.get(k) ?? { spouses: new Set(), children: new Set() };
      entry.spouses.add(r.personAId);
      entry.spouses.add(r.personBId);
      if (r.startYear) entry.marrYear = r.startYear;
      fams.set(k, entry);
    }
  }

  const parentsOf = new Map<string, string[]>();
  for (const r of dataset.relationships) {
    if (r.type === "parent_child" || r.type === "adopted_parent_child") {
      const arr = parentsOf.get(r.personBId) ?? [];
      arr.push(r.personAId);
      parentsOf.set(r.personBId, arr);
    }
  }

  for (const [childId, pars] of parentsOf.entries()) {
    const uniq = Array.from(new Set(pars));
    const k = uniq.length >= 2 ? coupleKey(uniq[0], uniq[1]) : `single::${uniq[0]}`;
    const entry = fams.get(k) ?? { spouses: new Set(uniq), children: new Set() };
    entry.children.add(childId);
    fams.set(k, entry);
  }

  const personById = new Map(dataset.persons.map((p) => [p.id, p]));
  const famIdByKey = new Map<string, string>();
  const famcByPerson = new Map<string, string>();
  const famsByPerson = new Map<string, string[]>();

  let fIdx = 1;
  for (const [k, fam] of fams.entries()) {
    const fid = `F${fIdx++}`;
    famIdByKey.set(k, fid);
    for (const sp of fam.spouses) {
      const arr = famsByPerson.get(sp) ?? [];
      arr.push(fid);
      famsByPerson.set(sp, arr);
    }
    for (const ch of fam.children) famcByPerson.set(ch, fid);
  }

  for (const p of dataset.persons) {
    const gid = p.gedcomId.replace(/^@+|@+$/g, "");
    const masked = p.isLiving && maskLiving;
    lines.push(`0 @${gid}@ INDI`);
    lines.push(
      `1 NAME ${masked ? "Living" : `${p.givenName}${p.middleName ? ` ${p.middleName}` : ""}`} /${p.surname}/`
    );
    lines.push(`1 SEX ${p.sex}`);
    if (!masked && (p.birthDate || p.birthPlaceId)) {
      lines.push("1 BIRT");
      if (p.birthDate) lines.push(`2 DATE ${p.birthDate}`);
      const bp = p.birthPlaceId ? placeById.get(p.birthPlaceId) : undefined;
      if (bp) lines.push(`2 PLAC ${bp.name}`);
    }
    if (!p.isLiving && (p.deathDate || p.deathPlaceId)) {
      lines.push("1 DEAT");
      if (p.deathDate) lines.push(`2 DATE ${p.deathDate}`);
      const dp = p.deathPlaceId ? placeById.get(p.deathPlaceId) : undefined;
      if (dp) lines.push(`2 PLAC ${dp.name}`);
    }
    if (!masked && p.occupation) {
      lines.push(`1 OCCU ${p.occupation.replace(/\n/g, " ")}`);
    }
    const famc = famcByPerson.get(p.id);
    if (famc) lines.push(`1 FAMC @${famc}@`);
    for (const f of famsByPerson.get(p.id) ?? []) {
      lines.push(`1 FAMS @${f}@`);
    }
  }

  for (const [k, fam] of fams.entries()) {
    const fid = famIdByKey.get(k)!;
    lines.push(`0 @${fid}@ FAM`);
    const spList = Array.from(fam.spouses);
    spList.forEach((spId, idx) => {
      const sp = personById.get(spId);
      if (!sp) return;
      const tag = sp.sex === "F" ? "WIFE" : sp.sex === "M" ? "HUSB" : idx === 0 ? "HUSB" : "WIFE";
      lines.push(`1 ${tag} @${sp.gedcomId.replace(/^@+|@+$/g, "")}@`);
    });
    if (fam.marrYear) {
      lines.push("1 MARR");
      lines.push(`2 DATE ${fam.marrYear}`);
    }
    for (const chId of fam.children) {
      const ch = personById.get(chId);
      if (!ch) continue;
      lines.push(`1 CHIL @${ch.gedcomId.replace(/^@+|@+$/g, "")}@`);
    }
  }

  lines.push("0 TRLR");
  return lines.join("\n") + "\n";
}
