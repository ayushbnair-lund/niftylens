"use client"; // recolours when you pick what to colour by

import { hierarchy, treemap } from "d3-hierarchy";
import Link from "next/link";
import { Tooltip } from "radix-ui";
import { useMemo, useState } from "react";
import type { CompanyRow } from "@/lib/data/companies";
import { crore, rupees, signedPercent } from "@/lib/format";
import { companyLink } from "@/lib/links";

// The market map. Each tile is one of the largest companies: the bigger the tile, the more
// the company is worth. Tiles are grouped by sector and coloured by the day's price change, or by how
// the price compares with what similar companies trade at.

const MODES = {
  change: { label: "Day change", most: 0.03, up: "var(--map-up)", down: "var(--map-down)", low: "-3%", high: "+3%" },
  vs_fair_value: { label: "Price vs peers", most: 0.5, up: "var(--map-dear)", down: "var(--map-cheap)", low: "50% below", high: "50% above" },
} as const;
type Mode = keyof typeof MODES;

// Some sector names are too long for a small box.
const SHORT: Record<string, string> = {
  "Oil Gas & Consumable Fuels": "Oil, gas and coal",
  "Automobile and Auto Components": "Autos",
  "Information Technology": "IT",
  "Fast Moving Consumer Goods": "FMCG",
  "Metals & Mining": "Metals",
  Telecommunication: "Telecom",
  "Consumer Durables": "Durables",
};

type Box = { left: string; top: string; width: string; height: string };
type Sector = { name: string; box: Box; companies: { row: CompanyRow; box: Box }[] };
type Node = { name: string; children?: Node[]; row?: CompanyRow };

// Works out where every tile goes, for a map of this shape. Positions are in percent,
// so the map stretches to fit.
function layOut(rows: CompanyRow[], width: number, height: number): Sector[] {
  const names = [...new Set(rows.map((row) => row.sector))];
  const root = hierarchy<Node>({
    name: "",
    children: names.map((name) => ({ name, children: rows.filter((row) => row.sector === name).map((row) => ({ name: row.ticker, row })) })),
  })
    .sum((node) => node.row?.market_cap_cr ?? 0)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const placed = treemap<Node>().size([width, height]).paddingInner(2).paddingOuter(0).paddingTop((node) => (node.depth === 1 ? 20 : 0))(root);
  const box = (tile: { x0: number; x1: number; y0: number; y1: number }): Box => ({
    left: `${(tile.x0 / width) * 100}%`,
    top: `${(tile.y0 / height) * 100}%`,
    width: `${((tile.x1 - tile.x0) / width) * 100}%`,
    height: `${((tile.y1 - tile.y0) / height) * 100}%`,
  });
  return (placed.children ?? []).map((sector) => ({
    name: sector.data.name,
    box: box(sector),
    companies: (sector.children ?? []).map((tile) => ({ row: tile.data.row!, box: box(tile) })),
  }));
}

// The further from zero, the stronger the colour.
function colour(value: number | null, mode: Mode) {
  if (value == null) return "var(--surface)";
  const { most, up, down } = MODES[mode];
  const strength = Math.min(Math.abs(value) / most, 1);
  return `color-mix(in oklab, ${value >= 0 ? up : down} ${Math.round(12 + strength * 88)}%, var(--surface-2))`;
}

const figure = (value: number | null) => (value == null ? "n/a" : Math.abs(value) < 0.0005 ? "0.0%" : signedPercent(value));

