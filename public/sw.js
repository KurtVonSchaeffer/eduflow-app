// Shows EduFlow notifications and opens the page they are about. No caching: pages always come from the site.
self.addEventListener("push", (event) => {
  if (!event.data) return;
  const { body, url } = event.data.json();
  event.waitUntil(self.registration.showNotification("EduFlow", { body, icon: "/icon-192.png", data: { url } }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data.url));
});
