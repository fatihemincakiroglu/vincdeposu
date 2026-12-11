import nodemailer from "nodemailer";

// İletişim formu: gelen talebi Google Workspace (Gmail SMTP) üzerinden e-posta olarak gönderir.
// Gerekli ortam değişkenleri (Vercel → Settings → Environment Variables):
//   SMTP_USER  = gönderen Google Workspace hesabı (ör. yunus@vinc.net)
//   SMTP_PASS  = o hesabın 16 haneli uygulama şifresi (App Password)
//   CONTACT_TO = formların gideceği adres (boş bırakılırsa yunus@vinc.net)

export const runtime = "nodejs";

const MAX = { ad: 80, soyad: 80, email: 120, telefon: 30, konu: 120, mesaj: 5000 };

function clean(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\r/g, "").trim().slice(0, max) : "";
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ success: false, message: "Geçersiz istek" }, { status: 400 });
  }

  // Bot tuzağı: gerçek kullanıcılar bu gizli alanı boş bırakır.
  if (clean(body.website, 200)) {
    return Response.json({ success: true });
  }

  const data = {
    ad: clean(body.ad, MAX.ad),
    soyad: clean(body.soyad, MAX.soyad),
    email: clean(body.email, MAX.email),
    telefon: clean(body.telefon, MAX.telefon),
    konu: clean(body.konu, MAX.konu).replace(/\n/g, " "),
    mesaj: clean(body.mesaj, MAX.mesaj),
  };

  if (!data.ad || (!data.telefon && !data.email) || !data.mesaj) {
    return Response.json(
      { success: false, message: "Ad, mesaj ve telefon veya e-posta gerekli" },
      { status: 400 }
    );
  }
  const emailValid = !data.email || /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(data.email);
  if (!emailValid) {
    return Response.json({ success: false, message: "Geçersiz e-posta" }, { status: 400 });
  }

  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const to = process.env.CONTACT_TO || "yunus@vinc.net";
  if (!user || !pass) {
    console.error("İletişim formu: SMTP_USER / SMTP_PASS tanımlı değil");
    return Response.json({ success: false, message: "Sunucu yapılandırılmamış" }, { status: 500 });
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: { user, pass },
  });

  const adSoyad = `${data.ad} ${data.soyad}`.trim();
  const satirlar: [string, string][] = [
    ["Ad Soyad", adSoyad],
    ["Telefon", data.telefon || "-"],
    ["E-posta", data.email || "-"],
    ["Konu", data.konu || "-"],
    ["Mesaj", data.mesaj],
  ];

  const text = satirlar.map(([k, v]) => `${k}: ${v}`).join("\n\n");
  const html = `<h2 style="font-family:Arial,sans-serif">vincdeposu.com.tr iletişim formu</h2>
<table cellpadding="8" style="font-family:Arial,sans-serif;font-size:14px;border-collapse:collapse">
${satirlar
  .map(
    ([k, v]) =>
      `<tr><td style="border:1px solid #ddd;font-weight:bold;vertical-align:top">${k}</td><td style="border:1px solid #ddd;white-space:pre-wrap">${escapeHtml(v)}</td></tr>`
  )
  .join("\n")}
</table>`;

  try {
    await transporter.sendMail({
      from: `"Vinç Deposu Web Formu" <${user}>`,
      to,
      replyTo: data.email ? `"${adSoyad.replace(/"/g, "")}" <${data.email}>` : undefined,
      subject: `Web formu: ${data.konu || "Yeni talep"} – ${adSoyad}`,
      text,
      html,
    });
    return Response.json({ success: true });
  } catch (err) {
    console.error("İletişim formu gönderilemedi:", err);
    return Response.json({ success: false, message: "E-posta gönderilemedi" }, { status: 502 });
  }
}
