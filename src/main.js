import "./style.css";
import {
  createIcons,
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Bookmark,
  ChartPie,
  ChevronDown,
  ChevronsUpDown,
  Download,
  Facebook,
  Fingerprint,
  Gamepad2,
  Globe,
  Grid2x2,
  Layers,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  MousePointer2,
  Music2,
  PanelTop,
  Play,
  Search,
  Shield,
  ShieldCheck,
  UserRound,
  UserRoundPlus,
  Users,
  Wallet,
  Youtube,
} from "lucide";
import { createClient } from "@supabase/supabase-js";
import { AuthFlow } from "./auth-flow.js";
import { contactEmail, policyPages } from "./policies.js";
import { services as initialServices, sample } from "./data.js";
let services = [...initialServices];
let adminOrigin = null;

const icons = {
  ArrowUpRight,
  ArrowRight,
  ArrowLeft,
  Bookmark,
  ChartPie,
  ChevronDown,
  ChevronsUpDown,
  Download,
  Facebook,
  Fingerprint,
  Gamepad2,
  Globe,
  Grid2x2,
  Layers,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Menu,
  MousePointer2,
  Music2,
  PanelTop,
  Play,
  Search,
  Shield,
  ShieldCheck,
  UserRound,
  UserRoundPlus,
  Users,
  Wallet,
  Youtube,
};
const $ = (s) => document.querySelector(s);
const esc = (s = "") =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (name, cls = "") => `<i data-lucide="${name}" class="${cls}"></i>`;
const demoEnabled = import.meta.env.VITE_ENABLE_DEMO === true;
const configured = Boolean(
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
);
const auth = configured
  ? createClient(
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_ANON_KEY,
      { auth: { flowType: "pkce" } },
    )
  : null;
const authFlow = new AuthFlow(auth, location.origin);
let authReady = !auth,
  authNotice = "",
  pendingEmail = "";
const callbackFailed =
  new URLSearchParams(location.search).has("error") ||
  new URLSearchParams(location.hash.slice(1)).has("error");
function recoveryAllowed() {
  try {
    const marker = JSON.parse(
      sessionStorage.getItem("boom-recovery") || "null",
    );
    return Boolean(
      user && marker?.userId === user.id && marker.expiresAt > Date.now(),
    );
  } catch {
    return false;
  }
}
let user = null,
  token = null,
  filter = "All services",
  query = "",
  preview = false,
  adminData = null;
let saved = [];
try {
  const value = JSON.parse(localStorage.getItem("boom-saved") || "[]");
  if (Array.isArray(value))
    saved = value.filter((id) => services.some((s) => s.id === id));
} catch {
  /* Ignore malformed browser-local state. */
}
const route = () => location.pathname;
const refreshIcons = () => createIcons({ icons });
const toast = (message) => {
  $("#toast")?.remove();
  const el = document.createElement("div");
  el.id = "toast";
  el.setAttribute("role", "status");
  el.textContent = message;
  document.body.append(el);
  setTimeout(() => el.remove(), 4000);
};
const api = async (path, options = {}) => {
  const response = await fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Request failed");
  return data;
};
const nav = (path) => {
  if (
    !demoEnabled &&
    adminOrigin &&
    path.startsWith("/admin") &&
    new URL(adminOrigin).origin !== location.origin
  ) {
    location.assign(new URL(path, adminOrigin).href);
    return;
  }
  history.pushState({}, "", path);
  filter = "All services";
  query = "";
  render();
  window.scrollTo(0, 0);
};
const brand = `<a class="brand" href="/" data-nav="/" aria-label="BoomBatsa home"><span class="brand-symbol">b<span>↗</span></span>boom<span class="brand-light">batsa</span><span class="brand-dot">®</span></a>`;
const header = () =>
  `<header><div class="nav-wrap">${brand}<nav aria-label="Main navigation"><a href="/" data-nav="/" class="${route() === "/" ? "active" : ""}">Discover</a><a href="/services" data-nav="/services" class="${route() === "/services" ? "active" : ""}">Our universe ${icon("chevron-down")}</a><a href="/#about" data-scroll="about">Our story</a></nav><div class="nav-actions"><a href="/account" data-nav="/account" class="account-link">${icon("user-round")}<span>${user ? "My account" : "Sign in"}</span></a><a class="button small lime" href="/services" data-nav="/services">Explore services ${icon("arrow-up-right")}</a><button class="mobile-menu" aria-label="Open navigation">${icon("menu")}</button></div></div></header>`;
const footer = () =>
  `<footer><div class="footer-main"><div>${brand}<p>A little play. A little inspiration.<br>A whole world to explore.</p></div><div><span class="eyebrow">EXPLORE</span><a href="/services" data-nav="/services">Our services</a><a href="/games/pocketpuzzle/">PocketPuzzle</a><a href="/tools/anh-nhe/">Ảnh Nhẹ</a><a href="/account" data-nav="/account">Your account</a></div><div><span class="eyebrow">LET’S CONNECT</span><a href="https://www.youtube.com/" target="_blank" rel="noopener">YouTube ${icon("arrow-up-right")}</a><a href="https://www.facebook.com/" target="_blank" rel="noopener">Facebook ${icon("arrow-up-right")}</a></div><div class="footer-note"><span class="live-dot"></span> Always a little curious.<p>Made for the way you explore.</p></div></div><div class="footer-bottom"><span>© ${new Date().getFullYear()} BoomBatsa. All rights reserved.</span><div><a href="/terms-of-service" data-nav="/terms-of-service">Terms of Service</a><a href="/privacy-policy" data-nav="/privacy-policy">Privacy Policy</a><a href="/refund-cancellation-policy" data-nav="/refund-cancellation-policy">Refund / Cancellation Policy</a><a href="mailto:${contactEmail}" class="footer-contact">Contact Us: ${contactEmail}</a><a href="/admin" data-nav="/admin">Admin ${icon("arrow-up-right")}</a></div><span>English ${icon("globe")}</span></div></footer>`;
