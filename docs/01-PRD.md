# Product Requirements Document (PRD): MHW: Iceborne Local Companion

Status: Disepakati (v1.0)
Target Game: Monster Hunter World + Iceborne (seluruh tahap dari awal bermain Low Rank, High Rank, Master Rank, hingga update final Fatalis)
Mode Operasi: Aplikasi Web Lokal di PC dengan akses HP/tablet via Wi-Fi lokal aktif sejak Fase 1
Arah Visual: Merujuk ke `DESIGN.md` (Hunter's Field Journal, terang rendah silau, kepadatan seimbang, kontrol default Xbox)

## 1. Masalah yang Ingin Diselesaikan

Pemain Monster Hunter World: Iceborne hampir selalu membuka referensi eksternal saat bermain. Situs wiki umum seperti Fextralife, Kiranico, spreadsheet Guiding Lands, dan album build di Reddit masing-masing hanya menjawab satu potongan masalah. Akibatnya, saat berburu atau menyiapkan gear, muncul empat hambatan berulang:

1. **Tab berlapis dan kehilangan konteks**: Untuk membuat satu item seperti Frost Charm Lv 1 sampai Lv 5, pemain harus membuka halaman Charm, lalu membuka 6 sampai 10 tab baru untuk mengecek satu per satu asal materialnya (seperti Smooth Icehide, Tempered Icehide, atau Guiding Reef Crystal).
2. **Data mentah tanpa rekomendasi aksi**: Kiranico menampilkan persentase drop yang akurat, tetapi tidak langsung menyimpulkan rute tercepat (apakah cukup kejar Gold Investigation Box, wajib putus ekor, capture lebih cepat dari kill, atau tukar saja pakai Celestial Wyverian Print di Elder Melder).
3. **Wiki umum sering tidak konsisten**: Beberapa halaman wiki komunitas memiliki penamaan material yang keliru atau panduan quest unlock yang tersebar tanpa urutan prasyarat yang jelas (misalnya urutan quest untuk membuka Temporal Mantle dan Temporal Mantle+, atau syarat membuka bahan makanan Canteen).
4. **Build dan cara bermain terpisah**: Album meta build sering hanya menampilkan gambar armor dan dekorasi tanpa menjelaskan alur progresi (kapan pakai Raging Brachydios vs kapan wajib ganti senjata es/api untuk Alatreon) serta bagaimana cara memainkan sub-tipe senjatanya (misalnya perbedaan gaya main Gunlance Normal, Long, Wide, dan Slaplance).

## 2. Tujuan Produk dan Profil Pengguna

Produk ini adalah aplikasi pendamping lokal yang memusatkan seluruh kebutuhan referensi dan perencanaan bermain MHW: Iceborne dalam satu tempat yang cepat diakses tanpa login dan tanpa ketergantungan internet saat bermain.

### Skenario Penggunaan Utama
- **Pra-berburu (Persiapan di Astera / Seliana)**: Memilih target build, mengecek daftar belanja material dari level saat ini sampai max, melihat urutan quest unlock untuk Mantle atau Canteen, dan menentukan region Guiding Lands yang perlu dinaikkan.
- **Saat berburu (Mid-Hunt Lookup)**: Membuka pencarian cepat dalam hitungan detik di monitor kedua, via Alt+Tab, atau lewat layar HP di jaringan lokal yang sama untuk mengecek titik lemah monster, kelemahan elemen per fase, atau combo senjata.
- **Eksplorasi senjata baru**: Mempelajari arketipe, pola gerakan, posisi terhadap monster, dan build progresi senjata yang belum pernah dicoba.

### Konvensi Bahasa
- Antarmuka, navigasi, penjelasan strategi, dan panduan playstyle menggunakan Bahasa Indonesia yang ringkas dan langsung pada intinya.
- Nama monster, material, skill, quest, charm, senjata, dan lokasi tetap memakai istilah resmi Bahasa Inggris di dalam game (seperti Rathian Mantle, Frost Charm V, Weakness Exploit, Guiding Lands Coral Region) agar mudah dicocokkan langsung dengan layar game.

## 3. Kebutuhan Fungsional

### F1. Pencarian Material dan Strategi Farming Tercepat
Pengguna mengetik nama material (contoh: `Rathian Mantle`) dan langsung melihat cara mendapatkannya beserta urutan metode paling efisien.

Kebutuhan rinci:
- Menampilkan daftar lengkap sumber material: Rank (LR, HR, MR), Monster atau Lokasi Gathering, metode perolehan (Target Reward, Carve, Capture, Tail Carve, Part Break spesifik, Shiny Drop, Investigation Silver/Gold Box, Quest Reward, Plunderblade), dan persentase drop riil.
- Bagian **Rekomendasi Cara Tercepat** di posisi teratas layar yang merangkum langkah paling efektif berdasarkan data drop dan mekanik MHW:I. Contoh kasus `Rathian Mantle`:
  - Jalur pintas instan: Tukar di Elder Melder menggunakan Celestial Wyverian Print (didapat dari Steamworks Overdrive atau Limited Bounties mingguan).
  - Jalur berburu terbaik: Ambil MR Investigation Pink Rathian atau Gold Rathian dengan kotak Gold (peluang 18% per kotak Gold) atau Standard MR Rathian kotak Gold (13%).
  - Aksi wajib saat hunt: Pecahkan kepala (1%) dan punggung (1%), potong dan carve ekor (2%), lalu Capture (sama-sama 1% pada Rathian standar seperti Carve, tetapi menghemat waktu hunt).
- Untuk material Guiding Lands, langsung tampilkan **Region**, **Level Region minimal**, status **Normal vs Tempered**, dan catatan mekanik seperti efek skill Geology Lv 1 untuk mengambil shiny drop dua kali.
- Menyediakan tombol cepat untuk melihat daftar equipment yang membutuhkan material tersebut (reverse lookup).

### F2. Pohon Crafting Item/Equipment dan Drill-Down Material
Pengguna memilih satu equipment (Charm, Weapon, Armor, atau Augment) dan melihat seluruh kebutuhan material tanpa perlu membuka tab baru.

Kebutuhan rinci:
- **Tampilan Upgrade Chain penuh**: Contoh `Frost Charm` menampilkan jalur lengkap dari `Frost Charm I` sampai `Frost Charm V`.
- **Kalkulator Rentang Level (Current to Target)**: Pengguna bisa memilih "Saat ini sudah punya Lv 2, target Lv 5" dan aplikasi langsung menjumlahkan total material yang masih dibutuhkan (Bill of Materials).
- **Recursive Material Drill-Down (Slide-over Drawer)**: Mengklik material apa pun di dalam resep (contoh: klik `Tempered Icehide` atau `Guiding Reef Crystal` di `Frost Charm V`) langsung membuka panel samping berisi seluruh informasi F1 (asal monster, Guiding Lands Coral Region Lv 5+, peluang drop, strategi tercepat) tanpa menutup halaman Charm.
- **Integrasi Wishlist Lokal**: Pengguna dapat menambahkan satu Charm, satu cabang senjata dari node saat ini ke node target, atau satu set build penuh ke daftar target farming. Wishlist otomatis mengelompokkan kebutuhan material berdasarkan Monster dan Region Guiding Lands agar beberapa target bisa difarming sekaligus.

### F3. Panduan Build Kontekstual dan Alur Progresi
Menyediakan rekomendasi build lengkap untuk ke-14 jenis senjata, disusun mengikuti tahap progresi permainan dan konteks musuh yang dihadapi.

Kebutuhan rinci:
- **Filter Tahap Progresi**: Low Rank, High Rank, Early MR (MR 1-6), Mid MR Story (Barioth sampai Velkhana), Pre-Shara Ishvalda, Post-Story (MR 24-69, transisi Teostra 3-piece), Pre-Alatreon / Pre-Fatalis (MR 70-99+, Raging Brachydios / Safi'jiiva / Kulve Taroth), dan Endgame (Fatalis / AT Velkhana).
- **Filter Konteks / Matchup**:
  - **General Hunting (Raw/Blast/Status)**: Contoh senjata Lightbreak (Raging Brachydios) untuk berburu monster umum di fase Pre-Fatalis.
  - **Anti-Alatreon**: Memisahkan varian Fire Active (butuh senjata es seperti Frostfang Barioth atau Kjarr Ice) dan Ice Active (butuh senjata api seperti Kjarr Fire atau Silver Rathalos), lengkap dengan pengingat mekanik elemental topple dan pecah tanduk di fase Dragon.
  - **Anti-Fatalis**: Menyorot kebutuhan Heavy Artillery Lv 2 untuk Roaming Ballista/Cannon, Partbreaker untuk pecah tanduk, dan opsi ketahanan api.
  - **Matchup Khusus Lainnya**: Opsi swap dekorasi untuk melawan monster bermekanik spesifik (Effluvia Resistance 3 untuk Vaal Hazak, Windproof/Elderseal untuk Kushala Daora, Thunder/Stun Res untuk Kirin, Blast Res 3 untuk Raging Brachydios).
- **Isi Kartu Build**: Senjata + Augment + Custom Upgrade (jika ada), 5 bagian Armor, Charm, daftar Skill total, rincian Dekorasi (termasuk **Opsi Budget / Comfy** bagi pemain yang belum memiliki dekorasi langka seperti Attack+ 4 atau Expert+ 4), Specialized Tools (Mantles/Boosters), serta alasan singkat kenapa set ini dipilih.
- **Alur Transisi Build**: Menampilkan peta progresi linear/bercabang per senjata (misalnya dari senjata awal MR -> transisi mid-game -> Raging Brachy / Frostfang -> Fatalis) agar pemain tahu urutan upgrade yang tidak membuang material.
- **Konversi Satu Klik ke Wishlist**: Seluruh komponen build (senjata dari base/upgrade saat ini + armor + charm) dapat langsung dimasukkan ke Wishlist F2.

### F4. Navigator Syarat Unlock (Quest, Mantle, Booster, Canteen, Fasilitas)
Memetakan item dan fasilitas yang terkunci di balik rantai quest, NPC, atau kondisi map khusus.

Kebutuhan rinci:
- **Pohon Prasyarat Interaktif (Prerequisite Tree)**: Contoh `Temporal Mantle` dan `Temporal Mantle+`:
  - Menampilkan urutan langkah berantai mulai dari syarat HR 16 (selesai Xeno'jiiva) -> bicara dengan Huntsman -> Special Assignment "The Blazing Sun" (Teostra) -> "Pandora's Arena" (Lunastra repel) -> "No Remorse, No Surrender" (Teostra + Lunastra) -> klaim ke Huntsman.
  - Dilanjutkan ke cabang upgrade `Temporal Mantle+`: syarat MR 150 + sudah punya Temporal Mantle -> Optional Quest "Divine Surge" (Tempered Kirin + Tempered Namielle) -> bicara dengan Armory NPC.
  - Pengguna bisa mencentang langkah yang sudah selesai untuk melihat langkah aktif berikutnya.
- **Panduan Canteen (Meowscular Chef & Grammeowster Chef)**:
  - Daftar lengkap bahan makanan berdasarkan kategori (Meat, Fish, Veggies, Drinks) beserta cara membukanya (Optional Quest, Delivery, Critical Bounty, atau Endemic Life / Gathering saat kondisi map "Flourishing: ...").
  - **Platter & Felyne Skill Finder**: Pengguna memilih skill yang diinginkan (misalnya Felyne Safeguard, Felyne Moxie, Felyne Bombardier untuk Gunlance/CB, Felyne Insurance, Felyne Black Belt untuk Bow/DB) bersama target stat (Attack Up L / Elemental Res L). Aplikasi menampilkan kombinasi warna bahan yang tepat dan menandai bahan mana yang belum pengguna buka.
- **Fasilitas Lain yang Terkunci Quest**: Botanical Research (pembukaan slot panen & Soft Soil fertilizer), Palico Gadgets, Clutch Claw tutorial, dan quest pembuka batas MR (MR 49, MR 69, MR 99).

### F5. Weapon Playbook dan Panduan Gaya Bermain (14 Senjata)
Menjelaskan cara memainkan tiap senjata secara praktis, bukan hanya daftar tombol dasar.

Kebutuhan rinci:
- **Pecahan Arketipe / Sub-Tipe Senjata**: Contoh untuk **Gunlance**:
  - **Normal Shelling**: Fokus loop Full Burst; commitment tinggi; menempel dekat di bagian tubuh yang aman; memanfaatkan window panjang saat monster terjatuh.
  - **Long Shelling**: Fokus Charged Shelling + Wyrmstake Blast; jangkauan aman jarak menengah; damage shelling tidak bergantung pada Affinity/Weakspot sehingga sangat fleksibel untuk memasang skill defensif (Guard, Evade Extender, Earplugs).
  - **Wide Shelling**: Fokus pola cepat Poke-Shell-Poke; commitment rendah; gaya menempel agresif namun mudah langsung guard atau hop menghindar.
  - **Slaplance**: Fokus serangan fisik (Overhead Slam -> Wide Sweep) tanpa shelling; bergantung penuh pada Raw dan 100% Affinity.
- Struktur serupa diterapkan untuk 13 senjata lainnya (misalnya Charge Blade SAED vs Savage Axe, Great Sword TCS vs Frostcraft Crit Draw Hit-and-Run, Switch Axe ZSD Spam vs Power Axe, LBG/HBG per tipe ammo).
- **Matriks Gaya Bermain per Arketipe**:
  - Posisi utama: Tempel musuh, Hit & Run, atau Jarak Menengah/Jauh.
  - Tingkat komitmen animasi (Rendah / Sedang / Tinggi).
  - Mekanik bertahan utama (Guard, Counter, Evade Hop/Roll, I-frame khusus, Mobilitas).
  - Tipe Clutch Claw: Heavy Weapon (1x tenderize) vs Light Weapon (2x tenderize, atau 1x dengan Shaver Jewel / serangan khusus senjata seperti SnS Clawryuken dan DB spinning claw).
- **Combo Inti per Situasi**: Neutral/Poke saat monster aktif, Max DPS saat monster knockdown/KO, Wake-up Attack saat monster tidur, dan cara menjaga mekanik khas senjata (contoh: durasi Wyrmstake Blast berdasarkan jenis Slinger Ammo, manajemen Spirit Gauge, Phial Charge).
- **Toggle Input Kontrol**: Default tampilan menggunakan notasi tombol **Xbox**, dengan tombol ganti global ke **PlayStation** dan **Keyboard + Mouse (PC)**.
- **Skill Wajib vs Skill Comfort**: Daftar prioritas skill khusus arketipe tersebut lengkap dengan alasan singkat, ditambah tautan langsung ke Build F3 yang memakai arketipe tersebut.

### F6. Fitur Tambahan Esensial untuk Mempermudah Bermain
Fitur pelengkap yang langsung memecahkan masalah harian pemain MHW: Iceborne:

1. **Mid-Hunt Monster Cheat Sheet**: Ringkasan satu layar per monster yang dapat dibuka lewat pencarian cepat (`Ctrl+K` / `/`). Menampilkan kelemahan elemen (termasuk perubahan fase seperti Barroth berlumpur vs kering, Zinogre charged, Alatreon Fire/Dragon/Ice), nilai Hitzone (Sever, Blunt, Shot, Element) dengan penanda otomatis Weakspot (HZV >= 45) dan kalkulasi Hitzone setelah Tenderize, bagian tubuh yang bisa dipecah beserta efeknya pada perilaku monster (contoh: pecah sayap Barioth menghentikan seluncurannya), serta tingkat Roar, Blight, dan imunitas Trap/Flash.
2. **Guiding Lands Planner dan Kalkulator Augment**:
   - Peta spawn monster per Region (Forest, Wildspire, Coral, Rotten, Volcanic, Tundra) dari Level 1 sampai 7 (Normal vs Tempered).
   - Kalkulator kombinasi level 6 region (batas total standar 27 level, misalnya kombinasi populer Coral 7 + Volcanic 7 + Tundra 7) serta rekomendasi region mana yang perlu dinaikkan berdasarkan isi Wishlist pengguna.
   - Resep Augment Senjata Rarity 10, 11, dan 12 (misalnya Health Regen I, Affinity Increase, Extra Slots) yang terhubung langsung ke drill-down material F1.
3. **Panduan Farming Dekorasi & Kalkulator Breakpoint Skill**:
   - Rekomendasi quest farming dekorasi sesuai MR pengguna (HR: The Greatest Jagras / The Name's Lavasioth; MR 24+: The Wrath of Thunder Descends; MR 100+: Day of Ruin / Tempered Teostra Seliana Supply Cache; Steamworks festival melding; direct meld Shaver/Mighty Bow/Shield Jewel di Elder Melder).
   - Kalkulator cepat Affinity (Base + Critical Eye + Agitator + Weakness Exploit) dan ringkasan threshold skill penting (Guard 1/3/5, Focus 2/3, Artillery 3 vs 5).
4. **Profil Progres Lokal (Tanpa Akun)**:
   - Menyimpan MR saat ini, senjata utama, Mantle yang sudah terbuka, bahan Canteen yang sudah dimiliki, level Guiding Lands, dan daftar Wishlist di database lokal.
   - Karena tersimpan di server lokal pada PC, progres tetap sinkron saat diakses dari browser PC maupun browser HP di Wi-Fi lokal yang sama.

## 4. Kebutuhan Non-Fungsional

- **Ringan saat game berjalan**: Target konsumsi memori runtime server lokal di bawah 150 MB RAM agar tidak mengganggu performa Monster Hunter World di PC yang sama.
- **Kecepatan pencarian**: Pencarian global (`Ctrl+K`) untuk item, monster, senjata, armor, charm, skill, dan quest harus merespons di bawah 50 ms secara lokal.
- **100% Offline saat digunakan**: Setelah tahap impor data selesai, seluruh fitur inti tidak membutuhkan koneksi internet.
- **Responsif untuk dua skenario layar**: Nyaman dibuka dalam tampilan desktop split-screen / monitor kedua maupun layar ponsel (lebar 360px ke atas) tanpa scroll horizontal.
- **Akurasi data game**: Seluruh angka drop rate, resep crafting, dan hitzone diambil dari ekstraksi data game terverifikasi, bukan hasil tebakan atau salinan manual yang rawan salah ketik.

## 5. Prioritas Tahapan (Phased Scope)

| Fase | Ruang Lingkup | Nilai Utama yang Langsung Bisa Dipakai |
| :--- | :--- | :--- |
| Fase 1 (MVP Inti) | Global Search (`Ctrl+K`), F1 Material Finder & Best Farming Advisor, F2 Equipment/Charm Crafting Tree + Slide-over Drill-Down, F6 Monster Cheat Sheet, Wishlist lokal dasar | Langsung menggantikan tab Kiranico dan Fextralife saat farming material dan cek kelemahan monster |
| Fase 2 (Unlocks & Endgame Loop) | F4 Prerequisite Tree (Mantles, Boosters, Botanical, MR Caps), Canteen Ingredient Tracker + Platter Builder, F6 Guiding Lands Planner & Augment Calculator | Memudahkan penyelesaian konten sampingan, makanan chef, dan manajemen region Guiding Lands |
| Fase 3 (Combat & Build) | F3 Contextual Build Explorer (14 senjata, progresi & matchup seperti Anti-Alatreon / General Lightbreak / Anti-Fatalis + budget swap), F5 Weapon Playbook (14 senjata, arketipe, combo toggle PC/PS/Xbox) | Panduan lengkap memilih gear sesuai progres dan belajar senjata baru |
| Fase 4 (Optimasi & Ekspansi) | Decoration Farming Roadmap, Affinity/Skill Breakpoint Calculator, ekspor/impor backup profil lokal JSON, penyempurnaan PWA / tampilan HP | Pengalaman second-screen penuh untuk endgame jangka panjang |

## 6. Batasan (Non-Goals)

- Tidak membaca memori proses game secara langsung (bukan mod overlay atau memory reader) agar 100% aman dari konflik patch game maupun anticheat.
- Tidak mencakup simulator perhitungan DPS matematis penuh seperti Honey Hunter World Builder (meski menyediakan kalkulator Affinity sederhana dan preset build terkurasi yang sudah diuji komunitas).
- Tidak memerlukan server cloud, sistem akun pengguna, atau fitur sosial/komentar.
