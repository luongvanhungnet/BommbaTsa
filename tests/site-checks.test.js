import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { checkSite } from "../scripts/site-checks.mjs";

test("production checker fails on unavailable authentication and invalid service data instead of accepting HTTP 200 alone", async () => {
  let authStatus = 503,
    invalidServices = false;
  const server = createServer((request, response) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'",
    );
    if (request.url.startsWith("/api/")) {
      response.setHeader("Content-Type", "application/json");
      response.setHeader("Cache-Control", "no-store");
      if (request.url === "/api/services")
        response.end(
          JSON.stringify({
            services: invalidServices
              ? []
              : [
                  {
                    id: "orbit",
                    name: "Orbit",
                    description: "A service",
                    category: "Games",
                    url: "https://example.com/",
                  },
                ],
          }),
        );
      else if (request.url === "/api/config")
        response.end('{"appKind":"public"}');
      else if (request.url === "/api/content") response.end("{}");
      else {
        response.statusCode = request.url.startsWith("/api/admin")
          ? 403
          : authStatus;
        response.end('{"error":"Unauthorized"}');
      }
    } else {
      response.setHeader(
        "Content-Type",
        request.url === "/assets/app.js" ? "text/javascript" : "text/html",
      );
      response.end(
        request.url === "/assets/app.js"
          ? 'console.log("ready")'
          : '<html><title>BoomBatsa</title><div id="app"></div><script type="module" src="/assets/app.js"></script></html>',
      );
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    assert.equal((await checkSite(base)).passed, false);
    authStatus = 401;
    assert.equal((await checkSite(base)).passed, true);
    invalidServices = true;
    assert.equal((await checkSite(base)).passed, false);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
