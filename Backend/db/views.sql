-- dbo.msobyekbadan source

CREATE OR ALTER VIEW [dbo].[msobyekbadan] AS
SELECT ObyekBadanID,ObyekBadanNo,NamaBadan,GrupUsahaID,KlasifikasiID,LokasiID,
	(select SelfAssessment from MsJenisPendapatan where JenisPendapatanID = w.UsahaBadan)
	AS SelfAssesment,AlamatBadan,KotaBadan,KecamatanBadan,KelurahanBadan,RWBadan,RTBadan,
	NoTelpBadan,NoFaxBadan,UsahaBadan,NamaPemilik,NoKTP,Pekerjaan,AlamatPemilik,KotaPemilik,
	KecamatanPemilik,KelurahanPemilik,RWPemilik,RTPemilik,TglPendaftaran,TglPengesahan,
	KeteranganBlokir,TglPenghapusan,TglPendataan,GroupBlokir,Insidentil,d.WPID,d.UserUpd,
	d.DateUpd,NopolEks,LastSKP,isnull(Jenis,'') AS Jenis,isnull(MerkID,'') AS MerkID,
isnull(Tipe,'') AS Tipe,ThnBuat,isnull(BBMID,'') AS BBMID,isnull(Cylinder,0) AS Cylinder,
Rangka,Mesin,NoBPKB,isnull(MilikID,'') AS MilikID,isnull(GunaID,'') AS GunaID,isnull(Ke,1)
AS Ke,Warna,PlatID,NoSTNKB,DaftarSTNK,TglCetakSTNK,TglSTNK,SdSTNK,TglSKP,AwalSKP,AkhirSKP,
	TglMutasi,TglJualBeli,isnull(KodeLokasi,'') AS KodeLokasi,isnull(NomorDaftar,'')
	AS NomorDaftar,isnull(ModelID,'') AS ModelID,isnull(NoSah1,'') AS NoSah1,TglSah1,
isnull(NoSah2,'') AS NoSah2,TglSah2,isnull(NoSah3,'') AS NoSah3,TglSah3,isnull(NoSah4,'')
AS NoSah4,TglSah4,LaporJual,isnull(NIKPemilik,'') AS NIKPemilik,isnull(NoTelpPemilik,'')
	AS NoTelpPemilik,Putih FROM MsWPData AS d INNER JOIN MsWP AS w ON d.WPID = w.WPID;


-- dbo.vw_abmenu source

CREATE OR ALTER VIEW [dbo].[vw_abmenu]
AS SELECT code_group,flag_program,code_fungsi,MenuID,code_parent,
(SELECT TOP 1 [description] FROM tblFungsi AS f WHERE (code_fungsi
	= g.code_fungsi)) AS description, DateUpd, UserUpd,
(SELECT TOP 1 [file_name] FROM tblFungsi AS f WHERE (code_fungsi
	= g.code_fungsi)) AS [file_name] FROM tblGroupFungsi AS g
WHERE code_fungsi IN (select code_fungsi from tblFungsi
	where userupd = 'AB');


-- dbo.vw_abnomorkohir source

CREATE OR ALTER VIEW [dbo].[vw_abnomorkohir]
AS SELECT SUM(Pajak) AS TPajak,SUM(JDenda) AS TDenda,SUM(JKenaikan) AS TKenaikan,
	SUM(JBayar) AS TBayar,KohirID,NomorAB,MasaAwal,MasaAkhir FROM vw_abpenetapan
	GROUP BY NomorAB,KohirID,MasaAwal,MasaAkhir;


-- dbo.vw_abpenetapan source

CREATE OR ALTER VIEW [dbo].[vw_abpenetapan] AS
SELECT o.ObyekBadanID,NomorAB,NamaBadan,AlamatBadan,Kota,Kecamatan,Kelurahan,KodePos,
	JenisPendapatanID,MasaAwal,MasaAkhir,UrutTgl,NamaJenisPendapatan AS Jenis,NoKohir,
	TglPenetapan,TglJatuhTempo,TarifPajak AS Pajak,IsPaid,JmlBayar,isnull(JmlBayar,0)
	AS JBayar,JmlKurangBayar,isnull(JmlKurangBayar,0) AS JKurang,Denda,isnull(Denda,0)
	AS JDenda,Kenaikan,isnull(Kenaikan,0) AS JKenaikan,ParentID,KodeRekening,
	FlagJenisPendapatan,GunaID AS vwguna,
(CASE WHEN IsPaid = 'N' THEN (CASE WHEN isnull(JmlBayar, 0) > 0 THEN 'Bayar' ELSE ''
	END) ELSE 'Lunas' END) AS NIsPaid,(CASE WHEN IsPaid = 'Y' THEN 'Lunas' ELSE (CASE
	WHEN TglJatuhTempo >= getdate() THEN '' ELSE 'Jatuh Tempo' END) END) AS JatuhTempo,
(CASE WHEN IsPaid = 'N' THEN (CASE WHEN getdate() >= TglJatuhTempo THEN (CASE WHEN
	dateadd(day,-7,getdate()) > TglJatuhTempo THEN 'Teguran' ELSE 'Jatuh Tempo' END)
	ELSE (CASE WHEN dateadd(day,7,getdate()) > TglJatuhTempo THEN 'Peringatan' ELSE ''
	END) END) ELSE '' END) AS Peringatan,TarifPajak+isnull(Denda,0)+isnull(Kenaikan,0)
	AS HarusBayar,TglBayar,KohirID,0 AS Teguran,TglKurangBayar,'Aktif' AS Aktif,
	MasaPendapatan AS MasaPen,JmlOmzetAwal AS JOA,PlatID AS vwplat,b.Jenis AS vwjnskend,
