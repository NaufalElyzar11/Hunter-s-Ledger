# Rancangan Skema Data Terkurasi (Curated Content Blueprint)

Status: Disepakati (v1.0 - Cakupan Penuh Low Rank sampai Fatalis)

Data mentah dari `gatheringhallstudios/MHWorldData` sudah mencakup angka drop rate, resep crafting Charm/Weapon/Armor, hitzone monster, dan daftar quest. Namun empat jenis konten inti di aplikasi ini membutuhkan file terkurasi (disimpan sebagai JSON di `data/curated/` lalu dikompilasi ke `guides.db`) agar mudah diedit, divalidasi dengan Zod/JSON Schema, dan di-join langsung dengan ID entitas dari `game.db`.

Catatan: Field `*_game_id` atau `slug` di bawah ini adalah referensi kunci relasional yang akan dipetakan otomatis oleh script ETL terhadap ID aktual di `game.db`.

## 1. Skema Aturan Farming, Elder Melder, dan Guiding Lands

File: `data/curated/farming_rules/material_overrides.json`
Fungsi: Menambahkan jalur pintas Elder Melder, aturan Guiding Lands, dan catatan aksi hunt di atas tabel drop rate mentah dari `game.db`.

```json
{
  "material_slug": "rathian-mantle",
  "melder_shortcut": {
    "available": true,
    "ticket_item": "Celestial Wyverian Print",
    "ticket_quantity": 1,
    "unlock_condition": "Selesai cerita utama Iceborne (MR 24+) atau setelah pernah berburu MR Rathian",
    "how_to_get_ticket": "Bonus mingguan Steamworks Overdrive (1x per minggu) atau selesaikan Limited Bounties mingguan"
  },
  "tactical_notes": [
    "Prioritaskan MR Investigation Pink Rathian atau Gold Rathian dengan kotak Gold (peluang 18% per kotak Gold, dibanding 13% pada Standard MR Rathian).",
    "Pecahkan kepala dan punggung serta potong ekor untuk peluang tambahan di luar reward kotak.",
    "Peluang Capture dan Carve identik pada masing-masing varian Rathian, sehingga Capture lebih cepat untuk mengulang hunt."
  ],
  "guiding_lands": null
}
```

Contoh material eksklusif Guiding Lands (misalnya untuk `Frost Charm V`):

```json
{
  "material_slug": "tempered-icehide",
  "melder_shortcut": {
    "available": false
  },
  "guiding_lands": {
    "monster_slug": "legiana",
    "tempered": true,
    "regions": [
      { "region": "Coral", "min_level": 5 },
      { "region": "Hoarfrost", "min_level": 5 }
    ],
    "geology_1_applies": true,
    "tactical_notes": [
      "Pasang skill Geology Lv 1 agar setiap shiny drop monster Guiding Lands bisa diambil dua kali.",
      "Lakukan Flinch Shot (Wallbang) dan pecah bagian tubuh sesering mungkin untuk memancing shiny drop tanpa harus menunggu monster mati.",
      "Jika belum punya Tempered Legiana di map, buat Lure di Elder Melder setelah pernah mengalahkannya sekali di Guiding Lands."
    ]
  }
}
```

## 2. Skema Panduan Build Kontekstual

File: `data/curated/builds/<weapon_type>.json`
Fungsi: Menyimpan rekomendasi build lengkap per senjata yang dapat difilter berdasarkan tahap progresi (`stage`), konteks musuh (`matchup`), dan arketipe gaya main (`archetype_id`). Setiap item merujuk ke `game.db` agar bisa langsung diubah menjadi daftar belanja Wishlist.

