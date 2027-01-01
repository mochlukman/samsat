-- setoran list 
SELECT * FROM vw_setoranupt v WHERE year(TglSetoran) = '{tahun}'  AND UPTID = '{uptid}'  ORDER BY TglSetoran DESC,NoSTS

-- setoran detail
-- header
SELECT DISTINCT UPTID,NoSTS,SingkatUPT,TglSetoran,Penyetor FROM vw_setoranupt WHERE HeaderID = '23031'

-- detail
SELECT DetailID,left(KodeRekening,11) AS KodeRekening,NamaJenisPendapatan AS Jenis,u.JmlSetoran,Penyetor FROM ((SetoranUPTDtl u LEFT JOIN MsJenisPendapatan j ON u.JenisPendapatanID = j.JenisPendapatanID) LEFT JOIN vw_setoranupt s ON u.HeaderID = s.HeaderID) WHERE u.HeaderID = '23031' ORDER BY KodeRekening

-- rinci
SELECT NamaBadan,(case when OBN = convert(varchar,v.WPID) then isnull((select top 1 ObyekBadanNo + '<br />nopol lama' from MsHistory h where h.WPID = v.WPID order by DateUpdHist desc),'') else OBN end) AS ObyekBadanNo,Jenis,v.NoKohir,(case when OBN = convert(varchar,v.WPID) then isnull((select top 1 ObyekBadanNo + '<br />nopol lama' from MsHistory h where h.WPID = v.WPID order by DateUpdHist desc),'') else OBN end) AS OBN,dbo.TGL(MasaAwal,'D') AS MP,dbo.TGL(MasaAwal,'U') AS UrutMP,KohirID AS SKR,(case when vwopsprov + vwopskota = 0 then s.JmlBayar else vwopsprov end) AS JmlBayar,(case when vwdendaopsprov + vwdendaopskota = 0 then s.JmlBayarDenda else vwdendaopsprov end) AS JmlBayarDenda,Keterangan FROM vw_penetapanomzet v LEFT JOIN SetoranHist s ON v.NoKohir = s.NoKohir WHERE KodeRekening NOT LIKE (select jasaraharja from vw_header) + '%' AND v.NoKohir IN (select distinct NoKohir from SetoranHist where STS = '23031' or STSDenda = '23031') ORDER BY SKR

-- simpan setoran header
exec sp_executesql N'INSERT INTO SetoranUPTHdr (HeaderID,UPTID,SetoranDari,BendaharaID,NoSTS,TglSetoran,StatusBayar, Keterangan,UserUpd,DateUpd) VALUES (@Header,@UPT,NULL,@Bend,@STS,@Tgl,''3'',@Keterangan,@LoginID,getdate())',N'@Header varchar(5),@UPT varchar(3),@Bend varchar(2),@STS varchar(14),@Tgl datetime,@Keterangan varchar(8000),@LoginID varchar(10)',@Header='23037',@UPT='626',@Bend='34',@STS='20261215/HALUT',@Tgl='2026-12-15 00:00:00',@Keterangan='',@LoginID='aris.halut'