const card = (s) =>
  `<article class="service-card"><a href="/services/${s.id}" data-nav="/services/${s.id}" class="card-image" style="--card-color:${s.color}"><img src="${s.image}" alt="${s.name === "Orbit Runner" ? "Earth seen from space" : s.tag}" loading="lazy"><span class="platform">${icon(s.icon)} ${s.platform}</span><span class="image-arrow">${icon("arrow-up-right")}</span>${s.id === "orbit" ? '<span class="art-type">ORBIT<br><em>RUNNER</em><small>GO BEYOND.</small></span>' : ""}${s.id === "studio" ? '<span class="art-type studio-type">STAY<br><em>CURIOUS.</em></span>' : ""}${s.id === "daily" ? '<span class="art-type daily-type">less scroll.<br><em>more spark.</em></span>' : ""}</a><div class="card-info"><div><span class="card-category">${s.tag}</span><h3><a href="/services/${s.id}" data-nav="/services/${s.id}">${esc(s.name)}</a></h3></div><button class="save-button ${saved.includes(s.id) ? "saved" : ""}" data-save="${s.id}" aria-label="${saved.includes(s.id) ? "Unsave" : "Save"} ${esc(s.name)}">${icon("bookmark")}</button></div><p>${esc(s.description)}</p></article>`;
