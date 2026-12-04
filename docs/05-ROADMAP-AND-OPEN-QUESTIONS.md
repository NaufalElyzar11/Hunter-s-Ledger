# Roadmap Implementasi dan Keputusan Final

Status: Disepakati (v1.0) - Fase 0 sampai Fase 5 selesai (per 5 Desember 2026)

## 0. Status Implementasi

| Fase | Status | Catatan |
| :--- | :--- | :--- |
| Fase 0 | Selesai | ETL `game.db` + `guides.db` + `user.db`, verifikasi Rathian Mantle, Frost Charm I-V, Alatreon, FTS5. |
| Fase 1 | Selesai | Pencarian Ctrl+K, Farming Advisor, Crafting Tree + Drawer, Monster Cheat Sheet, Wishlist, akses LAN + QR Code offline. |
| Fase 2 | Selesai | Pohon prasyarat unlock (Guiding Lands, MR Cap, 20 Mantle/Booster dasar dan +, Botanical Research, Palico Gadgets + Tailraider Signal, Clutch Claw), Canteen 114 bahan + pencari skill Felyne, Guiding Lands Planner (matriks spawn Lv 1-7 enam region, batas total level, target level dari Wishlist), referensi augment (material augment senjata Rarity 10-12 per level + resep augment armor). |
| Fase 3 | Selesai | Build & Progresi (F3) dan Playbook Senjata (F5) untuk 14 senjata. Batch 1: Great Sword, Long Sword, Sword & Shield, Dual Blades, Hammer. Batch 2: Hunting Horn, Lance, Gunlance (Normal/Long/Wide/Slaplance), Switch Axe, Charge Blade (SAED/Savage Axe), Insect Glaive. Batch 3: Light Bowgun (Rapid Fire, Elemental), Heavy Bowgun (Spread, Pierce, Normal, Elemental), Bow (Elemental Charge Step, Power Coating). Total 155 build (Low Rank, High Rank, Awal MR sampai Endgame, Anti-Fatalis, Anti-Alatreon Fire/Ice Active, Frostcraft GS), toggle Deco Meta vs Budget, alur transisi per senjata, swap dekorasi monster khusus, tombol "Jadikan Target Build", 32 arketipe dengan combo per situasi dan notasi Xbox/PS/PC, serta halaman Farming Dekorasi (peluang tiap jewel per feystone, kotak ungu investigasi, quest, dan Melding Ticket). |
| Fase 4 | Selesai | Kalkulator Affinity dan Effective Raw (`/calculator`, bisa diisi dari build), referensi threshold skill (teks in-game), backup dan restore data pribadi ke JSON, mode install PWA. |
| Fase 5 | Selesai | Tampilan: tema gelap ala menu game (kulit, kayu, kuningan), font judul Grenze, potret monster dan ikon item/senjata/armor/elemen/region, gerak ekspresif dengan dukungan reduced motion. Detail di `DESIGN.md` v2.0. |

Catatan data augment senjata: tabel per rarity mengikuti wiki Fextralife sebagai acuan utama dan dicek silang dengan GameLeap. Selisih antar sumber (6 sel) ditampilkan di aplikasi pada bagian "Selisih antar sumber"; layar Smithy tetap acuan akhir karena sebagian sumber menyebut jumlah material bisa berbeda antar senjata.