```json
{
  "weapon_type": "long-sword",
  "progression_flow": [
    {
      "stage": "low_rank",
      "label": "Low Rank (Cerita Awal Base World)",
      "summary": "Fokus memahami gerakan senjata dan ketajaman hijau; opsi aman tanpa Defender gear agar tetap merasakan progresi normal, dengan catatan terpisah bagi pengguna Defender gear."
    },
    {
      "stage": "high_rank",
      "label": "High Rank (HR 11 sampai Xeno'jiiva / Pre-Iceborne)",
      "summary": "Mulai menyusun skill inti seperti Weakness Exploit, Health Boost 3, dan senjata elemental/raw dasar sebelum masuk Master Rank."
    },
    {
      "stage": "early_mr",
      "label": "Early MR (MR 1-6)",
      "summary": "Ganti armor High Rank ke armor dasar MR agar tidak terkena one-shot; pakai senjata Ore/Iron atau Viper Tobi."
    },
    {
      "stage": "post_story",
      "label": "Post-Story (MR 24-69)",
      "summary": "Kejar 3-piece Teostra (Master's Touch) agar ketajaman senjata tidak turun saat critical hit."
    },
    {
      "stage": "pre_alatreon",
      "label": "Pre-Alatreon / Pre-Fatalis (MR 70-99+)",
      "summary": "Percabangan wajib: pakai Lightbreak (Raging Brachy) untuk monster umum, atau siapkan senjata Es/Api khusus untuk melewati Escaton Judgment Alatreon."
    },
    {
      "stage": "endgame_fatalis",
      "label": "Endgame (Fatalis)",
      "summary": "Transisi ke 4-piece Fatalis armor + Fatalis weapon untuk efisiensi slot dan True Razor Sharp."
    }
  ],
  "builds": [
    {
      "id": "ls-pre-alatreon-general-lightbreak",
      "title": "Pre-Alatreon General: Lightbreak Edge (TeoBrachy)",
      "stage": "pre_alatreon",
      "matchup": "general",
      "archetype_id": "ls-counter-helmbreaker",
      "why_this_build": "Kombinasi 3-piece Teostra (Master's Touch) dan 2-piece Raging Brachydios (Agitator Secret Lv 7) memberi ketajaman ungu yang nyaris tidak habis dan raw damage tertinggi sebelum Fatalis untuk berburu monster umum.",
      "equipment": {
        "weapon": "Lightbreak Edge",
        "augments": ["Health Regen I", "Affinity Increase I"],
        "head": "Kaiser Crown Beta+",
        "chest": "Brachydium Mail Beta+",
        "arms": "Kaiser Vambraces Beta+",
        "waist": "Kaiser Coil Beta+",
        "legs": "Brachydium Greaves Beta+",
        "charm": "Challenger Charm V",
        "mantles": ["Temporal Mantle+", "Rocksteady Mantle+"]
      },
      "core_skills": [
        { "skill": "Agitator", "level": 7 },
        { "skill": "Critical Eye", "level": 7 },
        { "skill": "Health Boost", "level": 3 },
        { "skill": "Weakness Exploit", "level": 3 },
        { "skill": "Critical Boost", "level": 3 }
      ],
      "budget_swaps": [
        {
          "if_missing": "Challenger Charm V (butuh Guiding Lands Volcanic Lv 7)",
          "use_instead": "Challenger Charm IV atau Master's Charm IV, lalu tambahkan sisa Agitator lewat slot Lv 2/4."
        },
        {
          "if_missing": "Attack+ 4 / Expert+ 4",
          "use_instead": "Prioritaskan Vitality/Critical Eye combo deco dan pastikan Health Boost 3 penuh sebelum mengejar Attack Boost."
        }
      ],
      "matchup_overrides": [
        { "monster": "Raging Brachydios", "swap": "Pasang Blast Resistance Lv 3 agar tidak terkena Blastscourge." },
        { "monster": "Blackveil Vaal Hazak", "swap": "Pasang Effluvia Resistance Lv 3 (wajib)." }
      ]
    },
    {
      "id": "ls-anti-alatreon-fire-active",
      "title": "Anti-Alatreon (Fire Active): Adularia Edge (Frostfang Barioth)",
      "stage": "pre_alatreon",
      "matchup": "anti_alatreon_fire_active",
      "archetype_id": "ls-counter-helmbreaker",
      "why_this_build": "Senjata Blast seperti Lightbreak tidak menyumbang elemental topple melawan Alatreon. Adularia Edge mudah dibuat dari Event Quest 'The Last White Knight' (tanpa RNG Kulve Taroth) dan membawa elemen Es cukup tinggi untuk meredam Escaton Judgment.",
      "equipment": {
        "weapon": "Adularia Edge",
        "augments": ["Health Regen I", "Element/Status Effect Up I"],
        "head": "Kaiser Crown Beta+",
        "chest": "Brachydium Mail Beta+",
        "arms": "Kaiser Vambraces Beta+",
        "waist": "Kaiser Coil Beta+",
        "legs": "Brachydium Greaves Beta+",
        "charm": "Frost Charm V",
        "mantles": ["Temporal Mantle+", "Rocksteady Mantle+"]
      },
      "core_skills": [
        { "skill": "Ice Attack", "level": 6 },
        { "skill": "Health Boost", "level": 3 },
        { "skill": "Blight Resistance", "level": 3 },
        { "skill": "Weakness Exploit", "level": 3 },
        { "skill": "Critical Boost", "level": 3 }
      ],
      "hunt_reminders": [
        "Blight Resistance Lv 3 mencegah Dragonblight (Dragonblight mematikan seluruh damage elemen senjata).",
        "Fokus serang Forelegs (kaki depan) saat Fire Active karena memiliki nilai hitzone elemen Es tertinggi.",
        "Saat masuk Dragon Active, fokus serang Kepala untuk memecahkan Tanduk agar Alatreon tidak berubah ke Ice Active."
      ]
    }
  ]
}
```

