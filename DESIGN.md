# DESIGN.md: Arah Visual dan Sistem Antarmuka

Status: v2.0 (Fase 5, tampilan), menggantikan tema terang v1.0 atas pilihan pengguna
Nama Aplikasi: **Hunter's Ledger** (wordmark `Grenze` + lambang buku catatan bergores cakar)
Dial: `ENERGY 3 / RHYTHM 2 / MOTION 3`

## 1. Identitas dan Karakter Produk

Aplikasi pendamping lokal Monster Hunter World: Iceborne. Nuansanya adalah **menu game di meja Handler**: kulit gelap, kayu, dan aksen kuningan, seperti layar Item Box, Smithy, dan Hunter's Notes di dalam game.

- **Sifat Tema**: Gelap hangat (bukan hitam pekat). Kanvas `#15100C` bertekstur serat kulit halus dan cahaya hangat tipis di sudut, sehingga layar tetap nyaman di monitor kedua saat ruangan redup.
- **Kepadatan Informasi**: Seimbang. Jarak antar bagian cukup lega untuk HP (360px ke atas) maupun desktop.
- **Kontrol Default**: Notasi tombol combo tampil dalam format **Xbox** (`Y`, `B`, `RT`, `LB`), dengan ganti cepat ke **PlayStation** dan **PC** di header.
- **Aturan Tema**: Satu tema tunggal (gelap). Pengguna memilih "Gelap ala menu game" pada Fase 5, menggantikan tema perkamen terang v1.0. Semua kontras di bawah sudah dihitung ulang untuk tema ini.

## 2. Dials dan Five Levers

- **ENERGY 3**: Panel berbingkai kuningan, judul `Grenze`, potret monster bercahaya. Tetap menahan diri di area data: tabel, angka, dan drop rate tidak diberi ornamen.
- **RHYTHM 2**: Kerangka navigasi konsisten; komposisi tiap halaman mengikuti keputusan utamanya (Beranda: target buruan + wishlist; Monster: potret + kelemahan; Build: pilih senjata; Playbook: papan senjata).
- **MOTION 3 (Ekspresif)**: Dipilih pengguna. Transisi halaman, kartu yang "dibagikan" satu per satu, potret monster melayang dengan parallax mengikuti kursor, bara api di latar potret, stempel saat checkbox dicentang, dan angka hasil kalkulator yang bergulir. Semua dimatikan saat `prefers-reduced-motion: reduce` (lihat bagian 6).

Penerapan Five Levers:
1. **Satu titik fokus per layar**: Beranda fokus ke potret target buruan berikutnya; Monster fokus ke potret dan kelemahan; Build fokus ke papan pilih senjata; Unlock fokus ke langkah aktif berikutnya.
2. **Kontras hierarki**: Judul memakai `Grenze` (serif bergaya blackletter ringan, terasa seperti papan quest), isi dan angka memakai `Source Sans 3` dengan angka tabular.
3. **Ruang kosong sebagai struktur**: Panel utama diberi siku kuningan di sudut, panel data di dalamnya berupa ceruk gelap tanpa bingkai ganda.
4. **Satu aksen terarah**: Kuningan `#D3AC62` untuk tombol utama, navigasi aktif, judul kecil, dan ring fokus (versi terang `#E8C780`).
5. **Motif identitas**: Garis kuningan dengan berlian di bawah judul halaman, soket bundar berbingkai untuk ikon senjata dan monster, dan medali untuk potret monster.

## 3. Palet Warna (Terverifikasi WCAG AA)

Rasio dihitung dengan rumus luminans relatif WCAG 2.x. Standar: teks normal >= 4.5:1, teks besar dan batas komponen UI >= 3.0:1.

### Permukaan & Tinta

| Token CSS | Hex | Peran |
| :--- | :--- | :--- |
| `--bg-canvas` | `#15100C` | Latar halaman (kulit gelap) |
| `--bg-surface` | `#211913` | Panel utama, drawer |
| `--bg-raised` | `#2B2119` | Tombol sekunder, chip, papan pilih senjata |
| `--bg-inset` | `#181210` | Ceruk data: tabel, input, blok combo |
| `--border-subtle` | `#3F3125` | Garis pemisah dekoratif |
| `--border-strong` | `#8A6E48` | Batas input, tombol, checkbox |