Catatan Fase 3:
- Total skill dan pemakaian slot setiap build dihitung ETL dari `game.db` (`scripts/etl/build_calc.py`), termasuk set bonus, batas skill Secret, dan Inheritance. Build yang dekorasinya tidak muat atau namanya tidak ada di `game.db` membuat ETL gagal.
- `game.db` kini menyimpan kolom `armorset_bonus` di tabel `armors` untuk menghitung set bonus.
- Arketipe Gunlance dan Charge Blade di setiap build dipilih dari data senjata di `game.db` (tipe shelling dan tipe phial); ETL menolak build Gunlance yang arketipenya tidak cocok dengan shelling senjatanya. Shelling Fatalis Gunlance dan True Fatalis Gunlance kosong di MHWorldData, sehingga diisi lewat `data/curated/fixes/weapon_overrides.json` (Normal Lv 7, sumber Kiranico, poedb, Fextralife, Game8, Fandom; monsterhunterwiki.org menulis Lv 6 dan dicatat sebagai selisih). Build endgame Gunlance kini memakai arketipe Normal Shelling.
- Batch 3: `game.db` kini menyimpan tabel ammo bowgun (`weapon_ammo`, `weapon_ammo_meta`) dan coating bow (`weapon_bow_coatings`) dari MHWorldData. Ammo utama dan coating setiap build divalidasi ETL terhadap data senjata; halaman detail senjata ikut menampilkan tabel ammo atau coating.
- Skill Recoil Down, Reload Speed, dan Steadiness tidak ada di Monster Hunter World (recoil dan reload diatur lewat mod senjata), sehingga tidak muncul di build.
- Build Low Rank memakai senjata Rarity 1 sampai 4 dan armor Low Rank tanpa dekorasi. Build High Rank memakai senjata Rarity 5 sampai 8 dan armor High Rank; varian Meta memakai dekorasi sampai Rarity 8, varian Budget hanya Rarity 5 dan 6. ETL menolak build yang melanggar batas rank ini.
- Farming Dekorasi (`/decorations`): peluang tiap jewel per feystone dan per tabel Melding Ticket ada di `data/curated/decorations/jewel_odds.json` (403 jewel dari monsterhunterwiki.org dan Fextralife; keduanya identik pada jewel yang dimuat keduanya). ETL menjumlahkan peluang itu per rarity jewel di `game.db`: total tiap feystone harus 100%, dan hasil High Rank harus sama dengan tabel resmi Capcom yang dikutip Fextralife. Tabel per rarity Game8 untuk Ancient, Carved, dan Sealed Feystone berbeda dari hasil penjumlahan (misalnya Sealed ke Rarity 12: Game8 3%, per jewel 8%), sehingga ditampilkan di aplikasi sebagai selisih sumber.
- Peluang feystone per kotak ungu investigasi dihitung dari `monster_rewards`, dan hadiah quest (termasuk quest event seperti Day of Ruin, The Wrath of Thunder Descends, dan Mew are Number One!) dihitung dari `quest_rewards` di `game.db`. Hadiah pasti dan hadiah acak per putaran dipisah karena jumlah putaran per clear tidak ada di data. Untuk jewel yang dicari, aplikasi menampilkan peluangnya per item, per kotak ungu, dan per quest.
- Batasan data: tabel Gold dan Astral Melding Ticket hanya memuat jewel kombinasi slot 4 (total 81,8% dan 83,7%); Steamworks hanya memberi Melding Ticket saat festival dan sumber tidak mencantumkan peluang tiap tier; Smoke Jewel 1 ada di tabel feystone hasil datamine tetapi tidak ada di `game.db`, sehingga hanya ikut dihitung pada total rarity.

Catatan Fase 4:
- Kalkulator Affinity (`/calculator`): angka tiap level skill (Attack Boost, Critical Eye, Critical Boost, Weakness Exploit, Agitator, Latent Power, Maximum Might, Peak Performance, Resentment, Critical Draw, Affinity Sliding) diambil ETL dari deskripsi skill in-game di `game.db` dengan pola di `data/curated/calculator/calc.json`; ETL gagal jika ada level yang tidak cocok. Multiplier kelas senjata (Attack di game dibagi multiplier = True Raw) dicek terhadap `mhdata/cfg.py` MHWorldData. Rumus Effective Raw dan nilai critical 25% mengikuti Fextralife ("Damage Type", "Affinity"). Tombol "Hitung Affinity" di kartu build mengisi kalkulator dengan senjata dan skill varian Meta.
- Referensi threshold skill (Guard, Guard Up, Offensive Guard, Focus, Artillery, Evade Window, Evade Extender) menampilkan teks in-game per level. Angka frame Evade Window dan besar pengurangan dorongan Guard per level tidak ada di data game dan belum ditemukan di wiki yang valid, sehingga tidak ditampilkan sebagai angka.
- Backup (`GET /api/backup`, `POST /api/backup/restore`, panel di Beranda): satu file JSON berisi 7 tabel `user.db`. Restore divalidasi (format, versi, kolom) dan dijalankan dalam satu transaksi; data sebelumnya selalu disalin dulu ke `storage/backups/sebelum-restore-<waktu>.json`.
- PWA: manifest, ikon, dan service worker di `web/public/`. Service worker hanya menyimpan tampilan aplikasi dan file build; data `/api` selalu diambil langsung dari server. Pemasangan penuh hanya bisa di alamat `localhost` (PC). Dari HP lewat alamat Wi-Fi `http://`, browser tidak menganggap halaman aman sehingga hanya bisa dibuat pintasan "Tambahkan ke Layar Utama".

