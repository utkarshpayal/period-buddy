// The Nura PWA service worker.
//
// Caches only the app shell and static build files so the app installs and
// opens offline. It never caches API responses or anything cross-origin:
// health data stays on the server and in the app's own storage. Bump
// CACHE_VERSION to drop old caches after a change to this file or
// to public/icons/.
const CACHE_VERSION = "v3";
const SHELL_CACHE = `nura-shell-${CACHE_VERSION}`;
const STATIC_CACHE = `nura-static-${CACHE_VERSION}`;

const SHELL_URLS = ["/", "/manifest.json", "/icons/icon-192.png", "/icons/icon-512.png"];

// Metro's exported bundles and assets are content-hashed, so cache-first is safe.
const STATIC_PREFIXES = ["/_expo/static/", "/assets/", "/icons/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("nura-") && key !== SHELL_CACHE && key !== STATIC_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Page loads: network first so a new release shows at once; offline falls
  // back to the cached shell (single-page output, every route is index.html).
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put("/", copy));
          }
          return response;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }

  if (STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
});

// ---- Web push (lib/webPush.web.ts) ----
// FCM delivers each push here as JSON: { notification: { title, body, image },
// data: { route, type, ... } }. Show it, and tell open tabs so their unread
// badges refresh. A tap focuses an open tab and hands it the data, so the app
// routes it exactly like a phone tap (resolveNotificationTarget); with no tab
// open, it opens the app with ?nuraPush=<data> (lib/webPushData.ts).
self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch (e) {
    payload = {};
  }
  const notification = payload.notification || {};
  const data = payload.data || {};
  const title = notification.title || data.title || "The Nura";
  const options = {
    body: notification.body || data.body || "",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data,
    tag: data.notificationId || undefined,
  };
  if (notification.image || data.image) options.image = notification.image || data.image;

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, options),
      self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .then((tabs) => tabs.forEach((tab) => tab.postMessage({ type: "nura-push-received" }))),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((tabs) => {
      const tab = tabs.find((t) => new URL(t.url).origin === self.location.origin);
      if (tab) {
        tab.postMessage({ type: "nura-push-tap", data });
        return tab.focus();
      }
      return self.clients.openWindow("/?nuraPush=" + encodeURIComponent(JSON.stringify(data)));
    }),
  );
});