RodaKend,ABID,Registrasi AS NoRegAB,MerkID AS vwmerk,isnull(vw_al_usaha,'---') AS vwau,
FlowID,isnull((select top 1 Flow from MsFlow f where f.FlowID = o.FlowID),'') AS vw_flow,
	isnull((select top 1 STS from ABSetoranHist s where STS IS NOT NULL
		AND NoKohir = o.NoKohir AND SubKohir = o.KohirID),'') AS CekSTS,
	isnull((select top 1 STSDenda from SetoranHist s where STSDenda IS NOT NULL
		AND NoKohir = o.NoKohir AND SubKohir = o.KohirID),'') AS CekSTSDenda,
	(select top 1 [Owner] from ABNomorKohir k where KohirID = o.KohirID)
		AS OwnerSKR,KecamatanBadan AS LokasiKend,Insidentil AS vwins,
	(select top 1 (select top 1 UPT from MsUPT u where UPTID = k.[Owner])
		from ABNomorKohir k where KohirID = o.KohirID) AS NmOwnerSKR,
	(select top 1 (select top 1 Singkat from MsKotaProp u where u.KotaPropID
		= k.KotaPropID) from MsKecamatan k where KecamatanID = KecamatanBadan)
	AS NmLokasiKend,convert(date,DateUpd) AS TglProses FROM ABPenetapanByOmzet o
	LEFT OUTER JOIN vw_alatberat b ON o.ObyekBadanID = b.ABDetID;


-- dbo.vw_absetoranupt source

CREATE OR ALTER VIEW [dbo].[vw_absetoranupt] AS
SELECT h.HeaderID,h.NoSTS,h.TglSetoran,h.UPTID,isnull((CASE WHEN ltrim(rtrim(u.SingkatUPT)) IN ('','-') THEN u.UPT ELSE
	u.SingkatUPT END),'') AS SingkatUPT,isnull(u.UPT,'') AS UPT,h.SetoranDari,h.BendaharaID,'N' AS SSRDBenda,
	(CASE WHEN h.SetoranDari = '' THEN '' ELSE isnull((CASE WHEN ltrim(rtrim(p.SingkatUPT)) IN ('','-') THEN p.UPT ELSE
	p.SingkatUPT END),'') END) AS SetoranDariUPT,isnull(p.KodeUPT,'') AS KodeSatker,isnull(u.ParentID,'0') AS ParentID,
	(CASE WHEN h.StatusBayar = '3' THEN 'SKPD' ELSE 'WR' END) AS Penyetor,isnull(u.[Status],'1') AS UPTStatus,h.NTPD,
	(SELECT isnull(sum(JmlSetoran),0) FROM SetoranUPTDtl AS d WHERE h.HeaderID = HeaderID) AS JmlSetoran,h.Keterangan,
	isnull(u.KodeSKPD,'') AS SKPDKode,isnull(u.LevelUPT, '0') AS LevelUPT,h.StatusBayar AS KodeSB FROM ABSetoranUPTHdr
	AS h LEFT OUTER JOIN MsUPT AS u ON h.UPTID = u.UPTID LEFT OUTER JOIN MsUPT AS p ON h.SetoranDari = p.UPTID;


-- dbo.vw_alatberat source

CREATE OR ALTER VIEW [dbo].[vw_alatberat] AS
SELECT ABDetID,NomorAB,NamaBadan,NamaJenisPendapatan,isnull(KodePos,'') AS KodePos,
	isnull(Kelurahan,'') AS Kelurahan,NIB AS NoKTP,isnull(Kecamatan,'') AS Kecamatan,
	isnull(kt.Kota,'') AS Kota,TglDaftar,TglFaktur,KotaBadan,KecamatanBadan,ThnBuat,
	AlamatBadan,RWBadan,RTBadan,NoTelp1,NoTelp2,FlagJenisPendapatan,ab.ABID,ParentID,
	MasaPendapatan,KodeRekening,o.JenisPendapatanID,Insidentil,Ke,isnull(ab.Jenis,'')
	AS Jenis,MerkID,Tipe,Rangka,Mesin,MilikID,GunaID,BBMID,Warna,Registrasi,
	ltrim(rtrim(AlamatBadan + isnull(' RW.' + RW,'') + isnull(' RT.' + RT,'') +
	isnull(', ' + Kelurahan,'') + isnull(', ' + Singkat,''))) AS vw_al_usaha,
(select top 1 Roda from MsJenisKendaraan jk left join MsJR r on jk.JnsJR = r.JRID
where jk.KendaraanID = p.KendaraanID) AS RodaKend,Cylinder,isnull(Singkat,kt.Kota)
	+ isnull(' - ' + Kecamatan,'') + isnull(' - ' + Kelurahan,'') AS vw_wilayah,
	KelurahanBadan,PlatID,JenisKendaraan,ab.UserUpd AS UsrAB FROM MsABWP y
	LEFT OUTER JOIN MsABData ab ON y.ABWPID = ab.ABWPID
	LEFT OUTER JOIN MsJenisKendaraan jk ON ab.Jenis = jk.Jenis
	LEFT OUTER JOIN MsAB o ON ab.ABID = o.ABID LEFT OUTER JOIN
	MsJenisPendapatan p ON o.JenisPendapatanID = p.JenisPendapatanID
	LEFT OUTER JOIN MsKota kt ON y.KotaBadan = kt.KotaID
	LEFT OUTER JOIN MsKecamatan c ON KecamatanBadan = c.KecamatanID
	LEFT OUTER JOIN MsKotaProp kp ON c.KotaPropID = kp.KotaPropID
	LEFT OUTER JOIN MsKelurahan l ON KelurahanBadan = l.KelurahanID AND
KecamatanBadan = l.KecamatanID LEFT OUTER JOIN MsRW w ON RWBadan = w.RWID
	AND KelurahanBadan = w.KelurahanID AND KecamatanBadan = w.KecamatanID
	LEFT OUTER JOIN MsRT t ON RTBadan = t.RTID
	AND RWBadan = t.RWID AND w.RWID = t.RWID;


-- dbo.vw_bend source

CREATE OR ALTER VIEW dbo.vw_bend
AS
SELECT     b.BendaharaID, b.PegawaiID, b.BankID, b.Rekening, b.NamaRekening, b.KoordBend, b.Status AS StatBend, p.NIP, p.Jabatan, p.Nama, p.Pangkat, p.UID, p.UPTID, 
                      p.Status AS StatPeg, e.UID AS UIDKoord, e.UPTID AS UPTIDKoord
FROM         dbo.MsBendahara AS b LEFT OUTER JOIN
                      dbo.MsPegawai AS p ON b.PegawaiID = p.PegawaiID LEFT OUTER JOIN
                      dbo.MsBendahara AS k ON b.KoordBend = k.BendaharaID LEFT OUTER JOIN
                      dbo.MsPegawai AS e ON k.PegawaiID = e.PegawaiID;


