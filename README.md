# Hunter's Ledger

Companion lokal untuk **Monster Hunter World: Iceborne**. Aplikasi berjalan di PC dan bisa dibuka dari HP di jaringan Wi-Fi yang sama sebagai layar kedua. Semua data tersimpan di SQLite lokal, jadi tidak butuh akun atau internet saat dipakai.

Antarmuka berbahasa Indonesia; nama item, skill, dan monster tetap memakai istilah resmi game (Bahasa Inggris).

## Fitur

- **Pencarian cepat** (Ctrl+K) untuk item, monster, senjata, armor, charm, skill, quest, dekorasi, build, playbook, unlock, dan bahan Canteen.
- **Crafting dan Wishlist**: pohon upgrade senjata dan armor, sumber material per monster, dan daftar material yang masih kurang.
- **Monster**: kelemahan elemen dan status, hitzone dan tenderize, bagian yang bisa dihancurkan, dan drop material utama.
- **Unlocks dan Canteen**: rantai prasyarat (Guiding Lands, MR Cap, Mantle, Palico Gadget, dan lain-lain) serta pencari skill Felyne dari 114 bahan Canteen.
- **Guiding Lands Planner** dan referensi material augment senjata Rarity 10 sampai 12.
- **Build dan Progresi**: 155 build untuk 14 senjata dari Low Rank sampai Endgame (termasuk Anti-Fatalis dan Anti-Alatreon), varian Meta dan Budget, serta tombol untuk menjadikan build sebagai target Wishlist.
- **Playbook senjata**: 32 gaya main dengan combo per situasi, notasi tombol Xbox, PlayStation, dan PC.
- **Farming Dekorasi**: peluang tiap jewel per feystone, per kotak ungu investigasi, per quest (termasuk quest event), dan dari Melding Ticket.
- **Kalkulator Affinity**: Affinity total dan Effective Raw dari senjata dan skill, bisa diisi langsung dari build.
- **Backup data pribadi** ke file JSON dan **mode install aplikasi (PWA)** di PC.
- **Tampilan ala menu game**: tema gelap kulit dan kuningan, potret monster, ikon item, senjata, armor, elemen, dan region, plus animasi yang otomatis mati bila sistem meminta gerak dikurangi.

## Kebutuhan