| Warna teks / batas | canvas | surface | raised | inset |
| :--- | :--- | :--- | :--- | :--- |
| `--ink-primary` `#EBDFC6` | 14.31 | 13.11 | 11.92 | 14.04 |
| `--ink-secondary` `#B8A88B` | 8.11 | 7.43 | 6.75 | 7.96 |
| `--accent-guild` `#D3AC62` | 8.86 | 8.12 | 7.38 | 8.69 |
| `--accent-bright` `#E8C780` (ring fokus) | 11.62 | 10.64 | 9.68 | 11.40 |
| `--border-strong` `#8A6E48` (batas UI) | 3.96 | 3.63 | 3.30 | 3.89 |

### Aksen & Warna Status

| Token CSS | Hex | Latar Tint | Peran | Kontras di surface / di tint |
| :--- | :--- | :--- | :--- | :--- |
| `--accent-guild` | `#D3AC62` | `#3A2D1A` | Aksen tunggal: CTA, navigasi aktif, judul kecil | 8.12 / 6.27 |
| `--tone-moss` | `#8CC48C` | `#1E2F22` | Selesai / aman / bisa di-capture | 8.56 / 7.00 |
| `--tone-ochre` | `#E6B25A` | `#3B2D16` | Sorotan taktis: Gold box, weakspot, Tempered | 8.97 / 6.92 |
| `--tone-ember` | `#E8775B` | `#3D1E16` | Error dan peringatan | 5.95 / 5.17 |

Teks gelap `#1B140F` di atas tombol kuningan: 8.54:1 (`#D3AC62`) dan 11.19:1 (`#E8C780`).

Aturan status (non color-only): setiap warna status selalu berpasangan dengan teks ("Selesai", "Tempered", "Lemah Ice ★★★"), tidak pernah warna saja.

## 4. Tipografi (Offline Self-Hosted)

Font dipasang lewat paket `@fontsource` sehingga ikut ter-bundle dan bekerja 100% offline.

| Peran | Font (Fallback) | Skala | Alasan |
| :--- | :--- | :--- | :--- |
| Judul hero (nama monster, Beranda) | `Grenze` 700 | `clamp(2.1rem, 4.6vw, 3.6rem)` | Bentuk huruf bersudut seperti papan quest dan judul menu game, tapi tetap terbaca untuk nama panjang. |
| Judul halaman & panel (H1 sampai H3) | `Grenze` 600 | H1 `clamp(1.75rem, 3vw, 2.5rem)` | Satu keluarga judul agar konsisten. |
| Teks UI, paragraf, label, angka | `Source Sans 3` | Body `clamp(0.9375rem, 1vw, 1rem)` | Humanist sans yang nyaman untuk Bahasa Indonesia; angka memakai `tabular-nums` agar kolom drop rate dan hitzone rata. |
| Notasi tombol controller | `IBM Plex Mono` | `0.875rem` | Hanya untuk keycap `Y+B`, `RT`, `Ctrl+K`. |

Aturan zoom: ukuran teks memakai `rem`, blok teks tidak memakai `overflow: hidden`, sehingga tetap terbaca saat diperbesar 200%.

## 5. Bentuk, Elevasi, Gambar, dan Komponen

- **Radius**: panel `3px`, kontrol `4px`. Soket ikon dan potret monster bundar karena meniru soket item dan medali di game.
- **Panel**: panel utama punya siku kuningan di dua sudut dan bayangan dalam tipis; panel data di dalamnya berupa ceruk gelap tanpa siku.
- **Shadow & glow**: glow kuningan hanya pada elemen yang sedang aktif (senjata terpilih, halo potret, tombol utama saat hover). Bayangan mengambang hanya untuk Command Palette dan Material Drawer.
- **Checkbox**: kotak kustom berbingkai kuningan dengan centang hijau lumut; saat dicentang muncul stempel.
- **Gambar dan ikon** (semua lokal di `web/public/img/`, dibangun oleh `npm run assets`):
  - Potret monster 256px dari set gambar **MHWorldData** (lisensi MIT), dipetakan lewat ID monster yang sama dengan `game.db` (87 monster). Lima monster belum punya gambar di set itu (Frostfang Barioth, Furious Rajang, Raging Brachydios, Alatreon, Fatalis) dan memakai lambang pengganti.
  - Ikon item berupa SVG garis dari MHWorldData yang diwarnai sesuai `icon_color` item di game (1336 item, 372 file).
  - Ikon jenis senjata, bagian armor, elemen, status, slot dekorasi, dan region Guiding Lands juga dari MHWorldData. Region Tundra belum punya ikon dan memakai lambang pengganti.
  - Tidak ada gambar hasil karang. Jika gambar tidak ada, tampil lambang pengganti, bukan gambar lain.

