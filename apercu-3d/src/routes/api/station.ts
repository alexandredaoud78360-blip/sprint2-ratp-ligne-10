import { createFileRoute } from "@tanstack/react-router";

// Même adresse que sur le site d'origine (/api/station) : les écrans de public/ecrans l'appellent telle quelle.
// Données publiques de transport, sans information privée.
export const Route = createFileRoute("/api/station")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { repondreStation } = await import("@/lib/ligne10/prim.server");
        void request;
        return repondreStation(new URL(request.url).searchParams.get("slug"));
      },
    },
  },
});
