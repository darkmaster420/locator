import { timingSafeEqual, createToken, json, readBody } from "../lib/helpers.js";

/** POST /api/verify – password check, returns signed token */
export async function onRequestPost(context) {
  const { env } = context;

  if (!env.PASSWORD) {
    return json({ error: "Server misconfigured – PASSWORD not set" }, 500);
  }
  if (!env.SESSION_SECRET) {
    return json({ error: "Server misconfigured – SESSION_SECRET not set" }, 500);
  }

  const body = await readBody(context.request);
  if (!body.password) {
    return json({ error: "Password required" }, 400);
  }

  const match = await timingSafeEqual(env.PASSWORD, body.password);
  if (!match) {
    return json({ error: "Wrong password" }, 401);
  }

  const token = await createToken(env.SESSION_SECRET);
  return json({ ok: true, token });
}
