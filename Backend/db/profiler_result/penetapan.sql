-- insert into no kohir
exec sp_executesql N'INSERT INTO NomorKohir (KohirID,MasaAwal,MasaAkhir,TglPenetapan,Penagih,WPID,[Owner],UserUpd,DateUpd) VALUES (@KohirID,@TglAwal,@TglAkhir,@TglTetap,'''',@WPID,@Owner,@LoginID,getdate())',N'@KohirID varchar(8),@TglAwal datetime,@TglAkhir datetime,@TglTetap datetime,@WPID int,@Owner varchar(3),@LoginID varchar(10)',@KohirID='26080745',@TglAwal='2026-09-04 00:00:00',@TglAkhir='2027-09-04 00:00:00',@TglTetap='2026-09-04 00:00:00',@WPID=475727,@Owner='626',@LoginID='aris.halut'

-- update no kohir
exec sp_executesql N'UPDATE NomorKohir SET SKRUPT=@SKRUPT,ValidJR=@JR,ValidPol=@Pol WHERE KohirID=@KohirID',N'@SKRUPT varchar(8),@KohirID varchar(8),@JR varchar(8000),@Pol varchar(8000)',@SKRUPT='00160518',@KohirID='26080745',@JR=NULL,@Pol=NULL

-- insert into penetapan
exec sp_executesql N'INSERT INTO PenetapanByOmzet (KohirID,NoKohir,ObyekBadanID,TglPenetapan,TglJatuhTempo,MasaAwal,MasaAkhir, UrutTgl,JmlOmzetAwal,TarifPajak,IsPaid,FlowID,[Status],UserUpd,DateUpd,OpsID,OpsProv,OpsKota) VALUES (@KohirID,@NoKohir, @BadanID,@TglTetap,@TglTempo,@TglAwal,@TglAkhir,@UrutTgl,@Omzet,@Pajak,''N'',@Flow,''1'',@LoginID,getdate(),@OID,@Prov,@Kota)',N'@KohirID varchar(8),@NoKohir varchar(8),@BadanID int,@TglTetap datetime,@TglTempo datetime,@TglAwal datetime,@TglAkhir datetime,@UrutTgl int,@Omzet decimal(10,2),@Pajak decimal(6,0),@Flow varchar(2),@LoginID varchar(10),@OID varchar(4),@Prov decimal(6,0),@Kota decimal(5,0)',@KohirID='26080745',@NoKohir='26209751',@BadanID=1831089,@TglTetap='2026-09-04 00:00:00',@TglTempo='2026-09-04 00:00:00',@TglAwal='2026-09-04 00:00:00',@TglAkhir='2027-09-04 00:00:00',@UrutTgl=1,@Omzet=11900000.00,@Pajak=178496,@Flow='11',@LoginID='aris.halut',@OID='8203',@Prov=107528,@Kota=70968

-- update pendataan detail
exec sp_executesql N'UPDATE PendataanByOmzetDtl SET NoKohir=@Kohir,UserUpd=@LoginID,DateUpd=getdate() WHERE SPT=@SPT',N'@Kohir varchar(8),@LoginID varchar(10),@SPT varchar(8)',@Kohir='26209751',@LoginID='aris.halut',@SPT='26214856'

-- insert into penetapan
exec sp_executesql N'INSERT INTO PenetapanByOmzet (KohirID,NoKohir,ObyekBadanID,TglPenetapan,TglJatuhTempo,MasaAwal,MasaAkhir, UrutTgl,JmlOmzetAwal,TarifPajak,IsPaid,FlowID,[Status],UserUpd,DateUpd,OpsID,OpsProv,OpsKota) VALUES (@KohirID,@NoKohir, @BadanID,@TglTetap,@TglTempo,@TglAwal,@TglAkhir,@UrutTgl,@Omzet,@Pajak,''N'',@Flow,''1'',@LoginID,getdate(),@OID,@Prov,@Kota)',N'@KohirID varchar(8),@NoKohir varchar(8),@BadanID int,@TglTetap datetime,@TglTempo datetime,@TglAwal datetime,@TglAkhir datetime,@UrutTgl int,@Omzet decimal(10,2),@Pajak decimal(7,0),@Flow varchar(2),@LoginID varchar(10),@OID varchar(4),@Prov decimal(6,0),@Kota decimal(6,0)',@KohirID='26080745',@NoKohir='26209752',@BadanID=1831090,@TglTetap='2026-09-04 00:00:00',@TglTempo='2026-09-04 00:00:00',@TglAwal='2026-09-04 00:00:00',@TglAkhir='2027-09-04 00:00:00',@UrutTgl=1,@Omzet=11900000.00,@Pajak=1493402,@Flow='11',@LoginID='aris.halut',@OID='8203',@Prov=899640,@Kota=593762

-- update pendataan detail
exec sp_executesql N'UPDATE PendataanByOmzetDtl SET NoKohir=@Kohir,UserUpd=@LoginID,DateUpd=getdate() WHERE SPT=@SPT',N'@Kohir varchar(8),@LoginID varchar(10),@SPT varchar(8)',@Kohir='26209752',@LoginID='aris.halut',@SPT='26214857'

-- insert into penetapan
exec sp_executesql N'INSERT INTO PenetapanByOmzet (KohirID,NoKohir,ObyekBadanID,TglPenetapan,TglJatuhTempo,MasaAwal,MasaAkhir, UrutTgl,JmlOmzetAwal,TarifPajak,IsPaid,FlowID,[Status],UserUpd,DateUpd,OpsID,OpsProv,OpsKota) VALUES (@KohirID,@NoKohir, @BadanID,@TglTetap,@TglTempo,@TglAwal,@TglAkhir,@UrutTgl,@Omzet,@Pajak,''N'',@Flow,''1'',@LoginID,getdate(),@OID,@Prov,@Kota)',N'@KohirID varchar(8),@NoKohir varchar(8),@BadanID int,@TglTetap datetime,@TglTempo datetime,@TglAwal datetime,@TglAkhir datetime,@UrutTgl int,@Omzet decimal(5,0),@Pajak decimal(5,0),@Flow varchar(2),@LoginID varchar(10),@OID varchar(4),@Prov decimal(1,0),@Kota decimal(1,0)',@KohirID='26080745',@NoKohir='26209753',@BadanID=1831091,@TglTetap='2026-09-04 00:00:00',@TglTempo='2026-09-04 00:00:00',@TglAwal='2026-09-04 00:00:00',@TglAkhir='2027-09-04 00:00:00',@UrutTgl=1,@Omzet=35000,@Pajak=35000,@Flow='11',@LoginID='aris.halut',@OID='8200',@Prov=0,@Kota=0

--update pendataan detail
exec sp_executesql N'UPDATE PendataanByOmzetDtl SET NoKohir=@Kohir,UserUpd=@LoginID,DateUpd=getdate() WHERE SPT=@SPT',N'@Kohir varchar(8),@LoginID varchar(10),@SPT varchar(8)',@Kohir='26209753',@LoginID='aris.halut',@SPT='26214858'

-- insert into penetapan
exec sp_executesql N'INSERT INTO PenetapanByOmzet (KohirID,NoKohir,ObyekBadanID,TglPenetapan,TglJatuhTempo,MasaAwal,MasaAkhir, UrutTgl,JmlOmzetAwal,TarifPajak,IsPaid,FlowID,[Status],UserUpd,DateUpd,OpsID,OpsProv,OpsKota) VALUES (@KohirID,@NoKohir, @BadanID,@TglTetap,@TglTempo,@TglAwal,@TglAkhir,@UrutTgl,@Omzet,@Pajak,''N'',@Flow,''1'',@LoginID,getdate(),@OID,@Prov,@Kota)',N'@KohirID varchar(8),@NoKohir varchar(8),@BadanID int,@TglTetap datetime,@TglTempo datetime,@TglAwal datetime,@TglAkhir datetime,@UrutTgl int,@Omzet decimal(6,0),@Pajak decimal(6,0),@Flow varchar(2),@LoginID varchar(10),@OID varchar(4),@Prov decimal(1,0),@Kota decimal(1,0)',@KohirID='26080745',@NoKohir='26209754',@BadanID=1831092,@TglTetap='2026-09-04 00:00:00',@TglTempo='2026-09-04 00:00:00',@TglAwal='2026-09-04 00:00:00',@TglAkhir='2027-09-04 00:00:00',@UrutTgl=1,@Omzet=160000,@Pajak=160000,@Flow='11',@LoginID='aris.halut',@OID='8200',@Prov=0,@Kota=0

-- update pendataan detail
exec sp_executesql N'UPDATE PendataanByOmzetDtl SET NoKohir=@Kohir,UserUpd=@LoginID,DateUpd=getdate() WHERE SPT=@SPT',N'@Kohir varchar(8),@LoginID varchar(10),@SPT varchar(8)',@Kohir='26209754',@LoginID='aris.halut',@SPT='26214859'

-- SP_LAST_SKP
exec SP_LAST_SKP @jns=1,@skp='26080745',@tgl='2026-09-04 00:00:00',@wpid=475727,@awal='2026-09-04 00:00:00',@akhir='2027-09-04 00:00:00',@user='aris.halut'