- Windows, macOS, atau Linux.
- [Node.js](https://nodejs.org/) 22.13 atau lebih baru. Server memakai modul bawaan `node:sqlite`.
- Python 3.10 atau lebih baru, **hanya** jika ingin membangun ulang database (lihat [Data](#data)). Tidak perlu paket tambahan.

## Menjalankan

```bash
git clone https://github.com/NaufalElyzar11/Hunter-s-Ledger.git
cd Hunter-s-Ledger
```

**Windows:** klik dua kali `start-companion.bat`. Skrip ini memasang dependensi jika belum ada, membangun frontend dan server, lalu membuka `http://localhost:3470`.

**Manual (semua OS):**

```bash
npm run setup     # npm install untuk server/ dan web/
npm run build
npm start         # server di http://localhost:3470
```

### Membuka dari HP

Server mendengarkan di semua antarmuka jaringan (`0.0.0.0:3470`). Alamat Wi-Fi PC dan QR code tampil di Beranda. Jika HP tidak bisa membuka alamat itu, izinkan port `3470` di Windows Firewall untuk jaringan *Private*. Untuk menonaktifkan akses dari jaringan, jalankan `npm --prefix server run start -- --local-only`.

### Memasang sebagai aplikasi

Buka `http://localhost:3470` di Chrome atau Edge, lalu pilih "Pasang aplikasi" di Beranda atau ikon pasang di bilah alamat. Server tetap harus berjalan. Dari HP lewat alamat `http://` Wi-Fi, browser tidak mengizinkan pemasangan penuh; gunakan "Tambahkan ke Layar Utama" untuk membuat pintasan.

## Mode pengembangan

Jalankan dua terminal:

```bash
npm run dev:server   # API di :3470, otomatis restart saat kode server berubah
npm run dev:web      # Vite di :5173, meneruskan /api ke :3470
```

Buka `http://localhost:5173`. Jika muncul `ECONNREFUSED 127.0.0.1:3470`, berarti server API belum jalan.

Tes server:

```bash
npm run test:server
```

## Data

Ada tiga database SQLite di `storage/`:

| File | Isi | Di git |
| :--- | :--- | :--- |
| `game.db` | Data game (item, monster, senjata, armor, skill, quest, hadiah) dari MHWorldData | Ya |
| `guides.db` | Konten kurasi (build, playbook, unlock, canteen, farming dekorasi, kalkulator) dari `data/curated/` | Ya |
| `user.db` | Progres pribadi (profil, wishlist, centangan) | **Tidak**, pakai fitur Backup |

Konten kurasi ada di `data/curated/` dalam format JSON. ETL memvalidasi setiap nama senjata, armor, skill, dan dekorasi terhadap `game.db`, menghitung total skill dan slot setiap build, dan gagal jika ada data yang tidak cocok.

Membangun ulang `guides.db` setelah mengubah `data/curated/`:

```bash
npm run etl:guides
```

Membangun ulang `game.db` dari awal membutuhkan dataset mentah [MHWorldData](https://github.com/gatheringhallstudios/MHWorldData). Versi yang dipakai adalah commit `be73622` (4 Maret 2021):

```bash
git clone https://github.com/gatheringhallstudios/MHWorldData.git data/raw/MHWorldData
git -C data/raw/MHWorldData checkout be7362213d7d1e30b794e3b58d3f87712035658d
npm run etl
```

ETL hanya membuat tabel `user.db` yang belum ada; progres yang sudah tersimpan tidak dihapus.

Gambar di `web/public/img/` (potret monster, ikon item, senjata, armor, elemen, region) sudah ikut di repo. Untuk membangunnya ulang dari dataset mentah di `data/raw/MHWorldData` (butuh Python dengan Pillow):

```bash
npm run assets
```

## Backup data pribadi

Di Beranda, panel **Backup Data Pribadi** menyimpan semua isi `user.db` ke satu file JSON dan bisa memulihkannya kembali. Sebelum memulihkan, data yang sedang dipakai otomatis disalin ke `storage/backups/`.

## Struktur folder

```
data/curated/     konten kurasi (build, playbook, unlock, dekorasi, kalkulator, koreksi data)
data/raw/         dataset MHWorldData (tidak di git)
docs/             PRD, arsitektur, alur UX, skema data, roadmap
scripts/etl/      ETL Python: membangun game.db dan guides.db
scripts/assets/   membangun gambar dan ikon di web/public/img/ dari MHWorldData
server/           API Hono + node:sqlite (TypeScript)
web/              frontend React + Vite (TypeScript)
storage/          database SQLite
DESIGN.md         arah visual dan aturan antarmuka
```

## Sumber data dan kredit

- [MHWorldData](https://github.com/gatheringhallstudios/MHWorldData) (lisensi MIT): data dasar game, potret monster, dan ikon item, senjata, armor, elemen, serta region.
- Font [Grenze](https://fonts.google.com/specimen/Grenze), [Source Sans 3](https://fonts.google.com/specimen/Source+Sans+3), dan [IBM Plex Mono](https://fonts.google.com/specimen/IBM+Plex+Mono) (SIL Open Font License) lewat paket Fontsource.
- Wiki yang dipakai untuk konten kurasi dan pengecekan silang: [Fextralife MHW Wiki](https://monsterhunterworld.wiki.fextralife.com/), [monsterhunterwiki.org](https://monsterhunterwiki.org/), [Kiranico](https://mhworld.kiranico.com/), [Game8](https://game8.co/games/Monster-Hunter-World), [poedb](https://mhw.poedb.tw/), dan [Monster Hunter Wiki (Fandom)](https://monsterhunter.fandom.com/). Sumber per data dicatat di file `data/curated/` masing-masing dan di halaman aplikasi.

Hunter's Ledger adalah proyek penggemar dan tidak berafiliasi dengan Capcom. Monster Hunter adalah merek dagang Capcom Co., Ltd.; gambar monster dan ikon game adalah milik Capcom.
