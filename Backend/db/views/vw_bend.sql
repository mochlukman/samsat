CREATE OR REPLACE VIEW public.vw_bend AS
SELECT b.idbend, b.idpegawai, b.idbank, b.norek, b.namarek, b.koordinator,
       b.status AS statbend, p.nip, p.jabatan, p.nama, p.pangkat, p.uid,
       p.idupt, p.status AS statpeg, e.uid AS uidkoord, e.idupt AS uptidkoord
FROM public.masterbendahara AS b
LEFT JOIN public.masterpegawai AS p ON p.idpegawai = b.idpegawai
LEFT JOIN public.masterbendahara AS k ON k.idbend = b.koordinator
LEFT JOIN public.masterpegawai AS e ON e.idpegawai = k.idpegawai;
