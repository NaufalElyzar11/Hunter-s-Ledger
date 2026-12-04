# DESIGN.md: Arah Visual dan Sistem Antarmuka

Status: Disepakati dari Preferensi Pengguna (v1.0)
Nama Aplikasi: **Hunter's Ledger** (wordmark tipografis `Newsreader`, tanpa logo grafis tambahan sampai disetujui sesuai R-23)
Dial: `ENERGY 2 / RHYTHM 2 / MOTION 1`

## 1. Identitas dan Karakter Produk

Aplikasi pendamping lokal Monster Hunter World: Iceborne ini dirancang dengan nuansa **Hunter's Field Journal**: buku catatan penelitian lapangan ala Research Commission.

- **Sifat Tema**: Terang rendah silau (Warm Parchment Light). Permukaan utama memakai krem perkamen hangat (`#EFE9DC`), bukan putih murni (`#FFFFFF`), agar mata tetap nyaman saat layar diletakkan di monitor kedua atau dibuka di ponsel selama sesi bermain panjang.
- **Kepadatan Informasi**: Seimbang. Jarak antar bagian cukup lega untuk dibaca cepat di layar HP (360px ke atas) maupun layar desktop tanpa harus terus menggulir panjang.
- **Kontrol Default**: Notasi tombol combo dan panduan aksi tampil dalam format **Xbox** secara default (`Y`, `B`, `RT`, `LB`), dengan tombol ganti cepat ke **PlayStation** dan **PC (Keyboard + Mouse)** di header.
- **Aturan Tema**: Karena pengguna menetapkan tema terang rendah silau secara eksplisit, tema ini menjadi tampilan tunggal aplikasi agar seluruh kontras warna, permukaan kertas, dan badge elemen terkalibrasi penuh tanpa kompromi.

## 2. Dials dan Five Levers

- **ENERGY 2 (Balanced)**: Punya karakter khas buku catatan lapangan yang hangat dan terstruktur, tanpa dekorasi mencolok yang mengalihkan perhatian dari angka drop rate atau hitzone.
- **RHYTHM 2 (Balanced)**: Kerangka navigasi dan komponen konsisten, tetapi komposisi tiap halaman berbeda mengikuti keputusan utama layar tersebut (Beranda: fokus pencarian + wishlist; Crafting: pohon level + drawer kanan; Monster: switch fase + tabel hitzone; Playbook: matriks arketipe + blok combo).
- **MOTION 1 (Calm)**: Hanya menggunakan umpan balik interaksi langsung (`hover`, `:active` untuk layar sentuh, pembukaan Drawer/Bottom Sheet 160ms dengan `ease-out`, dan sorotan fokus). Tidak ada animasi berulang, parallax, atau efek memantul.

Penerapan Five Levers:
1. **Satu titik fokus per layar**: Beranda fokus ke kotak pencarian global (`Ctrl+K`); Material fokus ke kartu "Cara Tercepat"; Crafting fokus ke daftar belanja gabungan; Monster fokus ke kelemahan fase aktif; Unlock fokus ke langkah aktif berikutnya.
2. **Kontras hierarki**: Judul entitas memakai serif hangat (`Newsreader`), isi dan label memakai humanist sans (`Source Sans 3`), dan seluruh angka statistik/tombol memakai monospace tabular (`IBM Plex Mono`).
3. **Ruang kosong sebagai struktur**: Bagian dipisahkan oleh garis tinta tipis dan spasi berjenjang, bukan menumpuk shadow pada setiap kotak.
4. **Satu aksen terarah**: Warna segel terracotta (`#9B3420`) hanya dipakai pada tombol aksi utama, indikator navigasi aktif, penanda "Cara Tercepat", dan fokus keyboard.
5. **Motif identitas**: Garis ganda tipis ala header buku catatan lapangan (`double rule` 3px) pada judul halaman, penomoran langkah pada pohon prasyarat, serta kotak tinta berbingkai tegas untuk notasi tombol controller Xbox/PS/PC.

