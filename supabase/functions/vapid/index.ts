// Clau pública VAPID perquè l'app pugui subscriure el mòbil a les notificacions.
import { cors, json } from "../_shared/comun.ts";
import { clavesVapid } from "../_shared/push.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { publica } = await clavesVapid();
    return json({ publica });
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
