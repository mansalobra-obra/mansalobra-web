import webpush from "npm:web-push@3.6.7";
import { admin, configGet, configSet } from "./comun.ts";

export async function clavesVapid(): Promise<{ publica: string; privada: string }> {
  let publica = await configGet("vapid_publica");
  let privada = await configGet("vapid_privada");
  if (!publica || !privada) {
    const k = webpush.generateVAPIDKeys();
    await configSet("vapid_publica", k.publicKey);
    await configSet("vapid_privada", k.privateKey);
    publica = k.publicKey;
    privada = k.privateKey;
  }
  return { publica: publica!, privada: privada! };
}

export async function enviarPush(
  msg: { titulo: string; texto?: string; url?: string; area?: string },
  soloEmail?: string,
) {
  const { publica, privada } = await clavesVapid();
  webpush.setVapidDetails("mailto:reformesmansalobra@gmail.com", publica, privada);
  const db = admin();
  let q = db.from("push_subs").select("endpoint,p256dh,auth,email");
  if (soloEmail) q = q.eq("email", soloEmail);
  const { data: subs, error } = await q;
  if (error) throw error;
  const payload = JSON.stringify({
    title: msg.titulo,
    body: msg.texto ?? "",
    url: msg.url ?? "/app/",
    tag: msg.area ?? "general",
  });
  let ok = 0, fallos = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, {
        TTL: 60 * 60 * 24,
        urgency: "high",
      });
      ok++;
      await db.from("push_subs").update({ last_ok_at: new Date().toISOString() }).eq("endpoint", s.endpoint);
    } catch (e) {
      fallos++;
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from("push_subs").delete().eq("endpoint", s.endpoint);
      console.error("push", code, (e as Error).message);
    }
  }
  return { enviados: ok, fallos, total: subs?.length ?? 0 };
}
