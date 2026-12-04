# Arsitektur Sistem dan Strategi Data: MHW: Iceborne Local Companion

Status: Disepakati (v1.0 - Stack Terpilih: Opsi A)

## 1. Evaluasi dan Rekomendasi Tech Stack

Karena aplikasi berjalan lokal berdampingan dengan game Monster Hunter World: Iceborne (yang cukup berat di CPU dan RAM), stack dipilih berdasarkan empat kriteria utama: konsumsi memori rendah saat bermain, respons pencarian instan, kemudahan sinkronisasi antara PC dan HP di jaringan Wi-Fi lokal, serta kemudahan mengolah database game yang bersifat relasional.

### Perbandingan Opsi Stack

| Kriteria | Opsi A: Vite + React + Hono (Node) + SQLite (Rekomendasi Utama) | Opsi B: Python FastAPI + SQLite + React SPA | Opsi C: Rust (Tauri) + React + SQLite | Opsi D: Next.js + SQLite |
| :--- | :--- | :--- | :--- | :--- |
| Akses via HP di Wi-Fi lokal (tanpa Alt+Tab) | Ya, satu port HTTP di LAN | Ya, satu port HTTP di LAN | Perlu tambah HTTP server terpisah | Ya, satu port HTTP di LAN |
| Konsumsi RAM saat game berjalan | Rendah (build produksi SPA + Hono) | Rendah (Uvicorn + static SPA) | Sangat rendah (native binary) | Lebih tinggi (runtime SSR / dev server berat) |
| Satu bahasa FE & BE | Ya (TypeScript penuh, shared types) | Tidak (Python BE + TS FE) | Tidak (Rust BE + TS FE) | Ya (TypeScript penuh) |
| Integrasi ETL `MHWorldData` | Script impor Python sekali jalan ke SQLite | Native Python di proyek yang sama | Perlu script impor terpisah | Script impor terpisah |
| Kecepatan iterasi pengembangan | Cepat | Cepat | Sedang (waktu compile Rust) | Cepat |

### Keputusan Stack Final: Opsi A (Disepakati)
- **Frontend**: React + TypeScript + Vite (dibundle menjadi file statis untuk mode pakai harian, responsif untuk desktop dan layar HP sejak Fase 1, bisa di-install sebagai PWA).
- **Backend API Lokal**: Hono di atas Node.js. Server melayani API JSON sekaligus file statis frontend pada satu port (`http://localhost:3470` dan `http://<IP-LAN-PC>:3470` untuk akses HP via Wi-Fi lokal sejak Fase 1).
- **Database Lokal**: SQLite melalui `better-sqlite3`. Mendukung `FTS5` untuk pencarian cepat dan `WITH RECURSIVE` untuk pohon upgrade senjata serta rantai prasyarat quest.
- **Data ETL Pipeline**: Script Python satu kali jalan (`scripts/etl/`) untuk mengimpor dataset `gatheringhallstudios/MHWorldData` dan memvalidasi file JSON konten terkurasi menjadi file database SQLite siap pakai.

## 2. Arsitektur Tingkat Tinggi

Aplikasi memisahkan data menjadi tiga lapisan agar pembaruan data wiki atau panduan build tidak pernah merusak data progres pribadi pengguna.

```mermaid
flowchart TD
    subgraph Sources["Sumber Data (Build / ETL Time)"]
        S1["gatheringhallstudios/MHWorldData (SQLite / CSV)"]
        S2["Curated Guides (JSON/YAML: Builds, Playbooks, Unlocks, Melder)"]
    end

    subgraph ETL["Pipeline Impor (scripts/etl)"]
        E1["Normalisasi, Validasi Skema & Build FTS5 Index"]
    end

    subgraph Storage["Penyimpanan Lokal (SQLite)"]
        DB1[("game.db (Read-Only: Monster, Item, Drop, Charm, Weapon, Armor, Quest)")]
        DB2[("guides.db (Read-Only: Builds, Weapon Playbooks, Unlock DAG, Guiding Lands)")]
        DB3[("user.db (Read-Write: MR Profil, Wishlist, Checklist Canteen & Mantle, GL Level)")]
    end

    subgraph Runtime["Local Companion Server (1 Port, LAN Ready)"]
        API["REST API + Query Engine + Farming Advisor"]
        STATIC["Static SPA Assets (React + TypeScript)"]
    end

    subgraph Clients["Perangkat Pemain"]
        C1["Browser PC / Monitor Kedua / PWA"]
        C2["Browser HP / Tablet (Wi-Fi Lokal)"]
    end

    S1 --> E1
    S2 --> E1
    E1 --> DB1
    E1 --> DB2
    DB1 --> API
    DB2 --> API
    DB3 <--> API
    API <--> C1
    API <--> C2
    STATIC --> C1
    STATIC --> C2
```

