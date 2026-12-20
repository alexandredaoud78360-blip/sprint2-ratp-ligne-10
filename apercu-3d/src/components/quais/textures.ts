import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

function toile(w: number, h: number, dessin: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (ctx) dessin(ctx);
  const tex = new CanvasTexture(canvas);
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Carrelage blanc du métro : biseauté (joints marqués, reflets) ou plat.
export function carrelage(type: "biseaute" | "plat") {
  const tex = toile(256, 256, (ctx) => {
    ctx.fillStyle = "#d9d5cb";
    ctx.fillRect(0, 0, 256, 256);
    const cols = 4, rows = 8, w = 256 / cols, h = 256 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = -1; c < cols; c++) {
        const x = c * w + (r % 2 ? w / 2 : 0), y = r * h;
        const ton = 240 + ((r * 7 + c * 13) % 5) * 3;
        ctx.fillStyle = `rgb(${ton},${ton - 2},${ton - 8})`;
        ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
        if (type === "biseaute") {
          ctx.fillStyle = "rgba(255,255,255,0.75)";
          ctx.fillRect(x + 3, y + 3, w - 6, 3);
          ctx.fillStyle = "rgba(120,110,95,0.22)";
          ctx.fillRect(x + 3, y + h - 6, w - 6, 3);
        }
      }
    }
  });
  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}

// Murs peints en dégradé (Boulogne – Pont de Saint-Cloud) : du blanc cassé au bordeaux sur la longueur.
export function degrade() {
  return toile(8, 512, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, "#efe7d6");
    g.addColorStop(0.3, "#f0c84a");
    g.addColorStop(0.55, "#e8822a");
    g.addColorStop(0.8, "#c8372b");
    g.addColorStop(1, "#7b1e3a");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 512);
  });
}

// Voie : ballast sombre, traverses et pistes.
export function voie() {
  const tex = toile(256, 128, (ctx) => {
    ctx.fillStyle = "#2a2622";
    ctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 900; i++) {
      const v = 30 + ((i * 37) % 50);
      ctx.fillStyle = `rgb(${v + 8},${v + 4},${v})`;
      ctx.fillRect((i * 53) % 256, (i * 29) % 128, 2, 2);
    }
    ctx.fillStyle = "#4a3b2c";
    ctx.fillRect(36, 20, 184, 34);
    ctx.fillRect(36, 84, 184, 34);
  });
  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}

// Sol de quai : enrobé gris légèrement moucheté.
export function solQuai() {
  const tex = toile(128, 128, (ctx) => {
    ctx.fillStyle = "#5d6066";
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 700; i++) {
      const v = 80 + ((i * 41) % 40);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
      ctx.fillRect((i * 59) % 128, (i * 31) % 128, 1.5, 1.5);
    }
  });
  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}

// Nom de la station : plaque émaillée bleue, faïence d'origine ou lettres rouges manuscrites (Cluny).
export function plaqueNom(nom: string, style: "faience" | "plaque" | "manuscrit", cadre = "#b8862c") {
  return toile(1024, 256, (ctx) => {
    const fond = style === "plaque" ? "#0a3d91" : "#f6f3ea";
    const texte = style === "plaque" ? "#ffffff" : style === "manuscrit" ? "#c8102e" : "#14306b";
    ctx.fillStyle = fond;
    ctx.fillRect(0, 0, 1024, 256);
    if (style === "faience") {
      ctx.strokeStyle = cadre;
      ctx.lineWidth = 22;
      ctx.strokeRect(11, 11, 1002, 234);
      ctx.strokeStyle = "#14306b";
      ctx.lineWidth = 5;
      ctx.strokeRect(30, 30, 964, 196);
    } else if (style === "plaque") {
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 8;
      ctx.strokeRect(10, 10, 1004, 236);
    }
    const label = style === "manuscrit" ? nom : nom.toUpperCase();
    let taille = 130;
    const police = (t: number) => `${style === "manuscrit" ? "italic " : ""}700 ${t}px ${style === "manuscrit" ? "Georgia, serif" : "Arial, Helvetica, sans-serif"}`;
    ctx.font = police(taille);
    while (ctx.measureText(label).width > 900 && taille > 40) {
      taille -= 6;
      ctx.font = police(taille);
    }
    ctx.fillStyle = texte;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 512, 134);
  });
}

// Bande d'éveil à plots en bord de quai.
export function podotactile() {
  const tex = toile(64, 64, (ctx) => {
    ctx.fillStyle = "#cfccc3";
    ctx.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = "#8f8c84";
        ctx.beginPath();
        ctx.arc(x * 16 + 9, y * 16 + 9, 5, 0, 6.3);
        ctx.fill();
        ctx.fillStyle = "#f4f2ec";
        ctx.beginPath();
        ctx.arc(x * 16 + 8, y * 16 + 8, 4.5, 0, 6.3);
        ctx.fill();
      }
    }
  });
  tex.wrapS = tex.wrapT = RepeatWrapping;
  return tex;
}