-- dbo.vw_cekprogresif source

CREATE OR ALTER VIEW [dbo].[vw_cekprogresif] AS
SELECT WPID AS ProgresifID,'R'+convert(varchar,RodaKend) +' | '+ dbo.TGL(TglSah,'8')
	+' | '+ convert(varchar,Ke) +' | '+ ObyekBadanNo + (case when LaporJual is null
	then '' else ' *' end) AS Progresif,* FROM vw_obyekbadan WHERE PlatID = 'H' AND
	GunaID = '02' AND Insidentil = 'N' AND NoKTP <> '0000000000000000' AND
left(KodeRekening,8) = (select rekpkb from vw_header) AND RodaKend is not null AND
	ObyekBadanNo <> convert(varchar,WPID) AND ((RodaKend = 2 /*and Cylinder >= 249*/)
	OR RodaKend = 4);


-- dbo.vw_group_fungsi source

CREATE OR ALTER VIEW dbo.vw_group_fungsi
AS
SELECT     code_group, flag_program, code_fungsi, MenuID, code_parent,
                          (SELECT DISTINCT description
                            FROM          dbo.tblFungsi AS f
                            WHERE      (code_fungsi = g.code_fungsi)) AS description, DateUpd, UserUpd, (CASE WHEN g.code_parent = '' THEN '' ELSE
                          (SELECT     '../' + f.file_name
                            FROM          tblFungsi f
                            WHERE      f.code_fungsi = g.code_fungsi) END) AS file_name
FROM         dbo.tblGroupFungsi AS g;


-- dbo.vw_header source

CREATE OR ALTER VIEW [dbo].[vw_header] AS SELECT
(select ParamStrValue from GeneralParameter where ParamID = 'jenis_pemda') AS jenis_pemda,
(select ParamStrValue from GeneralParameter where ParamID = 'kode_badan') AS kode_badan,
(select ParamStrValue from GeneralParameter where ParamID = 'nama_badan') AS nama_badan,
(select ParamStrValue from GeneralParameter where ParamID = 'alamat_pemda') AS alamat_pemda,
(select ParamStrValue from GeneralParameter where ParamID = 'telp_pemda') AS telp_pemda,
(select ParamStrValue from GeneralParameter where ParamID = 'ibukota') AS ibukota,
(select ParamStrValue from GeneralParameter where ParamID = 'kotaid') AS kotaid,
(select ParamStrValue from GeneralParameter where ParamID = 'propid') AS propid,
	(select ParamUnit from GeneralParameter where ParamID = 'propid') AS namaprop,
(select ParamStrValue from GeneralParameter where ParamID = 'badan_singkat') AS badan_singkat,
(select ParamStrValue from GeneralParameter where ParamID = 'tahun_db') AS tahun_db,
(select ParamNumValue from GeneralParameter where ParamID = 'num_jtempo') AS num_jtempo,
(select ParamStrValue from GeneralParameter where ParamID = 'rek_denda') AS rek_denda,
(select ParamStrValue from GeneralParameter where ParamID = 'jasaraharja') AS jasaraharja,
(select ParamStrValue from GeneralParameter where ParamID = 'rekpkb') AS rekpkb,
(select ParamStrValue from GeneralParameter where ParamID = 'rekp_abpkb') AS rekp_abpkb,
(select ParamStrValue from GeneralParameter where ParamID = 'reku_abpkb') AS reku_abpkb,
(select ParamNumValue from GeneralParameter where ParamID = 'num_denda2') AS num_denda2,
(select ParamNumValue from GeneralParameter where ParamID = 'num_denda4') AS num_denda4,
(select ParamStrValue from GeneralParameter where ParamID = 'ditlantas') AS ditlantas,
(select ParamStrValue from GeneralParameter where ParamID = 'propsn') AS propsn;


-- dbo.vw_history source

CREATE OR ALTER VIEW [dbo].[vw_history] AS
SELECT HistoryID,ObyekBadanNo,NamaBadan,isnull(Kelurahan,'') AS Kelurahan,isnull(KodePos,'')
	AS KodePos,isnull(Kecamatan,'') AS Kecamatan,isnull(kt.Kota,'') AS Kota,TglPendaftaran AS
	TglDaftar,TglPengesahan AS TglSah,TglPenghapusan AS TglHapus,KecamatanBadan,AlamatBadan,
	RWBadan,RTBadan,NoTelpBadan,NoFaxBadan,NamaPemilik,NoKTP,Pekerjaan,AlamatPemilik,
	KeteranganBlokir,GroupBlokir,KotaPemilik,KecamatanPemilik,KelurahanPemilik,GrupUsahaID,
	LokasiID,'' AS NamaLokasi,KlasifikasiID,WPID,ObyekBadanNo AS OBN,ltrim(rtrim(AlamatBadan
	+ isnull(' RW.'+RW,'') + isnull(' RT.'+RT,'') + isnull(', '+Kelurahan,'') + isnull(', '
	+Kecamatan + ', '+Singkat,' - '+Singkat) + isnull(' '+KodePos,''))) AS vw_al_usaha,'' AS
	vw_al_pemilik,JenisHistory,o.HistID AS vw_histid,isnull(Singkat,kt.Kota) + isnull(' - '+
	Kecamatan,'') + isnull(' - '+Kelurahan,'') AS vw_wilayah,NopolEks,LastSKP,Jenis,MerkID,
	Tipe,ThnBuat,BBMID,Cylinder,Rangka,Mesin,NoBPKB,MilikID,GunaID,Ke,Warna,PlatID,NoSTNKB,
	DaftarSTNK,TglCetakSTNK,TglSTNK,SdSTNK,TglSKP,AwalSKP,AkhirSKP,TglMutasi,TglJualBeli,
