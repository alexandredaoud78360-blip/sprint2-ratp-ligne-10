import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Personne } from "./voyageurs";

// Silhouettes simplifiées : chaque voyageur est fait de capsules, de sphères et de boîtes,
// toutes dessinées en trois appels grâce à l'instanciation.
const VITESSE = 1.25; // m/s, pas tranquille
const racine = new THREE.Matrix4(), locale = new THREE.Matrix4(), tmp = new THREE.Matrix4();
const q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
const teinte = new THREE.Color();
const CHAUSSURE = "#18181b";

type Pinceau = { mesh: THREE.InstancedMesh; i: number };

function piece(p: Pinceau, pivot: [number, number, number], rx: number, rz: number, bas: number, taille: [number, number, number], couleur: string, avant = 0) {
  // Placée sous son pivot (épaule, hanche, genou), après rotation du membre.
  locale.makeRotationFromEuler(e.set(rx, 0, rz)).setPosition(pivot[0], pivot[1], pivot[2]);
  tmp.compose(v.set(0, -bas, avant), q.identity(), s.set(...taille));
  locale.multiply(tmp).premultiply(racine);
  p.mesh.setMatrixAt(p.i, locale);
  p.mesh.setColorAt(p.i, teinte.set(couleur));
  p.i += 1;
}

// Écrit toutes les pièces d'un voyageur. t : avancement du pas pour ceux qui marchent.
function dessiner(p: Personne, x: number, z: number, cap: number, t: number, cap3: Pinceau, sph: Pinceau, box: Pinceau) {
  const k = p.taille / 1.82;
  const assis = p.pose === "assis";
  const pas = p.pose === "marche" ? Math.sin(t) : 0;
  const hanche = assis ? 0.1 : 0.92;
  racine.compose(v.set(x, p.y, z), q.setFromEuler(e.set(0, cap, 0)), s.set(k, k, k));

  for (const c of [-1, 1]) {
    const a = assis ? -Math.PI / 2 : -c * pas * 0.5;
    const pli = assis ? Math.PI / 2 : Math.max(0, c * pas) * 0.55; // le genou plie quand la jambe passe derrière
    const gx = c * 0.09, gy = hanche - Math.cos(a) * 0.44, gz = -Math.sin(a) * 0.44;
    piece(cap3, [gx, hanche, 0], a, 0, 0.22, [0.34, 0.5, 0.34], p.bas);
    piece(cap3, [gx, gy, gz], a + pli, 0, 0.23, [0.27, 0.5, 0.27], p.bas);
    const py = gy - Math.cos(a + pli) * 0.46, pz = gz - Math.sin(a + pli) * 0.46;
    piece(box, [gx, py, pz], 0, 0, -0.045, [0.1, 0.09, 0.27], CHAUSSURE, 0.05);
    // Bras : le long du corps, posés sur les genoux assis, balancés à l'opposé des jambes en marchant.
    const b = assis ? -0.75 : c * pas * 0.4;
    piece(cap3, [c * 0.225, hanche + 0.5, 0], b, c * 0.07, 0.29, [0.21, 0.62, 0.21], p.haut);
    piece(sph, [c * 0.225, hanche + 0.5, 0], b, c * 0.07, 0.62, [0.09, 0.1, 0.09], p.peau);
  }
  const long = p.manteau && !assis ? 0.92 : 0.64;
  piece(cap3, [0, hanche + 0.6, 0], 0, 0, long / 2 - 0.02, [0.74, long, 0.5], p.haut);
  piece(cap3, [0, hanche + 0.66, 0], 0, 0, 0, [0.2, 0.14, 0.2], p.peau);
  piece(sph, [0, hanche + 0.77, 0.01], 0, 0, 0, [0.2, 0.245, 0.225], p.peau);
  piece(sph, [0, hanche + 0.8, -0.03], 0, 0, p.cheveuxLongs ? 0.05 : 0, [0.222, p.cheveuxLongs ? 0.3 : 0.21, 0.225], p.cheveux);
  if (p.sac === "dos") piece(box, [0, hanche + 0.34, -0.21], 0, 0, 0, [0.3, 0.4, 0.15], p.bas);
  else if (p.sac === "main") piece(box, [0.3, hanche - 0.12, 0.02], 0, 0, 0, [0.1, 0.26, 0.32], p.cheveux);
  else piece(box, [0, -5, 0], 0, 0, 0, [0.01, 0.01, 0.01], CHAUSSURE); // pièce inutilisée, rangée sous le sol
}

export function Voyageurs({ personnes }: { personnes: Personne[] }) {
  const n = Math.max(1, personnes.length);
  const capsules = useRef<THREE.InstancedMesh>(null), spheres = useRef<THREE.InstancedMesh>(null), boites = useRef<THREE.InstancedMesh>(null);
  // Position courante de ceux qui marchent : z et sens.
  const marche = useMemo(() => personnes.map((p) => ({ z: p.z, sens: p.cap === 0 ? 1 : -1, t: p.phase })), [personnes]);

  const ecrire = (seulementMarche: boolean) => {
    const c = capsules.current, sp = spheres.current, b = boites.current;
    if (!c || !sp || !b) return;
    const pc = { mesh: c, i: 0 }, ps = { mesh: sp, i: 0 }, pb = { mesh: b, i: 0 };
    personnes.forEach((p, i) => {
      if (seulementMarche && p.pose !== "marche") {
        pc.i += 8; ps.i += 4; pb.i += 3;
        return;
      }
      const m = marche[i];
      const enMarche = p.pose === "marche" && m;
      dessiner(p, p.x, enMarche ? m.z : p.z, enMarche ? (m.sens === 1 ? 0 : Math.PI) : p.cap, enMarche ? m.t : 0, pc, ps, pb);
    });
    for (const mesh of [c, sp, b]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };

  useLayoutEffect(() => {
    ecrire(false);
    for (const m of [capsules.current, spheres.current, boites.current]) m?.computeBoundingSphere();
  });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    let bouge = false;
    personnes.forEach((p, i) => {
      const m = marche[i];
      if (p.pose !== "marche" || !m) return;
      bouge = true;
      m.z += m.sens * VITESSE * dt;
      m.t += dt * 6.2;
      if (m.z > p.z1) m.sens = -1;
      else if (m.z < p.z0) m.sens = 1;
    });
    if (bouge) ecrire(true);
  });

  return (
    <group>
      <instancedMesh key={`c${n}`} ref={capsules} args={[undefined, undefined, n * 8]} castShadow frustumCulled={false}>
        <capsuleGeometry args={[0.25, 0.5, 4, 10]} />
        <meshStandardMaterial roughness={0.85} />
      </instancedMesh>
      <instancedMesh key={`s${n}`} ref={spheres} args={[undefined, undefined, n * 4]} castShadow frustumCulled={false}>
        <sphereGeometry args={[0.5, 24, 16]} />
        <meshStandardMaterial roughness={0.75} />
      </instancedMesh>
      <instancedMesh key={`b${n}`} ref={boites} args={[undefined, undefined, n * 3]} castShadow frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial roughness={0.8} />
      </instancedMesh>
    </group>
  );
}