// A bundled utility, not a remote listing: use a real link so the browser
// loads the tool's own index.html instead of rendering the SPA fallback.
const imageTool = () => {
  const search = query.trim().toLocaleLowerCase("vi");
  if (!["All services", "Apps"].includes(filter) ||
      !"ảnh nhẹ anh nhe nén ảnh nen anh image compressor compress photos resize jpeg jpg webp png 200 kb 500 kb apps".includes(search)) return "";
  return `<a href="/tools/anh-nhe/" class="image-tool" style="display:flex;align-items:center;flex-wrap:wrap;gap:16px;margin-bottom:28px;padding:20px 24px;border-radius:16px;background:#20372b;border:1px solid #385543">
    <span style="display:grid;place-items:center;width:48px;height:48px;background:var(--lime);border-radius:15px;color:#113e31">${icon("layers")}</span>
    <span style="flex:1 1 180px;display:grid;gap:4px"><strong style="font-size:19px;letter-spacing:-0.5px"><span lang="vi">Ảnh Nhẹ</span> · Image compressor</strong>
    <span style="font-size:14px;line-height:1.5;color:#d1e0d0">Shrink up to 20 images to a file size you choose. No uploads.</span></span>
    <span class="button lime small">Try it free ${icon("arrow-up-right")}</span></a>`;
};
const catalog = (all = false) => {
  const tool = imageTool();
  const list = services.filter(
    (s) =>
      (filter === "All services" || s.category === filter) &&
      `${esc(s.name)} ${esc(s.description)} ${s.category}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return `<section class="catalog section-wrap" id="explore"><div class="section-top"><div><span class="eyebrow"><span class="tiny-cross">✳</span> YOUR NEXT DISCOVERY</span><h2>${all ? "Find your kind of thing." : "One universe. <span>Many possibilities.</span>"}</h2></div><p>Games to get lost in. Stories to get inspired by.<br>Find a little something that feels like you.</p></div><div class="filter-row"><div class="tabs" role="group" aria-label="Filter services">${["All services", "Games", "YouTube", "TikTok", "Facebook", "Apps"].map((c) => `<button data-filter="${c}" class="${filter === c ? "selected" : ""}">${c === "Games" ? icon("gamepad-2") : c === "YouTube" ? icon("youtube") : c === "TikTok" ? icon("music-2") : c === "Facebook" ? icon("facebook") : c === "Apps" ? icon("layers") : icon("grid-2x2")}${c}</button>`).join("")}</div><label class="search">${icon("search")}<input type="search" placeholder="Find something good..." aria-label="Search services" value="${esc(query)}"></label></div>${tool}<div class="cards">${
    list.length
      ? list
          .slice(0, all || filter !== "All services" || query ? 10 : 3)
          .map(card)
          .join("")
      : tool ? "" : '<div class="empty-state">No services found. Try another search or category.</div>'
  }</div>${!all && filter === "All services" && !query ? `<div class="view-all"><a class="button outline" href="/services" data-nav="/services">Explore all services ${icon("arrow-right")}</a><span>A whole lot to discover. All in one place.</span></div>` : ""}</section>`;
};
const home = () =>
  `${header()}<main><section class="hero section-wrap"><div class="hero-copy"><div class="pill"><span class="live-dot"></span> A WORLD OF POSSIBILITIES</div><h1>Play. Create.<br><span>Connect.</span><span class="hero-star">✳</span></h1><p>Your next favorite game. Your daily spark of inspiration.<br class="desktop"> Your kind of community. It all starts here.</p><div class="hero-buttons"><a class="button lime" href="#explore" data-scroll="explore">Find your next thing ${icon("arrow-up-right")}</a><button class="text-button" data-scroll="about"><span class="play-circle">${icon("play")}</span> Meet BoomBatsa</button></div><div class="hero-proof"><div class="avatar-stack"><img src="https://i.pravatar.cc/80?img=47" alt=""/><img src="https://i.pravatar.cc/80?img=12" alt=""/><img src="https://i.pravatar.cc/80?img=49" alt=""/><span>↗</span></div><div><strong>Built for curious people.</strong><span>Good things happen when you explore.</span></div></div></div><div class="hero-art" aria-label="A creative universe of games, video, and community"><div class="orbit-ring ring-one"></div><div class="orbit-ring ring-two"></div><div class="art-grid"></div><div class="floating-card play-card"><span class="card-mini-label">A LITTLE ESCAPE</span><div class="planet"><div></div></div><span class="game-title">LET’S<br>PLAY<span>↗</span></span><span class="game-foot">PRESS PAUSE ON THE ORDINARY.</span></div><div class="floating-card video-card"><div class="video-text"><span>FRESH PERSPECTIVES</span><strong>Stay<br>curious.</strong></div><div class="video-play">${icon("play")}</div><span class="video-footer">BoomBatsa Studio ${icon("arrow-up-right")}</span></div><div class="social-bubble youtube-bubble">${icon("youtube")}</div><div class="social-bubble tiktok-bubble">${icon("music-2")}</div><div class="spark spark-one">✳</div><div class="spark spark-two">✦</div><div class="floating-note"><span class="note-icon">${icon("users")}</span><div>Your people. Your place.<small>LET’S MAKE SOMETHING GOOD.</small></div><span>↗</span></div><span class="art-caption">A LITTLE BIT OF EVERYTHING. A WHOLE LOT OF YOU.</span></div></section><section class="platform-strip"><div class="section-wrap"><span>YOUR WORLD, CONNECTED</span><div>${icon("play")} Google Play</div><div>${icon("youtube")} YouTube</div><div>${icon("music-2")} TikTok</div><div>${icon("facebook")} facebook</div><div>${icon("layers")} And more ${icon("arrow-up-right")}</div></div></section>${catalog()}<section class="about section-wrap" id="about"><div class="about-mark">b<span>↗</span><div>✳</div></div><div class="about-copy"><span class="eyebrow">THE IDEA BEHIND BOOMBATSA</span><h2>Different passions.<br><span>One place to belong.</span></h2><p>We’re building a home for the things that make life a little more interesting. A great game, a new idea, a conversation that goes somewhere.</p><p>From our first app to our next big adventure, there’s one thing that connects it all: you.</p><a class="text-link" href="/services" data-nav="/services">Come explore with us ${icon("arrow-up-right")}</a></div></section><section class="join-banner section-wrap"><div><span class="eyebrow">MAKE YOURSELF AT HOME</span><h2>Your favorites.<br>Your own little universe.</h2><p>Save what you love and pick up where you left off.</p><a href="/account" data-nav="/account" class="button dark">Create your free account ${icon("arrow-up-right")}</a></div><div class="join-art"><span>YOU</span><div class="join-orbit"></div><b>✳</b><i>♡</i><em>↗</em></div></section></main>${footer()}`;

const account = () =>
  `${header()}<main class="account-page section-wrap"><span class="eyebrow">YOUR PERSONAL SPACE</span><h1>Your little universe.</h1><p class="lead">All your favorites, a little closer.</p>${user ? `<div class="account-summary panel"><div class="profile-icon">${icon("user-round")}</div><div><h3>${esc(user.user_metadata?.full_name || user.email)}</h3><p>${esc(user.email)}</p></div><button class="button outline" id="signout">Sign out ${icon("log-out")}</button></div>` : `<div class="account-login panel"><div>${icon("fingerprint")}<h2>Make yourself at home.</h2><p>Sign in with Google to keep your saved services across devices.</p></div><button class="button lime" id="google-login">${icon("user-round")} Continue with Google ${icon("arrow-up-right")}</button>${!configured ? '<small class="setup-note">Google sign-in is awaiting configuration. You can save favorites on this device while you explore.</small>' : ""}</div>`}<div class="section-top"><h2>Saved for later <span class="count">${saved.length}</span></h2><span class="muted">${user ? "Synced to your account" : "Saved on this device"}</span></div><div class="cards">${
    saved.length
      ? services
          .filter((s) => saved.includes(s.id))
          .map(card)
          .join("")
      : `<div class="empty-state">${icon("bookmark")}<h3>Your next favorite is out there.</h3><p>Tap the bookmark on any service to save it here.</p><a class="button outline" href="/services" data-nav="/services">Find your next thing ${icon("arrow-right")}</a></div>`
  }</div></main>${footer()}`;
const detail = (id) => {
  const s = services.find((s) => s.id === id);
  return s
    ? `${header()}<main class="detail section-wrap"><a class="back-link" href="/services" data-nav="/services">${icon("arrow-left")} Back to our universe</a><div class="detail-grid"><div class="detail-image"><img src="${s.image}" alt="${s.tag}"><span>${icon(s.icon)} ${s.platform}</span></div><div><span class="eyebrow">${s.category.toUpperCase()}</span><h1>${esc(s.name)}</h1><p class="lead">${esc(s.description)}</p><p>Discover a new part of the BoomBatsa universe. Save this service to your collection and come back whenever inspiration strikes.</p><div class="detail-actions">${demoEnabled || s.url !== initialServices.find((item) => item.id === s.id)?.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener" class="button lime" data-outbound="${s.id}">${s.label} ${icon("arrow-up-right")}</a>` : `<span class="button outline" aria-disabled="true">Official link coming soon</span>`}<button class="button outline" data-save="${s.id}">${icon("bookmark")} ${saved.includes(s.id) ? "Saved" : "Save for later"}</button></div><small class="setup-note">Official links are managed by BoomBatsa. Listings without an official destination are marked as coming soon.</small></div></div></main>${footer()}`
    : `${header()}<main class="section-wrap account-page"><h1>That’s unexplored territory.</h1><a href="/services" data-nav="/services" class="button lime">Back to services</a></main>${footer()}`;
};
const chart = (series = sample.series) => {
  const max = Math.max(...series, 1);
  const points = series
    .map(
      (n, i) =>
        `${(i * 770) / Math.max(series.length - 1, 1)},${180 - (n / max) * 155}`,
    )
    .join(" ");
  return `<svg class="line-chart" viewBox="-30 -10 830 240" role="img" aria-label="Service activity over the selected period"><defs><linearGradient id="fill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#c8f36b" stop-opacity=".2"/><stop offset="1" stop-color="#c8f36b" stop-opacity="0"/></linearGradient></defs>${[25, 75, 125, 175].map((y) => `<line x1="0" y1="${y}" x2="770" y2="${y}" stroke="#30332e" stroke-dasharray="4 5"/>`).join("")}<polygon points="0,190 ${points} 770,190" fill="url(#fill)"/><polyline points="${points}" fill="none" stroke="#c8f36b" stroke-width="3" stroke-linejoin="round"/>${Array.from(
    { length: 7 },
    (_, i) => String(Math.max(1, Math.round((i * Number(period)) / 6))),
  )
    .map(
      (n, i) =>
        `<text x="${i * 128}" y="220" fill="#8b9186" font-size="12">${n}</text>`,
    )
    .join("")}</svg>`;
};
const adminLogin = () =>
  `${header()}<main class="admin-login section-wrap"><div class="panel"><span class="secure-icon">${icon("shield-check")}</span><span class="eyebrow">BOOMBATSA ADMINISTRATION</span><h1>A secure space<br>for the bigger picture.</h1><p>Manage your services, understand your audience, and keep your business moving.</p><form id="admin-auth"><label>Admin email<input required type="email" name="email" autocomplete="username" placeholder="you@boombatsa.win"></label><label>Password<input required type="password" name="password" autocomplete="current-password" placeholder="Your password" minlength="8"></label><button class="button lime" type="submit">Sign in securely ${icon("arrow-right")}</button></form><form id="mfa-form" hidden><label>Authenticator code<input name="code" required inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" placeholder="000000"></label><button class="button lime">Verify & continue ${icon("shield-check")}</button></form><p class="auth-error" role="alert" id="auth-error"></p><div class="security-layers"><span>${icon("shield")} Cloudflare Access</span><span>${icon("fingerprint")} MFA verification</span><span>${icon("lock-keyhole")} Role-based access</span></div>${!configured ? '<p class="setup-note">Authentication is not configured yet. Production access stays locked.</p>' : ""}<button class="text-link" id="demo-admin">Explore the dashboard with sample data ${icon("arrow-up-right")}</button></div></main>${footer()}`;
let adminTab = "Overview",
  period = "30";
const channelGradient = (channels) => {
  if (!channels.length) return "#30332e";
  let angle = 0;
  return `conic-gradient(${channels
    .map((c) => {
      const start = angle;
      angle += c.value;
      return `${c.color} ${start}% ${angle}%`;
    })
    .join(",")})`;
};
const dashboard = () => {
  const d = preview ? sample : adminData;
  return `<div class="admin-shell"><aside>${brand}<span class="workspace-label">WORKSPACE</span><nav>${[
    ["Overview", "layout-dashboard"],
    ["Services", "layers"],
    ["Customers", "users"],
    ["Content", "panel-top"],
    ["Security", "shield-check"],
  ]
    .map(
      ([n, i]) =>
        `<button data-admin-tab="${n}" class="${adminTab === n ? "active" : ""}">${icon(i)} ${n}${n === "Services" ? "<small>5</small>" : ""}</button>`,
    )
    .join(
      "",
    )}</nav><div class="sidebar-bottom"><a href="/" data-nav="/">${icon("arrow-up-right")} View website</a><button id="exit-admin">${icon("log-out")} ${preview ? "Exit preview" : "Sign out"}</button><div class="admin-profile"><span>B</span><div>${preview ? "Demo workspace" : "Administrator"}<small>${preview ? "Sample data only" : "Verified admin"}</small></div>${icon("chevrons-up-down")}</div></div></aside><div class="admin-main"><div class="admin-top"><span>Workspace <span>/</span> ${adminTab}</span><div><span class="demo-badge">${preview ? "SAMPLE DATA" : "LIVE WORKSPACE"}</span>${icon("shield-check")}<span class="top-avatar">B</span></div></div><main class="dashboard"><div class="dashboard-heading"><div><span class="eyebrow">YOUR BUSINESS AT A GLANCE</span><h1>${adminTab === "Overview" ? "A little insight. A bigger picture." : adminTab}</h1><p>${preview ? "Explore the dashboard. All figures below are illustrative." : "Understand what connects your audience to your business."}</p></div><button id="export" class="button outline small">${icon("download")} Export report</button></div>${
    adminTab === "Overview"
      ? `<div class="dashboard-toolbar"><div><span class="live-dot"></span> ${preview ? "Demo analytics · no live integrations" : "First-party activity analytics"}</div><label>Period <select id="period"><option value="7" ${period === "7" ? "selected" : ""}>Last 7 days</option><option value="30" ${period === "30" ? "selected" : ""}>Last 30 days</option><option value="90" ${period === "90" ? "selected" : ""}>Last 90 days</option></select></label></div><div class="metric-grid">${[
          [
            preview ? "Total visitors" : "Signed-in visitors",
            d?.visitors || 0,
            "users",
            "12.8",
          ],
          [
            preview ? "Customers" : "New customer profiles",
            d?.customers || 0,
            "user-round-plus",
            "8.2",
          ],
          [
            "Service interactions",
            d?.interactions || 0,
            "mouse-pointer-2",
            "18.6",
          ],
          [
            "Revenue",
            `$${(d?.revenue || 0).toLocaleString()}`,
            "wallet",
            "6.4",
          ],
        ]
          .map(
            ([name, val, i, change]) =>
              `<div class="metric panel"><div>${name}${icon(i)}</div><strong>${typeof val === "number" ? val.toLocaleString() : val}</strong><small>${preview ? `<span>↗ ${change}%</span> vs. previous period` : name === "Revenue" ? "No revenue integration connected" : "Selected period"}</small></div>`,
          )
          .join(
            "",
          )}</div><div class="chart-grid"><section class="panel activity-chart"><div class="panel-heading"><div><h3>Audience overview</h3><p>Every visit is the start of something.</p></div><span class="legend-dot">${preview ? "Visitors" : "Interactions"}</span></div>${chart(d?.series || Array(12).fill(0))}</section><section class="panel channel-chart"><div class="panel-heading"><div><h3>Where they connect</h3><p>Interactions by platform</p></div>${icon("chart-pie")}</div><div class="channel-body"><div class="donut" style="background:${channelGradient(d?.channels || [])}"><div><strong>${(d?.interactions || 0).toLocaleString()}</strong><span>interactions</span></div></div><div class="channel-legend">${(d?.channels || []).map((c) => `<div><span style="--dot:${c.color}">${esc(c.name)}</span><b>${c.value}%</b></div>`).join("")}</div></div></section></div><section class="panel"><div class="panel-heading"><div><h3>Service performance</h3><p>The experiences your audience comes back for.</p></div><button class="text-link" data-admin-tab="Services">All services ${icon("arrow-right")}</button></div><div class="table-scroll"><table><thead><tr><th>Service</th><th>Platform</th><th>Interactions</th><th>Trend</th><th>Status</th></tr></thead><tbody>${services
          .slice(0, 4)
          .map(
            (s, i) =>
              `<tr><td><span class="table-service"><span style="background:${s.color}">${icon(s.icon)}</span>${esc(s.name)}</span></td><td>${s.platform}</td><td>${preview ? [3626, 2418, 1554, 1036][i].toLocaleString() : "—"}</td><td class="trend">${preview ? "↗ " + [16.2, 12.4, 24.1, 8.6][i] + "%" : "—"}</td><td><span class="status">${preview ? "Preview" : "Listed"}</span></td></tr>`,
          )
          .join("")}</tbody></table></div></section>`
      : adminTab === "Services"
        ? `<section class="panel"><div class="panel-heading"><h3>Service directory</h3><span class="muted">${preview ? "Preview listings" : "Public catalog"}</span></div>${services.map((s) => `<div class="service-admin-row"><span class="table-service">${icon(s.icon)}<strong>${esc(s.name)}</strong></span><span>${s.platform}</span><button class="text-link" data-edit-service="${s.id}">Edit listing ${icon("panel-top")}</button><a class="text-link" href="/services/${s.id}" data-nav="/services/${s.id}">View listing ${icon("arrow-up-right")}</a></div>`).join("")}<p class="setup-note padded">Edit titles, descriptions, and official platform URLs here. Preview edits stay in this session; live changes are stored in D1 with an audit entry.</p></section>`
        : adminTab === "Customers"
          ? `<section class="panel"><div class="panel-heading"><div><h3>Customer insights</h3><p>Aggregate activity with respect for customer privacy.</p></div>${icon("users")}</div><div class="insight-grid"><div><strong>${preview ? "1,842" : d?.customers || 0}</strong><span>${preview ? "Sample registered customers" : "New customer profiles"}</span></div><div><strong>${preview ? "68%" : "—"}</strong><span>Returning audience ${preview ? "(sample)" : ""}</span></div><div><strong>${preview ? "4m 32s" : "—"}</strong><span>Average session ${preview ? "(sample)" : ""}</span></div></div><p class="setup-note padded">Personal customer records are not displayed in this dashboard. Production reports aggregate first-party service activity.</p></section>`
          : adminTab === "Content"
            ? `<section class="panel content-editor"><h3>Homepage editor</h3><p>Update the headline and description, then publish a new version.</p><form id="content-form"><label>Headline<input name="title" value="${esc(localStorage.getItem("boom-draft-title") || "Play. Create. Connect.")}" maxlength="120" required></label><label>Description<textarea name="description" maxlength="500" required>${esc(localStorage.getItem("boom-draft-description") || "Your next favorite game. Your daily spark of inspiration. Your kind of community. It all starts here.")}</textarea></label><div class="editor-actions"><button type="button" class="button outline" id="save-draft">Save draft</button><button class="button lime" type="submit">${preview ? "Preview headline" : "Publish changes"} ${icon("arrow-up-right")}</button></div></form><p class="setup-note">${preview ? "Demo drafts stay in this browser. Preview changes affect only your local homepage." : "Drafts are saved privately in D1. Publishing and restoring versions records an audit entry."}</p></section>`
            : `<section class="panel security-panel"><h3>Security layers</h3><p>${preview ? "Deployment requirements — these are not connected in preview." : "Each admin API request verifies all layers independently."}</p>${[
                [
                  "Cloudflare Access",
                  "Identity gateway with signed JWT verification",
                ],
                [
                  "Supabase authentication",
                  "Verified issuer, audience, signature, and expiration",
                ],
                [
                  "Multi-factor authentication",
                  "TOTP verification with an aal2 session",
                ],
                [
                  "Server-side authorization",
                  "Active admin membership checked in D1",
                ],
                [
                  "Audit trail",
                  "Content publishing recorded with the administrator identity",
                ],
              ]
                .map(
                  ([n, d]) =>
                    `<div>${icon("shield-check")}<div><h4>${n}</h4><p>${d}</p></div><span class="${preview ? "muted" : "trend"}">${preview ? "Required" : "Enforced"}</span></div>`,
                )
                .join("")}</section>`
  }<p class="dashboard-foot">${icon("lock-keyhole")} ${preview ? "Preview mode has no access to customer data or admin APIs." : "Administrative access is verified server-side on every request."}</p></main></div></div>`;
};

function render() {
  const path = route();
  $("#app").innerHTML = policyPages[path]
    ? policyPage(path)
    : path.startsWith("/admin")
      ? preview || adminData
        ? dashboard()
        : adminLogin()
      : path === "/forgot-password"
        ? forgotPasswordPage()
        : path === "/account/reset-password"
          ? resetPasswordPage()
          : path === "/auth/callback" && (!authReady || callbackFailed || !user)
            ? callbackPage()
            : path === "/account" ||
                path === "/login" ||
                path === "/signup" ||
                path === "/auth/callback"
              ? account()
              : path === "/services"
                ? `${header()}<main class="directory-page"><div class="directory-heading section-wrap"><span class="eyebrow">THE BOOMBATSA UNIVERSE</span><h1>Follow your curiosity.</h1><p class="lead">A new favorite is just around the corner.</p></div>${catalog(true)}</main>${footer()}`
                : path.startsWith("/services/")
                  ? detail(path.split("/")[2])
                  : home();
  refreshIcons();
  bind();
  if (user && authNotice && ["/account", "/login"].includes(path)) {
    const notice = document.createElement("p");
    notice.className = "auth-message";
    notice.setAttribute("role", "status");
    notice.textContent = authNotice;
    $(".account-page .lead")?.after(notice);
  }
  if (path.startsWith("/admin") && adminData && adminTab === "Content")
    loadEditor();
  if (path === "/") loadHomepage();
}
function policyPage(path) {
  const policy = policyPages[path];
  return `${header()}<main class="section-wrap policy-page"><span class="eyebrow">BOOMBATSA</span><h1>${esc(policy.title)}</h1><p class="lead">${esc(policy.description)}</p><article class="panel policy-card">${policy.sections.map(([heading, body]) => `<section><h2>${esc(heading)}</h2><p>${esc(body)}</p></section>`).join("")}<div class="policy-contact"><h2>Contact Us</h2><a href="mailto:${contactEmail}">${contactEmail} ${icon("arrow-up-right")}</a></div></article><a class="text-link auth-back" href="/" data-nav="/">${icon("arrow-left")} Back to home</a></main>${footer()}`;
}
const authLayout = (title, description, body) =>
  `${header()}<main class="section-wrap account-page auth-page"><span class="eyebrow">YOUR BOOMBATSA ACCOUNT</span><h1>${title}</h1><p class="lead">${description}</p><section class="panel account-auth-panel">${body}</section></main>${footer()}`;
function forgotPasswordPage() {
  return authLayout(
    "Forgot your password?",
    "We’ll send you a secure link to choose a new one.",
    `<form id="forgot-password-form"><label>Email<input name="email" type="email" autocomplete="email" required value="${esc(pendingEmail)}"></label><button class="button lime">Send reset link ${icon("arrow-right")}</button><p class="auth-message" role="status">${esc(authNotice)}</p><p class="auth-error" role="alert"></p></form><a class="text-link auth-back" href="/login" data-nav="/login">${icon("arrow-left")} Back to sign in</a>`,
  );
}
function resetPasswordPage() {
  return authLayout(
    "Choose a new password.",
    "Use a unique password with at least 8 characters.",
    !authReady
      ? '<p role="status">Checking your reset link…</p>'
      : recoveryAllowed()
        ? `<form id="reset-password-form"><label>New password<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><label>Confirm new password<input name="confirmPassword" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label><button class="button lime">Update password ${icon("lock-keyhole")}</button><p class="auth-error" role="alert"></p></form>`
        : `<p class="auth-message" role="status">Open the latest reset link in the same browser where you requested it. The link may be missing, expired, or already used.</p><a class="button lime" href="/forgot-password" data-nav="/forgot-password">Request a new reset link ${icon("arrow-right")}</a>`,
  );
}
function callbackPage() {
  return authLayout(
    authReady ? "This link could not be verified." : "Completing your sign-in…",
    authReady
      ? "The link may have expired, already been used, or been opened in a different browser."
      : "Please keep this tab open.",
    authReady
      ? `<a class="button lime" href="/login" data-nav="/login">Back to sign in ${icon("arrow-right")}</a><a class="text-link auth-back" href="/forgot-password" data-nav="/forgot-password">Request a password reset</a>`
      : '<p role="status">Verifying your secure link…</p>',
  );
}
async function syncSignedInAccount() {
  const owner = user?.id;
  try {
    const cloud = await api("/api/account/saved");
    if (!owner || user?.id !== owner) return;
    saved = [...new Set([...saved, ...cloud.saved])];
    await api("/api/account/saved", {
      method: "PUT",
      body: JSON.stringify({ saved }),
    });
    if (user?.id === owner)
      localStorage.setItem("boom-saved", JSON.stringify(saved));
  } catch {
    authNotice =
      "You are signed in. Cloud favorites could not sync; your saved services remain on this device.";
  }
}
function bindRecoveryForms() {
  $("#forgot-password-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button");
    button.disabled = true;
    pendingEmail = form.elements.email.value;
    const result = await authFlow.execute({
      action: "forgot",
      email: pendingEmail,
    });
    button.disabled = false;
    if (result.success) {
      authNotice = result.data.notice;
      form.querySelector(".auth-message").textContent = authNotice;
      form.querySelector(".auth-error").textContent = "";
    } else form.querySelector(".auth-error").textContent = result.error.message;
  });
  $("#reset-password-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button");
    button.disabled = true;
    const result = await authFlow.execute({
      action: "update-password",
      password: form.elements.password.value,
      confirmPassword: form.elements.confirmPassword.value,
      recoveryVerified: recoveryAllowed(),
    });
    if (!result.success) {
      button.disabled = false;
      form.querySelector(".auth-error").textContent = result.error.message;
      return;
    }
    sessionStorage.removeItem("boom-recovery");
    const signedOut = await auth?.auth.signOut({ scope: "local" });
    if (signedOut?.error) {
      authNotice = "Password updated. Please sign out and sign in again.";
      nav("/account");
      return;
    }
    user = null;
    token = null;
    authNotice = result.data.notice;
    nav("/login");
  });
}
async function loadHomepage() {
  let content;
  try {
    content = await api("/api/content");
  } catch {}
  if (
    demoEnabled &&
    !content?.title &&
    localStorage.getItem("boom-preview-title")
  )
    content = {
      title: localStorage.getItem("boom-preview-title"),
      description: localStorage.getItem("boom-preview-description"),
    };
  if (content?.title && route() === "/") {
    $(".hero-copy h1").textContent = content.title;
    $(".hero-copy>p").textContent = content.description;
  }
}
async function loadEditor() {
  try {
    const [draft, current, history] = await Promise.all([
      api("/api/admin/draft"),
      api("/api/content"),
      api("/api/admin/versions"),
    ]);
    if (!route().startsWith("/admin") || adminTab !== "Content" || !adminData)
      return;
    const form = $("#content-form");
    if (!form) return;
    const value = draft.draft || current;
    form.elements.title.value = value?.title || "Play. Create. Connect.";
    form.elements.description.value =
      value?.description ||
      "Your next favorite game. Your daily spark of inspiration. Your kind of community. It all starts here.";
    $("#version-history")?.remove();
    const panel = document.createElement("section");
    panel.id = "version-history";
    panel.className = "panel content-editor";
    panel.innerHTML = `<h3>Published history</h3><p>Restore a previous version without losing history.</p>${history.versions.length ? history.versions.map((v) => `<div class="service-admin-row"><div><strong>${esc(v.title)}</strong><p class="setup-note">${esc(v.created_at)} UTC</p></div>${v.published ? '<span class="status">Published</span>' : `<button class="button outline small" data-restore="${esc(v.id)}">Restore version</button>`}</div>`).join("") : "<p>No versions published yet.</p>"}`;
    $(".content-editor").after(panel);
    panel.querySelectorAll("[data-restore]").forEach(
      (button) =>
        (button.onclick = async () => {
          button.disabled = true;
          try {
            await api("/api/admin/restore", {
              method: "POST",
              body: JSON.stringify({ versionId: button.dataset.restore }),
            });
            await loadEditor();
            toast("Version restored and recorded in the audit trail.");
          } catch (error) {
            button.disabled = false;
            toast(error.message);
          }
        }),
    );
  } catch (error) {
    toast(error.message);
  }
}
function bindEmailLogin() {
  const panel = $(".account-login");
  if (!panel || $("#email-login")) return;
  const form = document.createElement("form");
  form.id = "email-login";
  form.className = "email-login";
  form.innerHTML = `<h3>Or continue with email</h3><label>Email<input name="email" type="email" autocomplete="email" required value="${esc(pendingEmail)}"></label><label>Password<input name="password" type="password" autocomplete="${route() === "/signup" ? "new-password" : "current-password"}" minlength="8" maxlength="128" required></label><div class="editor-actions"><button class="button lime" type="submit" name="action" value="signin">Sign in</button><button class="button outline" type="submit" name="action" value="signup">Create account</button></div><div class="auth-options"><a href="/forgot-password" data-nav="/forgot-password">Forgot password?</a><button type="button" id="resend-confirmation">Resend confirmation</button></div><p class="auth-message" role="status">${esc(authNotice)}</p><p class="auth-error" role="alert"></p>`;
  async function submit(action) {
    pendingEmail = form.elements.email.value;
    const buttons = [...form.querySelectorAll("button")];
    buttons.forEach((button) => (button.disabled = true));
    form.querySelector(".auth-error").textContent = "";
    const result = await authFlow.execute({
      action,
      email: pendingEmail,
      password: form.elements.password.value,
    });
    buttons.forEach((button) => (button.disabled = false));
    if (!result.success) {
      form.querySelector(".auth-error").textContent = result.error.message;
      return;
    }
    authNotice = result.data.notice || "";
    if (!result.data.session) {
      form.querySelector(".auth-message").textContent = authNotice;
      return;
    }
    token = result.data.session.access_token;
    user = result.data.session.user;
    await syncSignedInAccount();
    nav("/account");
  }
  form.onsubmit = (event) => {
    event.preventDefault();
    submit(event.submitter?.value === "signup" ? "signup" : "signin");
  };
  form.querySelector("#resend-confirmation").onclick = () => submit("resend");
  form.querySelector("[data-nav]").onclick = (event) => {
    event.preventDefault();
    pendingEmail = form.elements.email.value;
    authNotice = "";
    nav("/forgot-password");
  };
  panel.append(form);
}
async function saveService(id) {
  if (saved.includes(id)) saved = saved.filter((x) => x !== id);
  else saved.push(id);
  localStorage.setItem("boom-saved", JSON.stringify(saved));
  if (user) {
    try {
      await api("/api/account/saved", {
        method: "PUT",
        body: JSON.stringify({ saved }),
      });
    } catch (e) {
      toast(`Saved on this device. Cloud sync: ${e.message}`);
    }
  }
  render();
}
async function loadAdmin() {
  try {
    adminData = await api(`/api/admin/analytics?days=${period}`);
    preview = false;
    render();
  } catch (e) {
    if (adminData) {
      adminData = null;
      render();
    }
    $("#auth-error") && ($("#auth-error").textContent = e.message);
  }
}
function editService(id) {
  const service = services.find((s) => s.id === id);
  const dialog = document.createElement("dialog");
  dialog.innerHTML = `<button class="dialog-close" aria-label="Close">?</button><span class="eyebrow">SERVICE EDITOR ${preview ? "? PREVIEW" : ""}</span><h2>Edit your listing.</h2><form><label>Name<input name="name" required maxlength="100" value="${esc(service.name)}"></label><label>Description<textarea name="description" required maxlength="500">${esc(service.description)}</textarea></label><label>Official platform URL<input name="url" type="url" pattern="https://.*" required value="${esc(service.url)}"></label><button class="button lime">${preview ? "Apply to preview" : "Save changes"}</button><p class="auth-error" role="alert"></p></form>`;
  dialog.querySelector(".dialog-close").onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.querySelector("form").onsubmit = async (e) => {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.target));
    try {
      let result = { ...service, ...values };
      if (!preview)
        result = (
          await api(`/api/admin/services/${id}`, {
            method: "PUT",
            body: JSON.stringify(values),
          })
        ).service;
      services = services.map((s) => (s.id === id ? result : s));
      dialog.close();
      render();
      toast(
        preview
          ? "Listing updated in this preview session."
          : "Service updated.",
      );
    } catch (err) {
      dialog.querySelector(".auth-error").textContent = err.message;
    }
  };
  document.body.append(dialog);
  dialog.showModal();
}
function bind() {
  if (!demoEnabled) $("#demo-admin")?.remove();
  bindRecoveryForms();
  if (
    !user &&
    ["/account", "/login", "/signup", "/auth/callback"].includes(route())
  )
    bindEmailLogin();
  document
    .querySelectorAll("[data-edit-service]")
    .forEach((b) => (b.onclick = () => editService(b.dataset.editService)));
  document.querySelectorAll("[data-nav]").forEach(
    (a) =>
      (a.onclick = (e) => {
        if (e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        nav(a.dataset.nav);
      }),
  );
  document.querySelectorAll("[data-scroll]").forEach(
    (a) =>
      (a.onclick = (e) => {
        e.preventDefault();
        if (route() !== "/") nav("/");
        $("#" + a.dataset.scroll)?.scrollIntoView({ behavior: "smooth" });
      }),
  );
  $(".mobile-menu")?.addEventListener("click", () =>
    $("header nav").classList.toggle("open"),
  );
  document.querySelectorAll("[data-filter]").forEach(
    (b) =>
      (b.onclick = () => {
        const y = scrollY;
        filter = b.dataset.filter;
        render();
        scrollTo(0, y);
      }),
  );
  $(".search input")?.addEventListener("input", (e) => {
    const start = e.target.selectionStart,
      y = scrollY;
    query = e.target.value;
    render();
    const input = $(".search input");
    input.focus();
    try {
      input.setSelectionRange(start, start);
    } catch {}
    scrollTo(0, y);
  });
  document
    .querySelectorAll("[data-save]")
    .forEach((b) => (b.onclick = () => saveService(b.dataset.save)));
  document.querySelectorAll("[data-outbound]").forEach(
    (b) =>
      (b.onclick = () => {
        api("/api/events", {
          method: "POST",
          body: JSON.stringify({ service_id: b.dataset.outbound }),
        }).catch(() => {});
      }),
  );
  $("#google-login")?.addEventListener("click", async () => {
    if (!auth)
      return toast("Add your Supabase settings to enable Google sign-in.");
    const { error } = await auth.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback` },
    });
    if (error) toast(error.message);
  });
  $("#signout")?.addEventListener("click", async () => {
    const outcome = await auth?.auth.signOut({ scope: "local" });
    if (outcome?.error) {
      toast("Could not sign out. Please try again.");
      return;
    }
    authNotice = "You are signed out.";
    user = null;
    token = null;
    adminData = null;
    saved = [];
    localStorage.removeItem("boom-saved");
    render();
  });
  $("#demo-admin")?.addEventListener("click", () => {
    if (!demoEnabled) return;
    preview = true;
    adminTab = "Overview";
    render();
  });
  $("#exit-admin")?.addEventListener("click", async () => {
    if (!preview) {
      await auth?.auth.signOut();
      user = null;
      token = null;
    }
    preview = false;
    adminData = null;
    render();
  });
  document.querySelectorAll("[data-admin-tab]").forEach(
    (b) =>
      (b.onclick = () => {
        adminTab = b.dataset.adminTab;
        render();
      }),
  );
  $("#period")?.addEventListener("change", async (e) => {
    period = e.target.value;
    if (preview) {
      const mult = period === "7" ? 0.28 : period === "90" ? 2.7 : 1;
      sample.visitors = Math.round(24862 * mult);
      sample.customers = Math.round(1842 * mult);
      sample.interactions = Math.round(8634 * mult);
      sample.revenue = Math.round(4280 * mult);
      sample.series = sample.series.map((_, i) =>
        Math.round((28 + i * 5 + (i % 2 ? 10 : 0)) * mult),
      );
      render();
    } else await loadAdmin();
  });
  $("#export")?.addEventListener("click", () => {
    const d = preview ? sample : adminData;
    const csv = `Mode,Period (days),Visitors,Customers,Interactions,Revenue\n${preview ? "SAMPLE" : "Live"},${period},${d?.visitors || 0},${d?.customers || 0},${d?.interactions || 0},${d?.revenue || 0}\n`;
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `boombatsa-${preview ? "sample-" : ""}report.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Report exported.");
  });
  $("#admin-auth")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!auth) {
      $("#auth-error").textContent =
        "Configure Supabase and Cloudflare Access before signing in.";
      return;
    }
    const f = new FormData(e.target);
    const { error } = await auth.auth.signInWithPassword({
      email: f.get("email"),
      password: f.get("password"),
    });
    if (error) {
      $("#auth-error").textContent = error.message;
      return;
    }
    const { data } = await auth.auth.mfa.listFactors();
    if (!data?.totp?.some((f) => f.status === "verified")) {
      $("#auth-error").textContent =
        "This account needs a verified TOTP factor. Enroll it through your secure Supabase administration process.";
      return;
    }
    $("#admin-auth").hidden = true;
    $("#mfa-form").hidden = false;
  });
  $("#mfa-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { data } = await auth.auth.mfa.listFactors();
    const factor = data.totp.find((f) => f.status === "verified");
    const { error } = await auth.auth.mfa.challengeAndVerify({
      factorId: factor.id,
      code: new FormData(e.target).get("code"),
    });
    if (error) {
      $("#auth-error").textContent = error.message;
      return;
    }
    const { data: session } = await auth.auth.getSession();
    token = session.session?.access_token;
    await loadAdmin();
  });
  $("#save-draft")?.addEventListener("click", async () => {
    const f = new FormData($("#content-form"));
    if (preview) {
      localStorage.setItem("boom-draft-title", f.get("title"));
      localStorage.setItem("boom-draft-description", f.get("description"));
      toast("Preview draft saved on this device.");
      return;
    }
    try {
      await api("/api/admin/draft", {
        method: "PUT",
        body: JSON.stringify(Object.fromEntries(f)),
      });
      toast("Draft saved securely.");
      await loadEditor();
    } catch (error) {
      toast(error.message);
    }
  });
  $("#content-form")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    if (preview) {
      localStorage.setItem("boom-preview-title", f.get("title"));
      localStorage.setItem("boom-preview-description", f.get("description"));
      toast("Local homepage preview updated.");
    } else {
      try {
        await api("/api/admin/content", {
          method: "POST",
          body: JSON.stringify(Object.fromEntries(f)),
        });
        toast("New homepage version published.");
        await loadEditor();
      } catch (err) {
        toast(err.message);
      }
    }
  });
}
window.addEventListener("popstate", render);
render();
api("/api/services")
  .then((data) => {
    if (Array.isArray(data.services) && data.services.length) {
      services = data.services;
      render();
    }
  })
  .catch(() => {});
