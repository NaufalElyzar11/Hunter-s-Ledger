# Arsitektur Informasi, Alur Pengguna, dan Konsep UI/UX

Status: Disepakati (v1.0 - Arah Visual Terkunci di `DESIGN.md`)

## 1. Prinsip UX Khusus Companion App Game

Aplikasi ini tidak dirancang seperti situs wiki artikel panjang dan juga bukan dashboard analitik generik. Setiap layar dibangun berdasarkan satu keputusan konkret yang perlu diambil pemain sebelum atau saat sedang berburu.

1. **Zero Tab Hell (Context-Preserving Drill-Down)**: Di wiki biasa, mengecek resep Charm memaksa pemain membuka belasan tab baru. Di aplikasi ini, mengklik material, monster, atau quest di dalam halaman mana pun akan membuka **Slide-over Drawer** (desktop) atau **Bottom Sheet** (HP) dengan riwayat breadcrumb internal (`Frost Charm V > Tempered Icehide > Legiana`). Halaman utama di belakang tetap terjaga posisinya.
2. **Akses 2 Detik Saat Berburu**: Shortcut keyboard global (`Ctrl+K` atau `/`) membuka command palette dari halaman mana pun. Cukup ketik 3 huruf (misalnya `ala`, `rat`, `tem`, `gun`) untuk langsung melompat ke lembar monster, material, quest unlock, atau playbook senjata.
3. **Jawaban Aksi di Posisi Teratas**: Informasi yang paling menentukan tindakan pemain (seperti "Cara Tercepat", kelemahan elemen 3 bintang, atau syarat quest berikutnya yang belum selesai) selalu muncul di atas lipatan layar; tabel angka mentah diletakkan tepat di bawahnya sebagai verifikasi detail.
4. **Satu Pengaturan Input Global**: Tombol combo di seluruh aplikasi tampil dalam format **Xbox** secara default, dan dapat diganti sekali klik di header ke **PlayStation** atau **Keyboard + Mouse (PC)**.
5. **Ramah Layar Kedua dan HP**: Tata letak beradaptasi mulus dari jendela sempit setengah layar monitor kedua hingga layar ponsel (minimal 360px, target sentuh minimal 44px) tanpa tabel yang meluber ke samping.

## 2. Arsitektur Informasi dan Struktur Navigasi

Navigasi utama dibatasi pada 6 tujuan nyata yang memetakan langsung seluruh kebutuhan pemain (tidak ada halaman kosong atau menu pengisi):

| Menu Navigasi | Tugas Utama Pengguna di Halaman Ini | Cakupan Fitur |
| :--- | :--- | :--- |
| **Beranda & Wishlist** | Mencari apa saja dengan cepat dan mengelola daftar target farming aktif | Global Search (`Ctrl+K`), Wishlist terkelompok per Monster/Region, Profil MR & Toggle Input Kontrol |
| **Material & Crafting** | Mencari asal material tercepat dan melihat pohon upgrade item/equipment dari level saat ini ke max | F1 Material Finder + Farming Advisor, F2 Charm/Weapon/Armor Upgrade Tree & BOM Calculator |
| **Build & Progresi** | Memilih gear terbaik sesuai senjata, tahap MR, dan monster target | F3 Progression Path, Matchup Filter (General, Anti-Alatreon, Anti-Fatalis), Budget Deco Swap |
| **Playbook Senjata** | Memahami arketipe senjata, posisi tempur, combo, dan skill prioritas | F5 Panduan 14 Senjata, Matriks Arketipe (misalnya Gunlance Normal/Long/Wide/Slap) |
| **Unlocks & Canteen** | Melacak rantai quest pembuka equipment/fasilitas dan menyusun menu makanan Chef | F4 Prerequisite Tree (Mantle, Booster, Botanical, MR Cap), Canteen Ingredients & Platter Builder |
| **Monster & Guiding Lands** | Cek cepat kelemahan monster saat berburu dan rencanakan level Region/Augment | F6 Mid-Hunt Monster Cheat Sheet (HZV & Tenderize), Guiding Lands Planner, Augment & Deco Roadmap |

## 3. Alur Pengguna Utama (User Flows)

### Flow 1: Mencari Material dan Cara Tercepat Mendapatkannya (Contoh: Rathian Mantle)