KodeLokasi,NomorDaftar,ModelID,NoSah1,TglSah1,NoSah2,TglSah2,NoSah3,TglSah3,NoSah4,TglSah4,
	UserUpdHist,DateUpdHist,KelurahanBadan AS LokKelID,LaporJual,NIKPemilik,NoTelpPemilik,
	Putih FROM MsHistory o LEFT OUTER JOIN MsKota kt ON o.KotaBadan = kt.KotaID LEFT OUTER
	JOIN MsKecamatan c ON o.KecamatanBadan = c.KecamatanID LEFT OUTER JOIN MsKotaProp kp
	ON c.KotaPropID = kp.KotaPropID LEFT OUTER JOIN MsKelurahan l ON o.KelurahanBadan =
	l.KelurahanID AND o.KecamatanBadan = l.KecamatanID LEFT OUTER JOIN MsRW w ON o.RWBadan
	= w.RWID AND o.KelurahanBadan = w.KelurahanID AND o.KecamatanBadan = w.KecamatanID
	LEFT OUTER JOIN MsRT t ON o.RTBadan = t.RTID AND o.RWBadan = t.RWID AND w.RWID =
	t.RWID LEFT OUTER JOIN MsJenisHistory jh ON o.HistID = jh.HistID WHERE o.HistID
	NOT LIKE 'sk%' AND o.HistID <> 'prt';


-- dbo.vw_inbox source

CREATE OR ALTER VIEW [dbo].[vw_inbox] AS
SELECT DISTINCT AkhirSKP,'0'+substring(p.Pesan2,3,100) AS WPID,isnull(TNK,'-') AS
	TNK,isnull(ObyekBadanNo,'-') AS Nopol,SS1,'0'+substring(p.Pesan2,3,100) AS P08,
	(select DateMax from vw_pesan_max m where p.Pesan2 = m.Pesan2) AS U2,
	isnull(ObyekBadanNo,'-') AS ObyekBadanNo,p.Pesan2 AS Phone,isnull(NamaBadan,
	'-') AS NamaBadan,'' AS Pesan,(case when TNK is null then 0 else 1 end) AS U1,
	'<small>' + (SELECT (CASE WHEN datediff(day,DateMax,getdate()) = 0 THEN
	right('0'+convert(varchar,datepart(hour,DateMax)),2) + ':' +
	right('0'+convert(varchar,datepart(minute,DateMax)),2) ELSE
	(CASE WHEN datediff(day,DateMax,getdate()) = 1 THEN 'Kemarin' ELSE
	(case when datediff(day,DateMax,getdate()) > 6 then datename(day,DateMax)
	+ ' ' + left(datename(month,DateMax),3) else
		(case when datepart(weekday,DateMax) = 6 then 'Jumat' else
		(case when datepart(weekday,DateMax) = 5 then 'Kamis' else
		(case when datepart(weekday,DateMax) = 4 then 'Rabu' else
		(case when datepart(weekday,DateMax) = 3 then 'Selasa' else
		(case when datepart(weekday,DateMax) = 2 then 'Senin' else 'Minggu'
		end) end) end) end) end) end) END) END) FROM vw_pesan_max m
		WHERE p.Pesan2 = m.Pesan2) + '</small>' AS Stat,
	'0'+substring(p.Pesan2,3,100) AS Telp,k.Pesan AS Cek FROM ((vw_pesan p LEFT JOIN
	vw_phone v ON p.Pesan2 = v.P62) LEFT JOIN Pesan k ON ObyekBadanNo = k.Pesan)
	WHERE (replace((replace((replace((replace((replace(p.Pengirim,' ','')),'.','')),
	',','')),'-','')),'/','') LIKE '62%' OR replace((replace((replace((replace((
	replace(p.Penerima,' ','')),'.','')),',','')),'-','')),'/','') LIKE '62%') AND
	(replace((replace((replace((replace((replace(p.Pesan,' ','')),'.','')),',','')),
	'-','')),'/','') <> '') AND p.PID NOT IN (select PID from Pesan where StatBaca
	in (0,1,2)) AND (select Pesan2 from vw_pesan_max m where p.Pesan2 = m.Pesan2)
	is not null;


-- dbo.vw_kendbaru source

CREATE OR ALTER VIEW [dbo].[vw_kendbaru] AS
SELECT KBDetID,NomorFaktur,NamaBadan,p.NamaJenisPendapatan,isnull(l.Kelurahan,'') AS Kelurahan,isnull(l.KodePos,'') AS KodePos,
	NoKTP,Pekerjaan,isnull(c.Kecamatan,'') AS Kecamatan,isnull(kt.Kota,'') AS Kota,TglDaftar,TglFaktur,KotaBadan,KecamatanBadan,
	AlamatBadan,RWBadan,RTBadan,NoTelpBadan,NoFaxBadan,FlagJenisPendapatan,MasaPendapatan,KodeRekening,o.JenisPendapatanID,
	ParentID,Insidentil,k.KBID,isnull(Jenis,'') AS Jenis,MerkID,Tipe,ThnBuat,BBMID,Cylinder,Rangka,Mesin,MilikID,GunaID,Ke,
	Warna,PlatID,ltrim(rtrim(AlamatBadan + ISNULL(' RW.' + w.RW,'') + isnull(' RT.' + t.RT,'') + isnull(', ' + l.Kelurahan,'') +
	isnull(', ' + kp.Singkat,''))) AS vw_al_usaha,'' AS vw_al_pemilik,isnull(kp.Singkat,kt.Kota) + isnull(' - ' + Kecamatan,'') +
	isnull(' - ' + l.Kelurahan,'') AS vw_wilayah,(select top 1 Roda from MsJenisKendaraan jk left join MsJR r on jk.JnsJR = r.JRID
	where jk.KendaraanID = p.KendaraanID) AS RodaKend,KelurahanBadan,k.UserUpd AS UsrDlr FROM MsKBData AS k LEFT OUTER JOIN MsKB
	AS o ON k.KBID = o.KBID LEFT OUTER JOIN MsJenisPendapatan AS p ON o.JenisPendapatanID = p.JenisPendapatanID LEFT OUTER JOIN
	MsKota AS kt ON k.KotaBadan = kt.KotaID LEFT OUTER JOIN MsKecamatan AS c ON k.KecamatanBadan = c.KecamatanID LEFT OUTER JOIN
	MsKotaProp AS kp ON c.KotaPropID = kp.KotaPropID LEFT OUTER JOIN MsKelurahan AS l ON k.KelurahanBadan = l.KelurahanID AND
k.KecamatanBadan = l.KecamatanID LEFT OUTER JOIN MsRW AS w ON k.RWBadan = w.RWID LEFT OUTER JOIN MsRT AS t ON k.RTBadan = t.RTID;


-- dbo.vw_menu source

