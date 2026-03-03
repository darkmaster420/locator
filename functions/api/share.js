import { verifyToken, json, readBody } from "../lib/helpers.js";

/** POST /api/share – fan-out location to configured services */
export async function onRequestPost(context) {
  const { env, request } = context;

  // ── Auth ──────────────────────────────────────────────────────
  const token = request.headers.get("x-session-token");
  if (!(await verifyToken(token, env.SESSION_SECRET))) {
    return json({ error: "Unauthorized" }, 401);
  }

  // ── Body ──────────────────────────────────────────────────────
  const { lat, lng, accuracy, label, name } = await readBody(request);
  if (lat == null || lng == null) {
    return json({ error: "lat/lng required" }, 400);
  }

  const mapsLink = `https://www.google.com/maps?q=${lat},${lng}`;
  const message =
    `📍 *Location Shared*\n` +
    (name ? `From: *${name}*\n` : "") +
    (label ? `Label: ${label}\n` : "") +
    `Lat: \`${lat}\`\nLng: \`${lng}\`\n` +
    (accuracy ? `Accuracy: ~${Math.round(accuracy)}m\n` : "") +
    `[Open in Maps](${mapsLink})`;

  const plain =
    `📍 Location Shared\n` +
    (name ? `From: ${name}\n` : "") +
    (label ? `Label: ${label}\n` : "") +
    `Lat: ${lat}\nLng: ${lng}\n` +
    (accuracy ? `Accuracy: ~${Math.round(accuracy)}m\n` : "") +
    mapsLink;

  const results = {};

  // ── Telegram ──────────────────────────────────────────────────
  if (env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID) {
    try {
      const tgRes = await fetch(
        `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: env.TELEGRAM_CHAT_ID,
            text: message,
            parse_mode: "Markdown",
            disable_web_page_preview: false,
          }),
        }
      );
      const tgData = await tgRes.json();
      results.telegram = tgData.ok ? "sent" : tgData.description;

      // Also send a native location pin
      await fetch(
        `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendLocation`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chat_id: env.TELEGRAM_CHAT_ID,
            latitude: lat,
            longitude: lng,
          }),
        }
      );
    } catch (err) {
      results.telegram = err.message;
    }
  }

  // ── Matrix ────────────────────────────────────────────────────
  if (env.MATRIX_WEBHOOK_URL) {
    try {
      const matrixRes = await fetch(env.MATRIX_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: plain,
          msgtype: "m.text",
          format: "org.matrix.custom.html",
          formatted_body:
            `<b>📍 Location Shared</b><br>` +
            (name ? `From: <b>${name}</b><br>` : "") +
            (label ? `Label: ${label}<br>` : "") +
            `Lat: ${lat}<br>Lng: ${lng}<br>` +
            (accuracy ? `Accuracy: ~${Math.round(accuracy)}m<br>` : "") +
            `<a href="${mapsLink}">Open in Maps</a>`,
        }),
      });
      results.matrix = matrixRes.ok ? "sent" : `HTTP ${matrixRes.status}`;
    } catch (err) {
      results.matrix = err.message;
    }
  }

  // ── Signal ────────────────────────────────────────────────────
  if (env.SIGNAL_API_URL && env.SIGNAL_SENDER && env.SIGNAL_RECIPIENTS) {
    try {
      const recipients = env.SIGNAL_RECIPIENTS.split(",").map((r) => r.trim());
      const sigRes = await fetch(
        `${env.SIGNAL_API_URL.replace(/\/$/, "")}/v2/send`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: plain,
            number: env.SIGNAL_SENDER,
            recipients,
          }),
        }
      );
      results.signal = sigRes.ok ? "sent" : `HTTP ${sigRes.status}`;
    } catch (err) {
      results.signal = err.message;
    }
  }

  if (Object.keys(results).length === 0) {
    return json(
      { error: "No messaging services configured. Set env vars in CF dashboard." },
      500
    );
  }

  return json({ ok: true, results });
}