```mermaid
flowchart LR
    A["Tekan Ctrl+K, ketik 'Rathian Mantle'"] --> B["Halaman / Drawer Material"]
    B --> C["Blok 1: Rekomendasi Cara Tercepat"]
    C --> C1["Opsi Instan: Elder Melder (1x Celestial Wyverian Print)"]
    C --> C2["Opsi Hunt: MR Pink/Gold Rathian Gold Investigation (18%)"]
    C --> C3["Checklist Aksi Hunt: Pecah Kepala & Punggung, Potong Ekor, Capture"]
    B --> D["Blok 2: Tabel Drop Lengkap per Varian & Rank"]
    B --> E["Aksi: Tambah ke Wishlist / Lihat Equipment yang Memakai Item Ini"]
```

### Flow 2: Membuat Item Bertingkat dengan Drill-Down Material (Contoh: Frost Charm I sampai V)

```mermaid
flowchart TD
    A["Cari 'Frost Charm'"] --> B["Halaman Crafting Tree: Frost Charm"]
    B --> C["Pilih Rentang: Level Saat Ini (misal Belum Punya / Lv 2) -> Target (Lv 5)"]
    C --> D["Tab 1: Daftar Belanja Gabungan (Total BOM)"]
    C --> E["Tab 2: Rincian Per Level (Lv 1 -> Lv 2 -> Lv 3 -> Lv 4 -> Lv 5)"]
    D --> F["Klik 'Tempered Icehide (x3)'"]
    F --> G["Slide-over Drawer terbuka tanpa pindah halaman"]
    G --> H["Tampil: Tempered Legiana, Guiding Lands Coral Region Lv 5+, Tip Geology Lv 1"]
    H --> I["Klik 'Guiding Reef Crystal' di halaman belakang -> Drawer update"]
    D --> J["Klik 'Tambahkan Frost Charm (Lv 2 -> Lv 5) ke Wishlist'"]
```

### Flow 3: Memilih Build Sesuai Kondisi Progres dan Musuh Target

```mermaid
flowchart TD
    A["Buka menu 'Build & Progresi'"] --> B["Pilih Senjata (misal Gunlance atau Long Sword)"]
    B --> C["Pilih Tahap Progresi (misal Pre-Alatreon / MR 70+)"]
    C --> D{"Pilih Konteks Musuh"}
    D -->|Monster Umum| E["Tampil Build General (misal Lightbreak + 3pc Teostra / 2pc Raging Brachy)"]
    D -->|Lawan Alatreon| F["Tampil Build Anti-Alatreon (Fire Active -> Frostfang Ice / Kjarr Ice)"]
    D -->|Lawan Fatalis| G["Tampil Build Anti-Fatalis (Heavy Artillery 2 + Partbreaker)"]
    E & F & G --> H["Toggle: Deco Meta vs Deco Budget/Comfy"]
    H --> I["Klik 'Jadikan Target Build' -> Semua Senjata, Armor, Charm masuk Wishlist"]
```

### Flow 4: Membuka Equipment Terkunci Quest dan Masakan Canteen

```mermaid
flowchart LR
    A["Buka menu 'Unlocks & Canteen'"] --> B{"Pilih Sub-Modul"}
    B -->|Mantle & Booster| C["Pilih 'Temporal Mantle / Temporal Mantle+'"]
    C --> D["Pohon Prasyarat Interaktif: HR 16 -> The Blazing Sun -> Pandora's Arena -> No Remorse -> MR 150 Divine Surge"]
    D --> E["Centang quest yang sudah selesai -> Sorot langkah aktif berikutnya"]
    B -->|Canteen / Chef| F["Pilih Target Skill (misal Felyne Safeguard + Attack Up L)"]
    F --> G["Tampil Resep Kombinasi Warna Bahan + Tandai bahan yang belum terbuka"]
    G --> H["Klik bahan terkunci -> Drawer menampilkan Quest/Delivery/Gathering pembukanya"]
```

### Flow 5: Mempelajari Cara Bermain Senjata (Contoh: Gunlance)

