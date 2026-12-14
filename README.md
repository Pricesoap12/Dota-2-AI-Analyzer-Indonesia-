# AegisAI — Dota 2 Desktop Replay & Hero AI Analyzer

Aplikasi desktop PC (Windows) untuk menganalisis file replay Dota 2 (`.dem` / `.dem.bz2` / `.dem.zst`) secara menyeluruh: mulai dari **analisis makro keseluruhan pertandingan** (Gold/XP swing, turning point, Roshan, Smoke, Vision, Teamfight) hingga **analisis mendalam untuk hero pilihan** (skor 5 pilar, laning, item timing, damage breakdown, dan AI Coach Q&A).

## Fitur Utama
- **Local Source 2 Replay Parser (`gem-dota`)**: Membaca file `.dem` langsung di PC Anda tanpa wajib upload ke server eksternal.
- **Alur Analisis 2-Tahap**:
  1. **Overall Pertandingan**: Grafik Gold/XP Advantage interaktif, MVP, Turning Points, skor makro Radiant vs Dire, dan tabel pilih 10 hero.
  2. **Analisis Hero Pilihan**: Radar 5 pilar (Laning, Farming, Combat, Utility, Survivability), Grade `S/A/B/C/D`, evaluasi timing item, kekuatan & kesalahan bertimestamp, rencana perbaikan, serta chat **Tanya AI Coach**.
- **Hybrid AI Engine**:
  - **Local Tactical AI** aktif otomatis tanpa API key (100% offline).
  - Opsional sambungkan **Google Gemini API**, **OpenAI-compatible API**, atau **Ollama (Local LLM)** melalui menu **Pengaturan AI**.
- **Sample Match Demo**: Langsung coba seluruh alur UI/UX dengan 1 klik sebelum memasukkan file `.dem`.

## Menjalankan Aplikasi
```powershell
npm run dev
```
Atau build & jalankan versi produksi:
```powershell
npm run start
```