Catatan Fase 5:
- Gambar diambil dari set gambar MHWorldData (lisensi MIT, commit yang sama dengan `game.db`), bukan dari scraping wiki: ID monster dan item di set itu sama persis dengan `game.db`, jadi tidak ada pencocokan nama yang bisa salah, dan semua file tersimpan lokal agar tetap offline. `scripts/assets/build_images.py` menulis ke `web/public/img/` beserta `manifest.json` (87 potret monster 256px, ikon untuk 1336 item dalam 372 file SVG yang diwarnai sesuai `icon_color` di game, 14 jenis senjata, 8 bagian armor, 44 ikon UI, 5 region).
- Belum ada gambar di dataset: potret Frostfang Barioth, Furious Rajang, Raging Brachydios, Alatreon, dan Fatalis; ikon region Tundra; ikon 3 item telur. Semuanya memakai lambang pengganti, bukan gambar lain.
- Service worker menyimpan `/img/` dengan strategi cache-first (cache `hl-assets-v2`, maksimal 600 file); `manifest.json` gambar selalu diambil dari server.
- Stempel checkbox dipicu oleh kotak yang disentuh pengguna (atribut `data-stamp`), karena kotak baru tercentang setelah server menyimpan; tidak pernah berjalan saat halaman dimuat.

Cara membangun ulang `guides.db` dari file `data/curated/` tanpa dataset mentah: `npm run etl:guides`.

## 1. Roadmap Pengembangan Bertahap

Pengembangan dibagi menjadi enam fase terukur (Fase 0 sampai Fase 5) agar aplikasi sudah bisa langsung dipakai bermain di PC maupun HP (Wi-Fi lokal) sejak Fase 1 selesai, sambil melengkapi konten kurasi seluruh tahap progresi (Low Rank sampai Fatalis) dan seluruh 14 senjata secara sistematis.

### Fase 0: Fondasi Data dan ETL
Target keluaran:
- `DESIGN.md` sudah selesai dan menjadi acuan komponen UI.
- Inisialisasi monorepo TypeScript (`server/` Hono + `better-sqlite3`, `web/` Vite + React + TypeScript, `scripts/etl/` Python).
- Mengunduh dan memverifikasi dataset `gatheringhallstudios/MHWorldData` (Base World + Iceborne hingga Fatalis).
- Membuat script ETL (`scripts/etl/`) yang membangun `storage/game.db` dan indeks pencarian `FTS5`.
- Membuat skema migrasi `storage/user.db` (profil MR, wishlist, checklist, preferensi kontrol default Xbox).
- Verifikasi data riil dengan unit test pada contoh kasus: Rathian Mantle, Frost Charm I-V, Alatreon Hitzone, dan Fatalis rewards.

### Fase 1: MVP Inti (PC + Akses HP Wi-Fi Lokal)
Target keluaran:
- Global Command Search (`Ctrl+K` / `/`) dengan dukungan alias/slang Indonesia dan Inggris.
- **Material Finder & Farming Advisor (F1)**: Rekomendasi cara tercepat, jalur Elder Melder, tabel drop lengkap per rank/varian (LR, HR, MR), dan info Guiding Lands.
- **Equipment Crafting Tree & Drill-Down Drawer (F2)**: Pohon upgrade Charm, Weapon, dan Armor dengan rentang level (`Saat ini -> Target`) dan Slide-over Drawer (desktop) / Bottom Sheet (HP) tanpa pindah halaman.
- **Mid-Hunt Monster Cheat Sheet (F6)**: Kelemahan elemen per fase, tabel Hitzone + kalkulasi Tenderize otomatis, breakable parts, blight, dan imunitas.
- **Wishlist Lokal & LAN Ready**: Menyimpan target farming ke `user.db`, mengelompokkan bahan per monster/region, berjalan di `0.0.0.0:3470` lengkap dengan tampilan URL LAN & QR Code agar langsung bisa dibuka di HP dengan layout mobile-first (`< 640px` Bottom Nav).

### Fase 2: Unlocks, Canteen, dan Guiding Lands
Target keluaran:
- **Interactive Prerequisite Tree (F4)**: Rantai quest lengkap untuk seluruh Mantle, Mantle+, Booster, Booster+, Botanical Research, Palico Gadgets, dan MR Cap Quests dengan status centang tersimpan di `user.db`.
- **Canteen Guide & Platter Builder (F4)**: Daftar bahan makanan + cara membukanya (Quest/Delivery/Flourishing Gathering) + pencari kombinasi skill Felyne (Safeguard, Moxie, Bombardier, Black Belt, Insurance).
- **Guiding Lands Planner & Augment Calculator (F6)**: Matriks spawn monster Lv 1-7 per region, perencana kombinasi level (batas total 27), dan resep Augment Rarity 10/11/12 terhubung ke Material Drawer.

