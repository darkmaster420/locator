import { verifyToken, json } from "../lib/helpers.js";

/** GET /api/config – tells the frontend which services are active */
export async function onRequestGet(context) {
  const { env, request } = context;

  const token = request.headers.get("x-session-token");
  if (!(await verifyToken(token, env.SESSION_SECRET))) {
    return json({ error: "Unauthorized" }, 401);
  }

  return json({
    services: {
      telegram: !!(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID),
      matrix: !!env.MATRIX_WEBHOOK_URL,
      signal: !!(env.SIGNAL_API_URL && env.SIGNAL_SENDER && env.SIGNAL_RECIPIENTS),
    },
  });
}
