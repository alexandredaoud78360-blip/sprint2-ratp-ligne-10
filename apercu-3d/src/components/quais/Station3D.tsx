import { useEffect, useMemo, type RefObject } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import type { ConfigQuais, Decor } from "@/lib/ligne10/quais";
import type { Quai } from "@/lib/ligne10/regles";
import {
  ECRAN, HAUT_PORTE, HAUT_QUAI, LONGUEUR as L, POTEAUX_Z, Z_ECRAN, coteMur as coteDuMur, disposer, estIlot, groupesSieges, hauteurA, murA, ouvertures, profil, xMur,
  type BandePlacee, type SectionPlacee,
} from "./geometrie";
import { MobilierQuai, Signaletique, Sorties, Tunnels, useTexture } from "./Details3D";
import type { Geste } from "./Marche";
import { Voyageurs } from "./Voyageurs";
import type { Personne } from "./voyageurs";
import { affiche, carrelage, degrade, planQuartier, plaqueNom, podotactile, solQuai, voie as textureVoie } from "./textures";

const TUILE = 1.2; // mètres couverts par un motif de carrelage

// Couverture d'une section, faces tournées vers l'intérieur : vue de dehors, le mur le plus proche disparaît.
function coque(pts: [number, number][], peint: boolean) {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let arc = 0;
  pts.forEach(([x, y], i) => {
    const p = pts[i - 1];
    if (p) arc += Math.hypot(x - p[0], y - p[1]);
    pos.push(x, y, L / 2, x, y, -L / 2);
    if (peint) uv.push(0.5, 0, 0.5, 1);
    else uv.push(arc / TUILE, 0, arc / TUILE, L / TUILE);
  });
  for (let i = 0; i < pts.length - 1; i++) {
    const a = 2 * i, d = a + 1, b = a + 2, c = a + 3;
    idx.push(a, c, b, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Mur du fond, percé des bouches de tunnel (en arche) et des portes de sortie.
function tympan(pts: [number, number][], trous: [number, number][][]) {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const t of trous) shape.holes.push(new THREE.Path(t.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ShapeGeometry(shape);
  const uv = g.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TUILE, uv.getY(i) / TUILE);
  return g;
}

type Textures = { mur: THREE.Texture; voie: THREE.Texture; sol: THREE.Texture; nom: THREE.Texture; plots: THREE.Texture };

function Coque({ sec, decor, tex, nbSorties }: { sec: SectionPlacee; decor: Decor; tex: Textures; nbSorties: number }) {
  const pts = useMemo(() => profil(sec), [sec]);
  const peint = decor.carrelage === "peint";
  const geo = useMemo(() => {
    const { tunnels, portes } = ouvertures(sec);
    // miroir : le mur du fond opposé est retourné, ses ouvertures aussi.
    const trous = (miroir: number, avecPortes: boolean) => [
      ...tunnels.map((t) => {
        const cx = (t.x0 + t.x1) / 2 - sec.cx, rx = (t.x1 - t.x0) / 2;
        const arche: [number, number][] = [[cx - rx, 0.03], [cx - rx, t.hs]];
        for (let i = 1; i < 10; i++) arche.push([cx - rx * Math.cos((i / 10) * Math.PI), t.hs + (t.h - t.hs) * Math.sin((i / 10) * Math.PI)]);
        arche.push([cx + rx, t.hs], [cx + rx, 0.03]);
        return arche.map(([x, y]): [number, number] => [x * miroir, y]);
      }),
      ...(avecPortes ? portes : []).map((p) => {
        const x0 = (p.cx - p.largeur / 2 - sec.cx) * miroir, x1 = (p.cx + p.largeur / 2 - sec.cx) * miroir;
        return [[x0, HAUT_QUAI + 0.01], [x0, HAUT_QUAI + HAUT_PORTE], [x1, HAUT_QUAI + HAUT_PORTE], [x1, HAUT_QUAI + 0.01]] as [number, number][];
      }),
    ];
    return { coque: coque(pts, peint), avant: tympan(pts, trous(1, nbSorties > 0)), arriere: tympan(pts, trous(-1, nbSorties > 1)) };
  }, [pts, peint, sec, nbSorties]);
  useEffect(() => () => { geo.coque.dispose(); geo.avant.dispose(); geo.arriere.dispose(); }, [geo]);
  const tympanCouleur = decor.accent && decor.carrelage === "plat" ? decor.accent : "#ffffff";
  return (
    <group position={[sec.cx, 0, 0]}>
      <mesh geometry={geo.coque} receiveShadow>
        <meshStandardMaterial map={tex.mur} roughness={peint ? 0.8 : 0.32} />
      </mesh>
      {[1, -1].map((s) => (
        <mesh key={s} geometry={s === 1 ? geo.avant : geo.arriere} position={[0, 0, (-s * L) / 2]} rotation={[0, s === 1 ? 0 : Math.PI, 0]}>
          <meshStandardMaterial map={peint ? null : carrelageOuRien(tex, decor)} color={peint ? (s === 1 ? "#7b1e3a" : "#efe7d6") : tympanCouleur} roughness={0.4} />
        </mesh>
      ))}
      {/* Plafond laissé dans l'ombre, ou peint en blanc au-dessus de murs colorés. */}
      {(decor.plafondSombre || peint) && (
        <mesh position={[0, sec.hauteur - 0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[sec.demi * 2 - 0.1, L]} />
          <meshStandardMaterial color={decor.plafondSombre ? "#0c0c0e" : "#f2efe8"} roughness={1} />
        </mesh>
      )}
      {sec.couverture === "metal" && <Poutres sec={sec} couleur={decor.accent ?? "#b9bec4"} />}
    </group>
  );
}

const carrelageOuRien = (tex: Textures, decor: Decor) => (decor.accent && decor.carrelage === "plat" ? null : tex.mur);

function Poutres({ sec, couleur }: { sec: SectionPlacee; couleur: string }) {
  const n = Math.floor(L / 1.5);
  const ref = (m: THREE.InstancedMesh | null) => {
    if (!m) return;
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      o.position.set(0, sec.hauteur - 0.2, -L / 2 + 0.75 + i * 1.5);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  };
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]}>
      <boxGeometry args={[sec.demi * 2 - 0.05, 0.4, 0.22]} />
      <meshStandardMaterial color={couleur} roughness={0.45} metalness={0.5} />
    </instancedMesh>
  );
}

function Voie({ b, tex }: { b: BandePlacee; tex: Textures }) {
  if (b.bande.type !== "voie") return null;
  const w = b.x1 - b.x0;
  if (b.bande.role === "rampe") return <Rampe b={b} />;
  // Rail d'alimentation, du côté opposé au quai.
  const coteRail = b.gauche?.type === "quai" ? 1 : -1;
  return (
    <group position={[b.cx, 0, 0]}>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w, L]} />
        <meshStandardMaterial map={tex.voie} roughness={0.95} color={b.bande.role === "autre-ligne" ? "#b9b2a6" : "#ffffff"} />
      </mesh>
      {[-0.72, 0.72].map((x) => (
        <mesh key={x} position={[x, 0.11, 0]}>
          <boxGeometry args={[0.07, 0.16, L + 56]} />
          <meshStandardMaterial color="#9a9da1" roughness={0.35} metalness={0.9} />
        </mesh>
      ))}
      <mesh position={[coteRail * 1.2, 0.2, 0]}>
        <boxGeometry args={[0.14, 0.1, L + 56]} />
        <meshStandardMaterial color="#3a2f25" roughness={0.9} />
      </mesh>
    </group>
  );
}

