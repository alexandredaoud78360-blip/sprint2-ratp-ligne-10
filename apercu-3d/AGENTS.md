<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- The 3D platforms are built on three.js (React Three Fiber) with the `3d-game` skill. Before any change to the scene, its rendering or its performance, small fixes included, read that skill when it is in your skill list. Why: flicker, freezes and lag in a three.js scene have causes that the obvious fix misses.
- `public/ecrans/` is a copy of the `public/` folder of the user's GitHub repo `sprint2-ratp-ligne-10` (static HTML/CSS/JS screens), served as-is and shown in iframes; `src/lib/ligne10/` and `src/routes/api/` are the TypeScript port of its `lib/` and `api/`. Keep both in step with that repo rather than rewriting the screens in React. Why: the user wants his own code shown in the 3D preview.
- Line 10 rules (which platform serves a station, wait times, traffic filter) live in `src/lib/ligne10/regles.ts`, free of React and network calls, and are covered by `src/test/ligne10.test.ts`. Why: they are the user's business rules and must stay testable.
- Per-station platform layouts live in `src/lib/ligne10/quais.ts` as data; the scene draws that data and has no per-station geometry code beyond small decor flags. Why: adding or correcting a station must not require touching the renderer.
- Where travellers stand and where the visitor may walk (`voyageurs.ts`, `marche.ts`) and station shapes (`geometrie.ts`) in `src/components/quais/` are plain TypeScript without React or three.js, covered by `src/test/quais.test.ts`; the scene only draws their output. Dev-only test hooks are listed in `src/components/quais/DEV-HOOKS.md`; read it before testing the scene. Why: placement and walking limits must stay testable without a browser.
