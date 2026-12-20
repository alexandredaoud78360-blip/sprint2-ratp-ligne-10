import { createFileRoute } from "@tanstack/react-router";

// Même adresse que sur le site d'origine (/api/correspondances) : les écrans de public/ecrans l'appellent telle quelle.
// Données publiques de transport, sans information privée.
export const Route = createFileRoute("/api/correspondances")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { repondreCorrespondances } = await import("@/lib/ligne10/prim.server");
        void request;
        return repondreCorrespondances(new URL(request.url).searchParams.get("slug"));
      },
    },
  },
});