CREATE OR ALTER VIEW [dbo].[vw_menu]
AS SELECT code_group,flag_program,code_fungsi,MenuID,code_parent,
(SELECT TOP 1 [description] FROM tblFungsi AS f WHERE (code_fungsi
	= g.code_fungsi)) AS description, DateUpd, UserUpd,
(SELECT TOP 1 [file_name] FROM tblFungsi AS f WHERE (code_fungsi
	= g.code_fungsi)) AS [file_name] FROM tblGroupFungsi AS g;


-- dbo.vw_nomorkohir source

CREATE OR ALTER VIEW dbo.vw_nomorkohir
AS
SELECT     SUM(Pajak) AS TPajak, SUM(JDenda) AS TDenda, SUM(JKenaikan) AS TKenaikan, SUM(JBayar) AS TBayar, KohirID, ObyekBadanNo, OmzetBase, MasaAwal, 
                      MasaAkhir
FROM         dbo.vw_penetapanomzet
GROUP BY ObyekBadanNo, KohirID, OmzetBase, MasaAwal, MasaAkhir;


-- dbo.vw_obyekbadan source

CREATE OR ALTER VIEW [dbo].[vw_obyekbadan] AS
SELECT ObyekBadanID,ObyekBadanNo,NamaBadan,NamaJenisPendapatan,isnull(Kelurahan,'') AS Kelurahan,
	isnull(KodePos,'') AS KodePos,isnull(Kecamatan,'') AS Kecamatan,isnull(kt.Kota,'') AS Kota,
	TglPendaftaran AS TglDaftar,TglPengesahan AS TglSah,TglPenghapusan AS TglHapus,TglPendataan
	AS TglData,KecamatanBadan,AlamatBadan,RWBadan,RTBadan,NoTelpBadan,NoFaxBadan,NamaPemilik,
	NoKTP,Pekerjaan,FlagJenisPendapatan,SelfAssesment,MasaPendapatan,KodeRekening,UsahaBadan,
	ParentID,OmzetBase,Insidentil,OmzetProsentase,AlamatPemilik,KeteranganBlokir,GroupBlokir,
	KotaPemilik,KecamatanPemilik,KelurahanPemilik,isnull(OmzetID,'0') AS OmzetID,GrupUsahaID,
	LokasiID,'' AS NamaLokasi,KlasifikasiID,WPID,ObyekBadanNo AS OBN,
	ltrim(rtrim((case when ltrim(rtrim(AlamatBadan)) in ('','-') then (case when
	left(KecamatanBadan,2)='71' then '' else isnull(' ' + Kecamatan,'') end) +
isnull((case when left(KecamatanBadan,1)='7' then ' Kel. ' else ' Ds. ' end) + Kelurahan,'')
	+ isnull(' RT.' + RT,'') + isnull(' RW.' + RW,'') else replace((AlamatBadan),'-','') +
	isnull(' RT.' + RT,'') + isnull(' RW.' + RW,'') + 
isnull((case when left(KecamatanBadan,1)='7' then ' Kel. ' else ' Ds. ' end) + Kelurahan,'')
	+ (case when left(KecamatanBadan,2)='71' then '' else isnull(' ' + Kecamatan,'') end)
	end) + isnull(' ' + Singkat,''))) AS vw_alamat_stnk,
	TglMutasi,TglJualBeli,KodeLokasi,NomorDaftar,ModelID,TglSKP,AwalSKP,AkhirSKP,ltrim(rtrim(
	AlamatBadan + isnull(' RW.' + RW,'') + isnull(' RT.' + RT,'') + isnull(' ' + Kelurahan,'')
	+ isnull(', ' + Singkat,''))) AS vw_al_usaha,'' AS vw_al_pemilik,isnull(Singkat,kt.Kota) +
	isnull(' - ' + Kecamatan,'') + isnull(' - ' + Kelurahan,'') AS vw_wilayah,NopolEks,LastSKP,
Jenis,MerkID,Tipe,ThnBuat,BBMID,Cylinder,Rangka,Mesin,NoBPKB,MilikID,GunaID,Ke,Warna,PlatID,
NoSTNKB,DaftarSTNK,TglCetakSTNK,TglSTNK,SdSTNK,NoSah1,TglSah1,NoSah2,TglSah2,NoSah3,TglSah3,
	NoSah4,TglSah4,(select top 1 Roda from MsJenisKendaraan jk left join MsJR jr on jk.JnsJR
	= jr.JRID where jk.KendaraanID = p.KendaraanID) AS RodaKend,KelurahanBadan AS LokKelID,
LaporJual,NIKPemilik,NoTelpPemilik,Putih FROM msobyekbadan o LEFT OUTER JOIN MsJenisPendapatan p
	ON o.UsahaBadan = p.JenisPendapatanID LEFT OUTER JOIN MsKota kt ON o.KotaBadan = kt.KotaID
LEFT OUTER JOIN MsKecamatan c ON o.KecamatanBadan = c.KecamatanID LEFT OUTER JOIN MsKotaProp
	kp ON c.KotaPropID = kp.KotaPropID LEFT OUTER JOIN MsKelurahan l ON o.KelurahanBadan =
	l.KelurahanID AND o.KecamatanBadan = l.KecamatanID LEFT OUTER JOIN MsRW w ON o.RWBadan
	= w.RWID AND o.KelurahanBadan = w.KelurahanID AND o.KecamatanBadan = w.KecamatanID
	LEFT OUTER JOIN MsRT t ON o.RTBadan = t.RTID AND o.RWBadan = t.RWID AND w.RWID = t.RWID;


-- dbo.vw_penetapanomzet source