// Mirabeau : la voie vers Boulogne traverse la station sur une rampe, sans arrêt.
function Rampe({ b }: { b: BandePlacee }) {
  const geo = useMemo(() => {
    const g = new THREE.BoxGeometry(b.x1 - b.x0, 1, L);
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const haut = 1.3 + ((L / 2 - p.getZ(i)) / L) * 2.2;
      p.setY(i, p.getY(i) > 0 ? haut : 0);
    }
    g.computeVertexNormals();
    return g;
  }, [b]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group>
      <mesh geometry={geo} position={[b.cx, 0, 0]} castShadow receiveShadow>
        <meshStandardMaterial color="#c9ccd0" roughness={0.8} />
      </mesh>
      {/* Arcades creusées dans le mur qui porte la rampe, côté voie. */}
      {Array.from({ length: 13 }, (_, i) => {
        const z = -33 + i * 5.5, haut = 1.3 + ((L / 2 - z) / L) * 2.2, h = Math.min(2.4, haut - 0.4);
        return (
          <group key={i} position={[b.x1 + 0.015, 0, z]} rotation={[0, Math.PI / 2, 0]}>
            <mesh position={[0, (h - 0.9) / 2 + 0.1, 0]}>
              <planeGeometry args={[3.2, h - 0.9]} />
              <meshStandardMaterial color="#7f848b" roughness={0.9} />
            </mesh>
            <mesh position={[0, h - 0.8, 0]} scale={[1, 0.56, 1]}>
              <circleGeometry args={[1.6, 20, 0, Math.PI]} />
              <meshStandardMaterial color="#7f848b" roughness={0.9} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Quai3D({ b, sec, decor, tex }: { b: BandePlacee; sec: SectionPlacee; decor: Decor; tex: Textures }) {
  if (b.bande.type !== "quai") return null;
  const w = b.x1 - b.x0;
  const bordGauche = b.gauche?.type === "voie", bordDroit = b.droite?.type === "voie";
  const ilot = estIlot(b) === true;
  const coteMur = coteDuMur(b);
  return (
    <group>
      <mesh position={[b.cx, HAUT_QUAI / 2, 0]} receiveShadow castShadow>
        <boxGeometry args={[w, HAUT_QUAI, L]} />
        <meshStandardMaterial map={tex.sol} roughness={0.9} color={b.bande.ferme ? "#8a8a8a" : "#ffffff"} />
      </mesh>
      {[bordGauche ? -1 : 0, bordDroit ? 1 : 0].filter(Boolean).map((s) => (
        <group key={s}>
          <mesh position={[b.cx + s * (w / 2 - 0.11), HAUT_QUAI + 0.012, 0]} receiveShadow>
            <boxGeometry args={[0.22, 0.024, L]} />
            <meshStandardMaterial color="#f2f0ea" roughness={0.6} />
          </mesh>
          <mesh position={[b.cx + s * (w / 2 - 0.43), HAUT_QUAI + 0.006, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[0.42, L]} />
            <meshStandardMaterial map={tex.plots} roughness={0.7} />
          </mesh>
        </group>
      ))}
      {[b.gauche, b.droite].map((v, i) =>
        v?.type === "voie" && v.grille ? (
          <mesh key={i} position={[b.cx + (i === 0 ? -1 : 1) * (w / 2 - 0.05), HAUT_QUAI + 1.05, 0]}>
            <boxGeometry args={[0.05, 2.1, L - 3]} />
            <meshStandardMaterial color="#20242a" transparent opacity={0.55} roughness={0.5} metalness={0.6} />
          </mesh>
        ) : null,
      )}
      {groupesSieges(b, sec).map((g) => <Sieges key={`${g.z}${g.face}`} x={g.x} z={g.z} face={g.face} decor={decor} />)}
      <Eclairage b={b} sec={sec} decor={decor} ilot={ilot} coteMur={coteMur} />
    </group>
  );
}

// Un groupe de quatre sièges : coques « Motte » sur banquette carrelée, « Akiko » sur barre, ou banquette.
function Sieges({ x, z, face, decor }: { x: number; z: number; face: number; decor: Decor }) {
  const { modele, couleur } = decor.sieges;
  const y = HAUT_QUAI;
  if (modele === "banquette") {
    return (
      <mesh position={[x, y + 0.24, z]} castShadow>
        <boxGeometry args={[0.55, 0.48, 3]} />
        <meshStandardMaterial color={couleur} roughness={0.7} />
      </mesh>
    );
  }
  return (
    <group position={[x, y, z]}>
      {modele === "Motte" ? (
        <mesh position={[0, 0.2, 0]} castShadow>
          <boxGeometry args={[0.6, 0.4, 2.9]} />
          <meshStandardMaterial color={decor.eclairage.type === "rampe" ? couleur : "#efece4"} roughness={0.4} />
        </mesh>
      ) : (
        <mesh position={[0, 0.3, 0]}>
          <boxGeometry args={[0.08, 0.08, 2.7]} />
          <meshStandardMaterial color="#6d7278" metalness={0.8} roughness={0.35} />
        </mesh>
      )}
      <Coques face={face} hauteur={modele === "Motte" ? 0.43 : 0.38} couleur={couleur} />
    </group>
  );
}

// Les quatre assises et dossiers d'un groupe, dessinés en deux appels seulement.
function Coques({ face, hauteur, couleur }: { face: number; hauteur: number; couleur: string }) {
  const DZ = [-0.99, -0.33, 0.33, 0.99];
  const poser = (dossier: boolean) => (m: THREE.InstancedMesh | null) => {
    if (!m) return;
    const o = new THREE.Object3D();
    DZ.forEach((dz, i) => {
      o.position.set(dossier ? -face * 0.2 : 0, hauteur + (dossier ? 0.22 : 0), dz);
      o.rotation.set(0, 0, dossier ? face * 0.12 : 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };
  const metal = couleur === "#b9bec4" ? 0.7 : 0.05;
  return (
    <>
      <instancedMesh ref={poser(false)} args={[undefined, undefined, 4]} castShadow>
        <boxGeometry args={[0.46, 0.07, 0.5]} />
        <meshStandardMaterial color={couleur} roughness={0.35} metalness={metal} />
      </instancedMesh>
      <instancedMesh ref={poser(true)} args={[undefined, undefined, 4]} castShadow>
        <boxGeometry args={[0.07, 0.42, 0.5]} />
        <meshStandardMaterial color={couleur} roughness={0.35} metalness={metal} />
      </instancedMesh>
    </>
  );
}

const LUMIERE = <meshStandardMaterial color="#ffffff" emissive="#fff4dc" emissiveIntensity={1.5} toneMapped={false} />;

function Eclairage({ b, sec, decor, ilot, coteMur }: { b: BandePlacee; sec: SectionPlacee; decor: Decor; ilot: boolean; coteMur: number }) {
  const { type, couleur } = decor.eclairage;
  const w = b.x1 - b.x0;
  // Sur un îlot, le tube est décentré du côté de la voie où les métros s'arrêtent.
  const versDesserte = b.droite?.type === "voie" && (b.droite.role === "A" || b.droite.role === "B") ? 1 : -1;
  const x = ilot ? b.cx + (type === "tube" ? versDesserte * 0.9 : 0) : b.cx - coteMur * (w / 2 - 1.1);
  // Au-dessus des écrans suspendus.
  const y = Math.min(HAUT_QUAI + 3.25, hauteurA(sec, Math.abs(x - sec.cx)) - 0.45);
  const long = L - 5;
  if (type === "poteaux") {
    return (
      <group>
        {POTEAUX_Z.map((z) => (
          <group key={z} position={[b.cx, HAUT_QUAI, z]}>
            {/* Banquette ronde carrelée au pied du poteau. */}
            <mesh position={[0, 0.21, 0]} castShadow>
              <cylinderGeometry args={[0.72, 0.72, 0.42, 24]} />
              <meshStandardMaterial color="#efece4" roughness={0.4} />
            </mesh>
            <mesh position={[0, 1.4, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.09, 2.8, 12]} />
              <meshStandardMaterial color={couleur} roughness={0.4} />
            </mesh>
            {[-0.16, 0.16].map((dx) => (
              <mesh key={dx} position={[dx, 1.9, 0]}>
                <cylinderGeometry args={[0.035, 0.035, 1.3, 8]} />
                {LUMIERE}
              </mesh>
            ))}
          </group>
        ))}
      </group>
    );
  }
  if (type === "indirect") {
    const xm = sec.cx + coteMur * (murA(sec, y + 0.2) - 0.25);
    return (
      <mesh position={[ilot ? b.cx : xm, y + 0.2, 0]}>
        <boxGeometry args={[0.18, 0.1, long]} />
        <meshStandardMaterial color={couleur} emissive="#fff1d6" emissiveIntensity={1.3} toneMapped={false} />
      </mesh>
    );
  }
  if (type === "tube") {
    return (
      <group position={[x, y, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.07, 0.07, long, 10]} />
          {LUMIERE}
        </mesh>
        {[-30, -15, 0, 15, 30].map((z) => (
          <mesh key={z} position={[0, 0.35, z]}>
            <boxGeometry args={[0.03, 0.7, 0.03]} />
            <meshStandardMaterial color="#8b9097" metalness={0.8} roughness={0.4} />
          </mesh>
        ))}
      </group>
    );
  }
  // Bandeau blanc arrondi « Gaudin », ou rampe colorée « Andreu-Motte » / « Ouï-dire ».
  const rampe = type === "rampe";
  const travers = decor.eclairage.transversal ? Array.from({ length: 12 }, (_, i) => -33 + i * 6) : [];
  // Consoles en forme de faux : du mur jusqu'à la rampe.
  const consoles = decor.consoles && !ilot ? Array.from({ length: 14 }, (_, i) => -32.5 + i * 5).filter((z) => z < Z_ECRAN - 1 || z > Z_ECRAN + 9) : [];
  const xm = sec.cx + coteMur * murA(sec, y - 0.5) - x, portee = Math.hypot(xm, 0.5);
  return (
    <group position={[x, y, 0]}>
      {travers.map((z) => (
        <group key={z} position={[b.cx - x, 0.05, z]}>
          <mesh>
            <boxGeometry args={[w - 0.5, 0.1, 0.12]} />
            <meshStandardMaterial color={couleur} roughness={0.35} />
          </mesh>
          <mesh position={[0, -0.07, 0]}>
            <boxGeometry args={[w - 0.9, 0.03, 0.07]} />
            {LUMIERE}
          </mesh>
        </group>
      ))}
      {consoles.length > 0 && (
        <instancedMesh
          key={consoles.length} args={[undefined, undefined, consoles.length]}
          ref={(m: THREE.InstancedMesh | null) => {
            if (!m) return;
            const o = new THREE.Object3D();
            consoles.forEach((z, i) => {
              o.position.set(xm / 2, -0.25, z);
              o.rotation.set(0, 0, Math.atan2(-0.5, xm));
              o.updateMatrix();
              m.setMatrixAt(i, o.matrix);
            });
            m.instanceMatrix.needsUpdate = true;
          }}
        >
          <boxGeometry args={[portee, 0.07, 0.07]} />
          <meshStandardMaterial color={couleur} roughness={0.35} />
        </instancedMesh>
      )}
      <mesh castShadow>
        <boxGeometry args={[rampe ? 0.62 : 0.5, rampe ? 0.3 : 0.16, long]} />
        <meshStandardMaterial color={couleur} roughness={0.35} />
      </mesh>
      <mesh position={[0, rampe ? -0.165 : -0.095, 0]}>
        <boxGeometry args={[rampe ? 0.42 : 0.36, 0.03, long - 0.4]} />
        {LUMIERE}
      </mesh>
    </group>
  );
}

const PUBS: Record<Decor["pubs"], string | null> = { miel: "#c7922c", metal: "#7d838b", blanc: "#f7f5ef", jaune: "#f2c200", aucun: null };

// Les six affiches partagées par tous les cadres de la station.
function useAffiches() {
  const textures = useMemo(() => Array.from({ length: 6 }, (_, i) => affiche(i)), []);
  useEffect(() => () => textures.forEach((t) => t.dispose()), [textures]);
  return textures;
}

// Cadres publicitaires et nom de la station posés sur le mur, inclinés comme la voûte.
function MurDecor({ sec, cote, decor, tex, passages }: { sec: SectionPlacee; cote: number; decor: Decor; tex: Textures; passages: boolean }) {
  const pose = (y: number, z: number) => {
    const pente = murA(sec, y - 0.5) - murA(sec, y + 0.5);
    return { position: [sec.cx + cote * (murA(sec, y) - 0.06), y, z] as [number, number, number], rotation: [0, 0, cote * Math.atan(pente)] as [number, number, number] };
  };
  const cadre = PUBS[decor.pubs];
  const affiches = useAffiches();
  const plan = useTexture(planQuartier, "plan");
  const versInterieur: [number, number, number] = [0, (-cote * Math.PI) / 2, 0];
  return (
    <group>
      {Array.from({ length: 9 }, (_, k) => {
        const z = -30 + k * 7.5;
        if (k % 2 === 1) {
          return (
            <group key={k} {...pose(HAUT_QUAI + 2.05, z)}>
              <mesh rotation={versInterieur}>
                <planeGeometry args={[3.6, 0.9]} />
                <meshStandardMaterial map={tex.nom} roughness={0.3} />
              </mesh>
            </group>
          );
        }
        if (!cadre) return null;
        if (decor.frise && cote === -1 && k === 4) {
          // Panneau de l'exposition Citroën, avec ses trois écrans tactiles.
          return (
            <group key={k} {...pose(HAUT_QUAI + 1.6, z)}>
              <group rotation={versInterieur}>
                <mesh>
                  <planeGeometry args={[4.4, 1.9]} />
                  <meshStandardMaterial color="#23262d" roughness={0.4} metalness={0.5} />
                </mesh>
                {[-1.4, 0, 1.4].map((dx) => (
                  <mesh key={dx} position={[dx, 0.05, 0.02]}>
                    <planeGeometry args={[1, 0.62]} />
                    <meshStandardMaterial color="#b1121f" emissive="#e8eef7" emissiveIntensity={0.55} roughness={0.2} />
                  </mesh>
                ))}
              </group>
            </group>
          );
        }
        return (
          <group key={k} {...pose(HAUT_QUAI + 1.7, z)}>
            <group rotation={versInterieur}>
              <mesh>
                <planeGeometry args={[3.3, 2.3]} />
                <meshStandardMaterial color={cadre} roughness={0.35} metalness={decor.pubs === "metal" ? 0.7 : 0} />
              </mesh>
              <mesh position={[0, 0, 0.02]}>
                <planeGeometry args={[2.95, 1.95]} />
                <meshStandardMaterial map={affiches[(k + (cote === 1 ? 3 : 0)) % affiches.length] ?? null} roughness={0.6} />
              </mesh>
            </group>
          </group>
        );
      })}
      <group {...pose(HAUT_QUAI + 1.55, -3.75)}>
        <group rotation={versInterieur}>
          <mesh>
            <planeGeometry args={[1.5, 1.2]} />
            <meshStandardMaterial color="#2a2f38" roughness={0.5} metalness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <planeGeometry args={[1.36, 1.06]} />
            <meshStandardMaterial map={plan} roughness={0.5} />
          </mesh>
        </group>
      </group>
      {/* Lumière indirecte colorée projetée sur la voûte. */}
      {decor.lueurs?.map((couleur, i, toutes) => [0, 1].map((tour) => (
        <group key={`${i}${tour}`} {...pose(HAUT_QUAI + 3.55, -31 + (i + tour * toutes.length) * (62 / (toutes.length * 2 - 1)))}>
          <mesh rotation={versInterieur} position={[-cote * 0.03, 0, 0]}>
            <planeGeometry args={[6.4, 1.5]} />
            <meshBasicMaterial color={couleur} transparent opacity={0.3} depthWrite={false} />
          </mesh>
        </group>
      )))}
      {passages && [-11.25, 3.75, 18.75].map((z) => (
        <group key={z} {...pose(HAUT_QUAI + 1.15, z)}>
          <mesh rotation={versInterieur} position={[-cote * 0.02, 0, 0]}>
            <planeGeometry args={[2.3, 2.3]} />
            <meshBasicMaterial color="#1a1410" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// Maubert – Mutualité : deux tubes lumineux orangés suivent la voûte au centre.
function ArcsLumineux({ sec, couleur }: { sec: SectionPlacee; couleur: string }) {
  const geo = useMemo(() => {
    const courbe = new THREE.CatmullRomCurve3(profil(sec, 24).map(([x, y]) => new THREE.Vector3(x * 0.985, y * 0.985, 0)));
    return new THREE.TubeGeometry(courbe, 60, 0.06, 8);
  }, [sec]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group position={[sec.cx, 0, 0]}>
      {[-0.5, 0.5].map((z) => (
        <mesh key={z} geometry={geo} position={[0, 0, z]}>
          <meshStandardMaterial color={couleur} emissive={couleur} emissiveIntensity={2.2} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

// Cluny – La Sorbonne : mosaïques colorées « Les Oiseaux » sur la voûte blanche.
function Mosaiques({ sec }: { sec: SectionPlacee }) {
  const pieces = useMemo(() => {
    const couleurs = ["#d9412b", "#f2b824", "#2b6cb0", "#2f855a", "#7b3fa0", "#e2702a"];
    const axe = new THREE.Vector3(0, 0, 1);
    return Array.from({ length: 44 }, (_, i) => {
      const t = Math.PI * (0.28 + 0.44 * ((i * 0.618) % 1));
      const c = Math.cos(t);
      const p = new THREE.Vector3(sec.demi * Math.sign(c) * Math.abs(c) ** 0.55, sec.hauteur * Math.sin(t) ** 0.8, -32 + ((i * 7.3) % 64));
      const vers = new THREE.Vector3(-p.x, 1.2 - p.y, 0).normalize();
      return { p: p.addScaledVector(vers, 0.05), q: new THREE.Quaternion().setFromUnitVectors(axe, vers), couleur: couleurs[i % couleurs.length] ?? "#d9412b", r: 0.35 + ((i * 3) % 5) * 0.12 };
    });
  }, [sec]);
  return (
    <group position={[sec.cx, 0, 0]}>
      {pieces.map((m, i) => (
        <mesh key={i} position={m.p} quaternion={m.q} scale={[1.8, 1, 1]}>
          <circleGeometry args={[m.r, i % 2 ? 3 : 5]} />
          <meshStandardMaterial color={m.couleur} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

// L'écran d'arrivées : la vraie page quai-a.html / quai-b.html du projet, suspendue au-dessus du quai.
function Ecran({ x, largeur, quai, slug, plafond, portail, geste, onAgrandir }: { x: number; largeur: number; quai: Quai; slug: string; plafond: number; portail: RefObject<HTMLElement>; geste: RefObject<Geste>; onAgrandir: (q: Quai) => void }) {
  // Un glissé pour regarder autour de soi n'agrandit pas l'écran.
  const agrandir = () => { if (!geste.current.glisse) onAgrandir(quai); };
  const src = `/ecrans/quai-${quai.toLowerCase()}.html?station=${encodeURIComponent(slug)}&embed=1`;
  const hauteur = (largeur * 9) / 16;
  const haut = ECRAN.y + hauteur / 2;
  return (
    <group position={[x, ECRAN.y, Z_ECRAN]}>
      <mesh castShadow onClick={(e) => { e.stopPropagation(); agrandir(); }}>
        <boxGeometry args={[largeur + 0.14, hauteur + 0.14, 0.12]} />
        <meshStandardMaterial color="#111318" roughness={0.4} metalness={0.5} />
      </mesh>
      {[-0.8, 0.8].map((dx) => (
        <mesh key={dx} position={[dx, (plafond - haut) / 2 + hauteur / 2, 0]}>
          <boxGeometry args={[0.05, Math.max(0.1, plafond - haut), 0.05]} />
          <meshStandardMaterial color="#6d7278" metalness={0.8} roughness={0.4} />
        </mesh>
      ))}
      <Html transform occlude="blending" portal={portail} position={[0, 0, 0.065]} scale={largeur / 32} zIndexRange={[5, 0]} style={{ width: 1280, height: 720, backfaceVisibility: "hidden" }}>
        <div data-ecran-3d={quai} style={{ position: "relative", width: 1280, height: 720, overflow: "hidden", background: "#060e1d" }}>
          <iframe src={src} title={`Écran du Quai ${quai}`} tabIndex={-1} style={{ width: 1280, height: 720, border: 0, pointerEvents: "none" }} />
          <button
            type="button"
            aria-label={`Agrandir l'écran du Quai ${quai}`}
            onClick={agrandir}
            style={{ position: "absolute", inset: 0, background: "transparent", border: 0, cursor: "zoom-in" }}
          />
        </div>
      </Html>
    </group>
  );
}

export function Station3D({ slug, nom, config, personnes, portail, geste, onAgrandir }: {
  slug: string; nom: string; config: ConfigQuais; personnes: Personne[]; portail: RefObject<HTMLElement>; geste: RefObject<Geste>; onAgrandir: (q: Quai) => void;
}) {
  const plan = useMemo(() => disposer(config.sections), [config]);
  const { decor } = config;
  const tex = useMemo<Textures>(() => ({
    mur: decor.carrelage === "peint" ? degrade() : carrelage(decor.carrelage),
    voie: textureVoie(), sol: solQuai(), nom: plaqueNom(nom, decor.nom, decor.cadreNom), plots: podotactile(),
  }), [decor.carrelage, decor.nom, decor.cadreNom, nom]);
  useEffect(() => {
    tex.voie.repeat.set(1, L / 1.2);
    tex.sol.repeat.set(2, L / 2);
    tex.plots.repeat.set(1, L / 0.42);
    return () => Object.values(tex).forEach((t) => t.dispose());
  }, [tex]);

  return (
    <group>
      <mesh position={[0, -0.3, 0]} receiveShadow>
        <boxGeometry args={[plan.largeur + 1.2, 0.6, L + 1]} />
        <meshStandardMaterial map={tex.sol} color="#3a3d44" roughness={1} />
      </mesh>
      {plan.sections.map((sec, i) => {
        const ilots = sec.bandes.some((b) => b.bande.type === "quai" && b.gauche?.type === "voie" && b.droite?.type === "voie");
        const premier = sec.bandes[0], dernier = sec.bandes[sec.bandes.length - 1];
        return (
          <group key={i}>
            <Coque sec={sec} decor={decor} tex={tex} nbSorties={config.sorties.length} />
            <Tunnels sec={sec} />
            <Sorties sec={sec} decor={decor} sorties={config.sorties} />
            {(ilots || premier?.bande.type === "quai") && <MurDecor sec={sec} cote={-1} decor={decor} tex={tex} passages={false} />}
            {(ilots || dernier?.bande.type === "quai") && <MurDecor sec={sec} cote={1} decor={decor} tex={tex} passages={slug === "jussieu"} />}
            {slug === "maubert-mutualite" && decor.accent && <ArcsLumineux sec={sec} couleur={decor.accent} />}
            {decor.mosaiques && <Mosaiques sec={sec} />}
            {sec.bandes.map((b, j) => (
              <group key={j}>
                <Voie b={b} tex={tex} />
                <Quai3D b={b} sec={sec} decor={decor} tex={tex} />
                <Signaletique b={b} sec={sec} nom={nom} />
                <MobilierQuai b={b} sec={sec} decor={decor} />
                {b.bande.type === "quai" && b.bande.ecrans.map((q, k, tous) => {
                  // Deux écrans sur un même quai : rétrécis pour tenir côte à côte.
                  const largeur = tous.length > 1 ? Math.min(ECRAN.largeur, (b.x1 - b.x0 + 1) / 2 - 0.1) : ECRAN.largeur;
                  let x = b.cx + (k - (tous.length - 1) / 2) * (largeur + 0.2);
                  if (!estIlot(b)) {
                    // Sous une voûte, l'écran s'écarte du mur pour ne pas le traverser.
                    const cote = coteDuMur(b), limite = xMur(b, sec, ECRAN.y + (largeur * 9) / 32 + 0.15) - cote * (largeur / 2 + 0.12);
                    x = cote === 1 ? Math.min(x, limite) : Math.max(x, limite);
                  }
                  return <Ecran key={q} x={x} largeur={largeur} quai={q} slug={slug} plafond={hauteurA(sec, Math.abs(x - sec.cx))} portail={portail} geste={geste} onAgrandir={onAgrandir} />;
                })}
              </group>
            ))}
          </group>
        );
      })}
      <Voyageurs personnes={personnes} />
      {plan.sections.slice(0, -1).map((sec, i) => (
        <mesh key={`mur-${i}`} position={[sec.x1 + 0.4, 2.6, 0]}>
          <boxGeometry args={[0.8, 5.2, L]} />
          <meshStandardMaterial color="#e9e6de" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}