## 3. Palet Warna (Terverifikasi WCAG AA)

Mengacu pada batas maksimal 2 warna inti + 1 aksen di luar warna netral kertas dan tinta. Seluruh rasio kontras di bawah ini telah diverifikasi secara matematis menggunakan `contrast-check.py` (standar WCAG AA: teks normal >= 4.5:1, teks besar dan batas komponen UI >= 3.0:1).

### Permukaan Kertas & Tinta (Netral Hangat)

| Token CSS | Hex | Peran | Rasio Kontras Terverifikasi |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#EFE9DC` | Latar halaman utama (kertas perkamen rendah silau) | Dasar perbandingan |
| `--bg-surface` | `#F7F3E9` | Permukaan kartu utama, tabel, dan Slide-over Drawer | Lebih terang sedikit dari kanvas untuk elevasi halus |
| `--bg-inset` | `#E4DCCB` | Header tabel, area input pencarian, blok combo, dan latar reses | Membedakan area data sekunder tanpa garis berat |
| `--border-subtle` | `#C8BDA6` | Garis pemisah baris tabel dan sekat antar bagian | Dekoratif/struktural non-interaktif |
| `--border-strong` | `#7A6D57` | Batas input, tombol sekunder, checkbox, dan batas kartu aktif | 4.18:1 di kanvas, 4.56:1 di surface, 3.71:1 di inset (PASS >= 3.0:1 UI) |
| `--ink-primary` | `#231E18` | Teks utama, judul, angka hitzone & drop rate | 13.66:1 di kanvas, 14.92:1 di surface, 12.12:1 di inset (PASS) |
| `--ink-secondary` | `#52493C` | Metadata, subjudul, keterangan rank dan syarat tambahan | 7.30:1 di kanvas, 7.97:1 di surface, 6.48:1 di inset (PASS) |

### Warna Aksen & Warna Inti Fungsional (1 Aksen + 2 Core)

| Token CSS | Hex | Latar Tint | Peran Fungsional | Rasio Kontras Terverifikasi |
| :--- | :--- | :--- | :--- | :--- |
| `--accent-guild` | `#9B3420` | `#F3E1DA` | Aksen tunggal: CTA primer, navigasi aktif, sorotan "Cara Tercepat", error, dan ring fokus keyboard | 5.97:1 di kanvas, 6.52:1 di surface, 5.71:1 di tint, 6.52:1 untuk teks `#F7F3E9` di atas tombol aksen (PASS) |
| `--tone-moss` | `#2C5E3B` | `#DFEBE2` | Core 1 (Status Selesai / Aman): Checklist selesai, rekomendasi Capture, syarat terpenuhi | 6.26:1 di kanvas, 6.84:1 di surface, 6.18:1 di tint, 6.84:1 untuk teks `#F7F3E9` di atas moss (PASS) |
| `--tone-ochre` | `#7B4B0A` | `#F2E6CD` | Core 2 (Sorotan Taktis): Investigation Gold Box, Weakspot HZV >= 45, Master Rank / Guiding Lands | 6.08:1 di kanvas, 6.64:1 di surface, 5.95:1 di tint, 6.64:1 untuk teks `#F7F3E9` di atas ochre (PASS) |

Aturan ketegasan status (non color-only): Setiap warna status wajib dipasangkan dengan teks atau label eksplisit (misalnya teks "Selesai", "Gold 18%", "Weakspot", "Imun Trap"), tidak pernah mengandalkan perbedaan warna semata.

## 4. Tipografi (Offline Self-Hosted)

Seluruh file font disimpan lokal di `web/public/fonts/` (`.woff2`) agar aplikasi tampil konsisten 100% offline tanpa meminta Google Fonts.

