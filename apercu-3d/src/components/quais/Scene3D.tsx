import { useEffect, useMemo, useRef, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import type { PerspectiveCamera } from "three";
import type { ConfigQuais } from "@/lib/ligne10/quais";
import type { Quai } from "@/lib/ligne10/regles";
import { ECRAN, Z_ECRAN, disposer } from "./geometrie";
import { Marche, type Geste, type Manette } from "./Marche";
import { obstaclesFixes, zonesDeMarche } from "./marche";
import { Station3D } from "./Station3D";
import { peupler } from "./voyageurs";

const FOND = "#060e1d";
export type Vue = "voyageur" | "ensemble";

// Vue d'ensemble : replace la caméra devant les écrans à chaque changement de station.
function Cadrage({ slug, x, ecart, coupe }: { slug: string; x: number; ecart: number; coupe: boolean }) {
  const camera = useThree((s) => s.camera);
  const controls = useThree((s) => s.controls) as { target: { set: (x: number, y: number, z: number) => void }; update: () => void } | null;
  useEffect(() => {
    camera.rotation.order = "XYZ";
    if (coupe) {
      // Deux demi-stations séparées par un mur : vue plongeante, les voûtes s'ouvrent vues de dehors.
      camera.position.set(x + 2, 11, Z_ECRAN + 17);
      controls?.target.set(x + 1.5, 2, Z_ECRAN - 3);
    } else {
      camera.position.set(x * 0.35 + (ecart ? 2.8 : 0.6), 3.9, Z_ECRAN + 9 + ecart * 0.8);
      controls?.target.set(x * 0.9 + (ecart ? 3.6 : 1.8), ECRAN.y - 0.3, Z_ECRAN - 6);
    }
    controls?.update();
  }, [slug, x, ecart, coupe, camera, controls]);
  return null;
}

// Angle de vue : large à hauteur d'yeux, plus serré pour la vue d'ensemble.
function Objectif({ vue }: { vue: Vue }) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  useEffect(() => {
    camera.fov = vue === "voyageur" ? 66 : 42;
    camera.updateProjectionMatrix();
  }, [camera, vue]);
  return null;
}

function Pret({ onPret }: { onPret: () => void }) {
  const images = useRef(0);
  useFrame(() => {
    images.current += 1;
    if (images.current === 3) onPret();
  });
  return null;
}

export default function Scene3D({ slug, nom, config, vue, quai, manette, actif, onAgrandir, onPret }: {
  slug: string; nom: string; config: ConfigQuais; vue: Vue; quai: number; manette: RefObject<Manette>; actif: boolean;
  onAgrandir: (q: Quai) => void; onPret: () => void;
}) {
  const plan = useMemo(() => disposer(config.sections), [config]);
  const zones = useMemo(() => zonesDeMarche(plan), [plan]);
  const personnes = useMemo(() => peupler(slug, plan, config.decor), [slug, plan, config]);
  // On contourne les sièges, le mobilier et les voyageurs immobiles.
  const obstacles = useMemo(
    () => [...obstaclesFixes(plan, config.decor.eclairage.type === "poteaux"), ...personnes.filter((p) => p.pose !== "marche").map((p) => ({ x: p.x, z: p.z, r: 0.32 }))],
    [plan, config, personnes],
  );
  const zone = zones[quai] ?? zones[0];
  // Abscisse moyenne des quais qui portent un écran : la vue d'ensemble s'y place.
  const xEcrans = useMemo(() => {
    const xs = plan.sections.flatMap((s) => s.bandes.flatMap((b) => (b.bande.type === "quai" && b.bande.ecrans.length ? [b.cx] : [])));
    return xs.length ? { x: xs.reduce((a, b) => a + b, 0) / xs.length, ecart: Math.max(...xs) - Math.min(...xs) } : { x: 0, ecart: 0 };
  }, [plan]);
  // Conteneur fixe des écrans HTML : drei les y accroche dès le premier rendu.
  const portail = useRef<HTMLDivElement>(null!);
  const geste = useRef<Geste>({ glisse: false });
  return (
    <div ref={portail} className="relative size-full touch-none select-none">
    <Canvas shadows dpr={[1, 1.75]} camera={{ fov: 66, near: 0.15, far: 260, position: [0, 3, 12] }}>
      <color attach="background" args={[FOND]} />
      <fog attach="fog" args={[FOND, 70, 250]} />
      {/* Lumière d'ambiance fabriquée dans la scène : pas de téléchargement, pas de lumière ambiante en plus. */}
      <Environment resolution={64} environmentIntensity={0.7}>
        <Lightformer form="rect" intensity={3} color="#fff3dd" position={[0, 8, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[14, 60, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#cfe0ff" position={[-12, 3, 0]} rotation={[0, Math.PI / 2, 0]} scale={[60, 6, 1]} />
        <Lightformer form="rect" intensity={1.2} color="#ffe2c2" position={[12, 3, 0]} rotation={[0, -Math.PI / 2, 0]} scale={[60, 6, 1]} />
        {/* Lumière renvoyée par le sol vers la voûte. */}
        <Lightformer form="rect" intensity={0.7} color="#f3ecdf" position={[0, -4, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={[16, 70, 1]} />
      </Environment>
      <directionalLight
        position={[5, 22, 9]} intensity={1.5} color="#fff6e6" castShadow
        shadow-mapSize={[2048, 2048]} shadow-normalBias={0.05}
        shadow-camera-left={-16} shadow-camera-right={16} shadow-camera-top={42} shadow-camera-bottom={-42} shadow-camera-near={1} shadow-camera-far={60}
      />
      <Station3D slug={slug} nom={nom} config={config} personnes={personnes} portail={portail} geste={geste} onAgrandir={onAgrandir} />
      <Objectif vue={vue} />
      {vue === "voyageur" && zone ? (
        <Marche zone={zone} obstacles={obstacles} cible={portail} geste={geste} manette={manette} actif={actif} />
      ) : (
        <>
          <OrbitControls
            makeDefault enableDamping dampingFactor={0.08}
            minDistance={4} maxDistance={95} minPolarAngle={0.25} maxPolarAngle={1.5}
            minAzimuthAngle={-1.45} maxAzimuthAngle={1.45}
          />
          <Cadrage slug={slug} x={xEcrans.x} ecart={xEcrans.ecart} coupe={config.sections.length > 1} />
        </>
      )}
      <Pret onPret={onPret} />
      <EffectComposer>
        <Bloom mipmapBlur luminanceThreshold={1} intensity={0.3} />
        <Vignette darkness={0.45} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </Canvas>
    </div>
  );
}
