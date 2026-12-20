import { Suspense, lazy, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeftRight, ChevronLeft, ChevronRight, ExternalLink, Eye, Footprints, Maximize2, Rotate3d } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { disposer } from "@/components/quais/geometrie";
import { zonesDeMarche, type Zone } from "@/components/quais/marche";
import type { Manette as EtatManette } from "@/components/quais/Marche";
import type { Vue } from "@/components/quais/Scene3D";
import { QUAIS } from "@/lib/ligne10/quais";
import { desserte, stationsDuQuai, type Quai } from "@/lib/ligne10/regles";
import { STATIONS, STATION_BY_SLUG } from "@/lib/ligne10/stations";

const Scene3D = lazy(() => import("@/components/quais/Scene3D"));

const DEFAUT = "michel-ange-molitor";
const DIRECTION: Record<Quai, string> = { A: "Boulogne – Pont de Saint-Cloud", B: "Gare d'Austerlitz" };
const DESCRIPTION = "Les 23 stations de la ligne 10 du métro parisien modélisées en 3D d'après leur vraie disposition, avec l'écran des prochains métros en direct sur chaque quai.";

// Nom d'un quai d'après les directions qu'on y prend.
const nomQuai = (z: Zone) => (z.ecrans.length ? `Quai ${z.ecrans.join(" et ")}` : "Quai sans départ");

// Manette à l'écran : vers le haut pour avancer, sur les côtés pour tourner.
function Manette({ etat }: { etat: RefObject<EtatManette> }) {
  const [pouce, setPouce] = useState({ x: 0, y: 0 });
  const doigt = useRef<number | null>(null);
  const viser = (ev: ReactPointerEvent<HTMLDivElement>) => {
    const r = ev.currentTarget.getBoundingClientRect();
    let x = ((ev.clientX - r.left) / r.width) * 2 - 1, y = ((ev.clientY - r.top) / r.height) * 2 - 1;
    const d = Math.hypot(x, y);
    if (d > 1) { x /= d; y /= d; }
    etat.current.x = Math.abs(x) < 0.2 ? 0 : x;
    etat.current.y = Math.abs(y) < 0.2 ? 0 : y;
    setPouce({ x, y });
  };
  const lacher = () => {
    doigt.current = null;
    etat.current.x = 0;
    etat.current.y = 0;
    setPouce({ x: 0, y: 0 });
  };
  useEffect(() => () => { etat.current.x = 0; etat.current.y = 0; }, [etat]);
  return (
    <div
      role="application" aria-label="Manette pour marcher sur le quai"
      className="pointer-events-auto relative size-24 shrink-0 touch-none rounded-full border border-border bg-card/70 shadow-xl backdrop-blur-md select-none md:absolute md:bottom-28 md:left-6 md:z-10"
      onPointerDown={(ev) => { doigt.current = ev.pointerId; ev.currentTarget.setPointerCapture(ev.pointerId); viser(ev); }}
      onPointerMove={(ev) => { if (doigt.current === ev.pointerId) viser(ev); }}
      onPointerUp={lacher} onPointerCancel={lacher}
    >
      <Footprints className="pointer-events-none absolute inset-0 m-auto size-5 text-muted-foreground" />
      <span
        className="pointer-events-none absolute top-1/2 left-1/2 size-10 rounded-full bg-primary/90 shadow-md"
        style={{ transform: `translate(calc(-50% + ${pouce.x * 28}px), calc(-50% + ${pouce.y * 28}px))` }}
      />
    </div>
  );
}