```mermaid
flowchart TD
    A["Buka 'Playbook Senjata' -> Pilih Gunlance"] --> B["Kartu Perbandingan 4 Arketipe: Normal vs Long vs Wide vs Slaplance"]
    B --> C["Bandingkan: Gaya Posisi, Komitmen Animasi, Ketergantungan Affinity, Kenyamanan"]
    C --> D["Pilih Arketipe (misal 'Long Shelling')"]
    D --> E["Lihat Playstyle: Jarak menengah, Wyrmstake Blast uptime, fokus Charged Shelling"]
    D --> F["Lihat Combo Inti (otomatis ikut toggle tombol PC / PS / Xbox)"]
    D --> G["Lihat Skill Wajib (Artillery 5, Focus 3, Capacity Boost) vs Skill Comfort"]
    G --> H["Klik 'Lihat Build Long Gunlance' -> Langsung menuju Build F3 terfilter"]
```

## 4. Kerangka Tata Letak Layar Kunci (Wireframe Struktural)

Setiap wireframe di bawah ini mendefinisikan hierarki informasi dan interaksi, bukan gaya visual final (warna dan tipografi akan dikunci di `DESIGN.md` pada tahap berikutnya).

### A. Layar Beranda & Wishlist (`/`)
Keputusan utama layar ini: "Apa yang sedang saya cari sekarang, atau apa langkah farming saya berikutnya?"

```text
+-----------------------------------------------------------------------+
| Hunter's Ledger  Beranda  Crafting  Build  Playbook  Unlocks  Monster [Xbox v] |
+-----------------------------------------------------------------------+
|                                                                       |
|   [ Cari material, monster, charm, quest, atau senjata... (Ctrl+K) ]  |
|   Pintasan: Rathian Mantle · Frost Charm · Alatreon · Temporal Mantle |
|                                                                       |
+-----------------------------------------------------------------------+
|  WISHLIST AKTIF (Terkelompok per Lokasi / Monster)      [MR: 75 Edit] |
+------------------------------------+----------------------------------+
|  Target Aktif (2)                  |  Rencana Sesi Hunt Efisien       |
|  - Frost Charm (Lv 2 -> Lv 5)  4/9 |  1. Guiding Lands: Coral Lv 5+   |
|  - Anti-Alatreon Frostfang     2/6 |     - Tempered Legiana (x3 Hide) |
|                                    |     - Giant Mining (x1 Crystal)  |
|  [+ Tambah Target dari Crafting]   |  2. MR Investigation             |
|                                    |     - Pink Rathian (x1 Mantle)   |
+------------------------------------+----------------------------------+
```
*(Saat Wishlist masih kosong, area bawah menampilkan Empty State jelas yang menjelaskan fungsinya beserta dua aksi langsung: cari equipment pertama atau pilih target build.)*

### B. Layar Crafting Tree + Material Slide-Over Drawer (`/crafting/charm/frost-charm`)
Keputusan utama layar ini: "Total bahan apa yang masih kurang dari level saya sekarang, dan bagaimana cara tercepat mengambil tiap bahan tanpa hilang halaman?"

```text
+--------------------------------------------------+--------------------+
|  Crafting > Charm > Frost Charm                  |  MATERIAL DRAWER X |
|  Skill: Ice Attack (Lv 1 sampai Lv 5)            |  Tempered Icehide  |
|                                                  |  MR Guiding Lands  |
|  Rentang: [Saat ini: Lv 2 v] -> [Target: Lv 5 v] |                    |
|  [+ Masukkan ke Wishlist]                        |  CARA TERCEPAT     |
|                                                  |  Coral Region Lv5+ |
|  [Ringkasan Total Bahan]  [Rincian Per Level]    |  Tempered Legiana  |
|                                                  |  Tip: Pakai        |
|  Bahan Dibutuhkan (Lv 3 + Lv 4 + Lv 5):          |  Geology Lv 1 u/   |
|  [ ] Daora Gem x1               (HR/MR Kushala)  |  double shiny!     |
|  [ ] Legiana Mantle x1          (MR Legiana)     |                    |
|  [ ] Smooth Icehide x4          (GL Coral Lv 1+) |  SUMBER DROP       |
|  [ ] Tempered Icehide x3   <--- (Sedang dibuka)  |  Shiny Drop: ...   |
|  [ ] Guiding Reef Crystal x1    (GL Coral Node)  |  Carve/Reward: ... |
|  [ ] Spiritvein Solidbone x4    (GL Temp T2)     |                    |
|                                                  |  [Buka Monster ->] |
+--------------------------------------------------+--------------------+
```