-- get setoran
SELECT NoKohir + 'p' + convert(varchar,nourut) AS NoKohir,isnull((select (case when vwopsprov + vwopskota = 0 then s.JmlBayar else vwopsprov end) from vw_penetapanomzet v where v.KohirID = 
s.SubKohir and v.NoKohir = s.NoKohir),0) AS JB,'Pokok' AS Jenis, (select top 1 (case when OBN = convert(varchar,v.WPID) then isnull((select top 1 ObyekBadanNo + '<br />nopol lama' from MsHistory 
h where h.WPID = v.WPID order by DateUpdHist desc),'') else OBN end) from vw_penetapanomzet v where v.KohirID = s.SubKohir and v.NoKohir = s.NoKohir) AS OBN, (select top 1 MasaAwal from 
vw_penetapanomzet v where v.KohirID = s.SubKohir and v.NoKohir = s.NoKohir) AS Periode, (select top 1 Jenis from vw_penetapanomzet v where v.KohirID = s.SubKohir and v.NoKohir = s.NoKohir) AS 
Nama, (select top 1 KodeRekening from vw_penetapanomzet v where v.KohirID = s.SubKohir and v.NoKohir = s.NoKohir) AS Kode, (select top 1 NamaBadan from vw_penetapanomzet v where v.KohirID = 
s.SubKohir and v.NoKohir = s.NoKohir) AS NamaBadan,Keterangan,SubKohir FROM SetoranHist s WHERE NoKohir IN (select distinct NoKohir from SetoranHist where BendaharaID in (select distinct 
BendaharaID from vw_bend where UPTID = '626' or UPTIDKoord = '626')) AND Transaksi = 'T'  AND SubKohir IN (select KohirID from NomorKohir n where NTPD is not null and n.KohirID = s.SubKohir)  
AND right(Keterangan,8) <> '00000000' AND NoKohir IN (select distinct NoKohir from vw_penetapanomzet where left(KodeRekening,5) = left('4.1.1.01',5)) AND TglBayar = '2026/12/15' AND STS is null AND JmlBayar > (case when (select top 1 left(KodeRekening,8) from vw_penetapanomzet v where v.KohirID = s.SubKohir and v.NoKohir = s.NoKohir) = '4.1.1.01' then -1 else 0 end) UNION SELECT NoKohir+'d'+convert(varchar,nourut) AS NoKohir,isnull((select (case when vwdendaopsprov + vwdendaopskota = 0 then JmlBayarDenda else vwdendaopsprov end) from vw_penetapanomzet v where v.KohirID = s.SubKohir and v.NoKohir = s.NoKohir),0) AS JB,'Denda' AS Jenis, (select top 1 (case when OBN = convert(varchar,v.WPID) then isnull((select top 1 ObyekBadanNo + '<br />nopol lama' from MsHistory h where h.WPID = v.WPID order by DateUpdHist desc),'') else OBN end) from vw_penetapanomzet v where v.KohirID = s.SubKohir and v.NoKohir = s.NoKohir) AS OBN, (select top 1 MasaAwal from vw_penetapanomzet v where v.KohirID = s.SubKohir and v.NoKohir = s.NoKohir) AS Periode, (select top 1 Jenis from vw_penetapanomzet v where v.KohirID = s.SubKohir and v.NoKohir = s.NoKohir) AS Nama, (select top 1 KodeRekening from vw_penetapanomzet v where v.KohirID = s.SubKohir and v.NoKohir = s.NoKohir) AS Kode, (select top 1 NamaBadan from vw_penetapanomzet v where v.KohirID = s.SubKohir and v.NoKohir = s.NoKohir) AS NamaBadan,Keterangan,SubKohir FROM SetoranHist s WHERE NoKohir IN (select distinct NoKohir from SetoranHist where BendaharaID in (select distinct BendaharaID from vw_bend where UPTID = '626' or UPTIDKoord = '626')) AND Transaksi = 'T'  AND SubKohir IN (select KohirID from NomorKohir n where NTPD is not null and n.KohirID = s.SubKohir)  AND right(Keterangan,8) <> '00000000' AND NoKohir IN (select distinct NoKohir from vw_penetapanomzet where left(KodeRekening,5) = left('4.1.1.01',5)) AND TglBayar = '2026/12/15' AND STSDenda is null AND JmlBayarDenda > 0 ORDER BY Keterangan,SubKohir,Kode,Jenis DESC

-- delete setoran
exec sp_executesql N'UPDATE SetoranHist SET UserUpd=@LoginID,DateUpd=getdate(),STS=NULL WHERE STS=@STS',N'@LoginID varchar(10),@STS varchar(5)',@LoginID='aris.halut',@STS='23037'
exec sp_executesql N'UPDATE SetoranHist SET UserUpd=@LoginID,DateUpd=getdate(),STSDenda=NULL WHERE STSDenda=@STS',N'@LoginID varchar(10),@STS varchar(5)',@LoginID='aris.halut',@STS='23037'
exec sp_executesql N'DELETE FROM SetoranUPTDtl WHERE HeaderID=@Header',N'@Header varchar(5)',@Header='23037'
exec sp_executesql N'DELETE FROM SetoranUPTHdr WHERE HeaderID=@Header',N'@Header varchar(5),@LoginID varchar(10)',@Header='23037',@LoginID='aris.halut'