api("/api/config")
  .then((config) => {
    adminOrigin = config.adminOrigin;
    if (config.appKind === "admin" && route() === "/") nav("/admin");
  })
  .catch(() => {});
if (location.hostname === "admin.boombatsa.win" && route() === "/")
  nav("/admin");
if (auth) {
  auth.auth.onAuthStateChange((event, session) => {
    token = session?.access_token || null;
    user = session?.user || null;
    if (event === "PASSWORD_RECOVERY" && session?.user) {
      sessionStorage.setItem(
        "boom-recovery",
        JSON.stringify({
          userId: session.user.id,
          expiresAt: Date.now() + 15 * 60 * 1000,
        }),
      );
      queueMicrotask(() => nav("/account/reset-password"));
    }
    if (event === "SIGNED_OUT") {
      sessionStorage.removeItem("boom-recovery");
      adminData = null;
      preview = false;
      saved = [];
      localStorage.removeItem("boom-saved");
      queueMicrotask(render);
    }
  });
  auth.auth.getSession().then(async ({ data }) => {
    authReady = true;
    user = data.session?.user || null;
    token = data.session?.access_token || null;
    if (user && !recoveryAllowed()) await syncSignedInAccount();
    if (
      route() === "/auth/callback" &&
      user &&
      !callbackFailed &&
      !recoveryAllowed()
    ) {
      authNotice = "You are signed in.";
      history.replaceState({}, "", "/account");
    }
    render();
    if (user && route().startsWith("/admin")) await loadAdmin();
  });
}