### Keunggulan Pemisahan 3 Database SQLite
1. `game.db` (Read-Only): Murni data numerik dan relasi dari game. Jika ada perbaikan data atau pembaruan script ETL, file ini bisa digenerate ulang sepenuhnya dari nol.
2. `guides.db` (Read-Only saat runtime): Hasil kompilasi file JSON/YAML terkurasi di folder `data/curated/`. Mudah diedit dengan text editor, mudah dilacak dengan Git, dan langsung diindeks ke SQLite agar bisa di-join dengan `game.db` (misalnya join ID senjata di Build dengan resep crafting di `game.db`).
3. `user.db` (Read-Write): Menyimpan state pribadi pengguna. Dapat di-backup dengan menyalin satu file saja atau diekspor sebagai JSON dari antarmuka aplikasi. SQLite mendukung `ATTACH DATABASE` sehingga satu query tetap bisa menggabungkan `game.db`, `guides.db`, dan `user.db` secara langsung.

## 3. Strategi Sumber Data (Hasil Verifikasi)

Pemilihan sumber data harus akurat hingga konten Master Rank / Iceborne terakhir (Fatalis).

### A. Data Mentah Game (Faktual & Numerik)
- **Sumber Terpilih**: `gatheringhallstudios/MHWorldData` (GitHub).
  - Alasan: Proyek open-source ini adalah basis data untuk aplikasi MHWorld Database, menyediakan file sumber CSV/JSON terstruktur dan build SQLite (`mhw.db`), serta telah menyertakan pembaruan Iceborne lengkap hingga update final **Fatalis** (termasuk Alatreon, Raging Brachydios, Safi'jiiva, Guiding Lands, Charm hingga Master Rank, Hitzone, dan Monster Rewards).
  - Verifikasi nama item: Mengacu langsung pada data ekstraksi game (konsisten dengan Kiranico), menghindari kesalahan penamaan yang sering muncul di wiki suntingan manual (contoh nyata: Frost Charm V membutuhkan `Tempered Icehide` dan `Guiding Reef Crystal`, bukan "Tempered Legiana Hide" atau "Guiding Coral Crystal").
- **Sumber yang Dihindari**: `mhw-db.com` REST API.
  - Alasan: Proyek `mhw-db.com` berstatus maintenance mode dan hanya menyimpan data Base Game (Low Rank dan High Rank) tanpa konten Iceborne / Master Rank.

### B. Data Terkurasi (Pengetahuan Taktis & Komunitas)
Data ekstraksi game tidak mengandung informasi meta, urutan unlock non-eksplisit, maupun gaya bermain senjata. Lapisan ini dikelola sebagai file JSON tervalidasi (Zod / JSON Schema) di dalam repositori:
1. **Curated Builds**: Referensi alur progresi Master Rank (`mhwibuilds.wordpress.com`) dan kompilasi meta endgame (`r/MonsterHunterMeta`), disesuaikan dengan konteks matchup (General Lightbreak, Anti-Alatreon Fire/Ice, Anti-Fatalis, serta opsi budget dekorasi).
2. **Weapon Playbooks**: Panduan terstruktur 14 senjata beserta arketipe (seperti Gunlance Normal, Long, Wide, Slaplance), posisi tempur, combo per input PC/PS/Xbox, dan bobot Clutch Claw.
3. **Unlock Dependency Graphs**: Pohon prasyarat untuk seluruh Mantle, Mantle+, Booster, Booster+, Canteen Ingredients + Platter Skills, Botanical Research, dan MR Cap Quests.
4. **Elder Melder & Guiding Lands Rules**: Pemetaan item langka yang bisa ditukar menggunakan Celestial/Gold Wyverian Print, serta matriks lengkap spawn monster per Region Guiding Lands (Level 1 sampai 7, Normal vs Tempered) dan resep Augment R10/R11/R12.

## 4. Desain Skema Database Utama

```mermaid
erDiagram
    MONSTER ||--o{ MONSTER_REWARD : drops
    MONSTER ||--o{ MONSTER_HITZONE : has
    MONSTER ||--o{ GL_SPAWN : appears_in
    ITEM ||--o{ MONSTER_REWARD : obtained_from
    ITEM ||--o{ MELDER_RECIPE : meldable_via
    ITEM ||--o{ CRAFT_RECIPE_ITEM : required_by

    CHARM ||--o{ CRAFT_RECIPE_ITEM : uses
    CHARM }o--o| CHARM : upgrades_from
    WEAPON ||--o{ CRAFT_RECIPE_ITEM : uses
    WEAPON }o--o| WEAPON : upgrades_from
    ARMOR ||--o{ CRAFT_RECIPE_ITEM : uses

    BUILD ||--o{ BUILD_EQUIPMENT : consists_of
    WEAPON_CLASS ||--o{ WEAPON_ARCHETYPE : has_styles
    WEAPON_ARCHETYPE ||--o{ BUILD : recommends

    UNLOCK_TARGET ||--o{ UNLOCK_STEP : requires
    UNLOCK_STEP }o--o| UNLOCK_STEP : depends_on

    USER_WISHLIST ||--o{ USER_WISHLIST_ITEM : tracks
    USER_CHECKLIST ||--o{ UNLOCK_STEP : marks_done
```

### Indeks Pencarian Global (SQLite FTS5)
Satu tabel virtual `search_index` (FTS5 dengan tokenizer `unicode61`) menyatukan seluruh entitas yang sering dicari:
- `entity_type`: `item | monster | weapon | armor | charm | skill | quest | unlock | build | weapon_guide | canteen`
- `entity_id`: ID referensi entitas
- `title`: Nama resmi game (contoh: `Rathian Mantle`, `Frost Charm V`, `Temporal Mantle+`)
- `aliases`: Kata kunci tambahan Indonesia/slang pemain (contoh: `mantel emas`, `es`, `ice attack`, `raging brachy`, `gunlance long`, `masakan chef`, `safeguard`)
- `subtitle`: Konteks singkat (contoh: `Master Rank Material`, `Charm - Ice Attack Lv 5`)

Dengan menyimpan sinonim dan slang di kolom `aliases`, pemain dapat mengetik "brachy", "charm es", "makanan moxie", atau "mantle kebal" dan tetap mendapatkan hasil tepat dalam hitungan milidetik.

## 5. Algoritma Rekomendasi "Cara Tercepat" (Farming Advisor)

Agar Fitur 1 tidak hanya menampilkan tabel drop rate mentah, backend menjalankan fungsi scoring deterministik untuk setiap material (`GET /api/items/:id/farming-plan`):

1. **Cek Jalur Pintas Instan (Skip RNG)**:
   - Jika item ada di `melder_recipes` (contoh: Rathian Mantle -> 1x Celestial Wyverian Print), tampilkan kartu prioritas "Jalur Tanpa RNG (Elder Melder)" beserta cara mendapat print-nya (Steamworks Overdrive / Limited Bounty).
2. **Klasifikasi Sumber & Evaluasi Peluang**:
   - Kelompokkan seluruh baris `monster_rewards` berdasarkan `(monster_id, rank)` lalu pisahkan peluang dari:
     - **Investigation Boxes** (Gold / Silver): Diberi bobot prioritas tertinggi untuk item langka (Mantle/Gem/Plate) karena setiap kotak Gold/Silver digulir terpisah di luar reward standar.
     - **Bonus Aksi Saat Hunt**: Part Break (Head, Back, Wing, Horn) dan Tail Carve yang berkontribusi pada drop item target dirangkum menjadi checklist aksi wajib di dalam hunt.
     - **Capture vs Kill**: Bandingkan persentase `Capture` vs `Carve` untuk monster tersebut. Jika persentase identik (sebagian besar monster non-Elder di MHW:I memakai pool yang sama) dan monster bukan Elder Dragon, rekomendasikan **Capture** karena memangkas 20-30% durasi hunt dan memberi jumlah slot reward lebih konsisten. Jika monster adalah Elder Dragon, tandai jelas "Tidak bisa di-Capture (Slay only)".
3. **Deteksi Material Eksklusif Guiding Lands**:
   - Jika material berasal dari Guiding Lands (monster drop atau gathering node), tampilkan kartu khusus Guiding Lands: Region target, Level Region minimal, status Normal vs Tempered, serta pengingat aksi spesifik (bawa skill Geology Lv 1 untuk double shiny pickup, wallbang/flinch shot untuk memicu shiny drop).
4. **Pengelompokan Efisiensi Multi-Target (Wishlist Optimizer)**:
   - Pada halaman Wishlist, sistem mengelompokkan seluruh material yang belum terpenuhi berdasarkan `Monster` dan `Guiding Lands Region`. Jika dua atau lebih item di wishlist butuh monster di region yang sama (misalnya Coral Region untuk Tempered Legiana dan Tempered Namielle), sistem menyatukannya dalam satu sesi farming.

## 6. Struktur Proyek yang Diusulkan

```text
f:\Projects\MH World\
├── docs/                          # Dokumen perencanaan (PRD, Arsitektur, UX, Skema, Roadmap)
├── data/
│   ├── raw/                       # Sumber unduhan MHWorldData (tidak masuk Git jika besar)
│   └── curated/                   # File JSON tervalidasi (sumber kebenaran konten panduan)
│       ├── builds/                # 1 file JSON per senjata (14 file)
│       ├── playbooks/             # 1 file JSON per senjata (14 file)
│       ├── unlocks/               # mantles.json, canteen.json, botanical.json, mr_caps.json
│       ├── guiding_lands/         # regions.json, augments.json
│       └── farming_rules/         # melder.json, deco_quests.json, aliases.json
├── scripts/
│   └── etl/                       # Script Python untuk build game.db & guides.db + validasi
├── storage/                       # File SQLite lokal (.db) - user.db di-gitignore
│   ├── game.db
│   ├── guides.db
│   └── user.db
├── server/                        # Backend API lokal (Hono + TypeScript / atau FastAPI)
│   ├── src/
│   │   ├── routes/                # items, equipment, monsters, builds, unlocks, playbooks, user
│   │   ├── services/              # farmingAdvisor.ts, craftingTree.ts, searchService.ts
│   │   └── db/                    # Koneksi SQLite multi-attach
├── web/                           # Frontend SPA (Vite + React + TypeScript)
│   ├── src/
│   │   ├── pages/
│   │   ├── components/            # GlobalSearch, MaterialDrawer, TreeViewer, ComboDisplay
│   │   └── stores/                # Preferensi input (PC/PS/Xbox), state drawer, MR profil
└── start-companion.bat            # Script satu klik untuk Windows (buka server + tampilkan URL LAN)
```

## 7. Mekanisme Menjalankan Lokal & Akses HP (Second Screen)

1. Pengguna menjalankan `start-companion.bat` (atau `npm run start`).
2. Server lokal mengikat ke `0.0.0.0:3470`, otomatis membuka `http://localhost:3470` di browser default, dan menampilkan alamat LAN lokal (contoh: `http://192.168.1.12:3470`) beserta QR Code di terminal atau halaman Pengaturan.
3. Pemain cukup scan QR Code di HP yang terhubung ke Wi-Fi rumah yang sama. Seluruh data langsung terbaca lokal tanpa internet, dan centangan wishlist/checklist dari HP tersimpan langsung ke `storage/user.db` di PC.
4. Catatan keamanan lokal: Karena hanya berjalan di jaringan rumah pribadi tanpa data sensitif, server hanya aktif saat pengguna menjalankannya dan menyediakan opsi flag `--local-only` (`127.0.0.1`) jika pengguna ingin mematikan akses LAN.
