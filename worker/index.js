import {pocketPuzzleDownload, servePocketPuzzle} from "./pocketpuzzle.js";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { canAdmin } from "./policy.js";
import { services } from "../src/data.js";
import { ContentService } from "./content.js";

const keys = new Map();
const keyset = (url) => {
  if (!keys.has(url)) keys.set(url, createRemoteJWKSet(new URL(url)));
  return keys.get(url);
};
const json = (data, status = 200) => Response.json(data, { status });
const failure = (message, status = 400) => {
  const e = new Error(message);
  e.status = status;
  return e;
};
const need = (value, message = "Server configuration is incomplete") => {
  if (!value) throw failure(message, 503);
  return value;
};
const csp =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://images.unsplash.com https://i.pravatar.cc; connect-src 'self' https://*.supabase.co; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'";
function secured(response, api = false) {
  const r = new Response(response.body, response);
  r.headers.set("X-Content-Type-Options", "nosniff");
  r.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  r.headers.set("X-Frame-Options", "DENY");
  r.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=()",
  );
  r.headers.set("Content-Security-Policy", csp);
  r.headers.set(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains",
  );
  if (api) r.headers.set("Cache-Control", "no-store");
  return r;
}
async function readBytes(request, max) {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks = [];
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > max) {
      await reader.cancel();
      throw failure("Request is too large", 413);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
async function readBody(request, max = 8192) {
  const body = new TextDecoder().decode(await readBytes(request, max));
  try {
    const parsed = JSON.parse(body);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw Error();
    return parsed;
  } catch {
    throw failure("A JSON object is required");
  }
}
export async function verifyIdentity(request, env) {
  const base = need(env.SUPABASE_URL).replace(/\/$/, "");
  const token = request.headers
    .get("Authorization")
    ?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw failure("Sign in to continue", 401);
  try {
    const { payload } = await jwtVerify(
      token,
      keyset(`${base}/auth/v1/.well-known/jwks.json`),
      {
        issuer: `${base}/auth/v1`,
        audience: "authenticated",
        algorithms: ["ES256", "RS256"],
      },
    );
    if (!payload.sub || payload.is_anonymous) throw Error();
    return payload;
  } catch {
    throw failure("Your session is invalid or expired. Sign in again.", 401);
  }
}
async function verifyAccess(request, env) {
  const domain = need(env.CF_ACCESS_TEAM_DOMAIN);
  const audience = need(env.CF_ACCESS_AUD);
  const assertion = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!assertion)
    throw failure("Cloudflare Access verification is required", 403);
  let access;
  try {
    ({ payload: access } = await jwtVerify(
      assertion,
      keyset(`https://${domain}/cdn-cgi/access/certs`),
      { issuer: `https://${domain}`, audience, algorithms: ["RS256"] },
    ));
  } catch {
    throw failure("Cloudflare Access verification failed", 403);
  }
  return access;
}
async function verifyAdmin(request, env) {
  if (env.APP_KIND !== "admin")
    throw failure("Use the dedicated admin application", 403);
  need(env.DB);
  const access = await verifyAccess(request, env);
  const identity = await verifyIdentity(request, env);
  if (
    !access.email ||
    !identity.email ||
    access.email.toLowerCase() !== identity.email.toLowerCase()
  )
    throw failure("Access and admin identities must match", 403);
  const staff = await env.DB.prepare(
    "SELECT user_id, role, active FROM staff_members WHERE user_id = ?",
  )
    .bind(identity.sub)
    .first();
  if (
    !canAdmin({
      accessVerified: true,
      subject: identity.sub,
      aal: identity.aal,
      staff,
    })
  )
    throw failure(
      "An active admin account and MFA verification are required",
      403,
    );
  return identity;
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const isApi = path.startsWith("/api/");
    try {
      if (path === pocketPuzzleDownload) return secured(await servePocketPuzzle(request, env));
      if (!isApi) {
        if (
          env.APP_KIND === "public" &&
          env.ADMIN_ORIGIN &&
          path.startsWith("/admin")
        )
          return secured(
            Response.redirect(new URL("/admin", env.ADMIN_ORIGIN).href, 302),
          );
        if (env.APP_KIND === "admin") await verifyAccess(request, env);
        return secured(await env.ASSETS.fetch(request));
      }
      if (!["GET", "POST", "PUT"].includes(request.method))
        return secured(json({ error: "Method not allowed" }, 405), true);
      if (request.method !== "GET") {
        const origin = request.headers.get("Origin");
        if (origin !== url.origin)
          throw failure("Same-origin requests are required", 403);
        if (
          !request.headers
            .get("Content-Type")
            ?.startsWith("application/json") &&
          path !== "/api/admin/media"
        )
          throw failure("Use application/json", 415);
      }
      let result;
      if (path === "/api/config" && request.method === "GET") {
        result = json({
          appKind: env.APP_KIND || "public",
          adminOrigin: env.ADMIN_ORIGIN || null,
        });
      } else if (path === "/api/content" && request.method === "GET") {
        const content = env.DB
          ? await env.DB.prepare(
              "SELECT title, description FROM page_versions WHERE published = 1 ORDER BY created_at DESC, rowid DESC LIMIT 1",
            ).first()
          : null;
        result = json(content || {});
      } else if (path === "/api/services" && request.method === "GET") {
        const overrides = env.DB
          ? (
              await env.DB.prepare(
                "SELECT id, definition FROM service_overrides",
              ).all()
            ).results
          : [];
        result = json({
          services: services.map((s) => ({
            ...s,
            ...JSON.parse(
              overrides.find((r) => r.id === s.id)?.definition || "{}",
            ),
          })),
        });
      } else if (path === "/api/account/saved") {
        need(env.DB);
        const identity = await verifyIdentity(request, env);
        if (request.method === "GET") {
          const row = await env.DB.prepare(
            "SELECT saved FROM profiles WHERE user_id = ?",
          )
            .bind(identity.sub)
            .first();
          result = json({ saved: row ? JSON.parse(row.saved) : [] });
        } else if (request.method === "PUT") {
          const body = await readBody(request);
          if (
            !Array.isArray(body.saved) ||
            body.saved.length > services.length ||
            body.saved.some((id) => !services.some((s) => s.id === id))
          )
            throw failure("Invalid saved services");
          const saved = [...new Set(body.saved)];
          await env.DB.prepare(
            "INSERT INTO profiles (user_id, saved) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET saved=excluded.saved",
          )
            .bind(identity.sub, JSON.stringify(saved))
            .run();
          result = json({ saved });
        } else throw failure("Method not allowed", 405);
      } else if (path === "/api/events" && request.method === "POST") {
        need(env.DB);
        const identity = await verifyIdentity(request, env);
        need(env.EVENT_LIMITER, "Event rate limiter is not configured");
        const limit = await env.EVENT_LIMITER.limit({ key: identity.sub });
        if (!limit.success)
          throw failure("Too many interactions. Please try again later.", 429);
        const body = await readBody(request);
        if (!services.some((s) => s.id === body.service_id))
          throw failure("Unknown service");
        await env.DB.prepare(
          "INSERT INTO service_events (id,user_id,service_id) VALUES (?,?,?)",
        )
          .bind(crypto.randomUUID(), identity.sub, body.service_id)
          .run();
        result = json({ recorded: true }, 201);
      } else if (path.startsWith("/api/admin/")) {
        const identity = await verifyAdmin(request, env);
        if (
          (path === "/api/admin/draft" &&
            ["GET", "PUT"].includes(request.method)) ||
          (path === "/api/admin/content" && request.method === "POST") ||
          (path === "/api/admin/restore" && request.method === "POST")
        ) {
          const body = request.method === "GET" ? {} : await readBody(request);
          const action =
            path === "/api/admin/draft"
              ? request.method === "GET"
                ? "read"
                : "save"
              : path === "/api/admin/restore"
                ? "restore"
                : "publish";
          const outcome = await new ContentService(env.DB).execute({
            action,
            userId: identity.sub,
            content: body,
            versionId: body.versionId,
          });
          if (!outcome.success)
            throw failure(
              outcome.error.message,
              outcome.error.code === "NOT_FOUND"
                ? 404
                : outcome.error.code === "UNAVAILABLE"
                  ? 503
                  : 400,
            );
          result = json(outcome.data);
        } else if (
          path === "/api/admin/analytics" &&
          request.method === "GET"
        ) {
          const days = Number(url.searchParams.get("days") || 30);
          if (![7, 30, 90].includes(days))
            throw failure("Invalid reporting period");
          const modifier = `-${days} days`;
          const [totals, customers, daily, byService] = await env.DB.batch([
            env.DB.prepare(
              "SELECT COUNT(*) AS interactions, COUNT(DISTINCT user_id) AS visitors FROM service_events WHERE created_at >= datetime('now', ?)",
            ).bind(modifier),
            env.DB.prepare(
              "SELECT COUNT(*) AS customers FROM profiles WHERE created_at >= datetime('now', ?)",
            ).bind(modifier),
            env.DB.prepare(
              "SELECT date(created_at) AS day, COUNT(*) AS count FROM service_events WHERE created_at >= datetime('now', ?) GROUP BY day ORDER BY day",
            ).bind(modifier),
            env.DB.prepare(
              "SELECT service_id, COUNT(*) AS count FROM service_events WHERE created_at >= datetime('now', ?) GROUP BY service_id",
            ).bind(modifier),
          ]);
          const count = totals.results[0];
          const grouped = new Map();
          for (const row of byService.results) {
            const s = services.find((s) => s.id === row.service_id);
            if (s)
              grouped.set(
                s.platform,
                (grouped.get(s.platform) || 0) + row.count,
              );
          }
          const palette = [
            "#c8f36b",
            "#b9a6f4",
            "#ffb78c",
            "#8bc3dc",
            "#e2d8b5",
          ];
          const channels = [...grouped].map(([name, value], i) => ({
            name,
            value: Math.round((value / Math.max(count.interactions, 1)) * 100),
            color: palette[i % 5],
          }));
          const series = Array.from({ length: days }, (_, i) => {
            const day = new Date(Date.now() - (days - 1 - i) * 86400000)
              .toISOString()
              .slice(0, 10);
            return daily.results.find((r) => r.day === day)?.count || 0;
          });
          result = json({
            ...count,
            customers: customers.results[0].customers,
            revenue: 0,
            series,
            channels,
            byService: byService.results,
            definitions: {
              visitors: "Distinct signed-in users who clicked a service",
              customers: "Profiles created during the selected period",
              revenue: "Not connected",
            },
          });
        } else if (
          path.startsWith("/api/admin/services/") &&
          request.method === "PUT"
        ) {
          const id = path.split("/").pop();
          if (!services.some((s) => s.id === id))
            throw failure("Unknown service", 404);
          const body = await readBody(request);
          if (
            typeof body.name !== "string" ||
            !body.name.trim() ||
            body.name.length > 100 ||
            typeof body.description !== "string" ||
            !body.description.trim() ||
            body.description.length > 500 ||
            typeof body.url !== "string" ||
            body.url.length > 2048
          )
            throw failure("Valid name, description, and URL are required");
          let target;
          try {
            target = new URL(body.url);
          } catch {
            throw failure("Enter a valid HTTPS URL");
          }
          if (
            target.protocol !== "https:" ||
            target.username ||
            target.password
          )
            throw failure("Use an HTTPS URL without credentials");
          const definition = {
            name: body.name.trim(),
            description: body.description.trim(),
            url: target.href,
          };
          await env.DB.batch([
            env.DB.prepare(
              "INSERT INTO service_overrides (id,definition) VALUES (?,?) ON CONFLICT(id) DO UPDATE SET definition=excluded.definition",
            ).bind(id, JSON.stringify(definition)),
            env.DB.prepare(
              "INSERT INTO audit_logs (id,user_id,action,target_id) VALUES (?,?,?,?)",
            ).bind(crypto.randomUUID(), identity.sub, "service.update", id),
          ]);
          result = json({
            service: { ...services.find((s) => s.id === id), ...definition },
          });
        } else if (path === "/api/admin/versions" && request.method === "GET") {
          const { results } = await env.DB.prepare(
            "SELECT id,title,description,published,created_at FROM page_versions ORDER BY created_at DESC LIMIT 50",
          ).all();
          result = json({ versions: results });
        } else if (path === "/api/admin/media" && request.method === "POST") {
          need(env.MEDIA);
          const type = request.headers.get("Content-Type")?.split(";")[0];
          if (!["image/jpeg", "image/png", "image/webp"].includes(type))
            throw failure("Only JPEG, PNG, and WebP images are allowed", 415);
          const declared = Number(request.headers.get("Content-Length"));
          if (!declared || declared > 5 * 1024 * 1024)
            throw failure(
              "An image under 5 MB with Content-Length is required",
              413,
            );
          const bytes = await readBytes(request, 5 * 1024 * 1024);
          const valid =
            type === "image/jpeg"
              ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
              : type === "image/png"
                ? [137, 80, 78, 71, 13, 10, 26, 10].every(
                    (n, i) => bytes[i] === n,
                  )
                : new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF" &&
                  new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP";
          if (!valid)
            throw failure("Image signature does not match its content type");
          const key = `admin/${crypto.randomUUID()}.${type.split("/")[1]}`;
          await env.MEDIA.put(key, bytes, {
            httpMetadata: { contentType: type },
          });
          await env.DB.prepare(
            "INSERT INTO audit_logs (id,user_id,action,target_id) VALUES (?,?,?,?)",
          )
            .bind(crypto.randomUUID(), identity.sub, "media.upload", key)
            .run();
          result = json({ key }, 201);
        } else throw failure("Not found", 404);
      } else throw failure("Not found", 404);
      return secured(result, true);
    } catch (error) {
      return secured(
        json(
          {
            error: error.status
              ? error.message
              : "Service is temporarily unavailable",
          },
          error.status || 503,
        ),
        true,
      );
    }
  },
};