CREATE OR ALTER VIEW [dbo].[vw_penetapanomzet] AS
SELECT o.ObyekBadanID,ObyekBadanNo,NamaBadan,NamaPemilik,AlamatBadan,Kota,Kecamatan,Kelurahan,
	KodePos,UsahaBadan,MasaAwal,MasaAkhir,UrutTgl,NamaJenisPendapatan AS Jenis,NoKohir,TglPenetapan,
	TglJatuhTempo,TarifPajak AS Pajak,IsPaid,JmlBayar,isnull(JmlBayar,0) AS JBayar,JmlKurangBayar,
	isnull(JmlKurangBayar,0) AS JKurang,Denda,isnull(Denda,0) AS JDenda,Kenaikan,isnull(Kenaikan,0)
	AS JKenaikan,ParentID,KodeRekening,OmzetBase,FlagJenisPendapatan,NoSah1,TglSah1,NoSah2,TglSah2,
	NoSah3,TglSah3,NoSah4,TglSah4,GunaID AS vwguna,
	(CASE WHEN IsPaid = 'N' THEN (CASE WHEN isnull(JmlBayar, 0) > 0 THEN 'Bayar' ELSE ''
		END) ELSE 'Lunas' END) AS NIsPaid,(CASE WHEN IsPaid = 'Y' THEN 'Lunas' ELSE (CASE
		WHEN TglJatuhTempo >= getdate() THEN '' ELSE 'Jatuh Tempo' END) END) AS JatuhTempo,
	(CASE WHEN IsPaid = 'N' THEN (CASE WHEN getdate() >= TglJatuhTempo THEN (CASE WHEN
		dateadd(day,-7,getdate()) > TglJatuhTempo THEN 'Teguran' ELSE 'Jatuh Tempo' END)
		ELSE (CASE WHEN dateadd(day,7,getdate()) > TglJatuhTempo THEN 'Peringatan' ELSE
		'' END) END) ELSE '' END) AS Peringatan,
	TarifPajak + isnull(Denda,0) + isnull(Kenaikan,0) AS HarusBayar,TglBayar,OmzetID,
	TglHapus,KohirID,0 AS Teguran,TglKurangBayar,'Aktif' AS Aktif,MasaPendapatan AS
	MasaPen,GrupUsahaID AS GrupID,LokasiID AS LokID,JmlOmzetAwal AS JOA,PlatID AS vwplat,
	isnull(vw_al_pemilik,'---') AS vwap,b.Jenis AS vwjnskend,RodaKend,WPID,OBN,NopolEks
	AS vw_eks,MerkID AS vwmerk,isnull(vw_al_usaha,'---') AS vwau,FlowID,
	isnull((SELECT TOP 1 Flow FROM MsFlow f WHERE f.FlowID = o.FlowID),'') AS vw_flow,
	isnull((SELECT TOP 1 STS FROM SetoranHist s WHERE STS IS NOT NULL AND NoKohir = o.NoKohir AND
		SubKohir = o.KohirID),'') AS CekSTS,isnull((SELECT TOP 1 STSDenda FROM SetoranHist s WHERE
		STSDenda IS NOT NULL AND NoKohir = o.NoKohir AND SubKohir = o.KohirID),'') AS CekSTSDenda,
	(SELECT TOP 1 [Owner] FROM NomorKohir k WHERE KohirID = o.KohirID) AS OwnerSKR,
	KecamatanBadan AS LokasiKend,Insidentil AS vwins,
	(SELECT TOP 1 (SELECT TOP 1 UPT FROM MsUPT u WHERE UPTID = k.[Owner])
		FROM NomorKohir k WHERE KohirID = o.KohirID) AS NmOwnerSKR,
	(SELECT TOP 1 (case when ValidJR is null then 'Belum' else 'Valid' end)
		FROM NomorKohir k WHERE KohirID = o.KohirID) AS vwvjr,
	(SELECT TOP 1 (case when ValidPol is null then'Belum' else 'Valid' end)
		FROM NomorKohir k WHERE KohirID = o.KohirID) AS vwvpol,
	(SELECT TOP 1 (SELECT TOP 1 Singkat FROM MsKotaProp u WHERE u.KotaPropID
		= k.KotaPropID) FROM MsKecamatan k WHERE KecamatanID = KecamatanBadan)
	AS NmLokasiKend,convert(date,DateUpd) AS TglProses,isnull(OpsID,'0000') AS vwopsid,
	isnull(OpsProv,0) AS vwopsprov,isnull(OpsKota,0) AS vwopskota,isnull(DendaOpsProv,0)
	AS vwdendaopsprov,isnull(DendaOpsKota,0) AS vwdendaopskota FROM PenetapanByOmzet o
	LEFT OUTER JOIN vw_obyekbadan b ON o.ObyekBadanID = b.ObyekBadanID;


-- dbo.vw_pesan source

CREATE OR ALTER VIEW [dbo].[vw_pesan] AS
SELECT *,(case when Penerima='' then Pengirim
	else Penerima end) AS Pesan2 FROM Pesan;


-- dbo.vw_pesan_max source

CREATE OR ALTER VIEW [dbo].[vw_pesan_max] AS
SELECT max(DateUpd) AS DateMax,Pesan2
	FROM vw_pesan GROUP BY pesan2;


-- dbo.vw_phone source

CREATE OR ALTER VIEW [dbo].[vw_phone] AS
SELECT DISTINCT WPID,ObyekBadanNo,NamaBadan,AkhirSKP,PlatID AS
	TNK,left(KotaBadan,2) + left(KecamatanBadan,2) AS SS1,'62'+
substring(replace((replace((replace((replace((replace(NoTelpBadan,
	' ','')),'.','')),',','')),'-','')),'/',''),2,100) AS P62,
	replace((replace((replace((replace((replace(NoTelpBadan,' ',
	'')),'.','')),',','')),'-','')),'/','') AS P08,'P' AS JNS,
	NoKTP FROM MsWPData WHERE Insidentil='N' AND AkhirSKP is not
	null AND Jenis is not null AND
	len(replace((replace((replace((replace((replace(NoTelpBadan,
	' ','')),'.','')),',','')),'-','')),'/','')) > 7 AND
	replace((replace((replace((replace((replace(NoTelpBadan,
	' ','')),'.','')),',','')),'-','')),'/','') LIKE '08%' union
SELECT DISTINCT WPID,ObyekBadanNo,NamaBadan,AkhirSKP,PlatID,
	left(KotaBadan,2) + left(KecamatanBadan,2),'62'+substring(
	replace((replace((replace((replace((replace(NoFaxBadan,' ',
	'')),'.','')),',','')),'-','')),'/',''),2,100) AS P62,
	replace((replace((replace((replace((replace(NoFaxBadan,' ',
	'')),'.','')),',','')),'-','')),'/','') AS P08,'F' AS JNS,
	NoKTP FROM MsWPData WHERE Insidentil='N' AND AkhirSKP is not
	null AND Jenis is not null AND
	len(replace((replace((replace((replace((replace(NoFaxBadan,
	' ','')),'.','')),',','')),'-','')),'/','')) > 7 AND
	replace((replace((replace((replace((replace(NoFaxBadan,
	' ','')),'.','')),',','')),'-','')),'/','') LIKE '08%';