## 3. Skema Weapon Playbook (Contoh: Gunlance)

File: `data/curated/playbooks/gunlance.json`
Fungsi: Menjelaskan arketipe senjata, gaya posisi, komitmen animasi, combo multi-platform, serta skill wajib per tipe.

```json
{
  "weapon_type": "gunlance",
  "display_name": "Gunlance",
  "clutch_claw_class": "light",
  "clutch_claw_note": "Light Weapon (butuh 2x Clutch Attack untuk tenderize, atau 1x jika memasang Shaver Jewel). Shelling menghasilkan true damage yang tidak terpengaruh Hitzone/Tenderize, namun Wyrmstake Blast dan serangan fisik tetap diuntungkan.",
  "core_mechanic_summary": "Muat Slinger Ammo ke dalam Gunlance untuk memasang Wyrmstake Blast (WSB) di tubuh monster. Setiap tembakan Shelling yang mengenai area WSB akan memicu ledakan tambahan besar.",
  "archetypes": [
    {
      "id": "gl-normal",
      "name": "Normal Shelling (Full Burst)",
      "capacity_base": 5,
      "capacity_with_boost": 6,
      "playstyle_tag": "Tempel Musuh - High Commitment",
      "positioning": "Menempel rapat di sisi monster atau dekat titik WSB, menunggu celah animasi cukup panjang untuk loop Full Burst.",
      "commitment": "Tinggi (animasi Overhead Slam -> Full Burst -> Wide Sweep -> Quick Reload panjang dan rawan terpotong jika asal tekan).",
      "defense_style": "Kombinasi Guard dan Evade Hop pendek untuk membatalkan recovery setelah Wide Sweep.",
      "core_loops": [
        {
          "situation": "Max DPS / Monster Knockdown",
          "name": "Infinite Full Burst Loop",
          "inputs": {
            "pc": "LMB+RMB (Rising Slash) -> LMB (Overhead Slam) -> RMB (Full Burst) -> LMB (Wide Sweep) -> Ctrl+RMB (Quick Reload) -> ulang dari LMB+RMB",
            "ps": "Triangle+Circle -> Triangle -> Circle -> Triangle -> R2+Circle -> ulang dari Triangle+Circle",
            "xbox": "Y+B -> Y -> B -> Y -> RT+B -> ulang dari Y+B"
          }
        }
      ],
      "mandatory_skills": ["Artillery 5 (atau 3 sebelum Zorah/Raging Brachy)", "Capacity Boost", "Weakness Exploit 3", "Critical Boost 3"],
      "comfort_skills": ["Evade Extender 2-3", "Guard 3-5", "Protective Polish + Item Prolonger"]
    },
    {
      "id": "gl-long",
      "name": "Long Shelling (Charged Shelling)",
      "capacity_base": 3,
      "capacity_with_boost": 4,
      "playstyle_tag": "Jarak Menengah - Aman dan Fleksibel",
      "positioning": "Sedikit lebih mundur di jarak aman sambil membidik titik Wyrmstake Blast; tidak perlu mengejar kepala/weakspot.",
      "commitment": "Sedang (charge tembakan bisa di-cancel dengan hop sebelum dilepas jika monster tiba-tiba menyerang).",
      "defense_style": "Sangat nyaman: karena damage murni dari Shelling + WSB (tidak butuh Affinity/Attack), hampir semua slot armor bebas diisi Guard 5, Guard Up, Evade Extender 3, Earplugs 5, atau Divine Blessing 5.",
      "core_loops": [
        {
          "situation": "Neutral & DPS Utama",
          "name": "Poke/Shell -> Charged Shelling Spam",
          "inputs": {
            "pc": "LMB atau RMB sekali -> Tahan RMB (Charged Shell) berulang -> Ctrl+RMB (Quick Reload)",
            "ps": "Triangle atau Circle -> Tahan Circle berulang -> R2+Circle",
            "xbox": "Y atau B -> Tahan B berulang -> RT+B"
          }
        }
      ],
      "mandatory_skills": ["Artillery 5", "Focus 3 (mempercepat charge shelling)", "Capacity Boost", "Slinger Capacity (memperpanjang durasi WSB)"],
      "comfort_skills": ["Evade Extender 3", "Guard 5", "Earplugs 5", "Divine Blessing 5"]
    },
    {
      "id": "gl-wide",
      "name": "Wide Shelling (Poke-Shell)",
      "capacity_base": 2,
      "capacity_with_boost": 3,
      "playstyle_tag": "Tempel Musuh - Low Commitment & Agresif",
      "positioning": "Menempel agresif pada monster yang cepat dan lincah (seperti Rajang atau Barioth).",
      "commitment": "Rendah (setiap poke dan tembakan tunggal sangat cepat, langsung bisa Guard atau Hop menghindar).",
      "defense_style": "Reaktif via Guard / Quick Hop di sela-sela Poke-Shell.",
      "core_loops": [
        {
          "situation": "Neutral & Sustained DPS",
          "name": "Poke-Shell-Poke-Shell-Reload",
          "inputs": {
            "pc": "LMB -> RMB -> LMB -> RMB -> Ctrl+RMB (Quick Reload) -> ulang",
            "ps": "Triangle -> Circle -> Triangle -> Circle -> R2+Circle -> ulang",
            "xbox": "Y -> B -> Y -> B -> RT+B -> ulang"
          }
        }
      ],
      "mandatory_skills": ["Artillery 5", "Capacity Boost", "Weakness Exploit 3", "Critical Boost 3"],
      "comfort_skills": ["Guard 3-5", "Evade Extender 2", "Evade Window 3+"]
    },
    {
      "id": "gl-slaplance",
      "name": "Slaplance (Pure Raw Melee)",
      "capacity_base": 0,
      "playstyle_tag": "Tempel Weakspot - Raw Crit",
      "positioning": "Fokus mengejar weakspot tenderized seperti senjata melee raw biasa, mengabaikan tembakan shelling.",
      "commitment": "Sedang sampai Tinggi (menggunakan loop Rising Slash -> Overhead Slam -> Wide Sweep -> Quick Reload tanpa Full Burst).",
      "defense_style": "Evade Hop + Guard situasional (sering digunakan di endgame Fatalis Gunlance karena raw damage sangat tinggi).",
      "core_loops": [
        {
          "situation": "DPS Utama",
          "name": "Slam-Sweep Loop",
          "inputs": {
            "pc": "LMB+RMB -> LMB (Overhead Slam) -> LMB (Wide Sweep) -> Ctrl+RMB (Quick Reload) -> ulang",
            "ps": "Triangle+Circle -> Triangle -> Triangle -> R2+Circle -> ulang",
            "xbox": "Y+B -> Y -> Y -> RT+B -> ulang"
          }
        }
      ],
      "mandatory_skills": ["Weakness Exploit 3", "Critical Boost 3", "Agitator 7", "Critical Eye 7"],
      "comfort_skills": ["Evade Extender 2", "Evade Window 3-5", "Shaver Jewel (Clutch Claw Boost)"]
    }
  ]
}
```