export function MarketMap({ rows, day }: { rows: CompanyRow[]; day: string }) {
  const [mode, setMode] = useState<Mode>("change");
  // One layout for wide screens and one for phones. The styles show the right one.
  const maps = useMemo(
    () => [
      { sectors: layOut(rows, 1240, 600), style: "hidden aspect-[124/60] sm:block" },
      { sectors: layOut(rows, 360, 940), style: "aspect-[36/94] sm:hidden" },
    ],
    [rows],
  );
  const known = rows.flatMap((row) => row[mode] ?? []);
  const above = known.filter((value) => value >= 0.0005).length;
  const below = known.filter((value) => value <= -0.0005).length;
  const more = (up: string, down: string) =>
    above === below ? `As many ${up} as ${down}.` : above > below ? `More ${up} than ${down}.` : `More ${down} than ${up}.`;
  const { label, low, high, up, down } = MODES[mode];

  return (
    <Tooltip.Provider delayDuration={0} skipDelayDuration={0}>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Market map</h2>
          <p className="mt-1 text-sm text-muted" aria-live="polite">
            {mode === "change"
              ? `The largest companies on ${day}. ${more("rose", "fell")}`
              : `The largest companies. ${more("cost more than similar companies suggest", "cost less")}`}
          </p>
        </div>
        <div role="group" aria-label="Colour the map by" className="flex rounded-full border border-line-strong p-1 text-sm">
          {(Object.keys(MODES) as Mode[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={mode === key}
              onClick={() => setMode(key)}
              className="rounded-full px-3.5 py-1.5 text-muted transition-colors hover:text-foreground aria-pressed:bg-surface-2 aria-pressed:text-foreground"
            >
              {MODES[key].label}
            </button>
          ))}
        </div>
      </div>

      {maps.map(({ sectors, style }) => (
        <div key={style} className={`relative mt-4 w-full ${style}`}>
          {sectors.map((sector) => (
            <div key={sector.name}>
              <h3 title={sector.name} className="absolute truncate pr-1 text-[11px] leading-5 text-muted" style={{ ...sector.box, height: "20px" }}>
                {SHORT[sector.name] ?? sector.name}
              </h3>
              {sector.companies.map(({ row, box }) => (
                <Tooltip.Root key={row.ticker}>
                  <Tooltip.Trigger asChild>
                    <Link
                      href={companyLink(row.ticker)}
                      aria-label={`${row.name}, ${label.toLowerCase()} ${figure(row[mode])}`}
                      className="tile absolute overflow-hidden rounded-[3px] px-1 py-0.5 sm:px-1.5 text-white outline-offset-0 transition-[background-color,filter] duration-300 hover:brightness-125 focus-visible:z-10"
                      style={{ ...box, backgroundColor: colour(row[mode], mode) }}
                    >
                      <span className="tile-ticker truncate font-semibold leading-4">{row.ticker.replace(".NS", "")}</span>
                      <span className="tile-figure font-mono text-[11px] leading-4">{figure(row[mode])}</span>
                    </Link>
                  </Tooltip.Trigger>
                  <Tooltip.Portal>
                    <Tooltip.Content sideOffset={6} collisionPadding={12} className="pointer-events-none z-40 rounded-lg border border-line-strong bg-surface px-3 py-2.5 text-xs shadow-2xl shadow-black">
                      <p className="text-sm font-medium">{row.name}</p>
                      <dl className="mt-1.5 grid grid-cols-[auto_auto] gap-x-5 gap-y-1 text-muted [&_dd]:text-right [&_dd]:font-mono [&_dd]:text-foreground">
                        <dt>Price</dt>
                        <dd>{row.price == null ? "n/a" : rupees(row.price)}</dd>
                        <dt>Day change</dt>
                        <dd>{figure(row.change)}</dd>
                        <dt>Market cap</dt>
                        <dd>{row.market_cap_cr == null ? "n/a" : crore(row.market_cap_cr)}</dd>
                        <dt>Price vs peers</dt>
                        <dd>{figure(row.vs_fair_value)}</dd>
                      </dl>
                    </Tooltip.Content>
                  </Tooltip.Portal>
                </Tooltip.Root>
              ))}
            </div>
          ))}
        </div>
      ))}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-muted">
        <div className="flex items-center gap-2 font-mono">
          {low}
          <span aria-hidden="true" className="h-2 w-32 rounded-full" style={{ background: `linear-gradient(90deg in oklab, ${down}, var(--surface-2), ${up})` }} />
          {high}
        </div>
        <p>
          {mode === "vs_fair_value" && "Compared with the middle of the peer fair value range. "}
          <Link href="/app/companies" className="underline underline-offset-4 transition-colors hover:text-foreground">See it as a table</Link>
        </p>
      </div>
    </Tooltip.Provider>
  );
}