-- dbo.vw_progresif source

CREATE OR ALTER VIEW [dbo].[vw_progresif]
AS SELECT (case when RodaKend = 2 OR (RodaKend = 4 and Jenis = 'A04') then
	isnull(p.Progresif,(select max(Progresif) from MsProgresif)) * g.Progresif
	else isnull(p.ProgR4,(select max(ProgR4) from MsProgresif)) * g.Progresif
	end) AS Progresif,v.* FROM ((vw_obyekbadan v LEFT JOIN MsGuna g ON v.GunaID
	= g.GunaID) LEFT JOIN MsProgresif p ON v.Ke = p.ProgresifID) WHERE Ke > 1
	AND left(KodeRekening,8)=(select rekpkb from vw_header) AND Insidentil='N'
	AND ObyekBadanNo <> convert(varchar,WPID) AND g.Progresif is not null AND
	PlatID='H' AND ((RodaKend = 2 /*and Cylinder >= 249*/) OR RodaKend = 4);


-- dbo.vw_progresif_old source

CREATE OR ALTER VIEW [dbo].[vw_progresif_old]
AS SELECT (case when RodaKend = 2 OR (RodaKend = 4 and Jenis = 'A04') then
	isnull(p.Progresif,(select max(Progresif) from MsProgresif)) * g.Progresif
	else isnull(p.ProgR4,(select max(ProgR4) from MsProgresif)) * g.Progresif
	end) AS Progresif,v.* FROM ((vw_obyekbadan v LEFT JOIN MsGuna g ON v.GunaID
	= g.GunaID) LEFT JOIN MsProgresif p ON v.Ke = p.ProgresifID) WHERE Ke > 1
	AND left(KodeRekening,8)=(select rekpkb from vw_header) AND Insidentil='Y'
	AND ObyekBadanNo = convert(varchar,WPID) AND g.Progresif is not null AND
	PlatID='H' AND ((RodaKend = 2 /*and Cylinder >= 249*/) OR RodaKend = 4);


-- dbo.vw_rekwp source

CREATE OR ALTER VIEW [dbo].[vw_rekwp] AS
SELECT WPID,ObyekBadanID,ObyekBadanNo,ObyekBadanNo AS OBN,NamaBadan,KodeRekening,
	(select top 1 Kota from MsKota k where k.KotaID = o.KotaBadan) AS vw_wilayah,
	TglPenghapusan AS TglHapus,NamaJenisPendapatan AS Jenis,JenisPendapatanID
	AS UsahaBadan FROM msobyekbadan o LEFT OUTER JOIN MsJenisPendapatan p ON
	o.UsahaBadan = p.JenisPendapatanID;


-- dbo.vw_setoranskr source

CREATE OR ALTER VIEW [dbo].[vw_setoranskr]
AS
SELECT NoKohir, NoUrut, SubKohir, TglBayar, JmlBayar, JmlBayarDenda, Transaksi, NoSSPD, SSRDUPT,
	NamaPenyetor, STS, STSDenda, Keterangan, BendaharaID, 1 AS Jenis FROM dbo.SetoranHist;


-- dbo.vw_setoranupt source

CREATE OR ALTER VIEW [dbo].[vw_setoranupt] AS
SELECT h.HeaderID,h.NoSTS,h.TglSetoran,h.UPTID,isnull((CASE WHEN ltrim(rtrim(u.SingkatUPT)) IN ('','-') THEN u.UPT ELSE
	u.SingkatUPT END),'') AS SingkatUPT,isnull(u.UPT,'') AS UPT,h.SetoranDari,h.BendaharaID,'N' AS SSRDBenda,
	(CASE WHEN h.SetoranDari = '' THEN '' ELSE isnull((CASE WHEN ltrim(rtrim(p.SingkatUPT)) IN ('','-') THEN p.UPT ELSE
	p.SingkatUPT END),'') END) AS SetoranDariUPT,isnull(p.KodeUPT,'') AS KodeSatker,isnull(u.ParentID,'0') AS ParentID,
	(CASE WHEN h.StatusBayar = '3' THEN 'SKPD' ELSE 'WR' END) AS Penyetor,isnull(u.[Status],'1') AS UPTStatus,h.NTPD,
	(SELECT isnull(sum(JmlSetoran),0) FROM SetoranUPTDtl AS d WHERE h.HeaderID = HeaderID) AS JmlSetoran,h.Keterangan,
	isnull(u.KodeSKPD,'') AS SKPDKode,isnull(u.LevelUPT, '0') AS LevelUPT,h.StatusBayar AS KodeSB FROM SetoranUPTHdr
	AS h LEFT OUTER JOIN MsUPT AS u ON h.UPTID = u.UPTID LEFT OUTER JOIN MsUPT AS p ON h.SetoranDari = p.UPTID;


-- dbo.vw_tahun source

