# Ulfatlar — QR menyu (React)

Restoran uchun QR menyu: har bir stolda QR kod, mijoz telefonda menyuni ochib buyurtma beradi, ofitsiantni chaqiradi yoki hisob so'raydi. Admin panelda buyurtmalar, mahsulotlar, kategoriyalar, QR kodlar va sozlamalar boshqariladi.

- **Frontend:** React 18 + Vite
- **Backend:** Node.js (`server/server.cjs`, tashqi paketlarsiz), ma'lumotlar `server/data/db.json` faylida

## Talab
Node.js 18 yoki undan yangi.

## Tez ishga tushirish (Supabase'siz, eski rejim)
Avval `npm install` va `npm run build` qiling, so'ng:

```
node server/server.cjs
```

- Menyu: http://localhost:8095/?stol=1
- Admin: http://localhost:8095/login  (standart: `admin` / `admin123` — kirgach Sozlamalardan almashtiring)

## Dasturlash rejimi (kodni o'zgartirish uchun)
```
npm install
npm run dev
```
- React (darhol yangilanadi): http://localhost:5173/?stol=1 va http://localhost:5173/login
- API server avtomatik 8095-portda ishga tushadi

O'zgartirishlardan keyin tayyor saytni yangilash:
```
npm run build
npm start
```

## Papkalar
```
server/            Node API server va boshlang'ich menyu (seed)
  data/db.json     barcha ma'lumotlar (o'chirsangiz, namunaviy menyu bilan qayta yaratiladi)
src/
  main.jsx         /login va /admin → admin panel, qolgani → mijoz menyusi
  menu/            mijoz menyusi (bosh sahifa, kategoriya, savat, buyurtma, ofitsiant chaqirish)
  admin/           admin panel (buyurtmalar, mahsulotlar, kategoriyalar, QR, sozlamalar)
  shared/          logo, archa bezagi, ikonlar
  styles/          menu.css va admin.css
dist/              `npm run build` yaratadi
  lib/supabase.js  Supabase ulanishi (brauzer)
api/               Vercel serverless API (Supabase)
supabase/          SQL fayllar
```

## Imkoniyatlar
- 3 til: o'zbekcha, ruscha, inglizcha
- Stol raqami QR'dan avtomatik olinadi (`?stol=7`)
- Buyurtma holati: Qabul qilindi → Tayyorlanmoqda → Tayyor (mijoz jonli kuzatadi)
- "Ofitsiant" tugmasi: ofitsiant chaqirish yoki hisob so'rash; admin paneldan yoqib-o'chiriladi
- Admin: yangi buyurtma va chaqiruvda ovozli signal, QR kod yasash va PNG yuklab olish
- 300px dan 1300px gacha moslashuvchan dizayn

v1.0 · Powered by IT TAT TEAM


---

## Supabase'ga ulash (menyu → `menyu` jadvali)

Menyu (kategoriya va taomlar) Supabase'dagi **`menyu`** jadvalidan olinadi
(ustunlar: `id, category, name, ingredients, weight_gr, price`). Buyurtmalar, chaqiruvlar va admin sozlamalari ham Supabase'da saqlanadi.

**Qaysi fayl nima qiladi**
- `src/lib/supabase.js` — brauzer uchun Supabase ulanishi (menyuni o'qish + Realtime). Kalit shu yerga yoki `.env` ga yoziladi.
- `api/_lib/db.js` — server uchun ulanish (SECRET kalit bilan: buyurtma, admin).
- `api/[...path].js` — Vercel serverless API (admin panel menyuni ham shu orqali tahrirlaydi).
- `supabase/menyu.sql`, `schema.sql`, `seed.sql` — jadvallar va xavfsizlik (RLS).

**Qadamlar**
1. Supabase → *SQL Editor*da tartib bilan ishga tushiring: `supabase/menyu.sql` → `supabase/schema.sql` → `supabase/seed.sql`.
2. Supabase → *Project Settings → API Keys*dan 2 ta kalit oling:
   - **Publishable key** (`sb_publishable_...`) → frontend uchun, `.env` ga `VITE_SUPABASE_ANON_KEY`
   - **Secret key** (`sb_secret_...`) → faqat server uchun, Vercel'da `SUPABASE_SERVICE_KEY` (hech qachon frontendga qo'ymang!)
3. `.env.example` ni `.env` ga nusxalab, qiymatlarni to'ldiring.
4. `npm install` → `npm run build`.
5. **Vercel**: GitHub'ga push → Vercel'da import (Framework: Vite, Build: `npm run build`, Output: `dist`) →
   *Settings → Environment Variables*ga `.env.example`dagi barcha qiymatlarni kiriting → Redeploy.
6. Admin: `/login` — `admin` / `admin123` (darhol almashtiring). Menyu: `/?stol=1`

**Lokal sinash:** `npx vercel dev` (frontend + `api/` birga ishlaydi; `.env.local` kerak).
Eski `npm run dev` (JSON fayl bilan) faqat Supabase kalitisiz, eski rejimda ishlaydi.

Eslatma: admin paneldan yuklanadigan rasmlar kichik bo'lishi kerak (Vercel so'rov limiti ~4.5 MB) yoki rasm URL'ini kiriting.
