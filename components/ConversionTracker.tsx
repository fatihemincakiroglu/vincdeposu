"use client";

import { useEffect } from "react";

type Gtag = (...args: unknown[]) => void;

// Sitedeki tüm telefon, WhatsApp ve e-posta linklerine yapılan tıklamaları
// tek yerden yakalayıp Google etiketine (GA4) olay olarak gönderir.
// Yeni sayfa eklendiğinde ayrıca bir şey yapmak gerekmez.
function getEventName(href: string): string | null {
  const h = href.toLowerCase();
  if (h.startsWith("tel:")) return "telefon_tiklama";
  if (h.includes("wa.me/") || h.includes("whatsapp.com/")) return "whatsapp_tiklama";
  if (h.startsWith("mailto:")) return "eposta_tiklama";
  return null;
}

export default function ConversionTracker() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element | null;
      const link = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!link) return;

      const href = link.getAttribute("href") || "";
      const eventName = getEventName(href);
      if (!eventName) return;

      const gtag = (window as unknown as { gtag?: Gtag }).gtag;
      if (typeof gtag !== "function") return;

      gtag("event", eventName, {
        link_url: href.split("?")[0],
        link_text: (link.textContent || link.getAttribute("aria-label") || "").trim().slice(0, 100),
        page_path: window.location.pathname,
        transport_type: "beacon",
      });
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