// Affiches publicitaires inventées : un fond, une grande forme, un titre et des lignes de texte.
const PALETTES: [string, string, string][] = [
  ["#16324f", "#f4b942", "#ffffff"], ["#8f2d56", "#ffd9e0", "#ffffff"], ["#f2efe6", "#2f6f4f", "#1b1b1b"],
  ["#d9822b", "#3b1f0b", "#fff6e5"], ["#3d3a6b", "#9fd3c7", "#ffffff"], ["#e9e2d0", "#c8102e", "#1b1b1b"],
];
const TITRES = ["EXPOSITION", "CINÉMA", "THÉÂTRE", "VOYAGES", "CONCERT", "LIBRAIRIE"];
export function affiche(i: number) {
  const [fond, forme, texte] = PALETTES[i % PALETTES.length] ?? ["#16324f", "#f4b942", "#ffffff"];
  return toile(384, 256, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 384, 256);
    g.addColorStop(0, fond);
    g.addColorStop(1, forme);
    ctx.fillStyle = fond;
    ctx.fillRect(0, 0, 384, 256);
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 384, 256);
    ctx.globalAlpha = 1;
    ctx.fillStyle = forme;
    ctx.beginPath();
    if (i % 3 === 0) ctx.arc(270, 120, 88, 0, 6.3);
    else if (i % 3 === 1) { ctx.moveTo(190, 230); ctx.lineTo(290, 30); ctx.lineTo(370, 230); }
    else ctx.rect(210, 40, 140, 170);
    ctx.fill();
    ctx.fillStyle = texte;
    ctx.font = "800 40px Arial, Helvetica, sans-serif";
    ctx.fillText(TITRES[i % TITRES.length] ?? "EXPOSITION", 22, 70);
    for (let l = 0; l < 4; l++) ctx.fillRect(22, 100 + l * 22, 150 - l * 24, 8);
    ctx.fillRect(22, 214, 90, 22);
  });
}

// Panneaux de signalétique : direction (blanc, pastilles M et 10), sortie ou nom (bleu).
export function panneau(lignes: string[], style: "direction" | "sortie") {
  const h = 110 * lignes.length + 18;
  return toile(1024, h, (ctx) => {
    const bleu = "#0a3d91";
    ctx.fillStyle = style === "direction" ? "#f7f6f1" : bleu;
    ctx.fillRect(0, 0, 1024, h);
    ctx.textBaseline = "middle";
    lignes.forEach((ligne, n) => {
      const y = 9 + 55 + n * 110;
      let x = 30;
      if (style === "direction") {
        ctx.fillStyle = bleu;
        ctx.beginPath(); ctx.arc(x + 40, y, 40, 0, 6.3); ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 54px Arial, Helvetica, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("M", x + 40, y + 3);
        ctx.fillStyle = "#c9910d";
        ctx.beginPath(); ctx.arc(x + 132, y, 40, 0, 6.3); ctx.fill();
        ctx.fillStyle = "#111111";
        ctx.fillText("10", x + 132, y + 3);
        x += 196;
      } else {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 7;
        ctx.strokeRect(x, y - 36, 72, 72);
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 50px Arial, Helvetica, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("↑", x + 36, y + 2);
        x += 96;
      }
      ctx.textAlign = "left";
      ctx.fillStyle = style === "direction" ? bleu : "#ffffff";
      let t = 60;
      ctx.font = `700 ${t}px Arial, Helvetica, sans-serif`;
      while (ctx.measureText(ligne).width > 1024 - x - 24 && t > 26) {
        t -= 3;
        ctx.font = `700 ${t}px Arial, Helvetica, sans-serif`;
      }
      ctx.fillText(ligne, x, y + 2);
    });
  });
}

// Escalier au fond d'un couloir de sortie : marches vues de face.
export function marches() {
  return toile(64, 256, (ctx) => {
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 ? "#8d8f93" : "#55585e";
      ctx.fillRect(0, i * 18.3, 64, 18.3);
    }
  });
}

// Façade éclairée d'un distributeur de boissons et de confiseries.
export function distributeur() {
  return toile(160, 256, (ctx) => {
    ctx.fillStyle = "#1c1f26";
    ctx.fillRect(0, 0, 160, 256);
    ctx.fillStyle = "#e8f1f7";
    ctx.fillRect(12, 14, 100, 190);
    const c = ["#d9412b", "#f2b824", "#2b6cb0", "#2f855a", "#7b3fa0", "#e2702a"];
    for (let r = 0; r < 6; r++) for (let k = 0; k < 5; k++) {
      ctx.fillStyle = c[(r * 2 + k) % c.length] ?? "#d9412b";
      ctx.fillRect(18 + k * 19, 22 + r * 30, 13, 20);
    }
    ctx.fillStyle = "#3a4150";
    ctx.fillRect(122, 60, 26, 70);
    ctx.fillStyle = "#0b0d10";
    ctx.fillRect(12, 214, 100, 28);
  });
}

// Plan du quartier affiché sur le quai.
export function planQuartier() {
  return toile(256, 200, (ctx) => {
    ctx.fillStyle = "#f3efe2";
    ctx.fillRect(0, 0, 256, 200);
    ctx.fillStyle = "#cfe3c4";
    ctx.fillRect(150, 20, 70, 50);
    ctx.fillStyle = "#b9d6ea";
    ctx.fillRect(0, 150, 256, 22);
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 7;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(i * 48 + 10, 0); ctx.lineTo(i * 48 - 20, 200); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * 36 + 12); ctx.lineTo(256, i * 36 + 30); ctx.stroke();
    }
    ctx.fillStyle = "#0a3d91";
    ctx.beginPath(); ctx.arc(120, 96, 9, 0, 6.3); ctx.fill();
    ctx.fillRect(0, 0, 256, 16);
  });
}

// Javel – André Citroën : frise chronologique sur les armoires techniques.
export function frise() {
  return toile(512, 256, (ctx) => {
    ctx.fillStyle = "#d7dadf";
    ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = "#b1121f";
    ctx.fillRect(0, 118, 512, 10);
    const c = ["#1f2937", "#6b7280", "#b1121f", "#374151", "#9ca3af"];
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = c[i % c.length] ?? "#1f2937";
      ctx.fillRect(14 + i * 71, i % 2 ? 140 : 40, 58, 66);
      ctx.fillStyle = "#111827";
      ctx.font = "700 20px Arial, Helvetica, sans-serif";
      ctx.fillText(String(1919 + i * 15), 16 + i * 71, i % 2 ? 228 : 30);
    }
  });
}