export const Route = createFileRoute("/")({
  ssr: false, // la scène 3D a besoin du navigateur
  validateSearch: (search: Record<string, unknown>): { station?: string; quai?: string } => {
    const station = search["station"];
    const quai = search["quai"];
    return { ...(typeof station === "string" && STATION_BY_SLUG.has(station) ? { station } : {}), ...(typeof quai === "string" ? { quai } : {}) };
  },
  head: () => ({
    meta: [
      { title: "Quais de la ligne 10 en 3D — écrans des prochains métros" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Quais de la ligne 10 en 3D" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { station: choisie, quai: choisi } = Route.useSearch();
  const navigate = Route.useNavigate();
  const slug = choisie ?? DEFAUT;
  const index = Math.max(0, STATIONS.findIndex((s) => s.slug === slug));
  const station = STATIONS[index] ?? STATIONS[0]!;
  const config = QUAIS[station.slug]!;
  const sens = desserte(station);
  const quais: Quai[] = [...(sens.directionA ? (["A"] as const) : []), ...(sens.directionB ? (["B"] as const) : [])];
  const selection: Quai = choisi === "A" || choisi === "B" ? choisi : quais[0] ?? "B";
  const stations = stationsDuQuai(STATIONS, selection);
  const indexSelection = stations.findIndex((s) => s.slug === station.slug);

  const zones = useMemo(() => zonesDeMarche(disposer(config.sections)), [config]);
  const [agrandi, setAgrandi] = useState<Quai | null>(null);
  const [pret, setPret] = useState(false);
  const [vue, setVue] = useState<Vue>("voyageur");
  const [quai, setQuai] = useState(0);
  const manette = useRef<EtatManette>({ x: 0, y: 0 });
  const actif = useRef<HTMLAnchorElement | null>(null);
  // On arrive sur le premier quai d'où partent des métros.
  const arrivee = Math.max(0, zones.findIndex((z) => z.ecrans.includes(selection)));
  const quaiActuel = zones[quai] ? quai : arrivee;
  const zone = zones[quaiActuel];
  useEffect(() => {
    setAgrandi(null);
    setQuai(arrivee);
    actif.current?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [station.slug, arrivee]);

  const precedente = stations[indexSelection - 1];
  const suivante = stations[indexSelection + 1];
  const choisirQuai = (q: Quai) => {
    const liste = stationsDuQuai(STATIONS, q);
    const cible = liste.find((s) => s.slug === station.slug) ?? liste[0];
    if (cible) void navigate({ to: ".", search: { station: cible.slug, quai: q } });
  };
  const pageEcran = (q: Quai) => `/ecrans/quai-${q.toLowerCase()}.html?station=${encodeURIComponent(station.slug)}`;

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-background text-foreground">
      <div className="absolute inset-0 z-0" data-scene-ready={pret ? "" : undefined}>
        <Suspense fallback={<p className="grid h-full place-items-center text-muted-foreground">Construction du quai…</p>}>
          <Scene3D slug={station.slug} nom={station.name} config={config} vue={vue} quai={quaiActuel} manette={manette} actif={agrandi === null} onAgrandir={setAgrandi} onPret={() => setPret(true)} />
        </Suspense>
      </div>

      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start gap-3 bg-linear-to-b from-background via-background/70 to-transparent p-3 pb-10 sm:p-5 sm:pb-12">
        <div className="pointer-events-auto flex min-w-0 items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full border-4 border-foreground text-xl font-bold">M</span>
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-xl font-bold text-primary-foreground">10</span>
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-widest text-primary uppercase">Quais modélisés</p>
            <h1 className="truncate text-xl font-extrabold sm:text-3xl">{station.name}</h1>
          </div>
        </div>
        <div className="pointer-events-auto ml-auto flex max-w-full flex-col items-end gap-2 rounded-lg border border-border bg-card/95 p-2 shadow-lg">
          <div className="flex w-full gap-2" aria-label="Choisir un quai">
            {(["A", "B"] as const).map((q) => <Button key={q} className="flex-1" variant={selection === q ? "default" : "outline"} aria-pressed={selection === q} onClick={() => choisirQuai(q)}>Quai {q}</Button>)}
          </div>
          <p className="text-xs text-muted-foreground">Vers {DIRECTION[selection]} · {stations.length} stations</p>
          <div className="flex items-center gap-2">
          <Button asChild={Boolean(precedente)} variant="secondary" size="icon" disabled={!precedente} aria-label="Station précédente">
            {precedente ? <Link to="/" search={{ station: precedente.slug, quai: selection }}><ChevronLeft /></Link> : <ChevronLeft />}
          </Button>
          <Select value={indexSelection >= 0 ? station.slug : ""} onValueChange={(v) => navigate({ to: ".", search: { station: v, quai: selection } })}>
            <SelectTrigger className="w-44 bg-card sm:w-64" aria-label="Choisir une station"><SelectValue placeholder="Choisir une station" /></SelectTrigger>
            <SelectContent>
              {stations.map((s) => <SelectItem key={s.slug} value={s.slug}>{s.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button asChild={Boolean(suivante)} variant="secondary" size="icon" disabled={!suivante} aria-label="Station suivante">
            {suivante ? <Link to="/" search={{ station: suivante.slug, quai: selection }}><ChevronRight /></Link> : <ChevronRight />}
          </Button>
          </div>
        </div>
      </header>

      <div className="pointer-events-none absolute inset-x-3 bottom-24 z-10 flex flex-col items-start gap-3 md:contents">
      {vue === "voyageur" && <Manette etat={manette} />}
      <aside className="pointer-events-auto w-full rounded-lg border border-border bg-card/92 p-3 shadow-xl backdrop-blur-md md:absolute md:top-48 md:right-5 md:z-10 md:w-88 md:p-4">
        {vue === "voyageur" && zone ? (
          <p className="text-xs font-semibold tracking-widest text-primary uppercase" aria-live="polite">
            Tu es sur le {nomQuai(zone)}{zone.ecrans.length === 1 ? ` · vers ${DIRECTION[zone.ecrans[0]!]}` : ""}
          </p>
        ) : (
          <p className="text-xs font-semibold tracking-widest text-primary uppercase">Disposition réelle</p>
        )}
        <p className="mt-1 text-sm leading-snug font-semibold md:text-base">{config.disposition}</p>
        <ul className="mt-3 hidden list-disc space-y-1.5 pl-4 text-sm text-muted-foreground md:block">
          {config.faits.map((f) => <li key={f}>{f}</li>)}
          <li>Décor : {config.decor.style}, sièges « {config.decor.sieges.modele} » {config.decor.sieges.nom}.</li>
          {config.courbe && <li>Station en courbe dans la réalité, dessinée droite ici.</li>}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          {vue === "voyageur" && zones.length > 1 && (
            <Button size="sm" onClick={() => { const prochain = (quaiActuel + 1) % zones.length; const q = zones[prochain]?.ecrans[0]; if (q) choisirQuai(q); else setQuai(prochain); }}>
              <ArrowLeftRight /> Changer de quai
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => setVue(vue === "voyageur" ? "ensemble" : "voyageur")}>
            {vue === "voyageur" ? <><Rotate3d /> Vue d'ensemble</> : <><Eye /> Vue voyageur</>}
          </Button>
          {quais.map((q) => (
            <Button key={q} size="sm" variant="outline" onClick={() => setAgrandi(q)}>
              <Maximize2 /> Écran Quai {q}
            </Button>
          ))}
        </div>
        {quais.length === 1 && (
          <p className="mt-2 text-sm text-muted-foreground">
            Station desservie uniquement vers {DIRECTION[quais[0]!]}.
          </p>
        )}
        <div className="mt-3 hidden items-center justify-between gap-3 text-xs text-muted-foreground md:flex">
          <span className="flex items-center gap-1.5">
            {vue === "voyageur"
              ? <><Footprints className="size-4 shrink-0" /> Glisse pour regarder, flèches ou ZQSD pour marcher, clique sur un écran</>
              : <><Rotate3d className="size-4 shrink-0" /> Fais tourner, zoome, clique sur un écran</>}
          </span>
          <a href={config.wiki} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-1 underline underline-offset-2 hover:text-foreground">
            Source <ExternalLink className="size-3" />
          </a>
        </div>
      </aside>
      </div>

      <nav aria-label="Stations de la ligne 10" className="absolute inset-x-0 bottom-0 z-10 overflow-x-auto bg-linear-to-t from-background via-background/90 to-transparent pt-6">
        <ol className="relative mx-auto flex w-max items-start px-4 pb-3">
          <span aria-hidden className="absolute top-[7px] right-10 left-10 h-1 rounded-full bg-primary" />
          {stations.map((s) => {
            const ici = s.slug === station.slug;
            return (
              <li key={s.slug} className="relative w-24 shrink-0">
                <Link
                  to="/" search={{ station: s.slug, quai: selection }} ref={ici ? actif : undefined} aria-current={ici ? "page" : undefined}
                  className="group flex flex-col items-center gap-1.5 text-center"
                >
                  <span className={`size-[18px] rounded-full border-[3px] transition-transform group-hover:scale-125 ${ici ? "scale-125 border-primary bg-foreground" : "border-primary bg-background"}`} />
                  <span className={`px-1 text-[11px] leading-tight ${ici ? "font-bold text-foreground" : "text-muted-foreground group-hover:text-foreground"}`}>{s.name}</span>
                </Link>
              </li>
            );
          })}
        </ol>
      </nav>

      <Dialog open={agrandi !== null} onOpenChange={(o) => !o && setAgrandi(null)}>
        <DialogContent className="w-[min(96vw,calc((100dvh-10rem)*16/9))] max-w-none gap-3 p-4 sm:max-w-none">
          <DialogHeader>
            <DialogTitle>{station.name} — Quai {agrandi}</DialogTitle>
            <DialogDescription>
              Direction {agrandi ? DIRECTION[agrandi] : ""}.{" "}
              {agrandi && (
                <a href={pageEcran(agrandi)} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
                  Ouvrir en pleine page
                </a>
              )}
            </DialogDescription>
          </DialogHeader>
          {agrandi && (
            <iframe
              key={agrandi} src={`${pageEcran(agrandi)}&embed=1`} title={`Écran agrandi du Quai ${agrandi}`}
              className="aspect-video w-full rounded-md border border-border bg-background"
            />
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