CREATE OR ALTER VIEW [dbo].[vw_tahun] AS
select convert(varchar,year(getdate()))AS Kode,convert(varchar,year(getdate()))AS Nama union
select convert(varchar,year(getdate())+ 5),convert(varchar,year(getdate())+ 5) union
select convert(varchar,year(getdate())+ 4),convert(varchar,year(getdate())+ 4) union
select convert(varchar,year(getdate())+ 3),convert(varchar,year(getdate())+ 3) union
select convert(varchar,year(getdate())+ 2),convert(varchar,year(getdate())+ 2) union
select convert(varchar,year(getdate())+ 1),convert(varchar,year(getdate())+ 1) union
select convert(varchar,year(getdate())-80),convert(varchar,year(getdate())-80) union
select convert(varchar,year(getdate())-79),convert(varchar,year(getdate())-79) union
select convert(varchar,year(getdate())-78),convert(varchar,year(getdate())-78) union
select convert(varchar,year(getdate())-77),convert(varchar,year(getdate())-77) union
select convert(varchar,year(getdate())-76),convert(varchar,year(getdate())-76) union
select convert(varchar,year(getdate())-75),convert(varchar,year(getdate())-75) union
select convert(varchar,year(getdate())-74),convert(varchar,year(getdate())-74) union
select convert(varchar,year(getdate())-73),convert(varchar,year(getdate())-73) union
select convert(varchar,year(getdate())-72),convert(varchar,year(getdate())-72) union
select convert(varchar,year(getdate())-71),convert(varchar,year(getdate())-71) union
select convert(varchar,year(getdate())-70),convert(varchar,year(getdate())-70) union
select convert(varchar,year(getdate())-69),convert(varchar,year(getdate())-69) union
select convert(varchar,year(getdate())-68),convert(varchar,year(getdate())-68) union
select convert(varchar,year(getdate())-67),convert(varchar,year(getdate())-67) union
select convert(varchar,year(getdate())-66),convert(varchar,year(getdate())-66) union
select convert(varchar,year(getdate())-65),convert(varchar,year(getdate())-65) union
select convert(varchar,year(getdate())-64),convert(varchar,year(getdate())-64) union
select convert(varchar,year(getdate())-63),convert(varchar,year(getdate())-63) union
select convert(varchar,year(getdate())-62),convert(varchar,year(getdate())-62) union
select convert(varchar,year(getdate())-61),convert(varchar,year(getdate())-61) union
select convert(varchar,year(getdate())-60),convert(varchar,year(getdate())-60) union
select convert(varchar,year(getdate())-59),convert(varchar,year(getdate())-59) union
select convert(varchar,year(getdate())-58),convert(varchar,year(getdate())-58) union
select convert(varchar,year(getdate())-57),convert(varchar,year(getdate())-57) union
select convert(varchar,year(getdate())-56),convert(varchar,year(getdate())-56) union
select convert(varchar,year(getdate())-55),convert(varchar,year(getdate())-55) union
select convert(varchar,year(getdate())-54),convert(varchar,year(getdate())-54) union
select convert(varchar,year(getdate())-53),convert(varchar,year(getdate())-53) union
select convert(varchar,year(getdate())-52),convert(varchar,year(getdate())-52) union
select convert(varchar,year(getdate())-51),convert(varchar,year(getdate())-51) union
select convert(varchar,year(getdate())-50),convert(varchar,year(getdate())-50) union
select convert(varchar,year(getdate())-49),convert(varchar,year(getdate())-49) union
select convert(varchar,year(getdate())-48),convert(varchar,year(getdate())-48) union
select convert(varchar,year(getdate())-47),convert(varchar,year(getdate())-47) union
select convert(varchar,year(getdate())-46),convert(varchar,year(getdate())-46) union
select convert(varchar,year(getdate())-45),convert(varchar,year(getdate())-45) union
select convert(varchar,year(getdate())-44),convert(varchar,year(getdate())-44) union
select convert(varchar,year(getdate())-43),convert(varchar,year(getdate())-43) union
select convert(varchar,year(getdate())-42),convert(varchar,year(getdate())-42) union
select convert(varchar,year(getdate())-41),convert(varchar,year(getdate())-41) union
select convert(varchar,year(getdate())-40),convert(varchar,year(getdate())-40) union
select convert(varchar,year(getdate())-39),convert(varchar,year(getdate())-39) union
select convert(varchar,year(getdate())-38),convert(varchar,year(getdate())-38) union
select convert(varchar,year(getdate())-37),convert(varchar,year(getdate())-37) union
select convert(varchar,year(getdate())-36),convert(varchar,year(getdate())-36) union
select convert(varchar,year(getdate())-35),convert(varchar,year(getdate())-35) union
select convert(varchar,year(getdate())-34),convert(varchar,year(getdate())-34) union
select convert(varchar,year(getdate())-33),convert(varchar,year(getdate())-33) union
select convert(varchar,year(getdate())-32),convert(varchar,year(getdate())-32) union
select convert(varchar,year(getdate())-31),convert(varchar,year(getdate())-31) union
select convert(varchar,year(getdate())-30),convert(varchar,year(getdate())-30) union
select convert(varchar,year(getdate())-29),convert(varchar,year(getdate())-29) union
select convert(varchar,year(getdate())-28),convert(varchar,year(getdate())-28) union
select convert(varchar,year(getdate())-27),convert(varchar,year(getdate())-27) union
select convert(varchar,year(getdate())-26),convert(varchar,year(getdate())-26) union
select convert(varchar,year(getdate())-25),convert(varchar,year(getdate())-25) union
select convert(varchar,year(getdate())-24),convert(varchar,year(getdate())-24) union
select convert(varchar,year(getdate())-23),convert(varchar,year(getdate())-23) union
select convert(varchar,year(getdate())-22),convert(varchar,year(getdate())-22) union
select convert(varchar,year(getdate())-21),convert(varchar,year(getdate())-21) union
select convert(varchar,year(getdate())-20),convert(varchar,year(getdate())-20) union
select convert(varchar,year(getdate())-19),convert(varchar,year(getdate())-19) union
select convert(varchar,year(getdate())-18),convert(varchar,year(getdate())-18) union
select convert(varchar,year(getdate())-17),convert(varchar,year(getdate())-17) union
select convert(varchar,year(getdate())-16),convert(varchar,year(getdate())-16) union
select convert(varchar,year(getdate())-15),convert(varchar,year(getdate())-15) union
select convert(varchar,year(getdate())-14),convert(varchar,year(getdate())-14) union
select convert(varchar,year(getdate())-13),convert(varchar,year(getdate())-13) union
select convert(varchar,year(getdate())-12),convert(varchar,year(getdate())-12) union
select convert(varchar,year(getdate())-11),convert(varchar,year(getdate())-11) union
select convert(varchar,year(getdate())-10),convert(varchar,year(getdate())-10) union
select convert(varchar,year(getdate())- 9),convert(varchar,year(getdate())- 9) union
select convert(varchar,year(getdate())- 8),convert(varchar,year(getdate())- 8) union
select convert(varchar,year(getdate())- 7),convert(varchar,year(getdate())- 7) union
select convert(varchar,year(getdate())- 6),convert(varchar,year(getdate())- 6) union
select convert(varchar,year(getdate())- 5),convert(varchar,year(getdate())- 5) union
select convert(varchar,year(getdate())- 4),convert(varchar,year(getdate())- 4) union
select convert(varchar,year(getdate())- 3),convert(varchar,year(getdate())- 3) union
select convert(varchar,year(getdate())- 2),convert(varchar,year(getdate())- 2) union
select convert(varchar,year(getdate())- 1),convert(varchar,year(getdate())- 1);