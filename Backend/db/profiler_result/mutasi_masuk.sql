-- get list
SELECT TOP 10 *,getdate() AS DateUpdHist,(case when KlasifikasiID='' then 'X' else KlasifikasiID end) AS Mutasi,(case when GroupBlokir is null then '-' else (case when GroupBlokir='UPT' then 'UPTD' else 'Polisi' end) end) AS BlokirBy FROM vw_obyekbadan v WHERE Insidentil = 'N'  AND ParentID = '1' ORDER BY WPID DESC,KodeRekening
-- search by nopol
SELECT TOP 10 *,getdate() AS DateUpdHist,(case when KlasifikasiID='' then 'X' else KlasifikasiID end) AS Mutasi,(case when GroupBlokir is null then '-' else (case when GroupBlokir='UPT' then 'UPTD' else 'Polisi' end) end) AS BlokirBy FROM vw_obyekbadan v WHERE Insidentil = 'N'  AND  replace((replace((replace((replace((replace(ObyekBadanNo,' ','')),'.','')),',','')),'-','')),'/','')  LIKE '%' +  replace((replace((replace((replace((replace('dg5889nu',' ','')),'.','')),',','')),'-','')),'/','')  + '%'  AND left(KodeRekening,8) = left('4.1.1.01',8) AND ltrim(rtrim(Jenis)) <> '' AND TglSTNK is not null AND SdSTNK is not null  AND left(KecamatanBadan,2) = '01'  AND KlasifikasiID = '01'  ORDER BY WPID DESC,KodeRekening

-- get detail batal mutasi
SELECT (select top 1 b.WPID from PendataanByOmzet a left join MsWP b on a.ObyekBadanID = b.ObyekBadanID where b.WPID = o.WPID) AS CekData, o.*,j.ParentID,PlatID + PU AS PK,isnull('Blokir ' + (case when GroupBlokir = 'POL' then 'Kepolisian' else 'UPTD' end),'') AS BlokirOleh, isnull((select top 1 convert(varchar,TarifID) from MsTarifKompleks k left join MsJenisTarif j on k.JenisTarif = j.JenisTarif where k.MerkID = o.MerkID and k.Tipe = o.Tipe and k.ThnBuat = o.ThnBuat and j.Jenis = o.Jenis),'') AS TID,isnull((select top 1 b.KendaraanID from vw_obyekbadan a left join MsJenisPendapatan b on a.UsahaBadan = b.JenisPendapatanID where a.WPID = o.WPID and a.RodaKend is not null),'') AS KendID, isnull((select top 1 JenisKendID from MsGolongan g where g.GolonganID = substring(KodeRekening,10,2)),'') AS Golongan,isnull((select top 1 ViewAll from MsGolongan g where g.GolonganID = substring(KodeRekening,10,2)),'Y') AS ViewGol,LaporJual FROM msobyekbadan o LEFT JOIN MsJenisPendapatan j ON o.UsahaBadan = j.JenisPendapatanID WHERE ObyekBadanID = '1831093'

-- batal mutasi
exec SP_BATAL_MUTASI @wp=475728,@obn='DG5889NU'
CREATE PROCEDURE [dbo].[SP_BATAL_MUTASI]
(@wp int,@obn varchar(30)) AS
DECLARE @hid int,@al varchar(255),@kc varchar(6),@kl varchar(6),@rw int,@rt int
SELECT @hid = HistoryID FROM MsHistory WHERE WPID = @wp
	AND ObyekBadanNo = @obn AND HistID = 'mk1'
SELECT @al = AlamatBadan,@kc = KecamatanBadan,@kl = KelurahanBadan,
	@rw = RWBadan,@rt = RTBadan FROM MsHistory WHERE HistoryID = @hid
UPDATE MsWPData SET KecamatanBadan = @kc,KelurahanBadan = @kl,RWBadan = @rw,
	RTBadan = @rt,AlamatBadan = @al,KlasifikasiID = '' WHERE WPID = @wp AND
	ObyekBadanNo = @obn DELETE FROM MsHistory WHERE HistoryID = @hid;