| Peran | Font Utama (Fallback) | Skala Fluid (`clamp`) | Alasan Pemilihan |
| :--- | :--- | :--- | :--- |
| Judul Halaman & Entitas (H1, H2) | `Newsreader` (`Georgia, serif`) | H1: `clamp(1.5rem, 2.4vw, 2.125rem)`, H2: `clamp(1.2rem, 1.6vw, 1.5rem)` | Memberi karakter catatan ekspedisi lapangan yang tajam dan mudah memisahkan judul monster/item dari tabel data. |
| Teks UI, Paragraf & Label | `Source Sans 3` (`system-ui, sans-serif`) | Body: `clamp(0.9375rem, 1vw, 1rem)`, Small: `0.875rem` | Humanist sans dengan bentuk huruf terbuka; nyaman dibaca untuk penjelasan Bahasa Indonesia maupun nama item Inggris pada kepadatan seimbang. |
| Angka Statistik & Tombol Kontrol | `IBM Plex Mono` (`ui-monospace, monospace`) | `0.875rem` dengan `font-variant-numeric: tabular-nums` | Menjaga kolom persentase drop, angka hitzone, level MR, dan input Xbox (`Y+B`, `RT+B`) sejajar vertikal; dilarang dipakai untuk judul halaman. |

Aturan zoom: Seluruh ukuran teks memakai satuan `rem` tanpa wadah `overflow: hidden` pada blok teks agar tetap terbaca bersih saat diperbesar hingga 200%.

## 5. Bentuk, Elevasi, Ikon, dan Komponen

- **Border Radius (Hirarkis, bukan semua kapsul)**:
  - Kartu utama, panel Drawer, dan blok combo: `6px` (tegas seperti kartu indeks kertas).
  - Input pencarian, tombol aksi, dan dropdown: `4px`.
  - Badge status dan notasi tombol kontrol (`Y`, `B`, `RT`): `4px` persegi berbingkai, bukan pil bulat seragam.
- **Shadow (Sangat Terbatas)**:
  - Kartu biasa di permukaan halaman **duduk rata tanpa shadow**, dibedakan melalui permukaan `#F7F3E9` dan garis `1px solid #C8BDA6`.
  - Shadow tipis (`0 12px 28px rgba(35, 30, 24, 0.14)`) hanya diizinkan pada elemen yang benar-benar mengambang di atas halaman: **Command Palette (`Ctrl+K`)** dan **Slide-over Material Drawer / Mobile Bottom Sheet**.
- **Glassmorphism & Glow**: Tidak digunakan (`0` blur, `0` glow). Tekstur kertas yang bersih dan kontras tinta lebih efektif untuk keterbacaan saat bermain.
- **Ikon**: Gunakan ikon hanya jika membantu pemindaian cepat (simbol elemen Api/Air/Petir/Es/Naga, ikon tipe senjata, ikon kunci/centang, dan indikator arah untuk Drawer). Jangan gunakan ikon dekoratif generik atau emoji di judul/tombol.

## 6. Responsif Tiga Negara Layar (PC + Tablet/Split-Screen + HP Wi-Fi LAN)

Tata letak dirancang dalam tiga rentang lebar (bukan sekadar desktop yang diperkecil ke HP):