## 6. Gerak (MOTION 3)

| Gerak | Kapan | Durasi |
| :--- | :--- | :--- |
| Halaman masuk | Saat pindah halaman, bagian-bagian naik berurutan | 560ms, jeda sekitar 70ms per bagian (maks 400ms) |
| Kartu dibagikan | Grid monster, crafting, playbook | 520ms, jeda 40ms per kartu, dibatasi setelah kartu ke-14 |
| Potret monster | Melayang pelan, cincin berputar, halo bernapas, parallax mengikuti kursor | Berulang; berhenti saat tidak terlihat |
| Bara api | Kanvas partikel di belakang potret (maks 80 partikel) | Berhenti saat tab tersembunyi atau di luar layar |
| Stempel checkbox | Saat kotak yang disentuh pengguna berubah tercentang (tidak saat halaman dimuat) | 320ms + cincin 520ms |
| Angka bergulir | Hasil kalkulator Affinity dan Effective Raw | 650ms ease-out |
| Hover | Kartu terangkat 2 sampai 3px, kilau pada tombol utama | 160ms (kilau 700ms) |

Reduced motion: `prefers-reduced-motion: reduce` mematikan semua animasi (durasi 1ms), kanvas bara tidak dibuat, parallax nonaktif, dan angka langsung ke nilai akhir. Terverifikasi: 0 animasi berjalan dan 0 kanvas dalam mode itu.

## 7. Responsif

| Rentang Lebar | Tata Letak |
| :--- | :--- |
| `< 640px` (HP) | Header ringkas + Bottom Navigation berlabel (Beranda, Crafting, Build, Monster, Menu). Potret monster pindah ke atas judul dengan ukuran 160px. Tabel menjadi daftar bertumpuk tanpa scroll horizontal. Material Drawer menjadi Bottom Sheet. |
| `640px - 1023px` | Navigasi atas ringkas, grid 2 kolom adaptif, Drawer dari kanan `min(420px, 85vw)`. |
| `>= 1024px` | Navigasi atas lengkap, konten maksimal `1200px`, hero dua kolom (teks kiri, potret kanan). |

Area sentuh minimal `44px x 44px`, tidak ada interaksi yang hanya bisa lewat hover.

## 8. Aksesibilitas & State Data

- **Keyboard & Fokus**: semua elemen interaktif bisa dicapai dengan `Tab`, diaktifkan dengan `Enter` / `Space`, drawer dan palette ditutup dengan `Escape`. Ring fokus `2px solid #E8C780` (minimal 9.68:1 di semua permukaan).
- **Tiga State Data**: Loading (teks jelas apa yang dimuat), Empty (alasan + satu aksi), Error (penyebab + "Muat Ulang"), dengan warna ember untuk error.
- **Gambar**: ikon dekoratif memakai `alt=""` / `aria-hidden` karena nama selalu tertulis di sebelahnya; potret besar monster memakai nama monster sebagai `alt`.

## 9. Catatan Alasan Keputusan Utama (R-31)

- **Kenapa beralih ke tema gelap?** Pengguna meminta tampilan yang lebih "Monster Hunter" dan memilih langsung "Gelap ala menu game". Menu di dalam game memakai kulit gelap dan kuningan, jadi tema ini terasa satu dunia dengan game di layar sebelah.
- **Kenapa kuningan `#D3AC62`?** Warna logam yang dipakai bingkai UI game; kontrasnya 7.38 sampai 8.86:1 di semua permukaan.
- **Kenapa `Grenze`?** Menggantikan `Newsreader`. Bentuknya bersudut dan sedikit gotik seperti papan quest, berbeda dari serif buku biasa, dan masih jelas untuk nama monster panjang.
- **Kenapa gambar dari MHWorldData, bukan scraping wiki?** Set gambar itu berlisensi MIT, ID-nya sama persis dengan `game.db` (tidak perlu menebak nama), dan semua file bisa disimpan lokal agar aplikasi tetap offline.
- **Kenapa gerak ekspresif tapi bisa dimatikan?** Pengguna memilih "Ekspresif". Gerak yang berulang (potret, bara) berhenti saat tidak terlihat agar tidak membebani PC saat game berjalan, dan semuanya mati di mode reduced motion.

## 10. Identitas Nama Resmi

**Hunter's Ledger**, ditampilkan sebagai wordmark `Grenze` dengan lambang buku catatan bergores tiga cakar (gambar SVG buatan sendiri, bukan aset Capcom).