## 4. Skema Rantai Unlock Quest & Canteen

### A. Unlock Chain (Contoh: Temporal Mantle & Temporal Mantle+)
File: `data/curated/unlocks/mantles.json`

```json
{
  "id": "unlock-temporal-mantle",
  "category": "specialized_tool",
  "reward_name": "Temporal Mantle & Temporal Mantle+",
  "effect_summary": "Menghindari serangan berat monster secara otomatis (mengurangi durasi pemakaian per dodge). Versi Mantle+ membuka slot dekorasi tambahan.",
  "steps": [
    {
      "step_id": "tm-1",
      "order": 1,
      "type": "rank_gate",
      "title": "Capai HR 16 (Selesaikan cerita utama Base World / Xeno'jiiva)",
      "trigger": "Bicara dengan Huntsman (tanda seru biru) di Astera",
      "depends_on": []
    },
    {
      "step_id": "tm-2",
      "order": 2,
      "type": "special_assignment",
      "title": "The Blazing Sun",
      "target": "Slay Teostra di Wildspire Waste",
      "trigger": "Otomatis terbuka setelah bicara dengan Huntsman",
      "depends_on": ["tm-1"]
    },
    {
      "step_id": "tm-3",
      "order": 3,
      "type": "special_assignment",
      "title": "Pandora's Arena",
      "target": "Repel Lunastra di Special Arena (batas waktu 15 menit)",
      "trigger": "Bicara kembali dengan Huntsman setelah The Blazing Sun",
      "depends_on": ["tm-2"]
    },
    {
      "step_id": "tm-4",
      "order": 4,
      "type": "special_assignment",
      "title": "No Remorse, No Surrender",
      "target": "Slay Teostra dan Lunastra di Elder's Recess",
      "trigger": "Bicara dengan Huntsman lalu Smithy/Armory",
      "reward_milestone": "Membuka Temporal Mantle (Base)",
      "depends_on": ["tm-3"]
    },
    {
      "step_id": "tm-5",
      "order": 5,
      "type": "optional_quest",
      "title": "Divine Surge (Upgrade ke Temporal Mantle+)",
      "target": "Hunt Tempered Kirin dan Tempered Namielle di Coral Highlands",
      "trigger": "Capai MR 150 + sudah memiliki Temporal Mantle, lalu bicara dengan Armory NPC di Seliana",
      "reward_milestone": "Upgrade ke Temporal Mantle+",
      "depends_on": ["tm-4"]
    }
  ]
}
```