### C. Layar Mid-Hunt Monster Cheat Sheet (`/monsters/alatreon`)
Keputusan utama layar ini: "Bawa elemen apa, serang bagian mana, dan mekanik bahaya apa yang harus diwaspadai?"

```text
+-----------------------------------------------------------------------+
|  ALATREON (Elder Dragon) · Master Rank    [Tipe: Tidak Bisa Capture]  |
+-----------------------------------------------------------------------+
|  SWITCH FASE ELEMEN:  [ Fire Active ]  [ Dragon Active ]  [ Ice Act ] |
|  Kelemahan Utama saat Fire Active: ICE (3*) > Water (2*)              |
|  Peringatan Hunt: Wajib pecah Tanduk saat Dragon Active agar tidak    |
|  ganti ke Ice Active. Bawa Astera Jerky untuk Escaton Judgment.       |
+-----------------------------------------------------------------------+
|  HITZONE & TENDERIZE (Filter: [Semua] [Sever] [Blunt] [Shot])         |
|  Bagian       | Sever (Tend.) | Blunt (Tend.) | Shot (Tend.) | Ice    |
|  Forelegs     | [HZV] ([T]) * | [HZV] ([T]) * | [HZV] ([T])  | [Elem] |
|  Head         | [HZV] ([T]) * | [HZV] ([T]) * | [HZV] ([T])  | [Elem] |
|  ...  (Angka diambil dari game.db; * = memicu Weakness Exploit >= 45) |
+-----------------------------------------------------------------------+
|  Blight: Semua 5 Blight (Bawa Blight Res 3 / Coalescence)             |
|  Roar: High (Earplugs 5) · Trap: Imun · Flash: Hanya saat tidak enrage|
+-----------------------------------------------------------------------+
```

## 5. Keadaan Antarmuka dan Aksesibilitas (Resilience Baseline)

Untuk memastikan aplikasi siap pakai dalam kondisi nyata (termasuk lewat HP dan keyboard):
- **Tiga State Data Wajib**: Setiap modul yang memuat data dari database harus memiliki tampilan Loading (menyebutkan apa yang dimuat), Empty State yang informatif (menyebutkan penyebab kosong dan tombol aksi pertama), dan Error State (jika server lokal terputus, menampilkan pesan jelas beserta tombol coba lagi).
- **Navigasi Keyboard Penuh**: `Ctrl+K` membuka pencarian, panah atas/bawah memilih hasil, `Enter` membuka halaman/drawer, `Escape` menutup drawer atau modal, dan indikator fokus visual jelas untuk navigasi `Tab`.
- **Kontras Keterbacaan**: Seluruh teks dan badge elemen/status harus memenuhi kontras WCAG AA (minimal 4.5:1 untuk teks normal dan 3:1 untuk teks besar/elemen UI), baik pada mode gelap maupun mode terang.

## 6. Arah Visual Terkunci (`DESIGN.md`)

Seluruh keputusan arah visual telah disepakati bersama pengguna dan didokumentasikan rinci di `DESIGN.md`:

- **Tema**: Terang rendah silau (Warm Parchment Light, dasar kertas `#EFE9DC`, bukan putih murni) agar nyaman dilihat berdampingan dengan layar game.
- **Gaya**: *Hunter's Field Journal* (tinta gelap `#231E18`, aksen terracotta segel `#9B3420`, warna fungsional hijau lumut `#2C5E3B` dan kuningan tua `#7B4B0A`, seluruh pasangan terverifikasi WCAG AA).
- **Kepadatan & Dial**: Seimbang (`ENERGY 2 / RHYTHM 2 / MOTION 1`), tipografi self-hosted offline (`Newsreader` + `Source Sans 3` + `IBM Plex Mono`).
- **Tiga Negara Responsif**: Tata letak terpisah untuk HP (`< 640px` dengan Bottom Nav berlabel + Material Bottom Sheet), Tablet/Split-Screen (`640px-1023px`), dan Desktop (`>= 1024px`).
- **Identitas Nama**: **Hunter's Ledger** (wordmark tipografis `Newsreader`).