### Fase 3: Contextual Builds dan Weapon Playbooks (Semua Tahap & 14 Senjata)
Target keluaran:
- **Contextual Build Explorer (F3)**: Cakupan penuh seluruh 14 senjata dari awal bermain (**Low Rank -> High Rank -> Early MR -> Mid MR Story -> Post-Story MR 24-69 -> Pre-Alatreon / Pre-Fatalis -> Endgame Fatalis**), filter konteks matchup (General Lightbreak, Anti-Alatreon Fire/Ice, Anti-Fatalis, Monster Spesifik), toggle Deco Meta vs Budget/Comfy, serta tombol "Jadikan Target Build" ke Wishlist.
- **Weapon Playbook (F5)**: Panduan seluruh 14 senjata lengkap dengan perbandingan arketipe (misalnya Gunlance Normal/Long/Wide/Slaplance, Charge Blade SAED/Savage Axe, Great Sword TCS/Frostcraft), gaya posisi, komitmen animasi, Clutch Claw weight, dan combo dengan default tombol **Xbox** (toggle ke PS & PC).
- *Catatan eksekusi batch*: Mesin rendering dan validator skema dibangun lebih dulu, lalu konten 14 senjata diisi dan divalidasi otomatis terhadap `game.db` dalam batch terstruktur (Batch 1: Light/Heavy Melee populer, Batch 2: Technical Melee, Batch 3: Ranged) hingga 100% lengkap.

### Fase 4: Utilitas Endgame dan Penyempurnaan (Selesai)
Target keluaran:
- Panduan farming dekorasi (selesai di Fase 3).
- Kalkulator cepat Affinity dan Effective Raw serta referensi threshold skill (selesai; angka numerik Guard dan Evade Window belum ada sumber valid).
- Ekspor/impor backup `user.db` ke JSON dan mode install PWA (selesai; pemasangan penuh hanya di PC lewat `localhost`).

### Fase 5: Tampilan dan Gambar (Selesai)
Target keluaran:
- Tema gelap ala menu game sesuai pilihan pengguna, dengan kontras WCAG AA yang dihitung ulang.
- Potret monster dan ikon dari dataset MHWorldData, tersimpan lokal.
- Gerak ekspresif (transisi halaman, kartu, potret, stempel checkbox, angka bergulir) yang mati otomatis di mode reduced motion.

## 2. Risiko Teknis dan Mitigasi

| Risiko | Dampak | Mitigasi |
| :--- | :--- | :--- |
| Format tabel internal `MHWorldData` berbeda pada sebagian entri Iceborne (misalnya Guiding Lands gathering atau Canteen) | Data tidak muncul atau salah relasi | Fase 0 dimulai dengan audit skema `mhw.db` secara langsung; celah data dilengkapi melalui layer `data/curated/` yang divalidasi otomatis |
| Volume penulisan konten kurasi penuh (Low Rank sampai Fatalis x 14 senjata) cukup besar | Risiko inkonsistensi format atau penamaan item antar senjata | Terapkan skema JSON ketat + script validator ETL yang memeriksa referential integrity setiap nama weapon/armor/charm/skill terhadap `game.db` secara otomatis |
| Penggunaan dari browser HP saat firewall Windows aktif | HP tidak bisa membuka alamat LAN PC | Sediakan panduan singkat pembukaan port `3470` di Windows Firewall (private network) dan opsi `--local-only` jika sedang tidak butuh akses HP |
| Akses offline tanpa koneksi internet | Font atau aset web gagal dimuat | Seluruh font (`Newsreader`, `Source Sans 3`, `IBM Plex Mono`) dan aset ikon dibundle secara lokal di `web/public/` |

## 3. Ringkasan Keputusan Final (Terkunci)

| Topik | Keputusan |
| :--- | :--- |
| Tech Stack | Opsi A: Vite + React + TypeScript + Hono (Node.js) + SQLite (`better-sqlite3`) + Python ETL sekali jalan |
| Akses HP via Wi-Fi Lokal | Ya, aktif sejak Fase 1 (`0.0.0.0:3470` + QR LAN + tata letak mobile-first) |
| Cakupan Progresi & Senjata | Penuh dari awal bermain (Low Rank, High Rank, Master Rank, hingga Fatalis) untuk seluruh 14 senjata |
| Kontrol Default | Xbox (dengan toggle global ke PlayStation dan Keyboard + Mouse PC) |
| Tema & Gaya Visual | Terang rendah silau (`#EFE9DC` Warm Parchment), gaya *Hunter's Field Journal*, kepadatan Seimbang (rincian lengkap di `DESIGN.md`) |
| Bahasa | Antarmuka & penjelasan Bahasa Indonesia; istilah resmi game tetap Bahasa Inggris |
| Nama Aplikasi | **Hunter's Ledger** (wordmark tipografis `Newsreader`) |
