# Antrean

Nomor antrean untuk satu loket: klinik kecil, kantor desa, bengkel, warung makan. Satu perangkat, tanpa server, tanpa akun.

**Coba langsung:** https://antrean.pages.dev

## Cara kerja

1. Buka halaman Loket. Ketuk **Ambil nomor**, lalu **Panggil berikutnya**. Tidak ada langkah siapkan yang wajib.
2. Isi nama tempat, nama loket, dan 1 sampai 4 layanan (huruf A sampai D) di menu Atur.
3. Buka menu **Layar** di jendela kedua pada perangkat yang sama, lalu geser ke TV atau monitor kedua.
4. Ketuk **Nyalakan suara** di jendela yang dipilih untuk bersuara (petugas atau layar).

## Batas yang perlu diketahui

- **Hanya satu perangkat.** Tidak bisa dipakai antar HP atau antar komputer. Pengunjung tidak bisa melihat antrean dari HP-nya.
- Aplikasi ini **bukan rekam medis** dan bukan alat triase gawat darurat.
- Tidak ada isian nama, NIK, atau keluhan.
- Data hanya ada di browser itu (localStorage). Hapus data situs berarti hilang. Buat cadangan lewat menu Atur.
- Paling banyak 400 nomor dan 400 pesanan per hari, dan 60 hari riwayat. Kalau riwayat penuh, tiap hari baru melepas catatan hari terlama. Loket dan Atur memberi tahu sejak 10 hari sebelumnya supaya kamu sempat mengunduh cadangan.
- Tidak ada permintaan jaringan ke luar. Kecuali: kalau kamu mengizinkan **suara daring**, teks panggilan (huruf, nomor, nama loket) bisa dikirim ke penyedia browser.

## Aturan yang dipakai

- **Selang-seling** (bawaan, N = 2): kalau prioritas dan biasa sama-sama menunggu, dipanggil 1 prioritas, lalu N biasa, lalu 1 prioritas lagi. Giliran pertama milik prioritas. Kalau hanya satu golongan yang menunggu, golongan itu dipanggil. Tiap saringan layanan punya giliran sendiri.
- **Prioritas selalu dulu**: selama ada prioritas, yang biasa belum dipanggil.
- Nomor yang dikembalikan dengan **Taruh di depan** dipanggil lebih dulu dari semuanya, tanpa mengubah giliran.
- **Panggil berikutnya** otomatis menyelesaikan yang sedang dilayani.
- **Urungkan** sampai 20 langkah. Nomor yang pernah dibuat tidak pernah dipakai lagi pada sesi yang sama, juga sesudah diurungkan atau dibatalkan.
- Ketukan kedua pada tombol yang sama, atau di titik layar yang sama, dalam 0,5 detik diabaikan.
- **Ganti hari** menurut jam tempat: nomor mulai dari 001. Kalau masih ada yang menunggu, dilayani, atau pesanan belum diserahkan, aplikasi bertanya: mulai hari baru atau lanjutkan sesi. Sesi lama masuk riwayat. Kalau tanggal sesi lebih maju dari jam perangkat (jamnya sempat salah), aplikasi juga bertanya. Tanggal yang sudah punya sesi meneruskan nomornya, tidak mengulang dari 001.
- **Perkiraan tunggu**: median lama layanan yang selesai hari itu, dikali jumlah di depan. Butuh minimal 5 data. Yang tidak hadir, dibatalkan, di bawah 10 detik (salah ketuk), atau di atas 120 menit (tertinggal) tidak ikut.
- **Lama tunggu**: dari ambil sampai panggilan pertama. Nilai negatif atau di atas 12 jam dibuang.

## Laporan 15 menit

- **Antre di akhir** potongan = sudah ambil nomor sampai jam itu, belum dipanggil, dan belum dibatalkan pada jam itu. Nomor batal tidak dihitung sebagai datang.
- **Petugas yang dibutuhkan** = (orang datang + antre di awal) × lama layanan rata-rata ÷ (15 menit × target kesibukan), dibulatkan ke atas. Target bawaan 80%. Contoh: 10 orang, 4 menit, 80% menjadi 40 ÷ 12 = 3,33, jadi 4 petugas.
- **Sisa** = orang yang belum terlayani di akhir 15 menit itu kalau petugas yang ada bekerja sesibuk target. Ini hitungan kasar, bukan ramalan.
- **Hitungan manual**: isi jumlah datang dan panjang antrean dari pengamatan atau rekaman yang dihitung dengan mata. Tidak ada unggah video atau kamera, karena wajah orang yang antre adalah data pribadi yang tidak perlu untuk menghitung jumlah. Isian kosong tidak dianggap nol.

## Jam makan

Tiap pesanan punya empat tahap: Pesan, Mulai masak, Siap, Diserahkan. Tahap yang terlewat tidak ikut hitungan tahap itu, dan jumlahnya disebut. Tombol simulasi menampilkan 30 pesanan karangan yang tidak disimpan.

## Struk

Tombol Cetak struk memakai cetak browser dengan isi selebar 48 mm. Pilih printer dan ukuran kertas 58 mm di dialog cetak.

## Menjalankan

```
npm start      # http://localhost:8181
npm test       # tes, dijalankan di dua zona waktu
```

Tanpa dependensi dan tanpa build. Pasang sebagai situs statis. Naikkan `VERSI` di `sw.js` setiap kali berkas aplikasi berubah.

## Lisensi

MIT