### B. Canteen Platter Skill & Ingredient Unlock
File: `data/curated/unlocks/canteen.json`

```json
{
  "felyne_skills": [
    {
      "id": "felyne-safeguard",
      "name": "Felyne Safeguard",
      "effect": "Menambah 1 kali ekstra kesempatan cart tanpa mengurangi jatah faint tim (bisa ditumpuk dengan Felyne Insurance).",
      "recipe": { "color": "Red (Preparation - Drinks tab Iceborne)", "count": 6 },
      "best_used_for": "Quest sulit seperti Alatreon, Fatalis, dan Tempered Elder Dragon."
    },
    {
      "id": "felyne-bombardier",
      "name": "Felyne Bombardier",
      "effect": "Meningkatkan damage tembakan Gunlance Shelling, Charge Blade Impact Phial, dan Sticky Ammo.",
      "recipe": { "color": "Yellow (Artillery)", "count": 4 },
      "best_used_for": "Gunlance (Normal/Long/Wide), Impact Charge Blade, Sticky LBG/HBG."
    },
    {
      "id": "felyne-moxie",
      "name": "Felyne Moxie",
      "effect": "Mencegah satu kali serangan mematikan (HP tersisa 1) selama HP di atas ambang batas.",
      "recipe": { "color": "Blue (Resilience)", "count": 6 },
      "best_used_for": "Hunt rawan one-shot seperti AT Velkhana, Fatalis, Furious Rajang."
    }
  ],
  "ingredients_example": [
    {
      "id": "ing-placeholder-drink",
      "name": "[Nama Ingredient aktual dari game.db]",
      "category": "Drink",
      "color_group": "Red (Preparation)",
      "unlock_type": "gathering_upsurge",
      "unlock_instruction": "Buka peta saat status 'Flourishing: ...' aktif, lalu ambil gathering point langka di area target."
    }
  ]
}
```
