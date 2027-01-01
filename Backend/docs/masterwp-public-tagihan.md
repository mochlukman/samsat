# Informasi tagihan kendaraan publik

GET `/api/v1/masterwp/public?objekbadanno=DG1234AB` menerima satu pelat lengkap. Format respons lama tetap tersedia. Setiap kendaraan memiliki properti `tagihan` yang bernilai objek atau null.

| Properti tagihan | Arti |
|---|---|
| sumber | penetapan atau surat_tagihan |
| status | Lunas atau Belum lunas |
| nilai_jual | Dasar PKB yang tercatat pada penetapan, bisa null |
| pokok_pkb, pokok_bbnkb, pokok_swdkllj | Nominal pokok dalam rupiah. Tarif yang sudah mencakup opsen dihitung satu kali. |
| denda_pkb, denda_bbnkb, denda_swdkllj | Denda termasuk kenaikan |
| pnbp_stnk, pnbp_tnkb, pnbp_lain, lainnya | PNBP dipisahkan jika jumlah detail cocok dengan penetapan. Tidak tersedia kode khusus NRKB pilihan. |
| total | Jumlah komponen yang ditampilkan, tanpa nilai jual |
| sisa_tagihan | Jumlah yang masih harus dibayar. Nilainya nol untuk penetapan lunas. |
| jatuh_tempo | Tanggal jatuh tempo paling awal untuk penetapan terbuka, dengan akhir masa pajak sebagai cadangan. Untuk pembayaran lunas, tanggal ini menunjukkan akhir masa pajak kendaraan. |

Urutan sumber yang dipakai untuk satu kendaraan adalah seluruh penetapan aktif belum lunas, lalu surat tagihan terakhir tanpa tanggal pelunasan dengan periode yang melampaui masa pajak kendaraan, lalu penetapan lunas pada kohir terakhir. Sumber tidak dijumlahkan satu sama lain. Tanpa data yang memenuhi kriteria, tagihan bernilai null. Data yang ditampilkan berasal dari catatan transaksi dan tidak memprediksi tarif periode berikutnya.

Endpoint publik tetap membatasi hasil ke satu kendaraan dan tidak menyertakan identitas pemilik, alamat, identitas petugas, kode bayar, nomor kohir atau dokumen.