| Rentang Lebar | Konteks Pakai | Tata Letak & Navigasi | Penanganan Drawer & Tabel |
| :--- | :--- | :--- | :--- |
| `< 640px` (Sempit / HP) | Layar kedua di HP via Wi-Fi lokal | Header ringkas (Judul + tombol Cari + Toggle Xbox/PS/PC). **Bottom Navigation Bar** tetap di bawah (tinggi 60px + `env(safe-area-inset-bottom)`) berisi 4 tujuan terpenting (Beranda, Crafting, Build, Monster) + tombol berlabel **"Menu"** untuk Playbook & Unlocks. Halaman wajib punya `padding-bottom: 84px` agar baris terbawah tidak pernah tertutup. | Material Drawer tampil sebagai **Bottom Sheet** (85% tinggi layar, bisa ditutup dengan tombol Tutup atau `Escape`). Tabel drop rate dan Hitzone berubah menjadi daftar baris bertumpuk rapi tanpa scroll horizontal. |
| `640px - 1023px` (Sedang / Split-Screen & Tablet) | Monitor kedua mode split-screen atau tablet | Top Navigation Bar kompak + grid 2 kolom adaptif (`minmax(280px, 1fr)`). | Material Drawer meluncur dari kanan dengan lebar `min(420px, 85vw)` menutupi konten dengan backdrop tipis. |
| `>= 1024px` (Lebar / Desktop) | Monitor kedua penuh atau jendela browser PC | Top Navigation Bar lengkap (6 menu nyata + kotak pencarian `Ctrl+K` + selector MR & Kontrol Xbox/PS/PC). Konten maksimal `1200px` terpusat. | Material Drawer meluncur dari kanan selebar `440px` dengan breadcrumb tumpuk internal; halaman utama tetap terlihat di sebelah kiri. |

Standar sentuh & interaksi:
- Seluruh tombol, tab, link navigasi, dan baris klikabel memiliki tinggi/area sentuh minimal `44px x 44px` dengan jarak antar tombol minimal `8px`.
- Tidak ada interaksi hover-only: seluruh tooltip atau preview material dapat dibuka lewat klik/tap dengan umpan balik `:active`.

## 7. Standar Aksesibilitas & State Data

- **Keyboard & Fokus**: Seluruh elemen interaktif dapat diakses lewat `Tab` / `Shift+Tab`, diaktifkan dengan `Enter` / `Space`, dan modal/drawer ditutup dengan `Escape`. Fokus memakai `outline: 2px solid #9B3420; outline-offset: 2px;` (rasio 5.97:1 terhadap kanvas).
- **Tiga State Data Wajib**:
  - **Loading**: Menampilkan pesan teks jelas apa yang sedang dimuat (misalnya "Memuat tabel drop rate dari database lokal...").
  - **Empty**: Menjelaskan mengapa kosong dan menyediakan satu tombol aksi langsung (misalnya "Wishlist masih kosong. Pilih Charm atau Build untuk mulai melacak material.").
  - **Error**: Menjelaskan penyebab kegagalan (misalnya koneksi ke server lokal terputus) dan menyediakan tombol "Muat Ulang".

## 8. Catatan Alasan Setiap Keputusan Utama (R-31)

- **Kenapa warna kertas `#EFE9DC`?** Memenuhi permintaan pengguna "terang tapi tidak terlalu terang" sehingga nyaman diletakkan di samping layar game tanpa silau putih murni.
- **Kenapa aksen `#9B3420` (Terracotta Segel)?** Menyatu dengan identitas *Hunter's Field Journal* sekaligus lolos rasio kontras 5.97:1 hingga 6.52:1 di seluruh permukaan.
- **Kenapa `Newsreader` + `Source Sans 3` + `IBM Plex Mono`?** Memberi identitas jurnal penelitian lapangan yang tidak generik, menjaga teks Bahasa Indonesia mudah dipindai, dan meratakan angka statistik game.
- **Kenapa kartu duduk rata tanpa bayangan?** Mempertahankan kesan halaman buku catatan yang tenang dan memastikan bayangan hanya menandai lapisan Drawer/Command Palette yang benar-benar mengambang.
- **Kenapa Bottom Nav berlabel di HP?** Pengguna di HP memakai ibu jari saat tangan lain memegang controller Xbox; label teks memastikan navigasi langsung terbaca tanpa menebak ikon.

## 9. Identitas Nama Resmi

Nama aplikasi ditetapkan menjadi **Hunter's Ledger**, ditampilkan sebagai wordmark teks dengan huruf serif `Newsreader` tanpa logo grafis tambahan agar tetap bersih sesuai gaya catatan penelitian lapangan.
