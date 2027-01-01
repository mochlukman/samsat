SAMSAT-049[KEND-003]:
Page Validasi Tunggakan mutasi keluar

Format A.C :

Nomor:
SAMSAT-049

Deskripsi:
Melakukan validasi awal mutasi keluar oleh Admin UPT berdasarkan status blokir dan status tunggakan kendaraan yang ditarik dari API masterwp.

- Scenario 1: 
Validasi Status Blokir Kendaraan

Given: 
Admin UPT membuka halaman Validasi Mutasi Keluar dan memasukkan data kendaraan.

When: 
Sistem melakukan pengecekan ke API masterwp.

Then: 
Validasi dinyatakan GAGAL jika salah satu atau lebih dari field berikut memiliki nilai/aktif:

keteblokir (Terisi)

groupblokir (Terisi)

stblokir (Terisi/Aktif - jika tersedia di response)

And: Sistem menampilkan pesan error: "Kendaraan tidak dapat mutasi keluar karena status terblokir."

Pass or Not Pass:

- Scenario 2: Validasi Tunggakan Pajak (Akhir SKP)

Given: Data kendaraan tidak dalam status blokir.

When: Sistem membandingkan nilai field akhirskp dari API masterwp dengan Tanggal Hari Ini (Current Date).

Then: Validasi dinyatakan GAGAL jika tanggal pada akhirskp lebih kecil (<) dari tanggal hari ini (menunjukkan adanya tunggakan).

And: Sistem menampilkan pesan error: "Tidak dapat validasi: kendaraan masih memiliki tunggakan pajak."

Pass or Not Pass:

- Scenario 3: Validasi Berhasil (Lolos Kriteria)

Given: Admin UPT melakukan input data kendaraan.

When: * Field blokir (keteblokir, groupblokir, stblokir) kosong/null.

DAN nilai akhirskp lebih besar atau sama dengan (>=) tanggal hari ini.

Then: Sistem memberikan status "Valid" atau "Lolos Validasi".

And: Admin UPT dapat melanjutkan ke proses pengisian form mutasi keluar (Simpan Data).

Pass or Not Pass: