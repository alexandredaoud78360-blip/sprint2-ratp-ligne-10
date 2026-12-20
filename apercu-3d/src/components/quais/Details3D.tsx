import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { Decor } from "@/lib/ligne10/quais";
import type { Quai } from "@/lib/ligne10/regles";
import {
  HAUT_PORTE, HAUT_QUAI, LONGUEUR as L, estIlot, hauteurA, mobilier, ouvertures,
  type BandePlacee, type SectionPlacee,
} from "./geometrie";
import { distributeur, frise, marches, panneau, plaqueNom } from "./textures";

export const DIRECTION: Record<Quai, string> = { A: "Boulogne – Pont de Saint-Cloud", B: "Gare d'Austerlitz" };

// Texture dessinée à la demande, libérée quand elle change ou que la station disparaît.
export function useTexture(creer: () => THREE.Texture, cle: string) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tex = useMemo(creer, [cle]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

const METAL = <meshStandardMaterial color="#6d7278" metalness={0.8} roughness={0.4} />;

// Les tunnels se prolongent dans le noir de part et d'autre de la station, avec leurs veilleuses et un signal.
export function Tunnels({ sec }: { sec: SectionPlacee }) {
  const { tunnels } = useMemo(() => ouvertures(sec), [sec]);
  return (
    <group>
      {tunnels.flatMap((t, i) => [-1, 1].map((bout) => {
        const w = t.x1 - t.x0 + 0.4, h = t.h + 0.3;
        return (
          <group key={`${i}${bout}`} position={[(t.x0 + t.x1) / 2, 0, bout * (L / 2)]}>
            <mesh position={[0, h / 2 - 0.04, bout * 15.02]}>
              <boxGeometry args={[w, h, 30]} />
              <meshStandardMaterial color="#0d0e11" roughness={1} side={THREE.BackSide} />
            </mesh>
            {[5, 14, 23].map((d) => (
              <mesh key={d} position={[w / 2 - 0.12, 2.5, bout * d]}>
                <boxGeometry args={[0.06, 0.1, 0.3]} />
                <meshStandardMaterial color="#9db8ff" emissive="#9db8ff" emissiveIntensity={1.6} toneMapped={false} />
              </mesh>
            ))}
            <mesh position={[-w / 2 + 0.22, 2.2, bout * 0.7]}>
              <boxGeometry args={[0.16, 0.16, 0.08]} />
              <meshStandardMaterial color={bout === 1 ? "#ff3b30" : "#34d058"} emissive={bout === 1 ? "#ff3b30" : "#34d058"} emissiveIntensity={2.2} toneMapped={false} />
            </mesh>
          </group>
        );
      }))}
    </group>
  );
}

// Sorties au bout des quais : un couloir carrelé et éclairé, un escalier au fond, le panneau bleu au-dessus.
export function Sorties({ sec, decor, sorties }: { sec: SectionPlacee; decor: Decor; sorties: string[] }) {
  const { portes } = useMemo(() => ouvertures(sec), [sec]);
  const escalier = useTexture(marches, "marches");
  const cadre = decor.accent && decor.carrelage !== "plat" ? decor.accent : "#cfcabd";
  return (
    <group>
      {portes.flatMap((p, i) => sorties.slice(0, 2).map((nom, k) => (
        <group key={`${i}${k}`} position={[p.cx, HAUT_QUAI, (k ? 1 : -1) * (L / 2)]} rotation={[0, k ? Math.PI : 0, 0]}>
          <mesh position={[0, HAUT_PORTE / 2 + 0.02, -3.52]}>
            <boxGeometry args={[p.largeur + 0.06, HAUT_PORTE + 0.1, 7]} />
            <meshStandardMaterial color="#f1eee6" emissive="#fff1d6" emissiveIntensity={0.32} roughness={0.5} side={THREE.BackSide} />
          </mesh>
          <mesh position={[0, 1.15, -5.4]} rotation={[-0.95, 0, 0]}>
            <planeGeometry args={[p.largeur, 4.2]} />
            <meshStandardMaterial map={escalier} roughness={0.9} />
          </mesh>
          <mesh position={[0, HAUT_PORTE + 0.02, -2.4]}>
            <boxGeometry args={[0.16, 0.05, 3.6]} />
            <meshStandardMaterial color="#ffffff" emissive="#fff4dc" emissiveIntensity={1.5} toneMapped={false} />
          </mesh>
          {[-1, 1].map((c) => (
            <mesh key={c} position={[c * (p.largeur / 2 + 0.07), HAUT_PORTE / 2, 0.03]}>
              <boxGeometry args={[0.14, HAUT_PORTE, 0.1]} />
              <meshStandardMaterial color={cadre} roughness={0.4} />
            </mesh>
          ))}
          <mesh position={[0, HAUT_PORTE + 0.07, 0.03]}>
            <boxGeometry args={[p.largeur + 0.28, 0.14, 0.1]} />
            <meshStandardMaterial color={cadre} roughness={0.4} />
          </mesh>
          <PlaqueSortie nom={nom} largeur={Math.min(2.6, p.largeur + 0.5)} />
        </group>
      )))}
    </group>
  );
}

function PlaqueSortie({ nom, largeur }: { nom: string; largeur: number }) {
  const tex = useTexture(() => panneau([`Sortie  ${nom}`], "sortie"), `sortie:${nom}`);
  return (
    <mesh position={[0, HAUT_PORTE + 0.42, 0.06]}>
      <planeGeometry args={[largeur, largeur / 8]} />
      <meshStandardMaterial map={tex} roughness={0.35} />
    </mesh>
  );
}

// Un panneau suspendu, lisible des deux côtés.
function Suspendu({ x, y, z, plafond, tex, largeur, hauteur }: { x: number; y: number; z: number; plafond: number; tex: THREE.Texture; largeur: number; hauteur: number }) {
  const tige = Math.max(0.05, plafond - y - hauteur / 2);
  return (
    <group position={[x, y, z]}>
      {[0, Math.PI].map((r) => (
        <mesh key={r} rotation={[0, r, 0]} position={[0, 0, r ? -0.025 : 0.025]}>
          <planeGeometry args={[largeur, hauteur]} />
          <meshStandardMaterial map={tex} roughness={0.35} />
        </mesh>
      ))}
      <mesh>
        <boxGeometry args={[largeur + 0.06, hauteur + 0.06, 0.04]} />
        <meshStandardMaterial color="#2a2f38" roughness={0.5} metalness={0.4} />
      </mesh>
      {[-1, 1].map((c) => (
        <mesh key={c} position={[c * (largeur / 2 - 0.2), hauteur / 2 + tige / 2, 0]}>
          <boxGeometry args={[0.03, tige, 0.03]} />
          {METAL}
        </mesh>
      ))}
    </group>
  );
}

// Signalétique au-dessus des quais : direction des métros, et nom de la station sur les quais en îlot.
export function Signaletique({ b, sec, nom }: { b: BandePlacee; sec: SectionPlacee; nom: string }) {
  const ecrans = b.bande.type === "quai" ? b.bande.ecrans : [];
  const cle = ecrans.join("");
  const direction = useTexture(() => panneau(ecrans.length ? ecrans.map((q) => DIRECTION[q]) : ["Ne pas monter"], "direction"), `dir:${cle}`);
  const plaque = useTexture(() => plaqueNom(nom, "plaque"), `nom:${nom}`);
  if (b.bande.type !== "quai" || b.bande.ferme) return null;
  const plafond = hauteurA(sec, Math.abs(b.cx - sec.cx));
  const hauteur = ecrans.length > 1 ? 0.62 : 0.34;
  const y = Math.min(HAUT_QUAI + 2.75, plafond - 0.55);
  const largeur = Math.min(2.7, b.x1 - b.x0 - 0.9);
  return (
    <group>
      {ecrans.length > 0 && [-11, 19].map((z) => <Suspendu key={z} x={b.cx} y={y} z={z} plafond={plafond} tex={direction} largeur={largeur} hauteur={hauteur} />)}
      {estIlot(b) && [-25, 30].map((z) => <Suspendu key={z} x={b.cx} y={y} z={z} plafond={plafond} tex={plaque} largeur={largeur} hauteur={largeur / 4} />)}
    </group>
  );
}

// Poubelles à sac transparent, distributeur et armoires techniques.
export function MobilierQuai({ b, sec, decor }: { b: BandePlacee; sec: SectionPlacee; decor: Decor }) {
  const m = useMemo(() => mobilier(b, sec), [b, sec]);
  const facade = useTexture(distributeur, "distributeur");
  const habillage = useTexture(frise, "frise");
  const y = HAUT_QUAI;
  return (
    <group>
      {m.poubelles.map((p) => (
        <group key={p.z} position={[p.x, y, p.z]}>
          <mesh position={[0, 0.5, 0]} castShadow>
            <cylinderGeometry args={[0.19, 0.15, 0.62, 14, 1, true]} />
            <meshStandardMaterial color="#dfe6e2" transparent opacity={0.5} roughness={0.3} side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 0.83, 0]}>
            <cylinderGeometry args={[0.215, 0.215, 0.05, 16]} />
            <meshStandardMaterial color="#1f6f55" roughness={0.5} />
          </mesh>
          <mesh position={[0.2, 0.42, 0]}>
            <boxGeometry args={[0.04, 0.84, 0.04]} />
            <meshStandardMaterial color="#1f6f55" roughness={0.5} />
          </mesh>
        </group>
      ))}
      {m.distributeur && (
        <group position={[m.distributeur.x, y, m.distributeur.z]} rotation={[0, (m.distributeur.face * Math.PI) / 2, 0]}>
          <mesh position={[0, 0.93, 0]} castShadow>
            <boxGeometry args={[1.05, 1.86, 0.78]} />
            <meshStandardMaterial color="#1c1f26" roughness={0.45} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.93, 0.395]}>
            <planeGeometry args={[0.98, 1.76]} />
            <meshStandardMaterial map={facade} emissive="#ffffff" emissiveMap={facade} emissiveIntensity={0.7} roughness={0.3} />
          </mesh>
        </group>
      )}
      {m.armoire && (
        <group position={[m.armoire.x, y, m.armoire.z]} rotation={[0, (m.armoire.face * Math.PI) / 2, 0]}>
          <mesh position={[0, 0.95, 0]} castShadow>
            <boxGeometry args={[1.9, 1.9, 0.5]} />
            <meshStandardMaterial color="#aeb3ba" roughness={0.5} metalness={0.4} />
          </mesh>
          {decor.frise ? (
            <mesh position={[0, 0.95, 0.255]}>
              <planeGeometry args={[1.86, 1.86]} />
              <meshStandardMaterial map={habillage} roughness={0.5} />
            </mesh>
          ) : (
            <mesh position={[0, 0.95, 0.255]}>
              <boxGeometry args={[0.02, 1.8, 0.01]} />
              <meshStandardMaterial color="#5f646b" roughness={0.6} />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
}
