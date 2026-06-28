# Daftar — Frontend (Admin + User)

Bu papka sizning NestJS backend (`users`, `wallets`, `transactions`, `category`, `uploads`) uchun to'liq frontend qismi: kirish/ro'yxatdan o'tish, foydalanuvchi paneli va admin paneli.

## Fayllar tuzilishi

```
frontend/
├── index.html      # Kirish / ro'yxatdan o'tish
├── user.html        # Foydalanuvchi paneli (rol: user)
├── admin.html        # Admin paneli (rol: admin)
├── css/
│   ├── style.css    # Umumiy dizayn tokenlari (rang, shrift, komponentlar)
│   └── app.css       # Sidebar/topbar/grid — ilova qobig'i
└── js/
    ├── api.js        # Fetch o'ramasi, token, toast, modal yordamchilari
    ├── auth.js        # Kirish/ro'yxatdan o'tish logikasi
    ├── user.js        # Foydalanuvchi paneli logikasi
    └── admin.js       # Admin paneli logikasi
```

## Ishga tushirish

1. Backendni ishga tushiring (odatda `http://localhost:3000`, `main.ts`dagi `app.listen(process.env.PORT ?? 3000)`).
2. `frontend` papkasini istalgan statik server orqali oching (masalan VSCode **Live Server**, yoki `npx serve frontend`), CORS muammosi bo'lmasligi uchun `file://` o'rniga `http://localhost:...` dan oching.
3. Agar backend boshqa portda/domenda bo'lsa — kirish sahifasidagi "o'zgartirish" havolasi orqali API manzilini ko'rsating (localStorage'ga saqlanadi), yoki `index.html`ga `<script>window.DAFTAR_API_BASE='http://...';</script>` qo'shing.
4. **Muhim:** backendda CORS yoqilganligini tekshiring (`app.enableCors()` `main.ts` faylida), aks holda brauzer so'rovlarni bloklaydi.

## Funksionallik

### Kirish / Ro'yxatdan o'tish (`index.html`)
- Login: `POST /users/login`
- Ro'yxatdan o'tish: `POST /users` (multipart/form-data, rasm ixtiyoriy)
- Tokenlar (`accessToken`, `refreshToken`) `localStorage`da saqlanadi, 401 kelganda avtomatik `POST /users/refresh/:token` orqali yangilanadi.
- Rolga qarab (`user`/`admin`) mos panelga yo'naltiriladi.

### Foydalanuvchi paneli (`user.html`)
- **Umumiy ko'rinish** — balans, jami daromad/xarajat, so'nggi tranzaksiyalar.
- **Tranzaksiyalar** — qidiruv, turi/kategoriya bo'yicha filtr, qo'shish/tahrirlash/o'chirish (rasm/chek biriktirish bilan).
- **Hamyonim** — balans tafsilotlari.
- **Profilim** — ism/email/telefon va profil rasmini tahrirlash.

### Admin paneli (`admin.html`)
- **Umumiy ko'rinish** — foydalanuvchilar soni, umumiy daromad/xarajat, kategoriya bo'yicha taqsimot.
- **Foydalanuvchilar** — qidiruv, rol filtri, tahrirlash (rol/holatni o'zgartirish), o'chirish.
- **Kategoriyalar** — qo'shish/tahrirlash/o'chirish (rasm bilan).
- **Barcha tranzaksiyalar** — tizimdagi har bir foydalanuvchining tranzaksiyalari, qidiruv/filtr, o'chirish.

## Eslatmalar

- Rasm fayllari backend tomonidan `/upload/<filename>` manzilida statik tarzda berilishi kutiladi (`main.ts`dagi `useStaticAssets`).
- Dizayn — "daftar/ledger" mavzusida: qog'oz fon, chiziqli ruled-paper teksturasi, yashil-oltin rang sxemasi, perforatsiyali (passbook) kartalar.
- Barcha matnlar o'zbek tilida, kodlar izchil va ApiError orqali backend xabarlarini to'g'ridan-to'g'ri foydalanuvchiga ko'rsatadi.
