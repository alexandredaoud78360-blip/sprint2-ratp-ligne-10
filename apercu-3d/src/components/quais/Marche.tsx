import { useEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { HAUT_QUAI } from "./geometrie";
import { contraindre, type Obstacle, type Zone } from "./marche";

// Réglages du déplacement à pied.
const YEUX = 1.62;
const VITESSE = 2.3; // m/s
const COURSE = 4.2;
const TOURNE = 1.9; // rad/s aux flèches et à la manette
const REGARD = 0.0042; // rad par pixel glissé
const SEUIL_GLISSE = 6; // pixels : au-delà, ce n'est plus un clic

export type Geste = { glisse: boolean };
export type Manette = { x: number; y: number };

const AVANT = new THREE.Vector3(), DROITE = new THREE.Vector3();

// Vue à hauteur d'yeux : on glisse pour regarder, on marche au clavier ou à la manette, sans quitter le quai.
export function Marche({ zone, obstacles, cible, geste, manette, actif }: {
  zone: Zone; obstacles: Obstacle[]; cible: RefObject<HTMLElement | null>; geste: RefObject<Geste>; manette: RefObject<Manette>; actif: boolean;
}) {
  const camera = useThree((s) => s.camera);
  const etat = useRef({ x: 0, z: 0, lacet: 0, tangage: 0.05 });
  const touches = useRef(new Set<string>());

  // Nouveau quai ou nouvelle station : on se replace face à l'écran.
  useEffect(() => {
    etat.current = { x: zone.depart.x, z: zone.depart.z, lacet: 0, tangage: 0.05 };
  }, [zone]);

  useEffect(() => {
    const el = cible.current;
    if (!el) return;
    let dernier: { x: number; y: number; depuis: number } | null = null;
    const bas = (ev: PointerEvent) => {
      if (ev.button !== 0) return;
      dernier = { x: ev.clientX, y: ev.clientY, depuis: 0 };
      geste.current.glisse = false;
    };
    const bouge = (ev: PointerEvent) => {
      if (!dernier) return;
      const dx = ev.clientX - dernier.x, dy = ev.clientY - dernier.y;
      dernier = { x: ev.clientX, y: ev.clientY, depuis: dernier.depuis + Math.abs(dx) + Math.abs(dy) };
      if (dernier.depuis > SEUIL_GLISSE) geste.current.glisse = true;
      // Comme une vue de rue : la scène suit le doigt.
      etat.current.lacet += dx * REGARD;
      etat.current.tangage = Math.min(1.2, Math.max(-1.1, etat.current.tangage + dy * REGARD));
    };
    const haut = () => { dernier = null; };
    el.addEventListener("pointerdown", bas);
    window.addEventListener("pointermove", bouge);
    window.addEventListener("pointerup", haut);
    window.addEventListener("pointercancel", haut);
    return () => {
      geste.current.glisse = false;
      el.removeEventListener("pointerdown", bas);
      window.removeEventListener("pointermove", bouge);
      window.removeEventListener("pointerup", haut);
      window.removeEventListener("pointercancel", haut);
    };
  }, [cible, geste]);

  useEffect(() => {
    const set = touches.current;
    const champ = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName) || t.closest("[role=listbox],[role=dialog]") !== null);
    const appui = (ev: KeyboardEvent) => {
      if (!actif || champ(ev.target) || ev.metaKey || ev.ctrlKey) return;
      if (ev.code.startsWith("Arrow")) ev.preventDefault();
      set.add(ev.code);
    };
    const relache = (ev: KeyboardEvent) => set.delete(ev.code);
    const vide = () => set.clear();
    window.addEventListener("keydown", appui);
    window.addEventListener("keyup", relache);
    window.addEventListener("blur", vide);
    return () => {
      set.clear();
      window.removeEventListener("keydown", appui);
      window.removeEventListener("keyup", relache);
      window.removeEventListener("blur", vide);
    };
  }, [actif]);

  // Aide aux essais, absente du site publié : voir DEV-HOOKS.md.
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const w = window as unknown as { __quai?: unknown };
    w.__quai = {
      aller: (x: number, z: number, lacet = 0, tangage = 0) => { etat.current = { ...contraindre(zone, x, z, obstacles), lacet, tangage }; },
      position: () => ({ ...etat.current }),
      zone: () => zone,
    };
    return () => { delete w.__quai; };
  }, [zone, obstacles]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const k = touches.current, e = etat.current, m = manette.current;
    const a = (...codes: string[]) => (codes.some((c) => k.has(c)) ? 1 : 0);
    // Une seule commande par axe : clavier (touches physiques, donc ZQSD comme WASD) et manette réunis.
    const avance = actif ? a("KeyW", "ArrowUp") - a("KeyS", "ArrowDown") - m.y : 0;
    const cote = actif ? a("KeyD") - a("KeyA") : 0;
    const tourne = actif ? a("ArrowLeft") - a("ArrowRight") - m.x : 0;
    e.lacet += tourne * TOURNE * dt;

    camera.rotation.order = "YXZ";
    camera.rotation.set(e.tangage, e.lacet, 0);
    if (avance || cote) {
      camera.getWorldDirection(AVANT);
      AVANT.y = 0;
      AVANT.normalize();
      DROITE.crossVectors(AVANT, camera.up).normalize();
      const pas = (a("ShiftLeft", "ShiftRight") ? COURSE : VITESSE) * dt / Math.max(1, Math.hypot(avance, cote));
      const p = contraindre(zone, e.x + (AVANT.x * avance + DROITE.x * cote) * pas, e.z + (AVANT.z * avance + DROITE.z * cote) * pas, obstacles);
      e.x = p.x;
      e.z = p.z;
    }
    camera.position.set(e.x, HAUT_QUAI + YEUX, e.z);
  });
  return null;
}
