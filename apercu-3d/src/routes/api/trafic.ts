import { createFileRoute } from "@tanstack/react-router";

// Même adresse que sur le site d'origine (/api/trafic) : les écrans de public/ecrans l'appellent telle quelle.
// Données publiques de transport, sans information privée.
export const Route = createFileRoute("/api/trafic")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { repondreTrafic } = await import("@/lib/ligne10/prim.server");
        void request;
        return repondreTrafic();
      },
    },
  },
});
