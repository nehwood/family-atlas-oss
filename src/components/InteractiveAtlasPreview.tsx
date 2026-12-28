"use client";

import { useMemo, useState } from "react";
import { MapPin, Users, Frame, ShieldCheck, CheckCircle2 } from "lucide-react";
import type { AtlasDataset, AtlasPerson } from "@/types/atlas";
import {
  renderFamilyTreePosterSvg,
  renderHeritageCrestPosterSvg,
} from "@/lib/print-renderer";

type PreviewTab = "tree" | "places" | "poster_tree" | "poster_crest";

export function InteractiveAtlasPreview({ dataset }: { dataset: AtlasDataset }) {
  const [tab, setTab] = useState<PreviewTab>("tree");
  const [branchFilter, setBranchFilter] = useState<string>("ALL");
  const [selectedPersonId, setSelectedPersonId] = useState<string>(
    dataset.focalPersonId || dataset.persons[0]?.id || ""
  );
  const [posterTheme, setPosterTheme] = useState<"obsidian" | "parchment">("obsidian");

  const placeMap = useMemo(
    () => new Map(dataset.places.map((p) => [p.id, p])),
    [dataset.places]
  );

  const branches = useMemo(
    () => Array.from(new Set(dataset.persons.map((p) => p.primaryBranch))).sort(),
    [dataset.persons]
  );

  const filteredPersons = useMemo(
    () =>
      dataset.persons.filter(
        (p) => branchFilter === "ALL" || p.primaryBranch === branchFilter
      ),
    [dataset.persons, branchFilter]
  );

  const selectedPerson: AtlasPerson | undefined =
    dataset.persons.find((p) => p.id === selectedPersonId) ?? dataset.persons[0];

  const treePosterSvg = useMemo(
    () => renderFamilyTreePosterSvg(dataset, { theme: posterTheme }),
    [dataset, posterTheme]
  );

  const crestPosterSvg = useMemo(() => {
    const primarySurname = dataset.persons[0]?.surname || "Mercer";
    const homeland = Array.from(new Set(dataset.places.map((p) => p.country)))
      .slice(0, 3)
      .join(" & ");
    const earliestYear = dataset.persons
      .map((p) => p.birthYear)
      .filter((y): y is number => typeof y === "number")
      .sort((a, b) => a - b)[0];
    return renderHeritageCrestPosterSvg({
      surname: primarySurname,
      homeland,
      earliestYear,
    });
  }, [dataset]);

  return (
    <div className="archival-card overflow-hidden">
      {/* Header strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#243149] bg-[#0e1522] px-5 py-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d6b164]">
            Live Interactive Atlas Preview · Zero-PII Fictional Showcase
          </div>
          <h3 className="font-serif-editorial text-xl font-bold text-[#f5eedc]">
            {dataset.familyName}
          </h3>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "tree", label: "Lineage Tree", icon: Users },
            { id: "places", label: "Homeland Map", icon: MapPin },
            { id: "poster_tree", label: '18×24" Tree Print', icon: Frame },
            { id: "poster_crest", label: '18×24" Crest Print', icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as PreviewTab)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#d6b164] text-[#0b0f17] font-bold"
                    : "bg-[#162033] text-[#c3cedf] hover:bg-[#1e2c45]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="p-5">
        {tab === "tree" ? (
          <div className="grid gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBranchFilter("ALL")}
                  className={`rounded-full px-3 py-1 text-xs cursor-pointer ${
                    branchFilter === "ALL"
                      ? "bg-[#d6b164] text-[#0b0f17] font-semibold"
                      : "border border-[#2b3954] text-[#a9b7ce]"
                  }`}
                >
                  All Branches ({dataset.persons.length})
                </button>
                {branches.map((br) => (
                  <button
                    key={br}
                    type="button"
                    onClick={() => setBranchFilter(br)}
                    className={`rounded-full px-3 py-1 text-xs cursor-pointer ${
                      branchFilter === br
                        ? "bg-[#d6b164] text-[#0b0f17] font-semibold"
                        : "border border-[#2b3954] text-[#a9b7ce]"
                    }`}
                  >
                    {br}
                  </button>
                ))}
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {filteredPersons.map((p) => {
                  const active = selectedPerson?.id === p.id;
                  const bp = p.birthPlaceId ? placeMap.get(p.birthPlaceId) : undefined;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPersonId(p.id)}
                      className={`rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                        active
                          ? "border-[#d6b164] bg-[#1a2538]"
                          : "border-[#243149] bg-[#0e1420] hover:border-[#3b4f73]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-serif-editorial text-base font-bold text-[#f5eedc]">
                          {p.givenName} {p.surname}
                        </span>
                        <span className="rounded bg-[#1b273c] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#d6b164]">
                          Gen {p.generation}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-[#98a6bd]">
                        {p.isLiving
                          ? `Living · b. ${p.birthYear ?? "—"}`
                          : `${p.birthYear ?? "?"} – ${p.deathYear ?? "?"}`}
                        {bp ? ` · ${bp.country}` : ""}
                      </div>
                      {p.occupation ? (
                        <div className="mt-1 text-xs text-[#7f8fa8] truncate">
                          {p.occupation}
                        </div>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Detail Dossier Inspector */}
            <div className="rounded-xl border border-[#2b3a55] bg-[#0d131f] p-4">
              {selectedPerson ? (
                <>
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {selectedPerson.evidenceGrade} Evidence
                  </div>
                  <h4 className="mt-1.5 font-serif-editorial text-2xl font-bold text-[#f5eedc]">
                    {selectedPerson.givenName} {selectedPerson.middleName ? `${selectedPerson.middleName} ` : ""}
                    {selectedPerson.surname}
                  </h4>
                  <p className="mt-1 text-xs text-[#d6b164]">
                    Branch: {selectedPerson.primaryBranch} · Generation {selectedPerson.generation}
                  </p>

                  <dl className="mt-4 space-y-2.5 text-xs">
                    <div>
                      <dt className="text-[#7c8ca6] uppercase tracking-wider text-[10px]">Lifespan</dt>
                      <dd className="text-[#e6edf7] mt-0.5">
                        {selectedPerson.isLiving
                          ? `Living (born ${selectedPerson.birthDate ?? "—"})`
                          : `${selectedPerson.birthDate ?? "Unknown"} → ${selectedPerson.deathDate ?? "Unknown"}`}
                      </dd>
                    </div>
                    {selectedPerson.birthPlaceId && placeMap.get(selectedPerson.birthPlaceId) ? (
                      <div>
                        <dt className="text-[#7c8ca6] uppercase tracking-wider text-[10px]">Homeland</dt>
                        <dd className="text-[#e6edf7] mt-0.5">
                          {placeMap.get(selectedPerson.birthPlaceId)?.name}
                        </dd>
                      </div>
                    ) : null}
                    {selectedPerson.occupation ? (
                      <div>
                        <dt className="text-[#7c8ca6] uppercase tracking-wider text-[10px]">Trade / Calling</dt>
                        <dd className="text-[#e6edf7] mt-0.5">{selectedPerson.occupation}</dd>
                      </div>
                    ) : null}
                  </dl>

                  {selectedPerson.bioSummary ? (
                    <p className="mt-4 rounded-lg bg-[#141d2e] p-3 text-xs leading-relaxed text-[#c6d1e3]">
                      {selectedPerson.bioSummary}
                    </p>
                  ) : null}

                  <div className="mt-4 border-t border-[#22304a] pt-3">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8c9cb6]">
                      Open-Archive Citations Attached ({dataset.sources.length})
                    </div>
                    <ul className="mt-2 space-y-1.5 text-[11px] text-[#a7b6cd]">
                      {dataset.sources.map((src) => (
                        <li key={src.id} className="leading-snug">
                          • <span className="text-[#f5eedc]">{src.title}</span> ({src.repository})
                        </li>
                      ))}
                    </ul>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        ) : null}

        {tab === "places" ? (
          <div className="space-y-4">
            <p className="text-sm text-[#a6b4ca]">
              Every ancestor birth, ship arrival, and residence is geocoded into an interactive migration corridor — included both in your live web Atlas and cached offline on your Cold Storage Drive.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#25334d] text-xs uppercase tracking-wider text-[#d6b164]">
                    <th className="py-2.5 pr-4">Historic Place</th>
                    <th className="py-2.5 pr-4">Country</th>
                    <th className="py-2.5 pr-4">GPS Coordinates</th>
                    <th className="py-2.5">Historical Era Context</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1d283d] text-[#d5deec]">
                  {dataset.places.map((pl) => (
                    <tr key={pl.id}>
                      <td className="py-3 pr-4 font-medium text-[#f5eedc]">{pl.name}</td>
                      <td className="py-3 pr-4 text-[#d6b164]">{pl.country}</td>
                      <td className="py-3 pr-4 font-mono text-xs text-[#95a4bd]">
                        {pl.latitude.toFixed(3)}, {pl.longitude.toFixed(3)}
                      </td>
                      <td className="py-3 text-xs text-[#98a6bd]">{pl.eraNotes || "Verified regional hub"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}

        {tab === "poster_tree" ? (
          <div className="grid gap-6 md:grid-cols-2 items-center">
            <div className="mx-auto w-full max-w-sm overflow-hidden rounded-xl border-4 border-[#2b374e] shadow-2xl">
              <div
                className="aspect-[3/4] w-full"
                dangerouslySetInnerHTML={{ __html: treePosterSvg }}
              />
            </div>
            <div className="space-y-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d6b164]">
                Live Prodigi 300-DPI Print Engine
              </div>
              <h4 className="font-serif-editorial text-2xl font-bold text-[#f5eedc]">
                Generated Automatically From Your Tree
              </h4>
              <p className="text-sm leading-relaxed text-[#a6b4ca]">
                Every order renders a crisp vector master scaled to 5400×7200 px (18×24&quot; @ 300 DPI)
                and routes straight to our global fine-art printing partner — satin-laminated wood
                frame, perspex glaze, ready to hang out of the box.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPosterTheme("obsidian")}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                    posterTheme === "obsidian"
                      ? "bg-[#d6b164] text-[#0b0f17]"
                      : "border border-[#2b3a55] text-[#c3cedf]"
                  }`}
                >
                  Obsidian &amp; Gold
                </button>
                <button
                  type="button"
                  onClick={() => setPosterTheme("parchment")}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                    posterTheme === "parchment"
                      ? "bg-[#d6b164] text-[#0b0f17]"
                      : "border border-[#2b3a55] text-[#c3cedf]"
                  }`}
                >
                  Museum Parchment
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {tab === "poster_crest" ? (
          <div className="grid gap-6 md:grid-cols-2 items-center">
            <div className="mx-auto w-full max-w-sm overflow-hidden rounded-xl border-4 border-[#2b374e] shadow-2xl">
              <div
                className="aspect-[3/4] w-full"
                dangerouslySetInnerHTML={{ __html: crestPosterSvg }}
              />
            </div>
            <div className="space-y-4">
              <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d6b164]">
                Historical Surname &amp; Homeland Sigil
              </div>
              <h4 className="font-serif-editorial text-2xl font-bold text-[#f5eedc]">
                Honest Heritage Art — Never Fake Royalty
              </h4>
              <p className="text-sm leading-relaxed text-[#a6b4ca]">
                Commissioned from your verified surnames, earliest documented century, and ancestral
                homelands. Printed on museum archival stock and framed via Prodigi with honest
                scholarly provenance labeling.
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
