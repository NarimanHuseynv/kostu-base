// Yalnızca tarayıcı bildirimi; önbellek veya ağ isteği yakalama yok
self.addEventListener("push", (event) => {
  const d = event.data ? event.data.json() : {};
  event.waitUntil(self.registration.showNotification(d.title || "KOSTÜ Base", { body: d.body || "", icon: "/images/kostu-logo.png", lang: "tr", data: d.link }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  // Yalnızca portal içi adres açılır. Açık sekmedeki yarım kalmış iş bozulmasın diye başka sayfa yeni sekmede açılır.
  const url = new URL(event.notification.data || "/me", self.location.origin);
  if (url.origin !== self.location.origin) return;
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((list) => {
      const same = list.find((c) => c.url === url.href);
      return same ? same.focus() : self.clients.openWindow(url.href);
    }),
  );
});
