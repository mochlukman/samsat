CREATE FUNCTION [dbo].[BPD]
(@tgl datetime,@jns char(3),@kota char(4),@pd char(5)) returns table AS return
(select isnull((SELECT (case when left(@pd,1)='P' then sum(vwopsprov) else
	sum(vwdendaopsprov) end) FROM vw_penetapanomzet  WHERE vwopsid <> '0000'
	and TglBayar = @tgl and vwopsid = 8200 and left(Jenis,3) = @jns and
	KohirID not in (select KohirID from NomorKohir where NTPD is null) and
OBN in (select distinct OBN FROM vw_penetapanomzet WHERE vwopsid <> '0000'
	and TglBayar = @tgl and vwopsid = @kota and left(Jenis,3) = @jns and
	KohirID not in (select KohirID from NomorKohir where NTPD is null)) and
OBN in (select distinct OBN FROM vw_penetapanomzet WHERE vwopsid <> '0000'
	and TglBayar = @tgl and vwopsid = 8200 and left(Jenis,3) = @jns and
	KohirID not in (select KohirID from NomorKohir where NTPD is null))),0)
AS RP);

CREATE FUNCTION [dbo].[BPDET]
(@tgl datetime,@jns char(3),@kota char(4),@pd char(5)) returns table AS return
(SELECT KohirID AS KID FROM vw_penetapanomzet WHERE vwopsid <> '0000'
	and TglBayar = @tgl and vwopsid = 8200 and left(Jenis,3) = @jns and
	KohirID not in (select KohirID from NomorKohir where NTPD is null) and
OBN in (select distinct OBN FROM vw_penetapanomzet WHERE vwopsid <> '0000'
	and TglBayar = @tgl and vwopsid = @kota and left(Jenis,3) = @jns and
	KohirID not in (select KohirID from NomorKohir where NTPD is null)) and
OBN in (select distinct OBN FROM vw_penetapanomzet WHERE vwopsid <> '0000'
	and TglBayar = @tgl and vwopsid = 8200 and left(Jenis,3) = @jns and
	KohirID not in (select KohirID from NomorKohir where NTPD is null)));

CREATE FUNCTION [dbo].[CBYR]
(@wp int) returns varchar(100) AS begin declare @R varchar(50) select @R =
isnull((select top 1 'NTPD - ' + NTPD + ' - ' + replace(dbo.TGL(TglNTPD,'9'),'-','/')
	from NomorKohir n where NTPD is not null and MasaAkhir > dateadd(month,-3,getdate())
	and MasaAkhir in (select max(MasaAkhir) from NomorKohir a where a.WPID = n.WPID) and
	WPID = @wp),
isnull((select top 1 'NTPD - ' + NTPD + ' - ' + replace(dbo.TGL(TglNTPD,'9'),'-','/')
	from NomorKohir n where NTPD is not null and MasaAkhir > dateadd(month,-3,getdate())
	and MasaAkhir in (select max(MasaAkhir) from NomorKohir a where a.WPID = n.WPID) and
	WPID IN (select top 1 WPID from MsWPData where NopolEks in (select top 1 ObyekBadanNo
	from MsHistory where WPID = @wp))),'Tunggakan')) return @R end;

CREATE FUNCTION [dbo].[CNP]
(@cn varchar(6),@jns int) returns int AS
begin declare @i1 int,@i2 int,@i3 int,@i4 int,@i5 int,@i6 int,@i int
if @jns = 1 begin
	SET @i1 = (case when substring(@cn,1,1) between '0' and '9' then 0 else 1 end)
	SET @i2 = (case when substring(@cn,2,1) between '0' and '9' then 0 else 2 end)
	SET @i3 = (case when substring(@cn,3,1) between '0' and '9' then 0 else 3 end)
	SET @i4 = (case when substring(@cn,4,1) between '0' and '9' then 0 else 4 end)
	SET @i5 = (case when substring(@cn,5,1) between '0' and '9' then 0 else 5 end)
	SET @i6 = (case when substring(@cn,6,1) between '0' and '9' then 0 else 6 end)
	SET @i = (case when @i1=1 then 1 else (case when @i2=2 then 2 else (case when @i3=3 then 3 else
		(case when @i4=4 then 4 else (case when @i5=5 then 5 else 6 end) end) end) end) end) end
if @jns = 2 begin SET @i = (case when @cn between '0' and '9' then 1 else 2 end) end return @i end;

CREATE FUNCTION [dbo].[DGT]
(@dgt decimal(18,8)) returns varchar(30) AS
begin DECLARE @r varchar(30),@L int SET @r = (select convert(varchar,@dgt)) SET @L = len(@r)
	SET @r = (select (case when right(@r,1) = '0' then left(@r,len(@r)-1) else @r end))
	SET @r = (select (case when right(@r,1) = '0' then left(@r,len(@r)-1) else @r end))
	SET @r = (select (case when right(@r,1) = '0' then left(@r,len(@r)-1) else @r end))
	SET @r = (select (case when right(@r,1) = '0' then left(@r,len(@r)-1) else @r end))
	SET @r = (select (case when right(@r,1) = '0' then left(@r,len(@r)-1) else @r end))
	SET @r = (select (case when right(@r,1) = '0' then left(@r,len(@r)-1) else @r end))
	SET @r = (select (case when right(@r,1) = '0' then left(@r,len(@r)-1) else @r end))	
RETURN replace(@r,'.',',') end;

CREATE FUNCTION [dbo].[DSM]
(@des decimal(18,2)) returns varchar(30) AS
begin declare @r varchar(30) SET @r = (select convert(varchar,convert(money,@des),1))
SET @r = (select (case when right(@r,3) = '.00' or right(@r,3) = ',00' then
	left(@r,len(@r)-3) else @r end)) return replace(@r,',','.') end;

CREATE FUNCTION [dbo].[DUR] (@s int) returns char(8)
AS begin DECLARE @n int,@r char(8) SET @n = @s % 3600
if @s > 86400 begin SET @r = '24:00:00' end else begin
SET @r = right('0'+dbo.DSM((@s - (@s % 3600)) / 3600),2)
+ ':' + right('0'+dbo.DSM((@n - (@n % 60)) / 60),2)
+ ':' + right('0'+dbo.DSM(@n % 60),2) end return @r end;

CREATE FUNCTION [dbo].[EPEND_QUE]
(@lk char(2),@pl char(1)) returns varchar(4000) AS begin declare @p char(1)
if @pl in ('P','B') begin SET @p='4' end else begin SET @p='1' end return
(case when @pl='X' then '(case when (select sum(JML) from #p1 s where s.KD=p.KD
and LK='''+@lk+''') is null or (select sum(JML) from #p1 s where s.KD=p.KD and
LK='''+@lk+''') = 0 then ''0'' else dbo.DSM(convert(dec(18,2),isnull(100 *
(select sum(JML) from #p1 s where s.KD=p.KD and s.PL = p.PL and LK='''+@lk+''') /
(select sum(JML) from #p1 s where s.KD=p.KD and LK='''+@lk+'''),0))) end) AS L'+@lk
else (case when @lk='99' then '(case when isnull((select sum(JML) from #p'+@p+'),0)
= 0 or (select sum(JML) from #p'+@p+') = 0 then ''0'' else dbo.DSM(convert(dec(18,2),
isnull(100 * (select sum(JML) from #p'+@p+' where PL='''+@pl+''') / (select sum(JML)
from #p'+@p+'),0))) end) AS L'+@lk else '(case when isnull((select sum(JML) from
#p'+@p+' where LK='''+@lk+'''),0) = 0 or (select sum(JML) from #p'+@p+' where
LK='''+@lk+''') = 0 then ''0'' else dbo.DSM(convert(dec(18,2),isnull(100 * (select
sum(JML) from #p'+@p+' where LK='''+@lk+''' and PL='''+@pl+''') / (select sum(JML)
from #p'+@p+' where LK='''+@lk+'''),0))) end) AS L'+@lk end) end) end;

CREATE FUNCTION [dbo].[EPEND_TGL]
(@tanggal datetime, @cek char(1)) returns varchar(20) AS begin
DECLARE @tgl varchar(2),@mth varchar(2),@bln varchar(15),@thn varchar(4)
	SET @tgl = (SELECT convert(varchar,datepart(day,@tanggal)))
	SET @mth = (SELECT convert(varchar,datepart(month,@tanggal)))
	SET @thn = (SELECT convert(varchar,datepart(year,@tanggal)))
	if @mth = '1' begin set @bln = 'Januari' end	if @mth = '2' begin set @bln = 'Februari' end
	if @mth = '3' begin set @bln = 'Maret' end		if @mth = '4' begin set @bln = 'April' end
	if @mth = '5' begin set @bln = 'Mei' end		if @mth = '6' begin set @bln = 'Juni' end
	if @mth = '7' begin set @bln = 'Juli' end		if @mth = '8' begin set @bln = 'Agustus' end
	if @mth = '9' begin set @bln = 'September' end	if @mth = '10' begin set @bln = 'Oktober' end
	if @mth = '11' begin set @bln = 'Nopember' end	if @mth = '12' begin set @bln = 'Desember' end
RETURN (select (case when @cek = 'B' then @bln else
	(case when @cek = 'A' then @tgl + ' ' + @bln + ' ' + @thn else
	(case when @cek = '0' then right('0'+@tgl,2) + '/' + right('0'+@mth,2) + '/' + right(@thn,2)
		else (case when @cek = '1' then right('0'+@tgl,2) + '-' + right('0'+@mth,2) + '-' + @thn
		else (case when @cek = 'T' then right(@thn,2) + right('0'+@mth,2) + right('0'+@tgl,2)
		else (case when @cek = 'C' then left(@bln,3) + ' ' + right(@thn,2) else
	(case when @cek = 'D' then left(@bln,3) + ' ' + @thn else @bln + ' ' + @thn
	end) end) end) end) end) end) end)) end;

CREATE FUNCTION dbo.fn_diagramobjects() 
	RETURNS int
	WITH EXECUTE AS N'dbo'
	AS
	BEGIN
		declare @id_upgraddiagrams		int
		declare @id_sysdiagrams			int
		declare @id_helpdiagrams		int
		declare @id_helpdiagramdefinition	int
		declare @id_creatediagram	int
		declare @id_renamediagram	int
		declare @id_alterdiagram 	int 
		declare @id_dropdiagram		int
		declare @InstalledObjects	int

		select @InstalledObjects = 0

		select 	@id_upgraddiagrams = object_id(N'dbo.sp_upgraddiagrams'),
			@id_sysdiagrams = object_id(N'dbo.sysdiagrams'),
			@id_helpdiagrams = object_id(N'dbo.sp_helpdiagrams'),
			@id_helpdiagramdefinition = object_id(N'dbo.sp_helpdiagramdefinition'),
			@id_creatediagram = object_id(N'dbo.sp_creatediagram'),
			@id_renamediagram = object_id(N'dbo.sp_renamediagram'),
			@id_alterdiagram = object_id(N'dbo.sp_alterdiagram'), 
			@id_dropdiagram = object_id(N'dbo.sp_dropdiagram')

		if @id_upgraddiagrams is not null
			select @InstalledObjects = @InstalledObjects + 1
		if @id_sysdiagrams is not null
			select @InstalledObjects = @InstalledObjects + 2
		if @id_helpdiagrams is not null
			select @InstalledObjects = @InstalledObjects + 4
		if @id_helpdiagramdefinition is not null
			select @InstalledObjects = @InstalledObjects + 8
		if @id_creatediagram is not null
			select @InstalledObjects = @InstalledObjects + 16
		if @id_renamediagram is not null
			select @InstalledObjects = @InstalledObjects + 32
		if @id_alterdiagram  is not null
			select @InstalledObjects = @InstalledObjects + 64
		if @id_dropdiagram is not null
			select @InstalledObjects = @InstalledObjects + 128
		
		return @InstalledObjects 
	END;

CREATE FUNCTION [dbo].[HARI]
(@hari varchar(20)) returns varchar(20) AS begin return
(case when @hari = 'Friday'  then 'Jumat' else
(case when @hari = 'Sunday'  then 'Minggu'else
(case when @hari = 'Monday'  then 'Senin' else
(case when @hari = 'Tuesday' then 'Selasa'else
(case when @hari = 'Thursday'then 'Kamis' else
(case when @hari = 'Saturday'then 'Sabtu' else
(case when @hari ='Wednesday'then 'Rabu'  else
'' end) end) end) end) end) end) end) end;

CREATE FUNCTION [dbo].[HITGK]
(@np varchar(15),@p varchar(2),@um varchar(2),@t1 datetime,@ab varchar(11),@tip int,
@pk dec(18,2),@jns char(1)) returns int AS BEGIN declare @pi int,@pr dec(18,2),@yo int,
@non dec(18,2),@ops dec(18,2),@tn int,@to int,@do dec(18,2),@dn dec(18,2),@t datetime
SELECT @t = convert(date,getdate()),@non=0,@ops=0,@tn = 0,@to = 0,@do=0,@dn=0,@pr = 0
SELECT @yo = convert(int,ParamStrValue) from GeneralParameter where ParamID
= 'tahun_opsen' if @t1 is null begin SET @t1 = convert(date,getdate()) end
else begin SET @t1 = dateadd(year,1,@t1) end declare @py int,@t2 datetime
SET @t2 = @t if @t1 < @t begin SET @t2 = dateadd(year,1,@t1) end
declare cy cursor for select Seri from MsSeri where Seri between year(@t1) and year(@t)
open cy fetch next from cy into @py while @@fetch_status=0 begin if @py < year(@t) begin 
SET @t2 = dateadd(year,1,@t2) end fetch next from cy into @py end close cy deallocate cy
if @t2 > @t begin SET @t2 = dateadd(year,-1,@t2) end
if @t2 > @t begin SET @t2 = dateadd(year,-1,@t2) end
declare cu cursor for select Seri from MsSeri where Seri between year(@t1) and year(@t2)
open cu fetch next from cu into @pi while @@fetch_status=0 begin if @pi >= @yo begin
SET @to = @to+1 end else begin SET @tn = @tn+1 end fetch next from cu into @pi end
close cu deallocate cu
IF @p = 'K' BEGIN
	if @tn > 0 begin
	SET @non = @tn * @pk * isnull((select NumPKB * (case when @um <> '01' then 100
		else (case when isnull((select top 1 Umum from MsTarifKompleks t left join
		MsUmum u on t.UmumID = u.UmumID where TarifID=@tip),'UmOrg') = 'UmOrg' then
		UmOrg else UmBrg end) end) / 10000 from MsPlat where PlatID='K'),0) end
	if @to > 0 begin
	select @pk = @pk - (@pk * MinNumPKB / 100) from MsPlat where PlatID = @p
	SET @ops = @to * @pk * isnull((select OpsNumPKB * (case when @um <> '01' then 100
		else (case when isnull((select top 1 Umum from MsTarifKompleks t left join
		MsUmum u on t.UmumID = u.UmumID where TarifID=@tip),'UmOrg') = 'UmOrg' then
		UmOrg else UmBrg end) end) / 10000 from MsPlat where PlatID='K'),0) end END
ELSE BEGIN SET @pr = isnull((select top 1 Progresif from vw_progresif
	where ObyekBadanNo = @np),0)
	if @tn > 0 begin
		if @pr > 0 begin select @non = @tn * @pk * @pr / 100 end else begin
		select @non = @tn * @pk * NumPKB / 100 from MsPlat where PlatID=@p end end
	if @to > 0 begin
		select @pk = @pk - (@pk * MinNumPKB / 100)from MsPlat where PlatID=@p
		if @pr > 0 begin select @ops = @to * @pk * @pr / 100 end else begin
		select @ops = @to * @pk * OpsNumPKB / 100 from MsPlat where PlatID=@p end
	end END SELECT @non = round(@non,0),@ops = round(@ops,0)
IF @to > 0 BEGIN declare @po int,@mo datetime,@vo dec(18,2)
	SET @mo = dateadd(year,@tn,@t1) SET @vo = round(@ops / @to,0)
	declare co cursor for select Seri from MsSeri where Seri between
	year(@mo) and year(@t) open co fetch next from co into @po
	while @@fetch_status = 0 begin declare @cbo int,@cto datetime
	SET @cto = dateadd(year,(@po - year(@mo)),@mo)
	SET @cbo = datediff(month,@cto,getdate())
	if @cbo > 12 begin SET @do = @do + (@vo * 12 * 2/100) end else begin
	if @cbo > 0 begin SET @do = @do + (@vo * @cbo * 2/100) end end fetch next
	from co into @po end close co deallocate co SET @do = round(@do,0) END
IF @tn > 0 BEGIN declare @pn int,@mn datetime,@vn dec(18,2)
	SET @mn = @t1 SET @vn = round(@non / @tn,0)
	declare cn cursor for select Seri from MsSeri where Seri between
	year(@mn) and year(@mn)+@tn-1 open cn fetch next from cn into @pn
	while @@fetch_status = 0 begin declare @cbn int,@ctn datetime
		SET @ctn = dateadd(year,(@pn - year(@mn)),@mn)
		SET @cbn = datediff(month,@ctn,getdate())
	if @cbn > 12 begin SET @dn = @dn + (@vn * 12 * 2/100) end else begin
	if @cbn > 0 begin SET @dn = @dn + (@vn * @cbn * 2/100) end end
		fetch next from cn into @pn end close cn deallocate cn
	SET @dn = round(@dn,0) END
return (case when @jns='A' then @non + @ops + @dn + @do else
(case when @jns='P' then @non + @ops else @dn + @do end) end) END;

CREATE FUNCTION [dbo].[HITGK_PATUH]
(@np varchar(15),@p varchar(2),@um varchar(2),@t1 datetime,@tip int,@pk dec(18,2),
	@pr dec(18,2)) returns int AS BEGIN declare @pi int,@yo int,@non dec(18,2),
	@ops dec(18,2),@tn int,@to int,@do dec(18,2),@dn dec(18,2),@t datetime
SELECT @t = convert(date,getdate()),@non=0,@ops=0,@tn=0,@to=0,@do=0,@dn=0
SELECT @yo= convert(int,ParamStrValue) from GeneralParameter where ParamID
	= 'tahun_opsen' if @t1 is null begin SET @t1 = convert(date,getdate()) end
	else begin SET @t1 = dateadd(year,1,@t1) end declare @py int,@t2 datetime
SET @t2 = @t if @t1 < @t begin SET @t2 = dateadd(year,1,@t1) end declare cy cursor
	for select Seri from MsSeri where Seri between year(@t1) and year(@t) open cy
fetch next from cy into @py while @@fetch_status=0 begin if @py < year(@t) begin
	SET @t2 = dateadd(year,1,@t2) end fetch next from cy into @py end close cy
	deallocate cy if @t2 > @t begin SET @t2 = dateadd(year,-1,@t2) end
	if @t2 > @t begin SET @t2 = dateadd(year,-1,@t2) end declare cu cursor for
	select Seri from MsSeri where Seri between year(@t1) and year(@t1) open cu
	fetch next from cu into @pi while @@fetch_status=0 begin if @pi >= @yo begin
	SET @to = @to+1 end else begin SET @tn = @tn+1 end fetch next from cu
	into @pi end close cu deallocate cu
IF @p = 'K' BEGIN if @tn > 0 begin
	SET @non = @tn * @pk * isnull((select NumPKB * (case when @um <> '01' then 100
		else (case when isnull((select top 1 Umum from MsTarifKompleks t left join
		MsUmum u on t.UmumID = u.UmumID where TarifID=@tip),'UmOrg') = 'UmOrg' then
		UmOrg else UmBrg end) end) / 10000 from MsPlat where PlatID='K'),0) end
	if @to > 0 begin
	select @pk = @pk - (@pk * MinNumPKB / 100) from MsPlat where PlatID = @p
	SET @ops = @to * @pk * isnull((select OpsNumPKB * (case when @um <> '01' then 100
		else (case when isnull((select top 1 Umum from MsTarifKompleks t left join
		MsUmum u on t.UmumID = u.UmumID where TarifID=@tip),'UmOrg') = 'UmOrg' then
		UmOrg else UmBrg end) end) / 10000 from MsPlat where PlatID='K'),0) end END
ELSE BEGIN
	if @tn > 0 begin
		if @pr > 0 begin select @non = @tn * @pk * @pr / 100 end else begin
		select @non = @tn * @pk * NumPKB / 100 from MsPlat where PlatID=@p end end
	if @to > 0 begin
		select @pk = @pk - (@pk * MinNumPKB / 100)from MsPlat where PlatID=@p
		if @pr > 0 begin select @ops = @to * @pk * @pr / 100 end else begin
		select @ops = @to * @pk * OpsNumPKB / 100 from MsPlat where PlatID=@p end
	end END SELECT @non = round(@non,0),@ops = round(@ops,0)
IF @to > 0 BEGIN declare @po int,@mo datetime,@vo dec(18,2)
	SET @mo = dateadd(year,@tn,@t1) SET @vo = round(@ops / @to,0)
	declare co cursor for select Seri from MsSeri where Seri between
	year(@mo) and year(@t) open co fetch next from co into @po
	while @@fetch_status = 0 begin declare @cbo int,@cto datetime
	SET @cto = dateadd(year,(@po - year(@mo)),@mo)
	SET @cbo = datediff(month,@cto,getdate())
	if @cbo > 12 begin SET @do = @do + (@vo * 12 * 2/100) end else begin
	if @cbo > 0 begin SET @do = @do + (@vo * @cbo * 2/100) end end fetch next
	from co into @po end close co deallocate co SET @do = round(@do,0) END
IF @tn > 0 BEGIN declare @pn int,@mn datetime,@vn dec(18,2)
	SET @mn = @t1 SET @vn = round(@non / @tn,0)
	declare cn cursor for select Seri from MsSeri where Seri between
	year(@mn) and year(@mn)+@tn-1 open cn fetch next from cn into @pn
	while @@fetch_status = 0 begin declare @cbn int,@ctn datetime
		SET @ctn = dateadd(year,(@pn - year(@mn)),@mn)
		SET @cbn = datediff(month,@ctn,getdate())
	if @cbn > 12 begin SET @dn = @dn + (@vn * 12 * 2/100) end else begin
	if @cbn > 0 begin SET @dn = @dn + (@vn * @cbn * 2/100) end end
		fetch next from cn into @pn end close cn deallocate cn
	SET @dn = round(@dn,0) END return @non + @ops END;

CREATE FUNCTION [dbo].[HITGK_PROV]
(@np varchar(15),@p varchar(2),@um varchar(2),@t1 datetime,@tip int,@pk dec(18,2),
@jns char(1)) returns int AS BEGIN declare @pr dec(18,2),@pkb dec(18,2),@yo int
SELECT @pr = 0,@pkb = 0,@yo = convert(int,ParamStrValue) FROM GeneralParameter
	WHERE ParamID = 'tahun_opsen'
IF @p = 'K' BEGIN if year(@t1) < @yo begin
	SET @pkb = @pk * isnull((select NumPKB * (case when @um <> '01' then 100
		else (case when isnull((select top 1 Umum from MsTarifKompleks t left join
		MsUmum u on t.UmumID = u.UmumID where TarifID=@tip),'UmOrg') = 'UmOrg' then
		UmOrg else UmBrg end) end) / 10000 from MsPlat where PlatID='K'),0) end
	else begin SELECT @pk = @pk - (@pk * MinNumPKB/100) from MsPlat where PlatID=@p
	SET @pkb = @pk * isnull((select OpsNumPKB * (case when @um <> '01' then 100
		else (case when isnull((select top 1 Umum from MsTarifKompleks t left join
		MsUmum u on t.UmumID = u.UmumID where TarifID=@tip),'UmOrg') = 'UmOrg' then
		UmOrg else UmBrg end) end) / 10000 from MsPlat where PlatID='K'),0) end END
ELSE BEGIN SET @pr = isnull((select top 1 Progresif from vw_progresif where
	ObyekBadanNo = @np),isnull((select top 1 Progresif from vw_progresif_old
	where convert(varchar,WPID) = @np),0))
	if year(@t1) < @yo begin
	select @pkb = @pk * NumPKB/100 from MsPlat where PlatID=@p end else begin
	select @pk = @pk - (@pk * MinNumPKB/100) from MsPlat where PlatID=@p
	select @pkb = @pk * OpsNumPKB/100 from MsPlat where PlatID=@p end END
SET @pkb = round(@pkb,0) return (case when @jns='A' then 0
	else (case when @jns='P' then @pkb else 0 end) end) END;

CREATE FUNCTION [dbo].[HITGK_TH]
(@np varchar(15),@p varchar(2),@um varchar(2),@t1 datetime,@tip int,@pk dec(18,2))
returns int AS BEGIN declare @pi int,@pr dec(18,2),@yo int,@non dec(18,2),
@ops dec(18,2),@tn int,@to int,@do dec(18,2),@dn dec(18,2),@t datetime
SELECT @t = convert(date,getdate()),@non=0,@ops=0,@tn=0,@to=0,@do=0,@dn=0,@pr=0
SELECT @yo= convert(int,ParamStrValue) from GeneralParameter where ParamID
	= 'tahun_opsen' if @t1 is null begin SET @t1 = convert(date,getdate()) end
	else begin SET @t1 = dateadd(year,1,@t1) end declare @py int,@t2 datetime
SET @t2 = @t if @t1 < @t begin SET @t2 = dateadd(year,1,@t1) end declare cy cursor
	for select Seri from MsSeri where Seri between year(@t1) and year(@t) open cy
fetch next from cy into @py while @@fetch_status=0 begin if @py < year(@t) begin
	SET @t2 = dateadd(year,1,@t2) end fetch next from cy into @py end close cy
	deallocate cy if @t2 > @t begin SET @t2 = dateadd(year,-1,@t2) end
	if @t2 > @t begin SET @t2 = dateadd(year,-1,@t2) end declare cu cursor for
	select Seri from MsSeri where Seri between year(@t1) and year(@t1) open cu
	fetch next from cu into @pi while @@fetch_status=0 begin if @pi >= @yo begin
	SET @to = @to+1 end else begin SET @tn = @tn+1 end fetch next from cu
	into @pi end close cu deallocate cu
IF @p = 'K' BEGIN if @tn > 0 begin
	SET @non = @tn * @pk * isnull((select NumPKB * (case when @um <> '01' then 100
		else (case when isnull((select top 1 Umum from MsTarifKompleks t left join
		MsUmum u on t.UmumID = u.UmumID where TarifID=@tip),'UmOrg') = 'UmOrg' then
		UmOrg else UmBrg end) end) / 10000 from MsPlat where PlatID='K'),0) end
	if @to > 0 begin
	select @pk = @pk - (@pk * MinNumPKB / 100) from MsPlat where PlatID = @p
	SET @ops = @to * @pk * isnull((select OpsNumPKB * (case when @um <> '01' then 100
		else (case when isnull((select top 1 Umum from MsTarifKompleks t left join
		MsUmum u on t.UmumID = u.UmumID where TarifID=@tip),'UmOrg') = 'UmOrg' then
		UmOrg else UmBrg end) end) / 10000 from MsPlat where PlatID='K'),0) end END
ELSE BEGIN SET @pr = isnull((select top 1 Progresif from vw_progresif
	where ObyekBadanNo = @np),0)
	if @tn > 0 begin
		if @pr > 0 begin select @non = @tn * @pk * @pr / 100 end else begin
		select @non = @tn * @pk * NumPKB / 100 from MsPlat where PlatID=@p end end
	if @to > 0 begin
		select @pk = @pk - (@pk * MinNumPKB / 100)from MsPlat where PlatID=@p
		if @pr > 0 begin select @ops = @to * @pk * @pr / 100 end else begin
		select @ops = @to * @pk * OpsNumPKB / 100 from MsPlat where PlatID=@p end
	end END SELECT @non = round(@non,0),@ops = round(@ops,0)
IF @to > 0 BEGIN declare @po int,@mo datetime,@vo dec(18,2)
	SET @mo = dateadd(year,@tn,@t1) SET @vo = round(@ops / @to,0)
	declare co cursor for select Seri from MsSeri where Seri between
	year(@mo) and year(@t) open co fetch next from co into @po
	while @@fetch_status = 0 begin declare @cbo int,@cto datetime
	SET @cto = dateadd(year,(@po - year(@mo)),@mo)
	SET @cbo = datediff(month,@cto,getdate())
	if @cbo > 12 begin SET @do = @do + (@vo * 12 * 2/100) end else begin
	if @cbo > 0 begin SET @do = @do + (@vo * @cbo * 2/100) end end fetch next
	from co into @po end close co deallocate co SET @do = round(@do,0) END
IF @tn > 0 BEGIN declare @pn int,@mn datetime,@vn dec(18,2)
	SET @mn = @t1 SET @vn = round(@non / @tn,0)
	declare cn cursor for select Seri from MsSeri where Seri between
	year(@mn) and year(@mn)+@tn-1 open cn fetch next from cn into @pn
	while @@fetch_status = 0 begin declare @cbn int,@ctn datetime
		SET @ctn = dateadd(year,(@pn - year(@mn)),@mn)
		SET @cbn = datediff(month,@ctn,getdate())
	if @cbn > 12 begin SET @dn = @dn + (@vn * 12 * 2/100) end else begin
	if @cbn > 0 begin SET @dn = @dn + (@vn * @cbn * 2/100) end end
		fetch next from cn into @pn end close cn deallocate cn
	SET @dn = round(@dn,0) END return @non + @ops END;

CREATE FUNCTION [dbo].[JSDYL]
(@awal datetime,@akhir datetime,@kdper varchar(30),@cek char(1),@pid char(1),@idb varchar(2)) RETURNS dec(18,2)
AS
BEGIN declare @ssdyl dec(18,2) if @cek = 'P' begin select @ssdyl =
(SELECT isnull(sum(s.JmlBayar),0) AS TRM FROM SetoranHist s LEFT JOIN vw_penetapanomzet o ON o.NoKohir
	+ o.KohirID = s.NoKohir + s.SubKohir WHERE (s.TglBayar between @awal and @akhir) AND (isnull(s.JmlBayar,0)
	> 0) AND ObyekBadanID is not null AND KodeRekening = @kdper) end
if @cek = 'D' begin select @ssdyl =
(SELECT isnull(sum(JmlBayarDenda),0) AS TRM FROM SetoranHist s LEFT JOIN vw_penetapanomzet o ON o.NoKohir
	+ o.KohirID = s.NoKohir + s.SubKohir WHERE (s.TglBayar between @awal and @akhir) AND (isnull(JmlBayarDenda,0)
	> 0) AND ObyekBadanID is not null AND UsahaBadan in (select distinct JenisPendapatanID from MsJenisPendapatan
	j where j.JenisPendapatanID = o.UsahaBadan and j.RekeningDenda in (select distinct JenisPendapatanID
	from MsJenisPendapatan p where j.RekeningDenda = p.JenisPendapatanID and p.KodeRekening = @kdper))) end
RETURN isnull(@ssdyl,0) END;

CREATE FUNCTION [dbo].[ND]
(@jt dec(18,2),@aw date,@ki varchar(8),@rek char(8),@tdy date)
returns dec(18,2) AS BEGIN DECLARE @nd dec(18,2) SET @nd = 0
if @aw is null begin if (select top 1 FlowID from vw_penetapanomzet
	where KohirID = @ki) <> '11' begin
	IF (case when (select top 1 Pajak from vw_penetapanomzet where KohirID
		= @ki and left(KodeRekening,8)=@rek) >= (select top 1 NilaiTarif
		from MsTarifKompleks where NamaTarif = '12 Bulan' and TarifID =
	(select top 1 UsahaID from PendataanByOmzetDtl where NoKohir = (select
		top 1 NoKohir from vw_penetapanomzet where left(KodeRekening,8) =
		@rek and KohirID = @ki))) then 'Y' else 'N' end) = 'Y' BEGIN
	SELECT @nd = (select top 1 Pajak from vw_penetapanomzet where KohirID
		= @ki and left(KodeRekening,8)=@rek) - (select ParamNumValue from
		GeneralParameter where ParamID = 'num_sertjr')
	if @jt <= 90 begin SET @nd = @nd * 25/100 end else if @jt <= 180 begin
		SET @nd = @nd * 50/100 end else if @jt <= 270 begin SET @nd = @nd
		* 75/100 end IF @nd > 100000 BEGIN SET @nd = 100000 END END end end
else begin DECLARE @bbn varchar(8) SELECT @bbn = left(KDPER,8) FROM MATANGD
	WHERE left(NMPER,3)='BBN' SET @nd = isnull((SELECT (SELECT (case when
	(select dbo.OPS(@aw)) = 'Y' then (case when @rek = @bbn then OpsDNumBBN
		else OpsDNumPKB end) else (case when @rek = @bbn then DNumBBN else
		DNumPKB end) end) / 100 FROM MsPlat a WHERE a.PlatID = v.vwplat)
	* Pajak FROM vw_penetapanomzet v WHERE left(KodeRekening,8) = @rek
	AND KohirID = @ki),0) if @jt <= 30 begin SET @jt = 1 end else begin
	SET @jt = datediff(month,@aw,@tdy) IF @jt > 12 BEGIN SET @jt = 12 END
	end SET @nd = @nd * @jt end return round(@nd,0) END;

CREATE FUNCTION [dbo].[NTID]
(@wp int,@jns char(3)) returns dec(18,2) AS
BEGIN DECLARE @ret dec(18,2) if @jns = 'tis' begin
SET @ret = (select isnull((select top 1 (select top 1 (select top 1 TarifID from
	MsTarifKompleks k where k.JenisTarif = j.JenisTarif and NamaTarif='12 Bulan')
from MsJenisTarif j where j.NamaTarif = v.NamaJenisPendapatan) from vw_obyekbadan
	v where WPID = @wp and left(KodeRekening,11)='4.9.9.02.01'),0)) end
else if @jns = 'nts' begin
SET @ret = (select isnull((select top 1 (select top 1 (select top 1 NilaiTarif from
	MsTarifKompleks k where k.JenisTarif = j.JenisTarif and NamaTarif='12 Bulan')
from MsJenisTarif j where j.NamaTarif = v.NamaJenisPendapatan) from vw_obyekbadan
	v where WPID = @wp and left(KodeRekening,11)='4.9.9.02.01'),0)) end
else if @jns = 'tip' begin
SET @ret = (select isnull((select top 1 TarifID from ((MsWPData w left join
MsJenisTarif j on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID
	= t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and j.JenisTarif
	= t.JenisTarif) where WPID = @wp),0)) end
else if @jns = 'ntp' begin
SET @ret = (select isnull((select top 1 NilaiTarif from ((MsWPData w left join
MsJenisTarif j on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID
	= t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and j.JenisTarif
	= t.JenisTarif) where WPID = @wp),0)) end return @ret END;

CREATE FUNCTION [dbo].[OPS]
(@aw date) returns varchar(1) AS BEGIN declare @op varchar(4)
SELECT @op = ltrim(rtrim(ParamStrValue)) FROM GeneralParameter
	WHERE ParamID='tahun_opsen' return (case when len(@op)=4
	then (case when year(@aw) >= convert(int,@op) then 'Y'
	else '' end) else '' end) END;

CREATE FUNCTION [dbo].[PG]
(@sc char(2),@sd varchar(50),@npd varchar(10)) returns table AS return
(SELECT @sc AS STATUSCODE,@sd AS STATUSDESC,'' AS KDBAYAR,'' AS NOPOL,
	'' AS NIK,'' AS NORANGKA,'' AS NOMESIN,'' AS MERKKEND,'' AS NAMAWP,
	'' AS ALAMATWP,'' AS KDWILAYAH,'' AS JNSKEND,'' AS THNRAKIT,'' AS
	WARNAKEND,'' AS TIPEKEND,@npd AS NTPD,'' AS TGLNTPD,'' AS TGLAWAL,
	'' AS TGLAKHIR,0 AS PKBPOK,0 AS PKBTGK,0 AS PKBDEN,0 AS BBNPOK,
0 AS BBNDEN,0 AS SWDKLLJPOK,0 AS SWDKLLJDEN,0 AS PNBPPOK,0 AS PNBPDEN,
	0 AS TOTAL,''AS PELIMPAHAN,0 AS PKBPOKPROV,0 AS PKBTGKPROV,
	0 AS PKBDENPROV,0 AS BBNPOKPROV,0 AS BBNDENPROV,0 AS PKBPOKKAB,
	0 AS PKBTGKKAB,0 AS PKBDENKAB,0 AS BBNPOKKAB,0 AS BBNDENKAB);

CREATE FUNCTION [dbo].[RED]
(@txt varchar(200)) returns varchar(256) AS begin
return '<font color=#cd0000>'+@txt+'</font>' end;

CREATE FUNCTION [dbo].[REP]
(@jns char(3)) returns char(3) AS begin return (replace((replace((replace((replace((replace((
left(@jns,1)),'A','1')),'B','2')),'C','3')),'D','4')),'E','5')) + right(@jns,2) end;

CREATE FUNCTION [dbo].[REQKB]
(@kb varchar(50),@by varchar(50)) returns varchar(50) AS begin return
(SELECT (CASE WHEN @by IN ('359','815') THEN isnull((select top 1 NTPD from NomorKohir where
(select top 1 NTPD from NomorKohir where KodeBank <> @by and KohirKet=left(@kb,16)) is null and
(select top 1 KohirID from NomorKohir where NTPD is null and KohirKet=left(@kb,16)) is null and
KodeBank=@by and NTPD is not null and KohirKet=left(@kb,16)),'') ELSE (case when @kb='' then '00'
else isnull((select top 1 ReqKB+ReqID from RequestKB where ReqBy=@by and convert(date,DateUpd) =
convert(date,getdate()) and ReqKB=left(@kb,16) and ReqID=substring(@kb,17,99)),'') end) END)) end;

CREATE FUNCTION [dbo].[REQPAY]
(@k varchar(99),@r dec(18,0),@j dec(18,0),
@p dec(18,0)) returns table AS return (SELECT
(case when @k='' then @j else @j+(case when @r = sum(Pajak)+sum(JDenda)
	+sum(JKenaikan) and NTPD is null then @r else 0 end) end) AS J,
(case when @k='' then @p else @p+(case when NTPD is null then 0 else
	@r end) end) AS P FROM vw_penetapanomzet v LEFT JOIN NomorKohir k
ON v.KohirID = k.KohirID WHERE KohirKet=left(@k,16) AND KodeRekening
NOT LIKE '4.9.9.01%' AND convert(date,TglBayar)=convert(date,getdate())
GROUP BY NTPD);

CREATE FUNCTION [dbo].[RP]
(@angka decimal(18,2)) RETURNS varchar(1024) AS
BEGIN
DECLARE @angka1 money,@angka2 money,@terbilang1 char(1024),@terbilang2 char(1024),@terbilang varchar(1024),
	@strAngka varchar(1024),@i int,@j int,@ch int,@lenAngka int,@satbesar varchar(10),@satkecil varchar(10),
	@strtmp varchar(255), @is3digitnol bit, @prevdig int, @bunyiSat varchar(255)
	select @angka1 = cast(round(@angka,0,1) as money)
	select @angka2 = cast(right(rtrim(cast(@angka as varchar(100))),2) as money)
	SET @strAngka = convert(varchar(25),@angka1,0) set @strAngka = left(@strAngka,len(@strAngka)-3)
	SET @lenAngka = len(@strAngka) set @terbilang1 = '' set @i = 0
while @i < @lenAngka begin
	set @strtmp = ''
	select @satbesar = case @i
			when 3	then ' Ribu'
			when 6	then ' Juta'
			when 9	then ' Milyar'
			when 12 then ' Trilyun'
			when 15 then ' Bilyun' else '' end
	set @is3digitnol = 1
	set @j = 0
	while (@j < 3 and (@lenAngka-@i-@j) > 0) begin
		set @ch = convert(int,substring(@strAngka,@lenAngka-@i-@j,1))
		select @satkecil = case @j
				when 0 then ''
				when 1 then ' Puluh'
				when 2 then ' Ratus'
				when 3 then ' Ribu' end
		if @ch <> 0 begin
				set @is3digitnol = 0
				set @prevdig = convert(int,substring(@strAngka,@lenAngka-@i-@j+1,1))
				if @ch=1 begin
						if @j= 0 begin
								if @lenAngka-@i-@j-2 >= 0 or @lenAngka = 1 or @i > 3
									set @strtmp = ' Satu' + @strtmp else
									set @strtmp = ' Se' + ltrim(lower(@satkecil) + @strtmp) end
								if @j = 1 begin
										if @prevdig = 0
											set @strtmp = ' Sepuluh' else 
											begin
												if @prevdig = 1
													set @strtmp = ' Sebelas'
												else
													begin
														select @bunyiSat = case @prevdig
															when 0 then ''
															when 1 then ' Satu'
															when 2 then ' Dua'
															when 3 then ' Tiga'
															when 4 then ' Empat'
															when 5 then ' Lima'
															when 6 then ' Enam'
															when 7 then ' Tujuh'
															when 8 then ' Delapan'
															when 9 then ' Sembilan' end
														set @strtmp = @bunyiSat + ' Belas' end
												end
									end
								if @j = 2 set @strtmp = ' Se' + ltrim(lower(@satkecil)) + @strtmp end
						else
							begin
								select @bunyiSat = case @ch
										when 0 then ''
										when 1 then ' Satu'
										when 2 then ' Dua'
										when 3 then ' Tiga'
										when 4 then ' Empat'
										when 5 then ' Lima'
										when 6 then ' Enam'
										when 7 then ' Tujuh'
										when 8 then ' Delapan'
										when 9 then ' Sembilan' end
								set @strtmp = @bunyiSat + @satkecil + @strtmp end
					end
				set @j = @j+1
			end
		if @is3digitnol = 0
		set @terbilang1 = @strtmp + @satbesar + @terbilang1
		set @i = @i+3 end
set @strAngka = convert(varchar(25),@angka2,0) set @strAngka = left(@strAngka,len(@strAngka)-3)
set @lenAngka = len(@strAngka) set @terbilang2 = '' set @i = 0
while @i<@lenAngka begin
	set @strtmp = ''
	select @satbesar = case @i
			when 3	then ' Ribu'
			when 6	then ' Juta'
			when 9	then ' Milyar'
			when 12 then ' Trilyun'
			when 15 then ' Bilyun' else '' end
	set @is3digitnol = 1 set @j = 0
	while (@j < 3 and (@lenAngka-@i-@j) > 0) begin
		set @ch = convert(int,substring(@strAngka,@lenAngka-@i-@j,1))
		select @satkecil = case @j
				when 0 then ''
				when 1 then ' Puluh'
				when 2 then ' Ratus'
				when 3 then ' Ribu' end
		if @ch <> 0 begin
				set @is3digitnol = 0
				set @prevdig = convert(int,substring(@strAngka,@lenAngka-@i-@j+1,1))
				if @ch = 1 begin
						if @j = 0 begin
								if @lenAngka-@i-@j-2 >= 0 or @lenAngka = 1 or @i > 3
									set @strtmp = ' Satu'+@strtmp else
									set @strtmp = ' Se' + ltrim(lower(@satkecil) + @strtmp) end
								if @j = 1 begin
										if @prevdig=0
											set @strtmp = ' Sepuluh'
										else 
											begin	
												if @prevdig=1
													set @strtmp = ' Sebelas'
												else
													begin
														select @bunyiSat = case @prevdig
															when 0 then ''
															when 1 then ' Satu'
															when 2 then ' Dua'
															when 3 then ' Tiga'
															when 4 then ' Empat'
															when 5 then ' Lima'
															when 6 then ' Enam'
															when 7 then ' Tujuh'
															when 8 then ' Delapan'
															when 9 then ' Sembilan' end
														set @strtmp = @bunyiSat + ' Belas' end
												end
									end
								if @j = 2 set @strtmp = ' Se' + ltrim(lower(@satkecil)) + @strtmp
							end
						else
							begin
								select @bunyiSat = case @ch
										when 0 then ''
										when 1 then ' Satu'
										when 2 then ' Dua'
										when 3 then ' Tiga'
										when 4 then ' Empat'
										when 5 then ' Lima'
										when 6 then ' Enam'
										when 7 then ' Tujuh'
										when 8 then ' Delapan'
										when 9 then ' Sembilan'
									end
								set @strtmp = @bunyiSat + @satkecil + @strtmp
							end
					end
				set @j = @j + 1
			end
		if @is3digitnol = 0
		set @terbilang2 = @strtmp + @satbesar + @terbilang2
		set @i = @i + 3 end
if @terbilang2 <> '' begin set @terbilang2 = ltrim(rtrim(@terbilang2)) + ' Sen' end
SET @terbilang = (case when ltrim(rtrim(@terbilang1))='' then 'Nihil' else ltrim(rtrim(@terbilang1)) end)+' Rupiah'
RETURN (select ltrim(rtrim(@terbilang)) + ' ' + ltrim(rtrim(@terbilang2))) END;

CREATE FUNCTION [dbo].[SIGNAL]
(@kb varchar(20),@j int) returns varchar(20) AS begin
declare @R varchar(20) if @j = 0 begin SELECT @R = isnull(
(select top 1 left(OpsID,2) +'.'+ right(OpsID,2) from PenetapanByOmzet
	where right(OpsID,2) <> '00' and KohirID in (select KohirID from
	NomorKohir where KohirKet=@kb)),'0') end
else begin SELECT @R = isnull((select
(case when @j=1 then convert(int,isnull(sum(vwopsprov),0)) else
(case when @j=2 then convert(int,isnull(sum(vwdendaopsprov),0)) else
(case when @j=3 then convert(int,isnull(sum(vwopskota),0)) else
(case when @j=4 then convert(int,isnull(sum(vwdendaopskota),0)) else
	0 end) end) end) end) from vw_penetapanomzet where left(Jenis,3)
	in ('PKB','BBN') and KohirID in (select KohirID from NomorKohir
	where KohirKet=@kb)),0) end return @R end;

CREATE PROCEDURE [dbo].[SP_AB_DEL_DATA]
(@s1 varchar(8),@s2 varchar(8),@b1 int,@b2 int,@user varchar(20))
AS begin tran INSERT INTO HistPendataanByOmzetDtl (SPT,NoUrut,
	NoKohir,Lokasi,TransID,Ket1,UsahaID,TarifPajak,[Status],
	UserUpd,DateUpd,HistID,UserUpdHist,DateUpdHist)
	SELECT *,'003',@user,getdate() FROM ABPendataanByOmzetDtl
	WHERE SPT IN (@s1,@s2) DELETE FROM ABPendataanByOmzetDtl
	WHERE SPT IN (@s1,@s2)
INSERT INTO HistPendataanByOmzet (SPT,ObyekBadanID,TglPendataan,
	MasaAwal,MasaAkhir,UrutTgl,JmlOmzetAwal,TarifPajak,[Owner],
FlowID,[Status],UserUpd,DateUpd,HistID,UserUpdHist,DateUpdHist)
	SELECT *,'003',@user,getdate() FROM ABPendataanByOmzet
	WHERE SPT IN (@s1,@s2) DELETE FROM ABPendataanByOmzet
	WHERE SPT IN (@s1,@s2)
commit tran;

CREATE PROCEDURE [dbo].[SP_AB_DEL_KOHIR]
(@kohir varchar(8),@ob int,@awal datetime,@akhir datetime,@urut int,
@user varchar(20)) AS begin transaction DECLARE @id1 varchar(8)
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#delsp') DROP TABLE #delsp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#delnk') DROP TABLE #delnk
SET @id1 = (select top 1 KohirID from ABPenetapanByOmzet where NoKohir = @kohir)
SELECT DISTINCT NoKohir INTO #delnk FROM ABPenetapanByOmzet WHERE KohirID = @id1
SELECT DISTINCT SPT INTO #delsp FROM ABPendataanByOmzet WHERE SPT IN (select distinct
	SPT from ABPendataanByOmzetDtl where NoKohir in (select NoKohir from #delnk))
INSERT INTO HistPendataanByOmzet (SPT,ObyekBadanID,TglPendataan,MasaAwal,MasaAkhir,
	UrutTgl,JmlOmzetAwal,TarifPajak,[Owner],FlowID,[Status],UserUpd,DateUpd,HistID,
	UserUpdHist,DateUpdHist) SELECT *,'004',@user,getdate() FROM ABPendataanByOmzet
	WHERE SPT IN (select SPT from #delsp)
INSERT INTO HistPendataanByOmzetDtl (SPT,NoUrut,NoKohir,Lokasi,TransID,Ket1,UsahaID,
	TarifPajak,[Status],UserUpd,DateUpd,HistID,UserUpdHist,DateUpdHist) SELECT *,'004',
	@user,getdate() FROM ABPendataanByOmzetDtl WHERE SPT IN (select SPT from #delsp)
INSERT INTO HistPenetapanByOmzet (NoKohir,KohirID,ObyekBadanID,TglPenetapan,TglJatuhTempo,
	MasaAwal,MasaAkhir,UrutTgl,JmlOmzetAwal,TarifPajak,Denda,Kenaikan,IsPaid,TglBayar,
	JmlBayar,TglKurangBayar,JmlKurangBayar,JmlPeringatan,FlowID,[Status],UserUpd,DateUpd,
	OpsID,OpsProv,OpsKota,DendaOpsProv,DendaOpsKota,HistID,UserUpdHist,DateUpdHist)
	SELECT *,'004',@user,getdate() FROM ABPenetapanByOmzet WHERE KohirID = @id1
INSERT INTO HistNomorKohir (KohirID,MasaAwal,MasaAkhir,TglPenetapan,Penagih,WPID,
	TglKurangBayar,KohirKet,[Owner],SKRUPT,ValidJR,ValidPol,UserUpd,DateUpd,NTPD,
	TglNTPD,KodeBank,HistID,UserUpdHist,DateUpdHist) SELECT *,'004',@user,getdate()
	FROM ABNomorKohir WHERE KohirID = @id1
DELETE FROM ABPendataanByOmzetDtl WHERE SPT IN (select SPT from #delsp)
DELETE FROM ABPendataanByOmzet WHERE SPT IN (select SPT from #delsp)
DELETE FROM ABPenetapanByOmzet WHERE KohirID = @id1
DELETE FROM ABNomorKohir WHERE KohirID = @id1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#delsp') DROP TABLE #delsp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#delnk') DROP TABLE #delnk
commit transaction;

CREATE PROCEDURE [dbo].[SP_AB_KDB]
@np varchar(20),@kdb varchar(20) OUTPUT AS begin tran DECLARE @no int
SELECT @no = LastNum+1 FROM TransactionControl WHERE JenisPendapatanID
	= 'AB_KDBYR' SET @kdb = (select propsn from vw_header) +
	(select left(KotaBadan,2) + left(KecamatanBadan,2) from MsABData
	where NomorAB=@np) + right(convert(varchar,year(getdate())),2) +
	right('00000000'+convert(varchar,@no),8) UPDATE TransactionControl
SET LastNum=@no,LastDate=getdate() WHERE JenisPendapatanID='AB_KDBYR'
commit tran;

CREATE PROCEDURE [dbo].[SP_AB_KOHIR]
@blth char(4),@NoKohir varchar(8) OUTPUT AS begin tran
DECLARE @LastNum int if @blth <> '9999' begin
SELECT @LastNum = LastNum + 1 FROM TransactionControl
	WHERE JenisPendapatanID = 'AB_KOHIRID'
SET @NoKohir = (select right(tahun_db,2) from vw_header)
	+ right('00000'+convert(varchar,@LastNum),6)
UPDATE TransactionControl SET LastNum = @LastNum,LastDate
	= getdate() WHERE JenisPendapatanID = 'AB_KOHIRID' end
else if @blth = '9999' begin
SELECT @LastNum = LastNum + 1 FROM TransactionControl
	WHERE JenisPendapatanID = 'AB_NOKOHIR'
SET @NoKohir = (select right(tahun_db,2) from vw_header)
	+ right('00000'+convert(varchar,@LastNum),6)
UPDATE TransactionControl SET LastNum = @LastNum,LastDate
	= getdate() WHERE JenisPendapatanID = 'AB_NOKOHIR' end
commit tran;

CREATE PROCEDURE [dbo].[SP_AB_PG_KDBYR]
@bend varchar(3),@nopol varchar(20),@tgl datetime,@lok
varchar(4),@kdbyr varchar(20) output AS begin tran
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#byr')DROP TABLE #byr
SELECT DISTINCT k.KohirID,s.TglBayar,isnull(KohirKet,'') AS KohirKet INTO #byr
	FROM ((ABPenetapanByOmzet v LEFT JOIN ABNomorKohir k ON v.KohirID = k.KohirID)
	LEFT JOIN ABSetoranHist s ON v.NoKohir = s.NoKohir and v.KohirID = s.SubKohir)
WHERE TglNTPD is null AND WPID IN (select WPID from MsABData where NomorAB=@nopol)
	AND NTPD is null AND right(Keterangan,8)='00000000' AND BendaharaID IN
	(select BendaharaID from vw_bend where UPTID in (select UPTID from vw_bend
	where BendaharaID=@bend))
SET @kdbyr = isnull((select top 1 KohirKet from #byr
	where KohirKet <> '' and TglBayar = @tgl),'')
if @kdbyr <> '' begin UPDATE ABNomorKohir SET KohirKet = @kdbyr WHERE KohirID
	IN (select KohirID from #byr where KohirKet='' and TglBayar = @tgl) end
else begin DECLARE @getkb int,@kdb varchar(20) SET @kdb = ''
	exec @getkb = SP_AB_KDB @nopol,@kdb = @kdb OUTPUT SET @kdbyr = @kdb
	UPDATE ABNomorKohir SET KohirKet = @kdbyr WHERE KohirID IN (select
		KohirID from #byr where KohirKet = '' and TglBayar = @tgl) end
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#byr')DROP TABLE #byr
commit tran;

CREATE PROCEDURE [dbo].[SP_AB_SKPD_REKAP]
(@idkep varchar(3),@badan1 varchar(100),@pemda1 varchar(100),@alamat1 varchar(100),
@telepon1 varchar(100),@kota1 varchar(100),@daerah1 varchar(100),@id varchar(20),
@jns char(1),@blk char(1),@idkas varchar(3),@penyetor1 varchar(100),@total varchar(1024),
@bayar dec(18,2),@tglbyr datetime,@nosts1 varchar(100),@pokok dec(18,2),@denda dec(18,2))
AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab1')DROP TABLE #tab1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab2')DROP TABLE #tab2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab3')DROP TABLE #tab3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tabm')DROP TABLE #tabm
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k1')  DROP TABLE #k1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#kt')  DROP TABLE #kt
if @jns = '4' begin exec SP_STRD @id,@tglbyr,@pokok,@denda end
else if @jns in ('1','3') begin
DECLARE @jkep varchar(100),@nmkep varchar(50),@npkep varchar(50),@awal varchar(256),
	@tetap varchar(50),@tp dec(18,2),@td dec(18,2),@tk dec(18,2),@tb dec(18,2),@per
	varchar(100),@tj varchar(100),@jkas varchar(100),@nmkas varchar(50),@jt dec(18,2),
	@npkas varchar(50),@np dec(18,2),@nd dec(18,2),@jnspjk varchar(200)
SET @nd = (select isnull(sum(JmlBayarDenda),0) from ABSetoranHist where SubKohir
	= @id and NoSSPD = @nosts1) SET @np = (select isnull(sum(JmlBayar),0) from
	ABSetoranHist where SubKohir = @id and NoSSPD = @nosts1)
if @jns = '1' begin
	SET @tk = 0 SET @tp = isnull((select sum(Pajak) from vw_abpenetapan
		where KohirID = @id and left(Jenis,3) in ('PKB','BBN')),0)
	SET @td = isnull((select sum(Denda) from vw_abpenetapan where
		KohirID = @id and left(Jenis,3) in ('PKB','BBN')),0) end else begin
	SET @tk = isnull((select sum(TKenaikan) from vw_abnomorkohir where KohirID=@id),0)
	SET @tp = isnull((select sum(TPajak) from vw_abnomorkohir where KohirID = @id),0)
	SET @td = isnull((select sum(TDenda) from vw_abnomorkohir where KohirID = @id),0)
	SET @tetap = (select dbo.TGL(@tglbyr,'A')) end
SET @tb  = (select sum(TBayar) from vw_abnomorkohir where KohirID = @id)
SET @awal= (select upper(dbo.TGL(MasaAwal,'E')) from ABNomorKohir where KohirID=@id)
SET @per = (select dbo.TGL(MasaAwal,'E') from ABNomorKohir where KohirID = @id)
select min(TglJatuhTempo) as tj into #tab2 from vw_abpenetapan where KohirID=@id
SET @tj = (select top 1 dbo.TGL(min(tj),'A') from #tab2) SET @jt = @tp + @td + @tk
if @jns = '3' begin
	SELECT @jkas=Jabatan,@nmkas=Nama,@npkas=NIP FROM vw_bend WHERE BendaharaID=@idkas
	SELECT @jkep=Jabatan,@nmkep=Nama,@npkep=NIP FROM MsUPT u LEFT JOIN MsPegawai p
		ON KepalaUPT = p.PegawaiID WHERE u.UPTID IN (select UPTID from vw_bend where
		BendaharaID = @idkas) end else begin
	SELECT @jkep = isnull(Jabatan,''),@nmkep = isnull(Nama,'') FROM MsPegawai
		WHERE PegawaiID IN (select KepalaUPT from MsUPT where UPTID in (select
		top 1 OwnerSKR from vw_abpenetapan where KohirID = @id))
	SELECT @jkas=isnull(Jabatan,''),@nmkas=isnull(Nama,''),@npkas=isnull(NIP,'')
		FROM MsPegawai WHERE PegawaiID IN (select KepalaUPT from MsUPT where
		UPTID in (select top 1 OwnerSKR from vw_abpenetapan where KohirID=@id))
	SET @npkep = isnull((select IbuKotaKab from MsKotaProp where KotaPropID
		in (select SS1 from MsUPT where UPTID in (select top 1 OwnerSKR from
		vw_abpenetapan where KohirID=@id))),'') end
SELECT '0' AS URUT,Registrasi + ' (' + NomorAB + ')' AS NPWPD,NamaBadan AS NM_USAHA,
	vw_al_usaha AS AL_USAHA,FlagJenisPendapatan + KodeRekening AS DET_NOREK,Kecamatan
	AS NM_KEC,KohirID,NamaJenisPendapatan AS DET_JNSPAJAK,TarifPajak AS DET_PAJAK,
	Kelurahan AS NM_KEL,(select top 1 k.JenisKendaraan from MsJenisKendaraan k where
	k.Jenis = b.Jenis) AS JNS_KEND,(select top 1 Merk from MsMerk m where m.MerkID =
	b.MerkID) AS MERK,'Tahun : ' + convert(varchar,Thnbuat) +' / '+ convert(varchar,
	Cylinder) + ' CC' AS THN_BUAT,PlatID AS WARNA_TNKB,Warna AS WARNA_KEND INTO #tab1
	FROM ABPenetapanByOmzet o LEFT JOIN vw_alatberat b ON o.ObyekBadanID = b.ABDetID
	WHERE KohirID=@id AND left(NamaJenisPendapatan,3) IN ('PKB','BBN')
SELECT DISTINCT dbo.DSM(d.NoUrut) AS URUT,NPWPD,NM_USAHA,AL_USAHA,DET_NOREK,
(select top 1 (case when ltrim(rtrim((select top 1 NamaTarif from MsJenisTarif j
	where j.JenisTarif = k.JenisTarif))) = ltrim(rtrim(NamaTarif)) then NamaTarif
	else NamaTarif end) from MsTarifKompleks k where k.TarifID = d.UsahaID)
	AS DET_JNSPAJAK,h.KohirID,0 AS DET_PAJAK,NM_KEC,NM_KEL,JNS_KEND,MERK,THN_BUAT,
	WARNA_TNKB,WARNA_KEND INTO #k1 FROM (((((ABPendataanByOmzetDtl d LEFT JOIN
	ABPendataanByOmzet o ON d.SPT = o.SPT) LEFT JOIN MsAB b ON o.ObyekBadanID
	= b.ABDetID) LEFT JOIN ABPenetapanByOmzet h ON d.NoKohir = h.NoKohir)
	LEFT JOIN #tab1 t ON h.KohirID = t.KohirID) LEFT JOIN MsJenisPendapatan j
	ON b.JenisPendapatanID = j.JenisPendapatanID) WHERE h.KohirID=@id AND
	d.NoUrut < 50 AND DET_NOREK = FlagJenisPendapatan + KodeRekening AND
	left(NamaJenisPendapatan,3) IN ('PKB','BBN')
SELECT DISTINCT dbo.DSM(d.NoUrut) + '...' AS URUT,NPWPD,NM_USAHA,AL_USAHA,DET_NOREK,
	' : '+Ket1 AS DET_JNSPAJAK,h.KohirID,0 AS DET_PAJAK,NM_KEC,NM_KEL,JNS_KEND,MERK,
	THN_BUAT,WARNA_TNKB,WARNA_KEND INTO #kt FROM ((((((ABPendataanByOmzetDtl d LEFT
	JOIN ABPendataanByOmzet o ON d.SPT = o.SPT) LEFT JOIN MsAB b ON o.ObyekBadanID
	= b.ABDetID) LEFT JOIN PenetapanByOmzet h ON d.NoKohir = h.NoKohir)
	LEFT JOIN #tab1 t ON h.KohirID = t.KohirID) LEFT JOIN MsJenisPendapatan j ON
	b.JenisPendapatanID = j.JenisPendapatanID) LEFT JOIN MsTarifKompleks k ON
	d.UsahaID = k.TarifID) WHERE h.KohirID = @id AND d.NoUrut < 50 AND DET_NOREK =
FlagJenisPendapatan + KodeRekening AND left(NamaJenisPendapatan,3) IN ('PKB','BBN') 
SELECT * INTO #tab3 FROM #tab1 union SELECT URUT,NPWPD,NM_USAHA,AL_USAHA,DET_NOREK,
	NM_KEC,KohirID,DET_JNSPAJAK,DET_PAJAK,NM_KEL,JNS_KEND,MERK,THN_BUAT,WARNA_TNKB,
	WARNA_KEND FROM #k1 ORDER BY DET_NOREK,DET_PAJAK DESC,URUT
IF @nosts1 = '' BEGIN
SELECT NPWPD,NM_USAHA,AL_USAHA,isnull((select top 1 REKSIPD from MATANGD where KDPER
	= replace(DET_NOREK,'P','')),'') AS DET_NOREK,(case when DET_PAJAK = 0 then
	(select top 1 DET_JNSPAJAK from #tab3 where DET_PAJAK = 0) else isnull((select
	top 1 NMPER from MATANGD where KDPER = replace(DET_NOREK,'P','')),'') end) AS
	DET_JNSPAJAK,KohirID AS KOHIRID,DET_PAJAK,NM_KEC,NM_KEL,JNS_KEND,MERK,THN_BUAT,
	WARNA_TNKB,WARNA_KEND,dbo.TGL(@tglbyr,'A') AS TGL_KETETAPAN,@awal AS TGL_AWAL,
	@td AS DET_DENDA,@tk AS DET_NAIK,@per AS TGL_PER,@tj AS TGL_TEMPO,dbo.RP(@jt)
	AS DET_RP,@jt AS DET_TOTAL,@jkep AS JAB_KEP,@nmkep AS NM_KEP,@npkep AS NIP_KEP,
	@jkas AS JAB_KAS,@nmkas AS NM_KAS,@npkas AS NIP_KAS FROM #tab3 b END
ELSE BEGIN
	if @jns = '3' begin SET @awal = (select top 1 Keterangan from
		ABSetoranHist where SubKohir=@id and TglBayar=@tglbyr) end
SET @jnspjk = (select top 1 NamaJenisPendapatan + ' - ' + Jenis from ((vw_abpenetapan
	v left join ABSetoranHist s on v.NoKohir = s.NoKohir) left join MsJenisPendapatan
	j on v.ParentID = j.JenisPendapatanID) where s.NoSSPD = @nosts1)
SELECT NPWPD,NM_USAHA,AL_USAHA,isnull((select top 1 REKSIPD from MATANGD where KDPER
	= replace(DET_NOREK,'P','')),'') AS DET_NOREK,isnull((select top 1 NMPER from
	MATANGD where KDPER = replace(DET_NOREK,'P','')),'') AS DET_JNSPAJAK,KohirID AS
	KOHIRID,DET_PAJAK,NM_KEC,NM_KEL,JNS_KEND,MERK,THN_BUAT,WARNA_TNKB,WARNA_KEND,
	dbo.TGL(@tglbyr,'A') AS TGL_KETETAPAN,@awal AS TGL_AWAL,@td AS DET_DENDA,@tk AS
DET_NAIK,@per AS TGL_PER,@tj AS TGL_TEMPO,(case when @jns='3' then dbo.RP(@np + @nd)
else dbo.RP(@jt) end) AS DET_RP,(case when @jns='3' then @np + @nd else @jt end) AS
	DET_TOTAL,@jkep AS JAB_KEP,@nmkep AS NM_KEP,@npkep AS NIP_KEP,@jkas AS JAB_KAS,
	@nmkas AS NM_KAS,@npkas AS NIP_KAS FROM #tab3 b WHERE DET_PAJAK > 0 END end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab1')DROP TABLE #tab1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab2')DROP TABLE #tab2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab3')DROP TABLE #tab3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tabm')DROP TABLE #tabm
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k1')  DROP TABLE #k1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#kt')  DROP TABLE #kt
commit tran;

CREATE PROCEDURE [dbo].[SP_AB_SPT]
@tgl datetime,@mode char(1),@NomorSPT varchar(8) OUTPUT
AS begin tran if @mode = '1' begin DECLARE @LastNum int
SELECT @LastNum = LastNum + 1 FROM TransactionControl
	WHERE JenisPendapatanID = 'AB_SPT'
SET @NomorSPT = (select right(tahun_db,2) from vw_header)
	+ right('00000'+convert(varchar,@LastNum),6)
UPDATE TransactionControl SET LastNum = @LastNum,LastDate
	= getdate() WHERE JenisPendapatanID = 'AB_SPT' end
commit tran;

CREATE PROCEDURE dbo.sp_alterdiagram
	(
		@diagramname 	sysname,
		@owner_id	int	= null,
		@version 	int,
		@definition 	varbinary(max)
	)
	WITH EXECUTE AS 'dbo'
	AS
	BEGIN
		set nocount on
	
		declare @theId 			int
		declare @retval 		int
		declare @IsDbo 			int
		
		declare @UIDFound 		int
		declare @DiagId			int
		declare @ShouldChangeUID	int
	
		if(@diagramname is null)
		begin
			RAISERROR ('Invalid ARG', 16, 1)
			return -1
		end
	
		execute as caller;
		select @theId = DATABASE_PRINCIPAL_ID();	 
		select @IsDbo = IS_MEMBER(N'db_owner'); 
		if(@owner_id is null)
			select @owner_id = @theId;
		revert;
	
		select @ShouldChangeUID = 0
		select @DiagId = diagram_id, @UIDFound = principal_id from dbo.sysdiagrams where principal_id = @owner_id and name = @diagramname 
		
		if(@DiagId IS NULL or (@IsDbo = 0 and @theId <> @UIDFound))
		begin
			RAISERROR ('Diagram does not exist or you do not have permission.', 16, 1);
			return -3
		end
	
		if(@IsDbo <> 0)
		begin
			if(@UIDFound is null or USER_NAME(@UIDFound) is null) -- invalid principal_id
			begin
				select @ShouldChangeUID = 1 ;
			end
		end

		-- update dds data			
		update dbo.sysdiagrams set definition = @definition where diagram_id = @DiagId ;

		-- change owner
		if(@ShouldChangeUID = 1)
			update dbo.sysdiagrams set principal_id = @theId where diagram_id = @DiagId ;

		-- update dds version
		if(@version is not null)
			update dbo.sysdiagrams set version = @version where diagram_id = @DiagId ;

		return 0
	END;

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

CREATE PROCEDURE [dbo].[SP_BEBAS_DENDA]
(@upt varchar(5),@t1 datetime,@t2 datetime,@p1 char(1),@p2 char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bd') DROP TABLE #bd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ba') DROP TABLE #ba
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ru') DROP TABLE #ru
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e1') DROP TABLE #e1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e2') DROP TABLE #e2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e3') DROP TABLE #e3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fp') DROP TABLE #fp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#f1') DROP TABLE #f1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#f2') DROP TABLE #f2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fj') DROP TABLE #fj
DECLARE @p char(1),@b char(1) if @p1 in ('R','U') begin SET @p='P' SET @b='B' end else
begin SET @p = @p1 SET @b = @p2 end SELECT s.* INTO #pd FROM SetoranHist s LEFT JOIN
	NomorKohir n ON s.SubKohir = n.KohirID WHERE (TglBayar between @t1 and @t2) AND NOT
	(NTPD is null and right(Keterangan,8)='00000000') AND isnull(JmlBayarDenda,0) = 0
SELECT (case when datediff(day,MasaAwal,TglBayar) > 30 then dbo.ND(datediff(day,MasaAwal,
	TglBayar),convert(date,MasaAwal),KohirID,left(KodeRekening,8),convert(date,TglBayar))
	else 0 end) AS DND,right(isnull((select BBN1 from MsFlow f where f.FlowID = t.FlowID),
	(select BBN2 from MsFlow f where f.FlowID = t.FlowID)),1) AS BBN,left(KodeRekening,11)
	AS REK,t.Jenis,(select SingkatUPT from MsUPT u where u.UPTID = t.OwnerSKR) AS UPT,
KohirID,OwnerSKR,TglBayar AS Tgl,left(t.Jenis,1) AS Jns,t.NamaBadan AS WP,(case when OBN
= convert(varchar,t.WPID) then isnull((select top 1 'ex-' + dbo.VNP(ObyekBadanNo) from
	MsHistory h where h.WPID = t.WPID order by DateUpdHist desc),'') else dbo.VNP(OBN)
	end) AS OBN INTO #bd FROM vw_penetapanomzet t WHERE KodeRekening LIKE '4.1.1%' AND
	left(t.Jenis,1) IN (@p,@b) AND NoKohir IN (select NoKohir from #pd) DELETE FROM #bd
	WHERE DND <= 0 if @upt <> '' begin DELETE FROM #bd WHERE OwnerSKR <> @upt end
IF @p1 IN ('R','U') BEGIN
	SELECT DISTINCT OBN,UPT,Tgl INTO #fj FROM #bd
	SELECT DISTINCT OBN,UPT,Tgl INTO #fp FROM #bd WHERE Jns='P'
	SELECT DISTINCT OBN,UPT,Tgl INTO #f1 FROM #bd WHERE Jns='B' AND BBN=1
	SELECT DISTINCT OBN,UPT,Tgl INTO #f2 FROM #bd WHERE Jns='B' AND BBN=2
	SELECT 2 AS Urut,'' AS Notice,'' AS REK,'' AS Jenis,UPT,'' AS OBN,UPT AS WP,
		isnull((select sum(DND) from #bd a where a.Tgl=d.Tgl and a.UPT=d.UPT and Jns='P'),0) AS PK,
		isnull((select sum(DND) from #bd a where a.Tgl=d.Tgl and a.UPT=d.UPT and Jns='B' and BBN=1),0) AS B1,
		isnull((select sum(DND) from #bd a where a.Tgl=d.Tgl and a.UPT=d.UPT and Jns='B' and BBN=2),0) AS B2,
		isnull((select sum(DND) from #bd a where a.Tgl=d.Tgl and a.UPT=d.UPT),0) AS JML,
		isnull((select count(OBN) from #fp a where a.Tgl=d.Tgl and a.UPT=d.UPT),0) AS FPK,
		isnull((select count(OBN) from #f1 a where a.Tgl=d.Tgl and a.UPT=d.UPT),0) AS FB1,
		isnull((select count(OBN) from #f2 a where a.Tgl=d.Tgl and a.UPT=d.UPT),0) AS FB2,
		isnull((select count(OBN) from #fj a where a.Tgl=d.Tgl and a.UPT=d.UPT),0) AS FJML,
		'' AS LokBayar,Tgl,UPT AS uUPT,Tgl AS uTgl INTO #ru FROM #bd d GROUP BY Tgl,UPT
	union SELECT 1,'','','','Jumlah Denda','','',
		isnull((select sum(DND) from #bd where Jns='P'),0),
		isnull((select sum(DND) from #bd where Jns='B' and BBN=1),0),
		isnull((select sum(DND) from #bd where Jns='B' and BBN=2),0),
		isnull((select sum(DND) from #bd),0),  isnull((select count(OBN) from #fp),0),
		isnull((select count(OBN) from #f1),0),isnull((select count(OBN) from #f2),0),
		isnull((select count(OBN) from #fj),0),'',null,'',null
	if @p1 = 'R' begin
		SELECT Urut,PK,B1,B2,JML,Notice,REK,Jenis,UPT,OBN,WP,LokBayar,(case when
			UPT = (select top 1 UPT from #ru t where t.Tgl=u.Tgl order by UPT) then
			Tgl else null end) AS Tgl,uTgl,FPK,FB1,FB2,FJML INTO #e1 FROM #ru u
		SELECT Urut,dbo.DSM(PK) AS PK,dbo.DSM(B1) AS B1,dbo.DSM(B2) AS B2,dbo.DSM(JML)
			AS JML,Notice,REK,Jenis,UPT,OBN,WP,LokBayar,Tgl,uTgl,dbo.DSM(FPK) AS FPK,
			dbo.DSM(FB1) AS FB1,dbo.DSM(FB2) AS FB2,dbo.DSM(FJML)AS FJML FROM #e1
		union SELECT Urut,
			dbo.RED(dbo.DSM((select sum(PK) from #e1 t where t.uTgl=e.uTgl))),
			dbo.RED(dbo.DSM((select sum(B1) from #e1 t where t.uTgl=e.uTgl))),
			dbo.RED(dbo.DSM((select sum(B2) from #e1 t where t.uTgl=e.uTgl))),
			dbo.RED(dbo.DSM((select sum(JML)from #e1 t where t.uTgl=e.uTgl))),
			'','','',dbo.RED('<div align="center">Jumlah &nbsp; ' +
			dbo.EPEND_TGL(Tgl,'1') + '</div>'),'','X','',null,uTgl,
			dbo.RED(dbo.DSM((select sum(FPK) from #e1 t where t.uTgl=e.uTgl))),
			dbo.RED(dbo.DSM((select sum(FB1) from #e1 t where t.uTgl=e.uTgl))),
			dbo.RED(dbo.DSM((select sum(FB2) from #e1 t where t.uTgl=e.uTgl))),
			dbo.RED(dbo.DSM((select sum(FJML)from #e1 t where t.uTgl=e.uTgl)))
			FROM #e1 e WHERE(select count(WP)from #e1 t where t.uTgl=e.uTgl) > 1
			AND Urut = 2 AND Tgl IS NOT NULL ORDER BY Urut,uTgl,WP end
	else begin
		SELECT Urut,PK,B1,B2,JML,Notice,REK,Jenis,(case when Urut = 2 then (case when
			Tgl = (select top 1 Tgl from #ru t where t.UPT=d.UPT order by Tgl) then
			UPT else '' end) else 'Jumlah Denda' end) AS UPT,OBN,WP,LokBayar,Tgl,uUPT,
			uTgl,FPK,FB1,FB2,FJML INTO #e2 FROM #ru d
		if @upt <> '' begin
			SELECT Urut,dbo.DSM(PK) AS PK,dbo.DSM(B1) AS B1,dbo.DSM(B2) AS B2,dbo.DSM(JML)
				AS JML,Notice,REK,Jenis,UPT,OBN,WP,LokBayar,Tgl,uUPT,uTgl,dbo.DSM(FPK) AS
				FPK,dbo.DSM(FB1) AS FB1,dbo.DSM(FB2) AS FB2,dbo.DSM(FJML)AS FJML FROM #e2
				ORDER BY Urut,uUPT,uTgl end
		else begin
			SELECT Urut,dbo.DSM(PK) AS PK,dbo.DSM(B1) AS B1,dbo.DSM(B2) AS B2,dbo.DSM(JML)
				AS JML,Notice,REK,Jenis,UPT,OBN,WP,LokBayar,Tgl,uUPT,uTgl,dbo.DSM(FPK) AS
				FPK,dbo.DSM(FB1) AS FB1,dbo.DSM(FB2) AS FB2,dbo.DSM(FJML)AS FJML FROM #e2
			union SELECT Urut,
				dbo.RED(dbo.DSM((select sum(PK) from #e2 t where t.uUPT=e.uUPT))),
				dbo.RED(dbo.DSM((select sum(B1) from #e2 t where t.uUPT=e.uUPT))),
				dbo.RED(dbo.DSM((select sum(B2) from #e2 t where t.uUPT=e.uUPT))),
				dbo.RED(dbo.DSM((select sum(JML)from #e2 t where t.uUPT=e.uUPT))),
				'','','',dbo.RED('<div align="center">Jumlah '+uUPT+'</div>'),OBN,'X',
				LokBayar,null,uUPT,(select max(Tgl) from #e2 t where t.uUPT=e.uUPT),
				dbo.RED(dbo.DSM((select sum(FPK)  from #e2 t where t.uUPT=e.uUPT))),
				dbo.RED(dbo.DSM((select sum(FB1)  from #e2 t where t.uUPT=e.uUPT))),
				dbo.RED(dbo.DSM((select sum(FB2)  from #e2 t where t.uUPT=e.uUPT))),
				dbo.RED(dbo.DSM((select sum(FJML) from #e2 t where t.uUPT=e.uUPT)))
				FROM #e2 e WHERE(select count(Tgl)from #e2 t where t.uUPT=e.uUPT) > 1
				AND Urut = 2 AND Tgl IS NOT NULL ORDER BY Urut,uUPT,uTgl,Tgl DESC end
	end END
ELSE BEGIN
	SELECT 2 AS Urut,UPT,Tgl,Tgl AS uTgl,UPT AS uUPT,'' AS REK,OBN,
		isnull((select sum(DND) from #bd d where d.OBN=b.OBN and Jns='P'),0) AS PK,
		isnull((select sum(DND) from #bd d where d.OBN=b.OBN and Jns='B' and BBN=1),0) AS B1,
		isnull((select sum(DND) from #bd d where d.OBN=b.OBN and Jns='B' and BBN=2),0) AS B2,
		isnull((select sum(DND) from #bd d where d.OBN=b.OBN),0) AS JML,(select top 1
		Keterangan from SetoranHist s where s.SubKohir = b.KohirID) AS Notice,replace(
		(replace(Jenis,'BBN-KB ','')),'PKB ','') AS Jenis,WP INTO #e3 FROM #bd b union
	SELECT 1,'',null,null,'','','',
		isnull((select sum(DND) from #bd where Jns='P'),0),
		isnull((select sum(DND) from #bd where Jns='B' and BBN=1),0),
		isnull((select sum(DND) from #bd where Jns='B' and BBN=2),0),
		isnull((select sum(DND) from #bd),0),'','','Jumlah Denda' + (case when
		@p=@b then (case when @p='P' then ' PKB' else ' BBN-KB' end) else '' end)
	SELECT Urut,Notice,REK,Jenis,OBN,WP,'' AS FPK,'' AS FB1,'' AS FB2,'' AS FJML,
		dbo.DSM(PK) AS PK,dbo.DSM(B1) AS B1,dbo.DSM(B2) AS B2,dbo.DSM(JML) AS JML,
	replace((case when (select count(UPT) from #e3 e where e.Tgl=u.Tgl)=1 then UPT else
		(case when Urut=2 and Notice = (select top 1 Notice from #e3 t where t.Tgl=u.Tgl
		and t.UPT=u.UPT order by uUPT,Jenis,Notice) then UPT else '' end) end),'UPTBS ',
		'') AS UPT,(case when (select count(Tgl) from #e3 e where e.Tgl=u.Tgl)=1 then
		Tgl else (case when Urut=2 and Notice = (select top 1 Notice from #e3 t where
		t.Tgl=u.Tgl and t.UPT=u.UPT order by uUPT,Jenis,Notice) then Tgl else null end)
		end) AS Tgl,uUPT,uTgl FROM #e3 u ORDER BY Urut,uTgl,uUPT,Jenis,Notice END
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bd') DROP TABLE #bd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ba') DROP TABLE #ba
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ru') DROP TABLE #ru
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e1') DROP TABLE #e1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e2') DROP TABLE #e2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e3') DROP TABLE #e3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fp') DROP TABLE #fp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#f1') DROP TABLE #f1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#f2') DROP TABLE #f2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fj') DROP TABLE #fj
commit tran;

CREATE PROCEDURE [dbo].[SP_BEBAS_DENDA_JR]
(@upt varchar(5),@t1 datetime,@t2 datetime,@p1 char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bd') DROP TABLE #bd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ru') DROP TABLE #ru
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e1') DROP TABLE #e1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e2') DROP TABLE #e2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e3') DROP TABLE #e3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fj') DROP TABLE #fj
SELECT s.* INTO #pd FROM SetoranHist s LEFT JOIN NomorKohir n ON s.SubKohir =
	n.KohirID WHERE (TglBayar between @t1 and @t2) AND isnull(JmlBayarDenda,0)
	= 0 AND NOT (NTPD is null and right(Keterangan,8)='00000000')
SELECT (case when datediff(day,MasaAwal,TglBayar) > 1 then dbo.ND(datediff(day,MasaAwal,
	TglBayar),null,KohirID,'4.9.9.02',null) else 0 end) AS DND,left(KodeRekening,11) AS
	REK,t.Jenis,(select (case when @p1 <> '' then replace(UPT,'UPTB Samsat ','') else
	replace(upper(SingkatUPT),'UPTBS ','') end) from MsUPT u where u.UPTID = t.OwnerSKR)
	AS UPT,KohirID,OwnerSKR,TglBayar AS Tgl,left(t.Jenis,1) AS Jns,t.NamaBadan AS WP,
	(case when OBN = convert(varchar,t.WPID) then isnull((select
	top 1 'ex-'+dbo.VNP(ObyekBadanNo) from MsHistory h where h.WPID = t.WPID order by
	DateUpdHist desc),'') else dbo.VNP(OBN) end) AS OBN INTO #bd FROM vw_penetapanomzet
	t WHERE KodeRekening LIKE '4.9.9.02%' AND NoKohir IN (select NoKohir from #pd)
DELETE FROM #bd WHERE DND <= 0 if @upt<>'' begin DELETE FROM #bd WHERE OwnerSKR<>@upt end
IF @p1 <> '' BEGIN SELECT DISTINCT OBN,UPT,Tgl INTO #fj FROM #bd
	SELECT 2 AS Urut,UPT,'' AS OBN,UPT AS WP,
		isnull((select sum(DND) from #bd a where a.Tgl=d.Tgl and a.UPT=d.UPT),0) AS JML,
		isnull((select count(OBN) from #fj a where a.Tgl=d.Tgl and a.UPT=d.UPT),0) AS FJML,
		'' AS LokBayar,Tgl,UPT AS uUPT,Tgl AS uTgl INTO #ru FROM #bd d GROUP BY Tgl,UPT
	union SELECT 1,'Jumlah Denda','','',isnull((select sum(DND) from #bd),0),
		isnull((select count(OBN) from #fj),0),'',null,'',null
	if @p1 = 'R' begin
		SELECT Urut,JML,UPT,OBN,WP,LokBayar,(case when UPT = (select top 1 UPT from #ru t where
		t.Tgl=u.Tgl order by UPT) then Tgl else null end) AS Tgl,uTgl,FJML INTO #e1 FROM #ru u
		SELECT Urut,dbo.DSM(JML) AS JML,'' AS Notice,'' AS REK,'' AS Jenis,UPT,
			OBN,WP,LokBayar,Tgl,uTgl,dbo.DSM(FJML) AS FJML FROM #e1 union
		SELECT Urut,dbo.RED(dbo.DSM((select sum(JML)from #e1 t where t.uTgl=e.uTgl))),'',
			'','',dbo.RED('<div align="center">Jumlah &nbsp; ' + dbo.EPEND_TGL(Tgl,'1')
			+ '</div>'),'','X','',null,uTgl,dbo.RED(dbo.DSM((select sum(FJML)from #e1 t
			where t.uTgl=e.uTgl))) FROM #e1 e WHERE(select count(WP)from #e1 t where
			t.uTgl=e.uTgl) > 1 AND Urut=2 AND Tgl IS NOT NULL ORDER BY Urut,uTgl,WP end
	else begin
		SELECT Urut,JML,'' AS Notice,'' AS REK,'' AS Jenis,(case when Urut = 2 then (case
			when Tgl = (select top 1 Tgl from #ru t where t.UPT=d.UPT order by Tgl) then
			UPT else '' end) else 'Jumlah Denda' end) AS UPT,OBN,WP,LokBayar,Tgl,uUPT,uTgl,
			FJML INTO #e2 FROM #ru d
		if @upt <> '' begin
			SELECT Urut,dbo.DSM(JML) AS JML,Notice,REK,Jenis,UPT,OBN,WP,LokBayar,Tgl,
				uUPT,uTgl,dbo.DSM(FJML) AS FJML FROM #e2 ORDER BY Urut,uUPT,uTgl end
		else begin
			SELECT Urut,dbo.DSM(JML) AS JML,Notice,REK,Jenis,UPT,OBN,WP,
				LokBayar,Tgl,uUPT,uTgl,dbo.DSM(FJML) AS FJML FROM #e2 union
			SELECT Urut,dbo.RED(dbo.DSM((select sum(JML)from #e2 t where t.uUPT=e.uUPT))),
				'','','',dbo.RED('<div align="center">Jumlah '+uUPT+'</div>'),OBN,'X',
				LokBayar,null,uUPT,(select max(Tgl) from #e2 t where t.uUPT=e.uUPT),
				dbo.RED(dbo.DSM((select sum(FJML) from #e2 t where t.uUPT=e.uUPT)))
				FROM #e2 e WHERE(select count(Tgl)from #e2 t where t.uUPT=e.uUPT) > 1
				AND Urut = 2 AND Tgl IS NOT NULL ORDER BY Urut,uUPT,uTgl,Tgl DESC end
	end END
ELSE BEGIN
	SELECT 2 AS Urut,UPT,Tgl,Tgl AS uTgl,UPT AS uUPT,'' AS REK,OBN,isnull((select sum(DND)
		from #bd d where d.OBN=b.OBN),0) AS JML,(select top 1 Keterangan from SetoranHist s
		where s.SubKohir = b.KohirID) AS Notice,Jenis,WP INTO #e3 FROM #bd b union
	SELECT 1,'',null,null,'','','',isnull((select sum(DND) from #bd),0),'','','Jumlah Denda'
	SELECT Urut,Notice,REK,replace(rtrim(left(Jenis,6)),'Gol ','')
		AS Jenis,OBN,WP,'' AS FJML,dbo.DSM(JML) AS JML,
	(case when (select count(UPT) from #e3 e where e.Tgl=u.Tgl)=1 then UPT else (case
		when Urut=2 and Notice = (select top 1 Notice from #e3 t where t.Tgl=u.Tgl and
		t.UPT=u.UPT order by uUPT,Jenis,Notice) then UPT else '' end) end) AS UPT,
	(case when (select count(Tgl) from #e3 e where e.Tgl=u.Tgl)=1 then Tgl else (case
		when Urut=2 and Notice = (select top 1 Notice from #e3 t where t.Tgl=u.Tgl and
		t.UPT=u.UPT order by uUPT,Jenis,Notice) then Tgl else null end) end) AS Tgl,
		uUPT,uTgl FROM #e3 u ORDER BY Urut,uTgl,uUPT,Jenis,Notice END
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bd') DROP TABLE #bd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ru') DROP TABLE #ru
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e1') DROP TABLE #e1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e2') DROP TABLE #e2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e3') DROP TABLE #e3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fj') DROP TABLE #fj
commit tran;

CREATE PROCEDURE [dbo].[SP_BLN_BYR]
(@idtahu varchar(4),@idbend varchar(4),@harini datetime,@cek char(1),@channel
varchar(50)) AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#npk')DROP TABLE #npk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nbb')DROP TABLE #nbb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),@jbn
	varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),@pid char(1),
	@cu char(10),@ttd varchar(20) SET @pid = (select (case when (select KodeUPT
	from MsUPT where UPTID = (select UPTID from MsPegawai where PegawaiID=@idbend))
	= (select kode_badan from vw_header) then 'A' else 'U' end))
SET @ttd = isnull((select IbuKotaKab from MsKotaProp where KotaPropID = (select SS1
from MsUPT where UPTID = (select UPTID from MsPegawai where PegawaiID=@idbend))),'')
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID=@idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID=@idbend
CREATE TABLE #bn (BendID varchar(3)) if @channel = '1' begin insert into #bn
	SELECT BendaharaID FROM MsBendahara end else begin insert into #bn SELECT DISTINCT
	BendaharaID FROM MsBendahara b LEFT JOIN MsPegawai p ON b.PegawaiID = p.PegawaiID
	WHERE UPTID = (select UPTID from MsPegawai where PegawaiID = @idbend) end
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select distinct NoKohir from
	SetoranHist where year(TglBayar) = year(@harini) and month(TglBayar) = month(@harini))
SELECT sp.* INTO #ppa FROM (((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
= op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening
	= op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) LEFT JOIN MsWPData w ON op.WPID =
	w.WPID) WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND
	j.FlagBendaBerharga='S' AND year(sp.TglBayar)=year(@harini) and month(sp.TglBayar) =
	month(@harini) AND BendaharaID IN (select * from #bn) AND sp.NoKohir NOT IN (select
	p.NoKohir from ((PenetapanByOmzet p left join NomorKohir n on p.KohirID = n.KohirID)
	left join SetoranHist s on p.NoKohir = s.NoKohir) where right(Keterangan,8)='00000000'
	and NTPD is null)
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir n
	ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE
	NTPD is null AND right(s.Keterangan,8)='00000000')
SELECT op.WPID,j.KodeRekening AS REK,'P' AS JNS,(case when @ops='S' then
	sum(sp.JmlBayar) else (case when @ops='K' then sum(vwopskota) else (case when
	sum(vwopsprov) + sum(vwopskota) = 0 then sum(sp.JmlBayar) else sum(vwopsprov)
	end) end) end) AS INI,Keterangan AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan
	AS JP,left(TransID,1) + '1.' + jh.NamaJenisPendapatan + (case when left(TransID,1)
	= '2' then right(TransID,1) else '' end) AS JPH,vwau,op.NamaBadan,OBN,vwplat,
	sp.TglBayar,sp.TglBayar AS TglPenetapan,
	NoBPKB,Rangka,Mesin,ThnBuat,isnull((select top 1 NamaTarif from MsTarifKompleks
	tk where tk.MerkID = w.MerkID and tk.Tipe = w.Tipe and tk.ThnBuat = w.ThnBuat
	and tk.JenisTarif = dbo.REP(w.Jenis)),'') AS TIPE,op.MasaAkhir,isnull((select
	top 1 Merk from MsMerk mr where mr.MerkID = w.MerkID),'') AS Merk,isnull((select
	top 1 Model from MsModel md where md.ModelID = w.ModelID),'') AS Model INTO #pa
	FROM (((((#ppa sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir
	AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening =
op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) LEFT JOIN MsWPData w ON op.WPID =
	w.WPID) WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%'
AND j.FlagBendaBerharga='S' AND year(sp.TglBayar)=year(@harini) AND month(sp.TglBayar)
	= month(@harini) AND BendaharaID IN (select * from #bn) GROUP BY sp.TglBayar,
	j.KodeRekening,Keterangan,vwplat,vwau,op.WPID,j.NamaJenisPendapatan,w.ModelID,
	jh.NamaJenisPendapatan,SubKohir,OBN,TransID,op.NamaBadan,NoBPKB,Rangka,Mesin,
	ThnBuat,w.MerkID,w.Tipe,w.Jenis,op.MasaAkhir
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP
	= n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null
	AND right(Keterangan,8)='00000000')
SELECT sp.* INTO #pda FROM ((((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON
sp.NoKohir = op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan
	j ON op.UsahaBadan = j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd
	ON j.RekeningDenda = jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON
jd.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir)
	LEFT JOIN MsWPData w ON op.WPID = w.WPID) WHERE year(sp.TglBayar) = year(@harini)
	AND month(sp.TglBayar)=month(@harini) AND jd.KodeRekening NOT LIKE '4.1.4.07.9%'
	AND jd.KodeRekening LIKE '4.1.4%' AND jd.JenisPendapatanID is not null AND
JmlBayarDenda is not null AND BendaharaID IN (select * from #bn) AND JmlBayarDenda
	> 0 AND sp.NoKohir NOT IN (select p.NoKohir from ((PenetapanByOmzet p left join
	NomorKohir n on p.KohirID = n.KohirID) left join SetoranHist s on p.NoKohir
	= s.NoKohir) where right(Keterangan,8)='00000000' and NTPD is null)
SELECT op.WPID,jd.KodeRekening AS REK,'D' AS JNS,(case when @ops='S' then
	sum(JmlBayarDenda) else (case when @ops='K' then sum(vwdendaopskota)
	else (case when sum(vwdendaopsprov) + sum(vwdendaopskota) = 0 then
	sum(JmlBayarDenda) else sum(vwdendaopsprov) end) end) end) AS INI,Keterangan
	AS Notice,SubKohir AS SKP,jd.NamaJenisPendapatan AS JP,left(TransID,1) + '2.' +
	jd.NamaJenisPendapatan + (case when left(TransID,1) = '2' then right(TransID,1) else
	'' end) AS JPH,vwau,op.NamaBadan,OBN,vwplat,sp.TglBayar,sp.TglBayar AS TglPenetapan,
'' AS NoBPKB,'' AS Rangka,'' AS Mesin,0 AS ThnBuat,'' AS TIPE,op.MasaAkhir,'' AS Merk,
'' AS Model INTO #da FROM (((((#pda sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir =
op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON op.UsahaBadan
	= j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda =
jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON jd.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) WHERE jd.KodeRekening LIKE '4.1.4%'
	AND jd.KodeRekening NOT LIKE '4.1.4.07.9%' AND jd.JenisPendapatanID is not null
	AND year(sp.TglBayar) = year(@harini) AND month(sp.TglBayar) = month(@harini) AND
JmlBayarDenda is not null AND BendaharaID IN (select * from #bn) AND JmlBayarDenda > 0
	GROUP BY sp.TglBayar,op.WPID,Keterangan,SubKohir,OBN,jd.KodeRekening,op.MasaAkhir,
	jd.NamaJenisPendapatan,TransID,jh.NamaJenisPendapatan,vwau,vwplat,op.NamaBadan
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,NamaBadan,TIPE,Model,Merk,NoBPKB,
	Rangka,Mesin,ThnBuat,(case when OBN = convert(varchar,WPID) then isnull((select
	top 1 vw_al_usaha from vw_history h where h.WPID = v.WPID order by DateUpdHist
	desc),'') else vwau end) AS vwau,TglBayar,TglPenetapan,MasaAkhir,vwplat,(case when
	OBN = convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo + space(10) +
	'lama' from MsHistory h where h.WPID = v.WPID order by DateUpdHist desc),'') else
	OBN end) AS OBN INTO #tpa FROM #pa v
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,NamaBadan,TIPE,Model,Merk,
	NoBPKB,Rangka,Mesin,ThnBuat,vwau,TglBayar,TglPenetapan,MasaAkhir,vwplat,OBN
	INTO #tda FROM #da v
DELETE FROM #tda WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP
	= n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null
	AND right(Keterangan,8)='00000000')
UPDATE #tpa SET OBN=dbo.VNP(OBN)+(case when OBN like'%lama' then' nopol lama' else'' end)
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #pkb FROM #tpa p LEFT JOIN #tda d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) WHERE left(p.JPH,1)='1'
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #bbn FROM #tpa p LEFT JOIN #tda d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) WHERE left(p.JPH,1)='2'
CREATE TABLE #npk (SKP varchar(50),KodeBank varchar(50),CNL varchar(50))
CREATE TABLE #nbb (SKP varchar(50),KodeBank varchar(50),CNL varchar(50))
if @cek = 'L' begin DECLARE @upt varchar(5)
	SELECT @upt = UPTID FROM MsPegawai WHERE PegawaiID = @idbend
	DELETE FROM #pkb WHERE SKP IN (select distinct SKP from #pkb p left join
		vw_penetapanomzet v on p.SKP = v.KohirID where OwnerSKR = @upt)
	DELETE FROM #bbn WHERE SKP IN (select distinct SKP from #bbn p left join
		vw_penetapanomzet v on p.SKP = v.KohirID where OwnerSKR = @upt) end
else if @cek = '' begin if @channel <> '' begin
INSERT INTO #npk SELECT DISTINCT SKP,KodeBank,char(13) + (case when KodeBank='000'
	then 'Signal' else 'Espay' end) FROM #pkb g LEFT JOIN NomorKohir n ON g.SKP =
	n.KohirID WHERE KohirID IN (select distinct SKP from #pkb) AND KodeBank <> '131'
INSERT INTO #nbb SELECT DISTINCT SKP,KodeBank,char(13) + (case when KodeBank='000'
	then 'Signal' else 'Espay' end) FROM #bbn g LEFT JOIN NomorKohir n ON g.SKP =
	n.KohirID WHERE KohirID IN (select distinct SKP from #bbn) AND KodeBank <> '131'
	if @channel = '0' begin
		DELETE FROM #pkb WHERE SKP IN (select SKP from #npk)
		DELETE FROM #bbn WHERE SKP IN (select SKP from #nbb) end else begin
		DELETE FROM #pkb WHERE SKP NOT IN (select SKP from #npk)
		DELETE FROM #bbn WHERE SKP NOT IN (select SKP from #nbb) end end end
SELECT isnull(b.INI,0) AS BBN,isnull(b.DENDA,0) AS BBNDENDA,p.DENDA,p.REK,p.JNS,
	p.INI,p.Notice,p.SKP + isnull((select CNL from #npk n where n.SKP = p.SKP),'')
	AS SKP,p.JP,p.JPH,p.NamaBadan,p.TIPE,p.Model,p.Merk,p.NoBPKB,p.Rangka,p.Mesin,
	p.ThnBuat,p.vwau,p.TglBayar,p.TglPenetapan,p.MasaAkhir,p.vwplat,p.OBN,@jth AS
JTAHU,@nmth AS NMTAHU,@npth AS NPTAHU,@pth AS PTAHU,@jbn AS JBEND,@nmbn AS NMBEND,
	@npbn AS NPBEND,@pbn AS PBEND,@ttd AS TTD INTO #end FROM #pkb p LEFT JOIN
	#bbn b ON p.SKP = b.SKP AND p.Notice = b.Notice if @ops <> 'S' begin
DELETE FROM #end WHERE INI + DENDA + BBN + BBNDENDA = 0 end SELECT * FROM #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#npk')DROP TABLE #npk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nbb')DROP TABLE #nbb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
commit tran;

CREATE PROCEDURE [dbo].[SP_BLN_WIL]
(@idtahu varchar(4),@idbend varchar(4),@harini datetime,@cek char(1),@channel
varchar(50)) AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#npk')DROP TABLE #npk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nbb')DROP TABLE #nbb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),
@jbn varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),@pid char(1),
@upt varchar(5),@cu char(10),@ttd varchar(20) SELECT @upt = UPTID FROM MsPegawai
WHERE PegawaiID = @idbend SET @pid = (select (case when (select KodeUPT from MsUPT
	where UPTID = (select UPTID from MsPegawai where PegawaiID=@idbend)) = (select
	kode_badan from vw_header) then 'A' else 'U' end))
SET @ttd = isnull((select IbuKotaKab from MsKotaProp where KotaPropID = (select SS1
from MsUPT where UPTID = (select UPTID from MsPegawai where PegawaiID=@idbend))),'')
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID=@idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID=@idbend
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select distinct NoKohir from
	SetoranHist where year(TglBayar) = year(@harini) and month(TglBayar) = month(@harini))
SELECT sp.* INTO #ppa FROM (((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
= op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening
	= op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) LEFT JOIN MsWPData w ON op.WPID =
	w.WPID) WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%'
AND j.FlagBendaBerharga='S' AND year(sp.TglBayar)=year(@harini) and month(sp.TglBayar)
	= month(@harini) AND OwnerSKR = @upt AND sp.NoKohir NOT IN (select p.NoKohir from
	((PenetapanByOmzet p left join NomorKohir n on p.KohirID = n.KohirID) left join
	SetoranHist s on p.NoKohir = s.NoKohir) where right(Keterangan,8)='00000000' and
	NTPD is null)
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(s.Keterangan,8)='00000000')
SELECT op.WPID,j.KodeRekening AS REK,'P' AS JNS,(case when @ops='S' then
	sum(sp.JmlBayar) else (case when @ops='K' then sum(vwopskota) else (case when
	sum(vwopsprov) + sum(vwopskota) = 0 then sum(sp.JmlBayar) else sum(vwopsprov)
	end) end) end) AS INI,Keterangan AS Notice,SubKohir AS SKP,
	j.NamaJenisPendapatan AS JP,left(TransID,1) + '1.' +
	jh.NamaJenisPendapatan + (case when left(TransID,1) = '2' then right(TransID,1)
	else '' end) AS JPH,vwau,op.NamaBadan,OBN,vwplat,sp.TglBayar,op.TglPenetapan,
	NoBPKB,Rangka,Mesin,ThnBuat,isnull((select top 1 NamaTarif from MsTarifKompleks
	tk where tk.MerkID = w.MerkID and tk.Tipe = w.Tipe and tk.ThnBuat = w.ThnBuat
	and tk.JenisTarif = dbo.REP(w.Jenis)),'') AS TIPE,op.MasaAkhir,isnull((select
	top 1 Merk from MsMerk mr where mr.MerkID = w.MerkID),'') AS Merk,isnull((select
	top 1 Model from MsModel md where md.ModelID = w.ModelID),'') AS Model INTO #pa
	FROM (((((#ppa sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir
	AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening =
op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) LEFT JOIN MsWPData w ON op.WPID =
	w.WPID) WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%'
AND j.FlagBendaBerharga='S' AND year(sp.TglBayar)=year(@harini) AND month(sp.TglBayar)
	= month(@harini) AND OwnerSKR = @upt GROUP BY sp.TglBayar,j.KodeRekening,Keterangan,
	vwplat,vwau,op.WPID,j.NamaJenisPendapatan,w.ModelID,jh.NamaJenisPendapatan,
	SubKohir,OBN,TransID,op.NamaBadan,op.TglPenetapan,NoBPKB,Rangka,Mesin,ThnBuat,
	w.MerkID,w.Tipe,w.Jenis,op.MasaAkhir
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
SELECT sp.* INTO #pda FROM ((((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON
sp.NoKohir = op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan
	j ON op.UsahaBadan = j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd
	ON j.RekeningDenda = jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON
jd.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir)
	LEFT JOIN MsWPData w ON op.WPID = w.WPID) WHERE year(sp.TglBayar) = year(@harini)
	AND month(sp.TglBayar)=month(@harini) AND jd.KodeRekening NOT LIKE '4.1.4.07.9%'
	AND jd.KodeRekening LIKE '4.1.4%' AND jd.JenisPendapatanID is not null AND
	JmlBayarDenda is not null AND OwnerSKR = @upt AND JmlBayarDenda > 0 AND sp.NoKohir
	NOT IN (select p.NoKohir from ((PenetapanByOmzet p left join NomorKohir n on
	p.KohirID = n.KohirID) left join SetoranHist s on p.NoKohir = s.NoKohir) where
	right(Keterangan,8)='00000000' and NTPD is null)
SELECT op.WPID,jd.KodeRekening AS REK,'D' AS JNS,(case when @ops='S' then
	sum(JmlBayarDenda) else (case when @ops='K' then sum(vwdendaopskota)
	else (case when sum(vwdendaopsprov) + sum(vwdendaopskota) = 0 then sum(JmlBayarDenda)
	else sum(vwdendaopsprov) end) end) end) AS INI,Keterangan AS Notice,SubKohir AS SKP,
	jd.NamaJenisPendapatan AS JP,left(TransID,1) + '2.' + jd.NamaJenisPendapatan +
	(case when left(TransID,1) = '2' then right(TransID,1) else '' end) AS JPH,vwau,
	op.NamaBadan,OBN,vwplat,sp.TglBayar,op.TglPenetapan,'' AS NoBPKB,
	'' AS Rangka,'' AS Mesin,0 AS ThnBuat,'' AS TIPE,op.MasaAkhir,'' AS Merk,'' AS Model
	INTO #da FROM (((((#pda sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir
	AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON op.UsahaBadan
	= j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda =
jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON jd.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) WHERE jd.KodeRekening LIKE '4.1.4%'
	AND jd.KodeRekening NOT LIKE '4.1.4.07.9%' AND jd.JenisPendapatanID is not null AND
year(sp.TglBayar) = year(@harini) AND month(sp.TglBayar) = month(@harini) AND JmlBayarDenda
	is not null AND OwnerSKR = @upt AND JmlBayarDenda > 0 GROUP BY sp.TglBayar,op.WPID,
	Keterangan,SubKohir,OBN,jd.KodeRekening,op.MasaAkhir,jd.NamaJenisPendapatan,TransID,
	jh.NamaJenisPendapatan,vwau,op.TglPenetapan,vwplat,op.NamaBadan
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,isnull((select top 1 (select top 1 (select
	Singkat from MsKotaProp k where k.KotaPropID = u.SS1) from MsUPT u where u.UPTID
	= b.UPTID) from SetoranHist s left join vw_bend b on s.BendaharaID = b.BendaharaID
	where s.SubKohir = v.SKP),'') AS JP,JPH,NamaBadan,TIPE,Model,Merk,NoBPKB,Rangka,
	Mesin,ThnBuat,(case when OBN = convert(varchar,WPID) then isnull((select top 1
	vw_al_usaha from vw_history h where h.WPID = v.WPID order by DateUpdHist desc),'')
	else vwau end) AS vwau,TglBayar,TglPenetapan,MasaAkhir,vwplat,(case when OBN =
	convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo + space(10) + 'lama'
	from MsHistory h where h.WPID = v.WPID order by DateUpdHist desc),'') else OBN end)
	AS OBN INTO #tpa FROM #pa v
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,isnull((select top 1 (select top 1 (select
	Singkat from MsKotaProp k where k.KotaPropID = u.SS1) from MsUPT u where u.UPTID
	= b.UPTID) from SetoranHist s left join vw_bend b on s.BendaharaID = b.BendaharaID
	where s.SubKohir = v.SKP),'') AS JP,JPH,NamaBadan,TIPE,Model,Merk,NoBPKB,Rangka,
	Mesin,ThnBuat,vwau,TglBayar,TglPenetapan,MasaAkhir,vwplat,OBN INTO #tda FROM #da v
DELETE FROM #tda WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP
	= n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null
	AND right(Keterangan,8)='00000000')
UPDATE #tpa SET OBN=dbo.VNP(OBN)+(case when OBN like'%lama' then' nopol lama' else'' end)
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #pkb FROM #tpa p LEFT JOIN #tda d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) WHERE left(p.JPH,1)='1'
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #bbn FROM #tpa p LEFT JOIN #tda d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) WHERE left(p.JPH,1)='2'
CREATE TABLE #npk (SKP varchar(50),KodeBank varchar(50),CNL varchar(50))
CREATE TABLE #nbb (SKP varchar(50),KodeBank varchar(50),CNL varchar(50))
if @cek = 'O' begin DECLARE @kota varchar(50) SELECT @kota = Singkat FROM
	MsKotaProp WHERE KotaPropID = (select SS1 from MsUPT where UPTID=@upt)
	DELETE FROM #pkb WHERE JP=@kota DELETE FROM #bbn WHERE JP=@kota end
else if @cek = 'W' begin if @channel <> '' begin
INSERT INTO #npk SELECT DISTINCT SKP,KodeBank,char(13) + (case when KodeBank='000'
	then 'Signal' else 'Espay' end) FROM #pkb g LEFT JOIN NomorKohir n ON g.SKP =
	n.KohirID WHERE KohirID IN (select distinct SKP from #pkb) AND KodeBank <> '131'
INSERT INTO #nbb SELECT DISTINCT SKP,KodeBank,char(13) + (case when KodeBank='000'
	then 'Signal' else 'Espay' end) FROM #bbn g LEFT JOIN NomorKohir n ON g.SKP =
	n.KohirID WHERE KohirID IN (select distinct SKP from #bbn) AND KodeBank <> '131'
	if @channel = '0' begin
		DELETE FROM #pkb WHERE SKP IN (select SKP from #npk)
		DELETE FROM #bbn WHERE SKP IN (select SKP from #nbb) end else begin
		DELETE FROM #pkb WHERE SKP NOT IN (select SKP from #npk)
		DELETE FROM #bbn WHERE SKP NOT IN (select SKP from #nbb) end end end
SELECT isnull(b.INI,0) AS BBN,isnull(b.DENDA,0) AS BBNDENDA,p.DENDA,p.REK,p.JNS,
	p.INI,p.Notice,p.SKP + isnull((select CNL from #npk n where n.SKP = p.SKP),'')
	AS SKP,p.JP,p.JPH,p.NamaBadan,p.TIPE,p.Model,p.Merk,p.NoBPKB,p.Rangka,p.Mesin,
	p.ThnBuat,p.vwau,p.TglBayar,p.TglPenetapan,p.MasaAkhir,p.vwplat,p.OBN,@jth AS
JTAHU,@nmth AS NMTAHU,@npth AS NPTAHU,@pth AS PTAHU,@jbn AS JBEND,@nmbn AS NMBEND,
	@npbn AS NPBEND,@pbn AS PBEND,@ttd AS TTD INTO #end FROM #pkb p LEFT JOIN
	#bbn b ON p.SKP = b.SKP AND p.Notice = b.Notice if @ops <> 'S' begin
DELETE FROM #end WHERE INI + DENDA + BBN + BBNDENDA = 0 end SELECT * FROM #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#npk')DROP TABLE #npk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nbb')DROP TABLE #nbb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
commit tran;

CREATE PROCEDURE [dbo].[SP_CEK_WP]
( @NIK VARCHAR(30), @Nama VARCHAR(100), @NoTelp VARCHAR(30))
AS

SET NOCOUNT ON
BEGIN
	
--DECLARE @NIK VARCHAR(30), @Nama VARCHAR(100), @NoTelp VARCHAR(30);
--    SELECT 
--        @NIK   = '8271066107830002', 
--        @Nama  = 'FITRIA LAIRIA', 
--        @NoTelp = '081244740074';

SELECT TOP(1)
    ISNULL(NoKTP, NIKPemilik) AS NIK,
    ISNULL(NamaBadan, NamaPemilik) AS Nama,
    ISNULL(NoTelpBadan, NoTelpPemilik) AS NoTelp
FROM (
    SELECT NoKTP, NamaBadan, NIKPemilik, NamaPemilik, NoTelpBadan, NoTelpPemilik
    FROM vw_obyekbadan
    WHERE NoKTP = @NIK 
      AND NamaBadan = @Nama
      AND NoTelpBadan = @NoTelp
	  AND TglHapus IS NULL
	  
    UNION ALL

    SELECT NoKTP, NamaBadan, NIKPemilik, NamaPemilik, NoTelpBadan, NoTelpPemilik
    FROM vw_obyekbadan
    WHERE NoKTP = @NIK 
      AND NamaBadan = @Nama
      AND NoTelpPemilik = @NoTelp
	  AND TglHapus IS NULL
	  
    UNION ALL

    SELECT NoKTP, NamaBadan, NIKPemilik, NamaPemilik, NoTelpBadan, NoTelpPemilik
    FROM vw_obyekbadan
    WHERE NIKPemilik = @NIK 
      AND NamaPemilik = @Nama
      AND NoTelpBadan = @NoTelp
      AND TglHapus IS NULL

    UNION ALL

    SELECT NoKTP, NamaBadan, NIKPemilik, NamaPemilik, NoTelpBadan, NoTelpPemilik
    FROM vw_obyekbadan
    WHERE NIKPemilik = @NIK 
      AND NamaPemilik = @Nama
      AND NoTelpPemilik = @NoTelp
      AND TglHapus IS NULL
) AS data
ORDER BY NIK;
END;

CREATE PROCEDURE [dbo].[SP_CEKNOPOL]
(@np varchar(30)) AS begin tran
DECLARE @rek char(8) SELECT @rek=rekpkb from vw_header
IF isnull((select top 1 WPID from vw_penetapanomzet v left join SetoranHist s
	on v.NoKohir = s.NoKohir and v.KohirID = s.SubKohir where ObyekBadanNo=@np
	and vwins='N' and left(KodeRekening,8)=@rek and Keterangan is not null and
	right(Keterangan,8) <> '00000000'),0) = 0 BEGIN SELECT '1' AS [Status],
	'Data kendaraan tidak ditemukan' AS Deskripsi,@np AS Nopol,'' AS Pemilik,
	'' AS NIK,'' AS Alamat,'' AS NomorSKP,'' AS TanggalSKP,'' AS AwalPajak,
	'' AS AkhirPajak,'' AS SeriNotice,'' AS HabisPajak END ELSE BEGIN
SELECT TOP 1 (case when MasaAkhir <= convert(date,getdate()) then '2'
	else (case when MasaAkhir <= dateadd(day,30,convert(date,getdate()))
		then '3' else '0' end) end)  AS [Status],
	(case when MasaAkhir <= convert(date,getdate()) then 'Tunggakan' else
	(case when MasaAkhir <= dateadd(day,30,convert(date,getdate())) then
		'Masa Pajak berakhir dalam 30 hari' else 'OK' end) end) AS Deskripsi,
	ObyekBadanNo AS Nopol,upper(NamaBadan) AS Pemilik,(select NoKTP from
	MsWPData w where w.WPID = v.WPID) AS NIK,upper(vwau) AS Alamat,KohirID
	AS NomorSKP,dbo.TGL(TglPenetapan,'8') AS TanggalSKP,dbo.TGL(MasaAwal,'8')
	AS AwalPajak,dbo.TGL(MasaAkhir,'8') AS AkhirPajak,Keterangan AS SeriNotice,
	datediff(month,getdate(),MasaAkhir) AS HabisPajak FROM vw_penetapanomzet v
	LEFT JOIN SetoranHist s ON v.NoKohir = s.NoKohir AND v.KohirID = s.SubKohir
	WHERE ObyekBadanNo=@np and vwins='N' and left(KodeRekening,8)=@rek and
	Keterangan is not null and right(Keterangan,8) <> '00000000' ORDER BY
	MasaAkhir DESC END commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_ALL]
(@uptb varchar(4),@bln char(4),@thn varchar(4),@jns char(1)) AS
begin tran IF @jns IN ('1','2') BEGIN if @jns+@uptb = '1' begin
exec SP_CHART_ALL_BYR @uptb,@bln,@thn,'N' end else begin
exec SP_CHART_ALL_WIL @uptb,@bln,@thn,@jns end END ELSE BEGIN
exec SP_CHART_ALL_BYR @uptb,@bln,@thn,@jns END commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_ALL_BYR]
(@uptb varchar(4),@bln char(4),@thn varchar(4),@jns char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h1') DROP TABLE #h1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h2') DROP TABLE #h2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
DECLARE @b1 char(2),@b2 char(2) SELECT @b1 = left(@bln,2),@b2 = right(@bln,2)
SELECT BendaharaID INTO #bn FROM vw_bend WHERE UPTID IN (select UPTID from MsUPT where
	SS1 LIKE @uptb + '%') SELECT * INTO #st FROM SetoranHist WHERE year(TglBayar)=@thn
	AND (month(TglBayar) between @b1 and @b2)
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir from #st)
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,sum(sp.JmlBayar) + sum(JmlBayarDenda)
	AS INI,Keterangan AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,
	left(TransID,1) + '1.' + jh.NamaJenisPendapatan + (case when left(TransID,1)='2'
	then right(TransID,1) else '' end) AS JPH,OBN,sp.TglBayar,vwplat,convert(varchar,
RodaKend) AS RK INTO #pa FROM ((((#st sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
	= op.NoKohir and sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON
	j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID
	= jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir)
	WHERE (j.KodeRekening like '4.1.1.01%' OR j.KodeRekening like '4.1.1.03%')
	AND j.FlagBendaBerharga='S' AND BendaharaID IN (select * from #bn)
	GROUP BY j.KodeRekening,Keterangan,vwplat,WPID,j.NamaJenisPendapatan,
	OBN,jh.NamaJenisPendapatan,SubKohir,TransID,sp.TglBayar,RodaKend
DELETE FROM #pd WHERE NoKohir IN (SELECT s.NoKohir FROM ((#pa p LEFT JOIN NomorKohir
	n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
SELECT DISTINCT OBN,TglBayar,RK INTO #h1 FROM #pa SELECT count(OBN) AS Jml,
	TglBayar INTO #h2 FROM #h1 GROUP BY TglBayar if @jns in ('N') begin
	SELECT 2 AS RK,count(OBN) AS Jml,TglBayar INTO #rk FROM #h1 WHERE RK='2'
		GROUP BY TglBayar union SELECT 4,count(OBN),TglBayar FROM #h1 WHERE
		RK='4' GROUP BY TglBayar
	SELECT sum(INI) AS Pokok,
	(select Jml from #h2 h where h.TglBayar = p.TglBayar) AS WP,TglBayar,0 AS Urut,
	isnull((select Jml from #rk h where h.TglBayar = p.TglBayar and RK=2),0) AS J2,
	isnull((select Jml from #rk h where h.TglBayar = p.TglBayar and RK=4),0) AS J4,
isnull((select sum(INI) from #pa h where h.TglBayar=p.TglBayar and RK='2'),0)AS R2,
isnull((select sum(INI) from #pa h where h.TglBayar=p.TglBayar and RK='4'),0)AS R4
	FROM #pa p GROUP BY TglBayar union
	SELECT sum(INI),(select sum(Jml) from #h2),null,1,
		isnull((select sum(Jml) from #rk h where RK=2),0),
		isnull((select sum(Jml) from #rk h where RK=4),0),
		isnull((select sum(INI) from #pa where RK='2'),0),
		isnull((select sum(INI) from #pa where RK='4'),0)
	FROM #pa ORDER BY Urut desc,TglBayar end
else if @jns in ('F') begin DECLARE @upt varchar(50) SET @upt =
	(case when @uptb <> '' then (select Kota from MsKotaProp where KotaPropID
	= @uptb) else (select jenis_pemda + ' ' + namaprop from vw_header) end)
DECLARE @d1 datetime,@d2 datetime
SET @d1 = convert(datetime,@thn+'-'+@b1+'-01' )
SET @d2 = convert(datetime,@thn+'-'+@b2+'-01' )
SELECT day(TglBayar) AS TGL,(select Jml from #h2 h where h.TglBayar = p.TglBayar)
	AS WP,replace(dbo.TGL(@d1,'X'),@thn,'') + (case when @b1 = @b2 then @thn else
	's.d. ' + dbo.TGL(@d2,'X') end) AS BLN,@upt AS UPT
	FROM #pa p GROUP BY TglBayar ORDER BY TglBayar end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h1') DROP TABLE #h1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h2') DROP TABLE #h2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_ALL_WIL]
(@uptb varchar(4),@bln char(4),@thn varchar(4),@jns char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h1') DROP TABLE #h1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h2') DROP TABLE #h2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
DECLARE @b1 char(2),@b2 char(2) SELECT @b1 = left(@bln,2),@b2 = right(@bln,2)
SELECT * INTO #st FROM SetoranHist WHERE year(TglBayar) = @thn AND (month(TglBayar)
	between @b1 and @b2) SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN
	(select NoKohir from vw_penetapanomzet where NoKohir in (select NoKohir from #st)
		and OwnerSKR in (select UPTID from MsUPT where SS1 = @uptb and LevelUPT = '3'
		and left(KodeUPT,11) in (select kode_badan from vw_header)))
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,sum(sp.JmlBayar) + sum(JmlBayarDenda)
	AS INI,Keterangan AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,
	left(TransID,1) + '1.' + jh.NamaJenisPendapatan + (case when left(TransID,1)='2'
	then right(TransID,1) else '' end) AS JPH,OBN,sp.TglBayar,vwplat,convert(varchar,
RodaKend) AS RK INTO #pa FROM ((((#st sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
	= op.NoKohir and sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON
	j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID
	= jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir)
	WHERE (j.KodeRekening like '4.1.1.01%' OR j.KodeRekening like '4.1.1.03%')
	AND j.FlagBendaBerharga='S' AND sp.NoKohir IN (select NoKohir from #pd)
	GROUP BY j.KodeRekening,Keterangan,vwplat,WPID,j.NamaJenisPendapatan,
	OBN,jh.NamaJenisPendapatan,SubKohir,TransID,sp.TglBayar,RodaKend
DELETE FROM #pd WHERE NoKohir IN (SELECT s.NoKohir FROM ((#pa p LEFT JOIN NomorKohir
	n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
SELECT DISTINCT OBN,TglBayar,RK INTO #h1 FROM #pa SELECT count(OBN) AS Jml,
	TglBayar INTO #h2 FROM #h1 GROUP BY TglBayar if @jns in ('1') begin
	SELECT 2 AS RK,count(OBN) AS Jml,TglBayar INTO #rk FROM #h1 WHERE RK='2'
		GROUP BY TglBayar union SELECT 4,count(OBN),TglBayar FROM #h1 WHERE
		RK='4' GROUP BY TglBayar
	SELECT sum(INI) AS Pokok,
	(select Jml from #h2 h where h.TglBayar = p.TglBayar) AS WP,TglBayar,0 AS Urut,
	isnull((select Jml from #rk h where h.TglBayar = p.TglBayar and RK=2),0) AS J2,
	isnull((select Jml from #rk h where h.TglBayar = p.TglBayar and RK=4),0) AS J4,
isnull((select sum(INI) from #pa h where h.TglBayar=p.TglBayar and RK='2'),0)AS R2,
isnull((select sum(INI) from #pa h where h.TglBayar=p.TglBayar and RK='4'),0)AS R4
	FROM #pa p GROUP BY TglBayar union
	SELECT sum(INI),(select sum(Jml) from #h2),null,1,
		isnull((select sum(Jml) from #rk h where RK=2),0),
		isnull((select sum(Jml) from #rk h where RK=4),0),
		isnull((select sum(INI) from #pa where RK='2'),0),
		isnull((select sum(INI) from #pa where RK='4'),0)
	FROM #pa ORDER BY Urut desc,TglBayar end
else if @jns in ('2') begin DECLARE @upt varchar(50) SET @upt =
	(case when @uptb <> '' then (select Kota from MsKotaProp where KotaPropID
	= @uptb) else (select jenis_pemda + ' ' + namaprop from vw_header) end)
DECLARE @d1 datetime,@d2 datetime
SET @d1 = convert(datetime,@thn+'-'+@b1+'-01' )
SET @d2 = convert(datetime,@thn+'-'+@b2+'-01' )
SELECT day(TglBayar) AS TGL,(select Jml from #h2 h where h.TglBayar = p.TglBayar)
	AS WP,replace(dbo.TGL(@d1,'X'),@thn,'') + (case when @b1 = @b2 then @thn else
	's.d. ' + dbo.TGL(@d2,'X') end) AS BLN,@upt AS UPT
	FROM #pa p GROUP BY TglBayar ORDER BY TglBayar end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h1') DROP TABLE #h1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h2') DROP TABLE #h2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_REKAP_ALL]
(@uptb varchar(4),@bln char(4),@thn varchar(4),@jns char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#en') DROP TABLE #en
CREATE TABLE #en (UPT varchar(20),Pokok dec(18,2),WP int,
J2 int,J4 int,R2 dec(18,2),R4 dec(18,2)) IF @jns = '1' BEGIN
insert into #en exec SP_CHART_REKAP_ALL_WIL '8201',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_WIL '8202',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_WIL '8203',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_WIL '8204',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_WIL '8205',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_WIL '8206',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_WIL '8207',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_WIL '8208',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_WIL '8271',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_WIL '8272',@bln,@thn
END ELSE BEGIN
insert into #en exec SP_CHART_REKAP_ALL_BYR '8201',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_BYR '8202',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_BYR '8203',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_BYR '8204',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_BYR '8205',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_BYR '8206',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_BYR '8207',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_BYR '8208',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_BYR '8271',@bln,@thn
insert into #en exec SP_CHART_REKAP_ALL_BYR '8272',@bln,@thn END
insert into #en SELECT '',(select sum(Pokok) from #en),
(select sum(WP) from #en),(select sum(J2) from #en),
(select sum(J4) from #en),(select sum(R2) from #en),
(select sum(R4) from #en) SELECT * FROM #en ORDER BY UPT
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#en') DROP TABLE #en
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_REKAP_ALL_BYR]
(@uptb varchar(4),@bln char(4),@thn varchar(4)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h1') DROP TABLE #h1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h2') DROP TABLE #h2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
DECLARE @b1 char(2),@b2 char(2) SELECT @b1 = left(@bln,2),@b2 = right(@bln,2)
SELECT BendaharaID INTO #bn FROM vw_bend WHERE UPTID IN (select UPTID from
	MsUPT where SS1 LIKE @uptb + '%') SELECT * INTO #st FROM SetoranHist
	WHERE year(TglBayar)=@thn AND (month(TglBayar) between @b1 and @b2)
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir from #st)
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,sum(sp.JmlBayar) + sum(JmlBayarDenda)
	AS INI,Keterangan AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,
	left(TransID,1) + '1.' + jh.NamaJenisPendapatan + (case when left(TransID,1)='2'
	then right(TransID,1) else '' end) AS JPH,OBN,sp.TglBayar,vwplat,convert(varchar,
RodaKend) AS RK INTO #pa FROM ((((#st sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
	= op.NoKohir and sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON
	j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID
	= jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir)
	WHERE (j.KodeRekening like '4.1.1.01%' OR j.KodeRekening like '4.1.1.03%')
	AND j.FlagBendaBerharga='S' AND BendaharaID IN (select * from #bn)
	GROUP BY j.KodeRekening,Keterangan,vwplat,WPID,j.NamaJenisPendapatan,
	OBN,jh.NamaJenisPendapatan,SubKohir,TransID,sp.TglBayar,RodaKend
DELETE FROM #pd WHERE NoKohir IN (SELECT s.NoKohir FROM ((#pa p LEFT JOIN NomorKohir
	n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
SELECT DISTINCT OBN,TglBayar,RK INTO #h1 FROM #pa
SELECT count(OBN) AS Jml,TglBayar INTO #h2 FROM #h1 GROUP BY TglBayar
SELECT 2 AS RK,count(OBN) AS Jml,TglBayar INTO #rk FROM #h1 WHERE RK='2'
	GROUP BY TglBayar union
SELECT 4,count(OBN),TglBayar FROM #h1 WHERE RK='4' GROUP BY TglBayar
SELECT (select Singkat from MsKotaProp where KotaPropID=@uptb) AS UPT,
isnull(sum(INI),0)AS Pokok,isnull((select sum(Jml) from #h2),0)AS WP,
	isnull((select sum(Jml) from #rk h where RK=2),0) AS J2,
	isnull((select sum(Jml) from #rk h where RK=4),0) AS J4,
	isnull((select sum(INI) from #pa where RK='2'),0) AS R2,
	isnull((select sum(INI) from #pa where RK='4'),0) AS R4 FROM #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h1') DROP TABLE #h1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h2') DROP TABLE #h2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_REKAP_ALL_WIL]
(@uptb varchar(4),@bln char(4),@thn varchar(4)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h1') DROP TABLE #h1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h2') DROP TABLE #h2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
DECLARE @b1 char(2),@b2 char(2) SELECT @b1 = left(@bln,2),@b2 = right(@bln,2)
SELECT * INTO #st FROM SetoranHist WHERE year(TglBayar) = @thn AND (month(TglBayar)
	between @b1 and @b2) SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN
	(select NoKohir from vw_penetapanomzet where NoKohir in (select NoKohir from #st)
		and OwnerSKR in (select UPTID from MsUPT where SS1 = @uptb and LevelUPT = '3'
		and left(KodeUPT,11) in (select kode_badan from vw_header)))
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,sum(sp.JmlBayar) + sum(JmlBayarDenda)
	AS INI,Keterangan AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,
	left(TransID,1) + '1.' + jh.NamaJenisPendapatan + (case when left(TransID,1)='2'
	then right(TransID,1) else '' end) AS JPH,OBN,sp.TglBayar,vwplat,convert(varchar,
RodaKend) AS RK INTO #pa FROM ((((#st sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
	= op.NoKohir and sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON
	j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID
	= jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir)
	WHERE (j.KodeRekening like '4.1.1.01%' OR j.KodeRekening like '4.1.1.03%')
	AND j.FlagBendaBerharga='S' AND sp.NoKohir IN (select NoKohir from #pd)
	GROUP BY j.KodeRekening,Keterangan,vwplat,WPID,j.NamaJenisPendapatan,
	OBN,jh.NamaJenisPendapatan,SubKohir,TransID,sp.TglBayar,RodaKend
DELETE FROM #pd WHERE NoKohir IN (SELECT s.NoKohir FROM ((#pa p LEFT JOIN NomorKohir
	n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
SELECT DISTINCT OBN,TglBayar,RK INTO #h1 FROM #pa
SELECT count(OBN) AS Jml,TglBayar INTO #h2 FROM #h1 GROUP BY TglBayar
SELECT 2 AS RK,count(OBN) AS Jml,TglBayar INTO #rk FROM #h1 WHERE RK='2'
	GROUP BY TglBayar union
SELECT 4,count(OBN),TglBayar FROM #h1 WHERE RK='4' GROUP BY TglBayar
SELECT (select Singkat from MsKotaProp where KotaPropID=@uptb) AS UPT,
isnull(sum(INI),0)AS Pokok,isnull((select sum(Jml) from #h2),0)AS WP,
	isnull((select sum(Jml) from #rk h where RK=2),0) AS J2,
	isnull((select sum(Jml) from #rk h where RK=4),0) AS J4,
	isnull((select sum(INI) from #pa where RK='2'),0) AS R2,
	isnull((select sum(INI) from #pa where RK='4'),0) AS R4 FROM #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h1') DROP TABLE #h1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h2') DROP TABLE #h2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_REKAP_PATUH]
(@uptb varchar(4),@bln char(4),@thn varchar(4),@jns char(1)) AS
begin tran IF @uptb NOT IN (select KotaPropID from MsKotaProp) OR @thn
	<> year(getdate()) BEGIN SELECT '' AS UPT,'' AS Pokok,'' AS WP,
	''AS J2,''AS J4,''AS R2,''AS R4,''AS Jml,''AS Nilai,''AS Persen END
ELSE BEGIN declare @b2 int,@taw int select @b2 = right(@bln,2),@taw = @thn
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#e1')DROP TABLE #e1
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#t1')DROP TABLE #t1
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#gb')DROP TABLE #gb
CREATE TABLE #t1 (Jml int,NT dec(18,0),TH char(4)) CREATE TABLE #e1 (UPT
	varchar(20),PK dec(18,0),WP int,J2 dec(18,0),J4 dec(18,0),R2 dec(18,0),
	R4 dec(18,0),Jml int,NE dec(18,0),UPTB char(4)) if @jns = '1' begin
	insert into #e1 exec SP_CHART_REKAP_PATUH_WIL @uptb,@bln,@thn end else
	begin insert into #e1 exec SP_CHART_REKAP_PATUH_BYR @uptb,@bln,@thn end
declare @pi varchar(8) declare cu cursor for select Seri from MsSeri
where Seri between 2016 and @thn open cu fetch next from cu into @pi
while @@fetch_status = 0 begin insert into #t1 exec SP_CHART_TARGET_PATUH
	@uptb,@taw set @taw = @taw-1 fetch next from cu into @pi end close cu
	deallocate cu UPDATE #e1 SET Jml = isnull(t.Jml,0),NE = isnull(NT,0)
	FROM #e1 e LEFT JOIN #t1 t ON UPT = TH
SELECT sum(PK)AS PK,sum(WP)AS WP,sum(J2)AS J2,sum(J4)AS J4,sum(R2)
	AS R2,sum(R4)AS R4,sum(Jml)AS Jml,sum(NE)AS NE INTO #gb FROM #e1
SELECT ''AS UPT,dbo.DSM(PK) AS Pokok,dbo.DSM(WP) AS WP,dbo.DSM(J2) AS J2,
	dbo.DSM(J4) AS J4,dbo.DSM(R2) AS R2,dbo.DSM(R4) AS R4,dbo.DSM(Jml)
	AS Jml,dbo.DSM(NE) AS Nilai,replace(dbo.DSM((case when NE=0 then 0
	else convert(dec(18,2),PK/NE * 100) end)),'.',',') AS Persen,0 AS
	Urut FROM #gb union SELECT UPT,dbo.DSM(PK),dbo.DSM(WP),dbo.DSM(J2),
	dbo.DSM(J4),dbo.DSM(R2),dbo.DSM(R4),dbo.DSM(Jml),dbo.DSM(NE),
	replace(dbo.DSM((case when NE=0 then 0 else convert(dec(18,2),
	PK/NE * 100) end)),'.',','),1 FROM #e1 ORDER BY Urut,UPT DESC
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#e1')DROP TABLE #e1
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#t1')DROP TABLE #t1
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#gb')DROP TABLE #gb
END commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_REKAP_PATUH_BYR]
(@uptb char(4),@bln char(4),@thn varchar(4)) AS begin tran
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#st')DROP TABLE #st
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#bn')DROP TABLE #bn
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pa')DROP TABLE #pa
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pd')DROP TABLE #pd
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r2')DROP TABLE #r2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r4')DROP TABLE #r4
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#np')DROP TABLE #np
DECLARE @b1 char(2),@b2 char(2) SELECT @b1 = left(@bln,2),@b2 = right(@bln,2)
SELECT BendaharaID INTO #bn FROM vw_bend WHERE UPTID IN (select UPTID from
	MsUPT where SS1 LIKE @uptb + '%') SELECT * INTO #st FROM SetoranHist
	WHERE year(TglBayar) = @thn AND (month(TglBayar) between @b1 and @b2)
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir from #st)
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,sum(sp.JmlBayar) AS INI,Keterangan AS
	Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,left(TransID,1) + '1.' +
	jh.NamaJenisPendapatan + (case when left(TransID,1) = '2' then right(TransID,1)
	else '' end) AS JPH,OBN,sp.TglBayar,vwplat,convert(varchar,RodaKend) AS RK,
	year(MasaAwal) AS MA INTO #pa FROM ((((#st sp LEFT JOIN vw_penetapanomzet op
	ON sp.NoKohir = op.NoKohir AND SubKohir = KohirID) LEFT JOIN MsJenisPendapatan
	j ON j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh
	ON j.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir
	= dtl.NoKohir) WHERE left(j.KodeRekening,8) = (select rekpkb from vw_header)
	AND j.FlagBendaBerharga='S' AND BendaharaID IN (select * from #bn)
	GROUP BY j.KodeRekening,Keterangan,vwplat,WPID,TransID,OBN,MasaAwal,
	j.NamaJenisPendapatan,jh.NamaJenisPendapatan,SubKohir,sp.TglBayar,RodaKend
DELETE FROM #pd WHERE NoKohir IN (SELECT NoKohir FROM ((#pa LEFT JOIN
	NomorKohir ON SKP = KohirID) LEFT JOIN SetoranHist ON KohirID =
	SubKohir) WHERE NTPD is null AND right(Keterangan,8)='00000000')
--select distinct WPID,RK,(select top 1 MA from #pa a where
--	a.OBN = p.OBN order by MA) AS MA into #np from #pa p
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
select distinct WPID,RK,(select top 1 MA from #pa a where
	a.OBN = p.OBN order by MA) AS MA into #np from #pa p
SELECT isnull(sum(INI),0) AS INI,(select count(distinct WPID) from #np n where n.MA
	= p.MA and n.RK = p.RK) AS WP,MA INTO #r2 FROM #pa p WHERE RK=2 GROUP BY MA,RK
SELECT isnull(sum(INI),0) AS INI,(select count(distinct WPID) from #np n where n.MA
	= p.MA and n.RK = p.RK) AS WP,MA INTO #r4 FROM #pa p WHERE RK=4 GROUP BY MA,RK
SELECT DISTINCT MA AS UPT,
	isnull((select INI from #r2 r where r.MA = p.MA),0) +
	isnull((select INI from #r4 r where r.MA = p.MA),0) AS Pokok,
	isnull((select WP from #r2 r where r.MA = p.MA),0) +
	isnull((select WP from #r4 r where r.MA = p.MA),0) AS WP,
	isnull((select INI from #r2 r where r.MA = p.MA),0) AS J2,
	isnull((select INI from #r4 r where r.MA = p.MA),0) AS J4,
	isnull((select WP from #r2 r where r.MA = p.MA),0) AS R2,
	isnull((select WP from #r4 r where r.MA = p.MA),0) AS R4,
	0 AS Jml,0 AS Nilai,@uptb AS UPTB FROM #pa p
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#st')DROP TABLE #st
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#bn')DROP TABLE #bn
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pa')DROP TABLE #pa
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pd')DROP TABLE #pd
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r2')DROP TABLE #r2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r4')DROP TABLE #r4
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#np')DROP TABLE #np
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_REKAP_PATUH_WIL]
(@uptb char(4),@bln char(4),@thn varchar(4)) AS begin tran
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#st')DROP TABLE #st
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#bn')DROP TABLE #bn
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pa')DROP TABLE #pa
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pd')DROP TABLE #pd
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r2')DROP TABLE #r2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r4')DROP TABLE #r4
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#np')DROP TABLE #np
DECLARE @b1 char(2),@b2 char(2) SELECT @b1 = left(@bln,2),@b2 = right(@bln,2)
SELECT * INTO #st FROM SetoranHist WHERE year(TglBayar)=@thn AND (month(TglBayar)
between @b1 and @b2) SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN
(select NoKohir from vw_penetapanomzet where NoKohir in (select NoKohir from #st)
	and OwnerSKR in (select UPTID from MsUPT where SS1 = @uptb and LevelUPT = '3'
	and left(KodeUPT,11) in (select kode_badan from vw_header)))
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,sum(sp.JmlBayar) AS INI,Keterangan AS
	Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,left(TransID,1) + '1.' +
	jh.NamaJenisPendapatan + (case when left(TransID,1) = '2' then right(TransID,1)
	else '' end) AS JPH,OBN,sp.TglBayar,vwplat,convert(varchar,RodaKend) AS RK,
	year(MasaAwal) AS MA INTO #pa FROM ((((#st sp LEFT JOIN vw_penetapanomzet op
	ON sp.NoKohir = op.NoKohir AND SubKohir = KohirID) LEFT JOIN MsJenisPendapatan
	j ON j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh
	ON j.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir
	= dtl.NoKohir) WHERE left(j.KodeRekening,8) = (select rekpkb from vw_header)
	AND j.FlagBendaBerharga='S' AND sp.NoKohir IN (select NoKohir from #pd)
	GROUP BY j.KodeRekening,Keterangan,vwplat,RodaKend,WPID,OBN,MasaAwal,
	j.NamaJenisPendapatan,jh.NamaJenisPendapatan,SubKohir,TransID,sp.TglBayar
DELETE FROM #pd WHERE NoKohir IN (SELECT NoKohir FROM ((#pa LEFT JOIN
	NomorKohir ON SKP = KohirID) LEFT JOIN SetoranHist ON KohirID =
	SubKohir) WHERE NTPD is null AND right(Keterangan,8)='00000000')
--select distinct WPID,RK,(select top 1 MA from #pa a where
--	a.OBN = p.OBN order by MA) AS MA into #np from #pa p
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
select distinct WPID,RK,(select top 1 MA from #pa a where
	a.OBN = p.OBN order by MA) AS MA into #np from #pa p
SELECT isnull(sum(INI),0) AS INI,(select count(distinct WPID) from #np n where n.MA
	= p.MA and n.RK = p.RK) AS WP,MA INTO #r2 FROM #pa p WHERE RK=2 GROUP BY MA,RK
SELECT isnull(sum(INI),0) AS INI,(select count(distinct WPID) from #np n where n.MA
	= p.MA and n.RK = p.RK) AS WP,MA INTO #r4 FROM #pa p WHERE RK=4 GROUP BY MA,RK
SELECT DISTINCT MA AS UPT,
	isnull((select INI from #r2 r where r.MA = p.MA),0) +
	isnull((select INI from #r4 r where r.MA = p.MA),0) AS Pokok,
	isnull((select WP from #r2 r where r.MA = p.MA),0) +
	isnull((select WP from #r4 r where r.MA = p.MA),0) AS WP,
	isnull((select INI from #r2 r where r.MA = p.MA),0) AS J2,
	isnull((select INI from #r4 r where r.MA = p.MA),0) AS J4,
	isnull((select WP from #r2 r where r.MA = p.MA),0) AS R2,
	isnull((select WP from #r4 r where r.MA = p.MA),0) AS R4,
	0 AS Jml,0 AS Nilai,@uptb AS UPTB FROM #pa p
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#st')DROP TABLE #st
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#bn')DROP TABLE #bn
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pa')DROP TABLE #pa
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pd')DROP TABLE #pd
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r2')DROP TABLE #r2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r4')DROP TABLE #r4
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#np')DROP TABLE #np
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_REKAP_TGK]
(@uptb varchar(4),@bln char(4),@thn varchar(4),@jns char(1)) AS begin tran
IF @uptb NOT IN (select KotaPropID from MsKotaProp) OR not (@thn between 2016
	and year(getdate())) BEGIN SELECT ''AS UPT,'' AS Pokok,'' AS WP,'' AS J2,
	'' AS J4,'' AS R2,'' AS R4,'' AS Jml,'' AS Nilai,'' AS Persen END
ELSE BEGIN declare @b2 int,@taw int select @b2 = right(@bln,2),@taw = @thn
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#e1')DROP TABLE #e1
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#t1')DROP TABLE #t1
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#gb')DROP TABLE #gb
CREATE TABLE #t1 (Jml int,NT dec(18,0),TH char(4)) CREATE TABLE #e1 (UPT
	varchar(20),PK dec(18,0),WP int,J2 dec(18,0),J4 dec(18,0),R2 dec(18,0),
	R4 dec(18,0),Jml int,NE dec(18,0),UPTB char(4)) if @jns = '1' begin
	insert into #e1 exec SP_CHART_REKAP_TGK_WIL @uptb,@bln,@thn end else
	begin insert into #e1 exec SP_CHART_REKAP_TGK_BYR @uptb,@bln,@thn end
declare @pi varchar(8) declare cu cursor for select Seri from MsSeri
where Seri between 2017 and @thn open cu fetch next from cu into @pi
while @@fetch_status = 0 begin insert into #t1 exec SP_CHART_TARGET_TGK
@uptb,@taw set @taw = @taw-1 fetch next from cu into @pi end close cu
deallocate cu UPDATE #e1 SET Jml = isnull(t.Jml,0),NE = isnull(NT,0)
	FROM #e1 e LEFT JOIN #t1 t ON UPT = TH
SELECT sum(PK)AS PK,sum(WP)AS WP,sum(J2)AS J2,sum(J4)AS J4,sum(R2)
	AS R2,sum(R4)AS R4,sum(Jml)AS Jml,sum(NE)AS NE INTO #gb FROM #e1
SELECT ''AS UPT,dbo.DSM(PK) AS Pokok,dbo.DSM(WP) AS WP,dbo.DSM(J2) AS J2,
	dbo.DSM(J4) AS J4,dbo.DSM(R2) AS R2,dbo.DSM(R4) AS R4,dbo.DSM(Jml)
	AS Jml,dbo.DSM(NE) AS Nilai,replace(dbo.DSM((case when NE=0 then 0
	else convert(dec(18,2),PK/NE * 100) end)),'.',',') AS Persen,0 AS
	Urut FROM #gb union SELECT UPT,dbo.DSM(PK),dbo.DSM(WP),dbo.DSM(J2),
	dbo.DSM(J4),dbo.DSM(R2),dbo.DSM(R4),dbo.DSM(Jml),dbo.DSM(NE),
	replace(dbo.DSM((case when NE=0 then 0 else convert(dec(18,2),
	PK/NE * 100) end)),'.',','),1 FROM #e1 ORDER BY Urut,UPT DESC
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#e1')DROP TABLE #e1
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#t1')DROP TABLE #t1
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#gb')DROP TABLE #gb
END commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_REKAP_TGK_BYR]
(@uptb char(4),@bln char(4),@thn varchar(4)) AS begin tran
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#st')DROP TABLE #st
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#bn')DROP TABLE #bn
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pa')DROP TABLE #pa
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pd')DROP TABLE #pd
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r2')DROP TABLE #r2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r4')DROP TABLE #r4
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#np')DROP TABLE #np
DECLARE @b1 char(2),@b2 char(2) SELECT @b1 = left(@bln,2),@b2 = right(@bln,2)
SELECT BendaharaID INTO #bn FROM vw_bend WHERE UPTID IN (select UPTID from
	MsUPT where SS1 LIKE @uptb + '%') SELECT * INTO #st FROM SetoranHist
	WHERE year(TglBayar) = @thn AND (month(TglBayar) between @b1 and @b2)
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir from #st)
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,sum(sp.JmlBayar) AS INI,Keterangan AS
	Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,left(TransID,1) + '1.' +
	jh.NamaJenisPendapatan + (case when left(TransID,1) = '2' then right(TransID,1)
	else '' end) AS JPH,OBN,sp.TglBayar,vwplat,convert(varchar,RodaKend) AS RK,
	year(MasaAwal) AS MA INTO #pa FROM ((((#st sp LEFT JOIN vw_penetapanomzet op
	ON sp.NoKohir = op.NoKohir AND SubKohir = KohirID) LEFT JOIN MsJenisPendapatan
	j ON j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh
	ON j.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir
	= dtl.NoKohir) WHERE left(j.KodeRekening,8) = (select rekpkb from vw_header)
	AND op.TglJatuhTempo < sp.TglBayar AND op.MasaAkhir < sp.TglBayar
	AND j.FlagBendaBerharga='S' AND BendaharaID IN (select * from #bn)
	GROUP BY j.KodeRekening,Keterangan,vwplat,WPID,TransID,OBN,MasaAwal,
	j.NamaJenisPendapatan,jh.NamaJenisPendapatan,SubKohir,sp.TglBayar,RodaKend
DELETE FROM #pd WHERE NoKohir IN (SELECT s.NoKohir FROM ((#pa p LEFT JOIN
	NomorKohir n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID
	= s.SubKohir) WHERE NTPD is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
select distinct WPID,RK,(select top 1 MA from #pa a where
	a.OBN = p.OBN order by MA) AS MA into #np from #pa p
SELECT isnull(sum(INI),0) AS INI,(select count(distinct WPID) from #np n where n.MA
	= p.MA and n.RK = p.RK) AS WP,MA INTO #r2 FROM #pa p WHERE RK=2 GROUP BY MA,RK
SELECT isnull(sum(INI),0) AS INI,(select count(distinct WPID) from #np n where n.MA
	= p.MA and n.RK = p.RK) AS WP,MA INTO #r4 FROM #pa p WHERE RK=4 GROUP BY MA,RK
SELECT DISTINCT MA AS UPT,
	isnull((select INI from #r2 r where r.MA = p.MA),0) +
	isnull((select INI from #r4 r where r.MA = p.MA),0) AS Pokok,
	isnull((select WP from #r2 r where r.MA = p.MA),0) +
	isnull((select WP from #r4 r where r.MA = p.MA),0) AS WP,
	isnull((select INI from #r2 r where r.MA = p.MA),0) AS J2,
	isnull((select INI from #r4 r where r.MA = p.MA),0) AS J4,
	isnull((select WP from #r2 r where r.MA = p.MA),0) AS R2,
	isnull((select WP from #r4 r where r.MA = p.MA),0) AS R4,
	0 AS Jml,0 AS Nilai,@uptb AS UPTB FROM #pa p
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#st')DROP TABLE #st
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#bn')DROP TABLE #bn
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pa')DROP TABLE #pa
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pd')DROP TABLE #pd
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r2')DROP TABLE #r2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r4')DROP TABLE #r4
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#np')DROP TABLE #np
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_REKAP_TGK_WIL]
(@uptb char(4),@bln char(4),@thn varchar(4)) AS begin tran
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#st')DROP TABLE #st
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#bn')DROP TABLE #bn
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pa')DROP TABLE #pa
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pd')DROP TABLE #pd
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r2')DROP TABLE #r2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r4')DROP TABLE #r4
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#np')DROP TABLE #np
DECLARE @b1 char(2),@b2 char(2) SELECT @b1 = left(@bln,2),@b2 = right(@bln,2)
SELECT * INTO #st FROM SetoranHist WHERE year(TglBayar)=@thn AND (month(TglBayar)
between @b1 and @b2) SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN
(select NoKohir from vw_penetapanomzet where NoKohir in (select NoKohir from #st)
	and OwnerSKR in (select UPTID from MsUPT where SS1 = @uptb and LevelUPT = '3'
	and left(KodeUPT,11) in (select kode_badan from vw_header)))
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,sum(sp.JmlBayar) AS INI,Keterangan AS
	Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,left(TransID,1) + '1.' +
	jh.NamaJenisPendapatan + (case when left(TransID,1) = '2' then right(TransID,1)
	else '' end) AS JPH,OBN,sp.TglBayar,vwplat,convert(varchar,RodaKend) AS RK,
	year(MasaAwal) AS MA INTO #pa FROM ((((#st sp LEFT JOIN vw_penetapanomzet op
	ON sp.NoKohir = op.NoKohir AND SubKohir = KohirID) LEFT JOIN MsJenisPendapatan
	j ON j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh
	ON j.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir
	= dtl.NoKohir) WHERE left(j.KodeRekening,8) = (select rekpkb from vw_header)
	AND op.TglJatuhTempo < sp.TglBayar AND op.MasaAkhir < sp.TglBayar AND
	j.FlagBendaBerharga='S' AND sp.NoKohir IN (select NoKohir from #pd)
	GROUP BY j.KodeRekening,Keterangan,vwplat,RodaKend,WPID,OBN,MasaAwal,
	j.NamaJenisPendapatan,jh.NamaJenisPendapatan,SubKohir,TransID,sp.TglBayar
DELETE FROM #pd WHERE NoKohir IN (SELECT s.NoKohir FROM ((#pa p LEFT JOIN NomorKohir
	n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
select distinct WPID,RK,(select top 1 MA from #pa a where
	a.OBN = p.OBN order by MA) AS MA into #np from #pa p
SELECT isnull(sum(INI),0) AS INI,(select count(distinct WPID) from #np n where n.MA
	= p.MA and n.RK = p.RK) AS WP,MA INTO #r2 FROM #pa p WHERE RK=2 GROUP BY MA,RK
SELECT isnull(sum(INI),0) AS INI,(select count(distinct WPID) from #np n where n.MA
	= p.MA and n.RK = p.RK) AS WP,MA INTO #r4 FROM #pa p WHERE RK=4 GROUP BY MA,RK
SELECT DISTINCT MA AS UPT,
	isnull((select INI from #r2 r where r.MA = p.MA),0) +
	isnull((select INI from #r4 r where r.MA = p.MA),0) AS Pokok,
	isnull((select WP from #r2 r where r.MA = p.MA),0) +
	isnull((select WP from #r4 r where r.MA = p.MA),0) AS WP,
	isnull((select INI from #r2 r where r.MA = p.MA),0) AS J2,
	isnull((select INI from #r4 r where r.MA = p.MA),0) AS J4,
	isnull((select WP from #r2 r where r.MA = p.MA),0) AS R2,
	isnull((select WP from #r4 r where r.MA = p.MA),0) AS R4,
	0 AS Jml,0 AS Nilai,@uptb AS UPTB FROM #pa p
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#st')DROP TABLE #st
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#bn')DROP TABLE #bn
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pa')DROP TABLE #pa
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pd')DROP TABLE #pd
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r2')DROP TABLE #r2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#r4')DROP TABLE #r4
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#np')DROP TABLE #np
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_TARGET_PATUH]
(@uptb char(4),@thn varchar(4)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pr')DROP TABLE #pr
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u1')DROP TABLE #u1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u2')DROP TABLE #u2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u4')DROP TABLE #u4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ut')DROP TABLE #ut
SELECT convert(varchar,WPID) AS WPID,ObyekBadanID,PlatID,AkhirSKP,Jenis,Tipe AS
	TP,convert(varchar,ThnBuat) AS TH,isnull(GunaID,'02') AS GunaID,MerkID AS MR,
dbo.REP(Jenis) AS JT,ObyekBadanNo INTO #u1 FROM esam_2024.dbo.vw_obyekbadan v
	WHERE AkhirSKP is not null and left(KecamatanBadan,2) = right(@uptb,2) and
	left(KodeRekening,8) = (select rekpkb from vw_header) and Insidentil = 'N'
	and year(AkhirSKP) = @thn
SELECT * INTO #pr FROM esam_2024.dbo.vw_progresif WHERE ObyekBadanNo IN (select ObyekBadanNo from #u1)
SELECT *,isnull((select top 1 Progresif from #pr p where u.ObyekBadanNo = p.ObyekBadanNo),0)
	AS PR INTO #u2 FROM #u1 u
SELECT * INTO #ut FROM esam_2024.dbo.MsTarifKompleks WHERE MerkID + Tipe +
	JenisTarif + convert(varchar,ThnBuat) IN (select MR + TP + JT + TH from #u2)
SELECT convert(dec(18,0),isnull((dbo.HITGK_PATUH(ObyekBadanNo,PlatID,GunaID,
AkhirSKP,isnull((select top 1 TarifID from #ut where MerkID=MR and Tipe=TP and
	ThnBuat=TH and JenisTarif=JT),0),isnull((select top 1 NilaiTarif from #ut
	where MerkID=MR and Tipe=TP and ThnBuat=TH and JenisTarif = JT),0),PR)),0))
	AS POKOK,WPID INTO #u4 FROM #u2
SELECT isnull((select count(distinct WPID) from #u4),0) AS Jml,
	isnull((select sum(POKOK) from #u4),0) AS Nilai,@thn AS THN
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pr')DROP TABLE #pr
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u1')DROP TABLE #u1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u2')DROP TABLE #u2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u4')DROP TABLE #u4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ut')DROP TABLE #ut
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_TARGET_TGK]
(@uptb char(4),@thn varchar(4)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u') DROP TABLE #u
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u2')DROP TABLE #u2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u4')DROP TABLE #u4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ut')DROP TABLE #ut
SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,dbo.REP(Jenis) AS JNS,Jenis AS DET_JENIS,
	ObyekBadanNo INTO #u FROM esam_2025.dbo.MsWPData d WHERE AkhirSKP is not
	NULL and Insidentil = 'N' and left(KecamatanBadan,2) = right(@uptb,2) and
	year(AkhirSKP) = @thn
SELECT WPID,RodaKend,ObyekBadanID,UsahaBadan,KodeRekening,PlatID,AkhirSKP,
isnull(GunaID,'02') AS GunaID,AwalSKP INTO #u2 FROM esam_2025.dbo.vw_obyekbadan
	WHERE left(KodeRekening,8) = (select rekpkb from vw_header) AND WPID IN
	(select WPID from #u)
SELECT * INTO #ut FROM esam_2025.dbo.MsTarifKompleks WHERE MerkID + Tipe +
	JenisTarif + convert(varchar,ThnBuat) IN (select MerkID + Tipe + JNS +
	convert(varchar,ThnBuat) from #u)
SELECT ObyekBadanID,t.Jenis,UsahaBadan,dbo.VNP(ObyekBadanNo) AS NOPOL,
convert(varchar,t.WPID) AS WPID,RodaKend,DET_JENIS,KodeRekening,PlatID,
	--convert(dec(18,0),isnull((dbo.HITGK_TH(ObyekBadanNo,
	--PlatID,GunaID,AkhirSKP,isnull((select top 1 TarifID from #ut w where
	--w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and
	--JenisTarif = JNS),0),isnull((select top 1 NilaiTarif from #ut w where
	--w.MerkID = t.MerkID AND w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and
	--JenisTarif = JNS),0))),0)) 
	0 AS POKOK INTO #u4 FROM #u2 b LEFT JOIN #u t ON b.WPID = t.WPID
SELECT isnull((select count(distinct WPID) from #u4),0) AS Jml,
	isnull((select sum(POKOK) from #u4),0) AS Nilai,@thn AS THN
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u') DROP TABLE #u
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u2')DROP TABLE #u2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u4')DROP TABLE #u4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ut')DROP TABLE #ut
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_TARGET_TGK_DET]
(@uptb char(4),@thn varchar(4)) AS begin tran
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='##u') DROP TABLE ##u
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='##u2')DROP TABLE ##u2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='##u4')DROP TABLE ##u4
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='##np')DROP TABLE ##np
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='##ut')DROP TABLE ##ut
declare @qry nvarchar(4000),@tqy char(4)
SET @tqy = convert(varchar,(convert(int,@thn)-1))
SET @qry = 'SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,dbo.REP(Jenis) AS JNS,Jenis
AS DET_JENIS,ObyekBadanNo INTO ##u FROM esam_' +@tqy+ '.dbo.MsWPData d WHERE
AkhirSKP is not null and Insidentil=''N'' and left(KecamatanBadan,2) = right('
+@uptb+',2) and year(AkhirSKP)='+@thn exec sys.sp_executesql @qry
SET @qry = 'SELECT WPID,RodaKend,ObyekBadanID,UsahaBadan,KodeRekening,PlatID,
AkhirSKP,isnull(GunaID,''02'') AS GunaID,AwalSKP INTO ##u2 FROM esam_' +@tqy+
'.dbo.vw_obyekbadan WHERE left(KodeRekening,8)=(select rekpkb from vw_header)
AND WPID IN (select WPID from ##u)' exec sys.sp_executesql @qry
SET @qry = 'SELECT * INTO ##ut FROM esam_' +@tqy+ '.dbo.MsTarifKompleks WHERE
MerkID+Tipe+JenisTarif + convert(varchar,ThnBuat) IN (select MerkID+Tipe+JNS+
convert(varchar,ThnBuat) from ##u)' exec sys.sp_executesql @qry
SELECT ObyekBadanID,t.Jenis,UsahaBadan,dbo.VNP(ObyekBadanNo) AS NOPOL,
	convert(varchar,t.WPID) AS WPID,RodaKend,DET_JENIS,KodeRekening,
	PlatID,convert(dec(18,0),isnull((dbo.HITGK_TH(ObyekBadanNo,PlatID,
	GunaID,AkhirSKP,isnull((select top 1 TarifID from ##ut w where
w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and
JenisTarif = JNS),0),isnull((select top 1 NilaiTarif from ##ut w where
w.MerkID = t.MerkID AND w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and
	JenisTarif = JNS),0))),0)) AS POKOK,GunaID INTO ##u4 FROM ##u2 b
	LEFT JOIN ##u t ON b.WPID = t.WPID
SELECT count(distinct WPID) AS Fisik,'R' + dbo.DSM(RodaKend) AS Roda,GunaID,
(select replace(SingkatUPT,'UPTD P2D ','') from MsUPT where SS1=@uptb and
	LevelUPT='3' and left(KodeUPT,11) in (select kode_badan from vw_header))
	AS Wilayah,sum(POKOK) AS Rp,PlatID AS TNKB INTO ##np
	FROM ##u4 GROUP BY GunaID,RodaKend,PlatID
SELECT @thn AS Tahun,Wilayah,Roda,TNKB,Guna AS Kepemilikan,Fisik,
	convert(dec(18,0),Rp) AS Pokok FROM ##np n LEFT JOIN MsGuna g
	ON n.GunaID = g.GunaID ORDER BY Roda desc,TNKB
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='##u') DROP TABLE ##u
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='##u2')DROP TABLE ##u2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='##u4')DROP TABLE ##u4
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='##np')DROP TABLE ##np
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='##ut')DROP TABLE ##ut
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_TGK]
(@uptb varchar(4),@bln char(4),@thn varchar(4),@jns char(1)) AS
begin tran IF @jns IN ('1','2') BEGIN if @jns+@uptb = '1' begin
exec SP_CHART_TGK_BYR @uptb,@bln,@thn,'N' end else begin
exec SP_CHART_TGK_WIL @uptb,@bln,@thn,@jns end END ELSE BEGIN
exec SP_CHART_TGK_BYR @uptb,@bln,@thn,@jns END commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_TGK_BYR]
(@uptb varchar(4),@bln char(4),@thn varchar(4),@jns char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h1') DROP TABLE #h1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h2') DROP TABLE #h2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
DECLARE @b1 char(2),@b2 char(2) SELECT @b1 = left(@bln,2),@b2 = right(@bln,2)
SELECT BendaharaID INTO #bn FROM vw_bend WHERE UPTID IN (select UPTID from MsUPT where
	SS1 LIKE @uptb + '%') SELECT * INTO #st FROM SetoranHist WHERE year(TglBayar)=@thn
	AND (month(TglBayar) between @b1 and @b2)
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir from #st)
SELECT WPID,j.KodeRekening AS REK,'P'AS JNS,sum(sp.JmlBayar) AS INI,Keterangan AS Notice,
SubKohir AS SKP,j.NamaJenisPendapatan AS JP,left(TransID,1) +'1.'+ jh.NamaJenisPendapatan
	+ (case when left(TransID,1) = '2' then right(TransID,1) else '' end) AS JPH,OBN,
	sp.TglBayar,vwplat,convert(varchar,RodaKend) AS RK INTO #pa FROM ((((#st sp
	LEFT JOIN vw_penetapanomzet op
ON sp.NoKohir = op.NoKohir and sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j
	ON j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID
	= jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) WHERE
	j.KodeRekening LIKE '4.1.1.01%' AND op.TglJatuhTempo < sp.TglBayar AND op.MasaAkhir
	< sp.TglBayar AND j.FlagBendaBerharga='S' AND BendaharaID IN (select * from #bn)
	GROUP BY j.KodeRekening,Keterangan,vwplat,WPID,j.NamaJenisPendapatan,
	OBN,jh.NamaJenisPendapatan,SubKohir,TransID,sp.TglBayar,RodaKend
DELETE FROM #pd WHERE NoKohir IN (SELECT s.NoKohir FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD
	is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP
	= n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null
	AND right(Keterangan,8)='00000000')
SELECT DISTINCT OBN,TglBayar,RK INTO #h1 FROM #pa SELECT count(OBN) AS Jml,
	TglBayar INTO #h2 FROM #h1 GROUP BY TglBayar if @jns in ('N') begin
	SELECT 2 AS RK,count(OBN) AS Jml,TglBayar INTO #rk FROM #h1 WHERE RK='2'
		GROUP BY TglBayar union SELECT 4,count(OBN),TglBayar FROM #h1 WHERE
		RK='4' GROUP BY TglBayar
	SELECT sum(INI) AS Pokok,
	(select Jml from #h2 h where h.TglBayar = p.TglBayar) AS WP,TglBayar,0 AS Urut,
	isnull((select Jml from #rk h where h.TglBayar = p.TglBayar and RK=2),0) AS J2,
	isnull((select Jml from #rk h where h.TglBayar = p.TglBayar and RK=4),0) AS J4,
isnull((select sum(INI) from #pa h where h.TglBayar=p.TglBayar and RK='2'),0)AS R2,
isnull((select sum(INI) from #pa h where h.TglBayar=p.TglBayar and RK='4'),0)AS R4
	FROM #pa p GROUP BY TglBayar union
	SELECT sum(INI),(select sum(Jml) from #h2),null,1,
		isnull((select sum(Jml) from #rk h where RK=2),0),
		isnull((select sum(Jml) from #rk h where RK=4),0),
		isnull((select sum(INI) from #pa where RK='2'),0),
		isnull((select sum(INI) from #pa where RK='4'),0)
	FROM #pa ORDER BY Urut desc,TglBayar end
else if @jns in ('F') begin DECLARE @upt varchar(50) SET @upt =
	(case when @uptb <> '' then (select Kota from MsKotaProp where KotaPropID
	= @uptb) else (select jenis_pemda + ' ' + namaprop from vw_header) end)
DECLARE @d1 datetime,@d2 datetime
SET @d1 = convert(datetime,@thn+'-'+@b1+'-01' )
SET @d2 = convert(datetime,@thn+'-'+@b2+'-01' )
SELECT day(TglBayar) AS TGL,(select Jml from #h2 h where h.TglBayar = p.TglBayar)
	AS WP,replace(dbo.TGL(@d1,'X'),@thn,'') + (case when @b1 = @b2 then @thn else
	's.d. ' + dbo.TGL(@d2,'X') end) AS BLN,@upt AS UPT
	FROM #pa p GROUP BY TglBayar ORDER BY TglBayar end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h1') DROP TABLE #h1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h2') DROP TABLE #h2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
commit tran;

CREATE PROCEDURE [dbo].[SP_CHART_TGK_WIL]
(@uptb varchar(4),@bln char(4),@thn varchar(4),@jns char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h1') DROP TABLE #h1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h2') DROP TABLE #h2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
DECLARE @b1 char(2),@b2 char(2) SELECT @b1 = left(@bln,2),@b2 = right(@bln,2)
SELECT * INTO #st FROM SetoranHist WHERE year(TglBayar) = @thn AND (month(TglBayar)
	between @b1 and @b2) SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN
	(select NoKohir from vw_penetapanomzet where NoKohir in (select NoKohir from #st)
		and OwnerSKR in (select UPTID from MsUPT where SS1 = @uptb and LevelUPT = '3'
		and left(KodeUPT,11) in (select kode_badan from vw_header)))
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,sum(sp.JmlBayar) AS INI,Keterangan
	AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,left(TransID,1) + '1.' +
	jh.NamaJenisPendapatan + (case when left(TransID,1) = '2' then right(TransID,1)
	else '' end) AS JPH,OBN,sp.TglBayar,vwplat,convert(varchar,RodaKend) AS RK
INTO #pa FROM ((((#st sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir
	AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening
	= op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID =
	jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir)
	WHERE j.KodeRekening LIKE '4.1.1.01%' AND op.TglJatuhTempo < sp.TglBayar AND
	op.MasaAkhir < sp.TglBayar AND j.FlagBendaBerharga='S' AND sp.NoKohir IN
(select NoKohir from #pd) GROUP BY j.KodeRekening,Keterangan,vwplat,RodaKend,WPID,
	j.NamaJenisPendapatan,OBN,jh.NamaJenisPendapatan,SubKohir,TransID,sp.TglBayar
DELETE FROM #pd WHERE NoKohir IN (SELECT s.NoKohir FROM ((#pa p LEFT JOIN NomorKohir
	n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
SELECT DISTINCT OBN,TglBayar,RK INTO #h1 FROM #pa SELECT count(OBN) AS Jml,
	TglBayar INTO #h2 FROM #h1 GROUP BY TglBayar if @jns in ('1') begin
	SELECT 2 AS RK,count(OBN) AS Jml,TglBayar INTO #rk FROM #h1 WHERE RK='2'
		GROUP BY TglBayar union SELECT 4,count(OBN),TglBayar FROM #h1 WHERE
		RK='4' GROUP BY TglBayar
	SELECT sum(INI) AS Pokok,
	(select Jml from #h2 h where h.TglBayar = p.TglBayar) AS WP,TglBayar,0 AS Urut,
	isnull((select Jml from #rk h where h.TglBayar = p.TglBayar and RK=2),0) AS J2,
	isnull((select Jml from #rk h where h.TglBayar = p.TglBayar and RK=4),0) AS J4,
isnull((select sum(INI) from #pa h where h.TglBayar=p.TglBayar and RK='2'),0)AS R2,
isnull((select sum(INI) from #pa h where h.TglBayar=p.TglBayar and RK='4'),0)AS R4
	FROM #pa p GROUP BY TglBayar union
	SELECT sum(INI),(select sum(Jml) from #h2),null,1,
		isnull((select sum(Jml) from #rk h where RK=2),0),
		isnull((select sum(Jml) from #rk h where RK=4),0),
		isnull((select sum(INI) from #pa where RK='2'),0),
		isnull((select sum(INI) from #pa where RK='4'),0)
	FROM #pa ORDER BY Urut desc,TglBayar end
else if @jns in ('2') begin DECLARE @upt varchar(50) SET @upt =
	(case when @uptb <> '' then (select Kota from MsKotaProp where KotaPropID
	= @uptb) else (select jenis_pemda + ' ' + namaprop from vw_header) end)
DECLARE @d1 datetime,@d2 datetime
SET @d1 = convert(datetime,@thn+'-'+@b1+'-01' )
SET @d2 = convert(datetime,@thn+'-'+@b2+'-01' )
SELECT day(TglBayar) AS TGL,(select Jml from #h2 h where h.TglBayar = p.TglBayar)
	AS WP,replace(dbo.TGL(@d1,'X'),@thn,'') + (case when @b1 = @b2 then @thn else
	's.d. ' + dbo.TGL(@d2,'X') end) AS BLN,@upt AS UPT
	FROM #pa p GROUP BY TglBayar ORDER BY TglBayar end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h1') DROP TABLE #h1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h2') DROP TABLE #h2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
commit tran;

CREATE PROCEDURE [dbo].[SP_DAFT_TEGURAN]
(@idtahu varchar(3),@idstj varchar(3),@idbuat varchar(3),@badan1 varchar(100),@pemda1
varchar(100),@alamat1 varchar(100),@telepon1 varchar(100),@bulan1 varchar(100),@tgllap1
varchar(100),@kota1 varchar(100),@bln varchar(2),@thn varchar(4),@id varchar(100),@nama
varchar(100),@alamat varchar(100),@npwpd varchar(100),@tgljt varchar(100),@kohirid
varchar(100),@tgltetap varchar(100)) AS
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab1') DROP TABLE #tab1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab2') DROP TABLE #tab2
DECLARE @jbt varchar(100),@nmt varchar(50),@npt varchar(50),@jbs varchar(100),@nms
	varchar(50),@nps varchar(50),@jbb varchar(100),@nmb varchar(50),@npb varchar(50)
SELECT @jbt = isnull(Jabatan,''),@nmt = isnull(Nama,''),@npt = isnull(NIP,'') FROM MsPegawai
	WHERE PegawaiID = @idtahu SELECT @jbs = isnull(Jabatan,''),@nms = isnull(Nama,''),@nps =
	isnull(NIP,'') FROM MsPegawai WHERE PegawaiID = @idstj SELECT @jbb = isnull(Jabatan,''),
	@nmb = isnull(Nama,''),@npb = isnull(NIP,'') FROM MsPegawai WHERE PegawaiID = @idbuat
SELECT ObyekBadanNo,HarusBayar,JBayar,TglBayar,s.KohirID,NoUrut,NoSurat,TglSurat INTO #tab1
	FROM SuratTeguranHist s LEFT JOIN vw_penetapanomzet o ON s.KohirID = o.KohirID
	WHERE year(TglSurat)=@thn AND month(TglSurat)=@bln AND ObyekBadanNo IS NOT NULL
SELECT sum(HarusBayar)-sum(JBayar) AS Lunas,KohirID INTO #tab2 FROM #tab1 GROUP BY KohirID
SELECT DISTINCT (CASE WHEN Lunas=0 THEN TglBayar ELSE NULL END) AS DET_TGLLUNAS,TglSurat
	AS DET_TGLINI,NoSurat AS DET_NOINI,Lunas AS DET_TUNGGAK,NamaBadan AS DET_NAMA,
	(select top 1 vw_al_usaha from vw_obyekbadan w where w.ObyekBadanID = b.ObyekBadanID)
	AS DET_ALAMAT,a.ObyekBadanNo AS DET_NPWPD,a.KohirID AS DET_KET,NULL AS DET_TGLSEB,
	'' AS DET_NOSEB,@jbt AS JAB_TAHU,@nmt AS NM_TAHU,@npt AS NIP_TAHU,@jbs AS JAB_STJ,
	@nms AS NM_STJ,@nps AS NIP_STJ,@jbb AS JAB_BUAT,@nmb AS NM_BUAT,@npb AS NIP_BUAT
	FROM ((#tab1 a LEFT JOIN #tab2 c ON a.KohirID = c.KohirID) LEFT JOIN MsObyekBadan
	b ON a.ObyekBadanNo = b.ObyekBadanNo) ORDER BY DET_KET,DET_NOINI
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab1') DROP TABLE #tab1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab2') DROP TABLE #tab2;

CREATE PROCEDURE [dbo].[SP_DASH_MALUT]
(@upt varchar(5),@tgl datetime,@blth char(6),@level int) AS begin tran
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#year') DROP TABLE #year
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#hari') DROP TABLE #hari
if @upt = '8200' begin SET @upt = '' end
if @blth = '' and @level = 0 begin create table #hari (Urut int,Judul varchar(50),
	Pokok varchar(30),Denda varchar(30),Jumlah varchar(30)) insert into #hari
	exec SP_REKAP_TV @upt,@tgl,1 delete from #hari where Urut not in (1,2,4)
	SELECT (case when @upt='' then (select 'Provinsi '+namaprop from vw_header)
	else (select Kota from MsKotaProp where KotaPropID=@upt) end) AS Wilayah,
	Judul,Pokok,Denda,Jumlah FROM #hari ORDER BY Urut end
else begin declare @bl int,@th char(4) SELECT @bl = convert(int,left(@blth,2)),
	@th = right(@blth,4) SELECT @upt = UPTID FROM MsUPT WHERE left(KodeUPT,11)
	IN (select kode_badan from vw_header) AND SS1=@upt
	create table #year (REK varchar(200),NMREK varchar(200),INI dec,SDSEB dec,
	SDINI dec,TRG dec,JSEB int,JINI int,HEAD varchar(5),FLAG varchar(50),PARENT
	varchar(50),PREFIX varchar(50),JAB varchar(1),NAMA varchar(1),NIP varchar(1),
	PKT varchar(1),KOTA varchar(200),IBU varchar(50)) insert into #year
exec SP_LRPPD_DAERAH 'P','','','',@upt,'','','','B',@th,'','',1,@bl,null,null,@th
delete from #year where NMREK='JUMLAH' or HEAD='M' or NMREK like '%alat%berat%'
	if @level = 4 begin delete from #year where HEAD = 'D' and PARENT <> '' end
SELECT KOTA AS Wilayah,(case when REK='X' then '' else isnull((select top 1
	REKSIPD from MATANGD where KDPER = REK),REK) end) AS Rekening,NMREK AS Uraian,
	dbo.DSM(TRG) AS [Target],dbo.DSM(SDSEB) AS SdBulanLalu,dbo.DSM(INI) AS BulanIni,
	dbo.DSM(SDINI) AS SdBulanIni,replace(dbo.DSM(convert(dec(18,2),(case when TRG=0
	then 0 else (case when SDINI=0 then 0 else SDINI/TRG * 100 end) end))),'.',',')
	AS Persentase FROM #year ORDER BY REK end
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#year') DROP TABLE #year
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#hari') DROP TABLE #hari
commit tran;

CREATE PROCEDURE [dbo].[SP_DEL_DATA]
(@s1 varchar(8),@s2 varchar(8),@s3 varchar(8),@s4 varchar(8),
@b1 int,@b2 int,@b3 int,@b4 int,@user varchar(20)) AS begin tran
INSERT INTO HistPendataanByOmzetDtl (SPT,NoUrut,NoKohir,Lokasi,TransID,Ket1,
	UsahaID,TarifPajak,[Status],UserUpd,DateUpd,HistID,UserUpdHist,DateUpdHist)
SELECT *,'spt',@user,getdate() FROM PendataanByOmzetDtl WHERE SPT IN (@s1,@s2,@s3,@s4)
DELETE FROM PendataanByOmzetDtl WHERE SPT IN (@s1,@s2,@s3,@s4)
INSERT INTO HistPendataanByOmzet (SPT,ObyekBadanID,TglPendataan,MasaAwal,MasaAkhir,
	UrutTgl,JmlOmzetAwal,TarifPajak,[Owner],FlowID,[Status],UserUpd,DateUpd,HistID,
	UserUpdHist,DateUpdHist) SELECT *,'spt',@user,getdate() FROM PendataanByOmzet
	WHERE SPT IN (@s1,@s2,@s3,@s4)
DELETE FROM PendataanByOmzet WHERE SPT IN (@s1,@s2,@s3,@s4) DECLARE @cek int
SET @cek = (select isnull((select top 1 ObyekBadanID from PendataanByOmzet
	where ObyekBadanID = @b1),0)) if @cek = 0 begin UPDATE MsWP
	SET TglPendataan = null WHERE ObyekBadanID = @b1 end
SET @cek = (select isnull((select top 1 ObyekBadanID from PendataanByOmzet
	where ObyekBadanID = @b2),0)) if @cek = 0 begin UPDATE MsWP
	SET TglPendataan = null WHERE ObyekBadanID = @b2 end
SET @cek = (select isnull((select top 1 ObyekBadanID from PendataanByOmzet
	where ObyekBadanID = @b3),0)) if @cek = 0 begin UPDATE MsWP
	SET TglPendataan = null WHERE ObyekBadanID = @b3 end
SET @cek = (select isnull((select top 1 ObyekBadanID from PendataanByOmzet
	where ObyekBadanID = @b4),0)) if @cek = 0 begin UPDATE MsWP
	SET TglPendataan = null WHERE ObyekBadanID = @b4 end
commit tran;

CREATE PROCEDURE [dbo].[SP_DEL_KOHIR]
(@kohir varchar(8),@ob int,@base char(1),@awal datetime,@akhir datetime,@urut int,
@user varchar(20)) AS begin transaction DECLARE @id1 varchar(8),@cek int
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#delsp') DROP TABLE #delsp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#delnk') DROP TABLE #delnk
SET @id1 = (select top 1 KohirID from PenetapanByOmzet where NoKohir = @kohir)
SELECT DISTINCT NoKohir INTO #delnk FROM PenetapanByOmzet WHERE KohirID = @id1
SELECT DISTINCT SPT INTO #delsp FROM PendataanByOmzet WHERE SPT IN (select distinct
	SPT from PendataanByOmzetDtl where NoKohir in (select NoKohir from #delnk))
INSERT INTO HistPendataanByOmzet (SPT,ObyekBadanID,TglPendataan,MasaAwal,MasaAkhir,
	UrutTgl,JmlOmzetAwal,TarifPajak,[Owner],FlowID,[Status],UserUpd,DateUpd,HistID,
	UserUpdHist,DateUpdHist) SELECT *,'skp',@user,getdate() FROM PendataanByOmzet
	WHERE SPT IN (select SPT from #delsp)
INSERT INTO HistPendataanByOmzetDtl (SPT,NoUrut,NoKohir,Lokasi,TransID,Ket1,UsahaID,
	TarifPajak,[Status],UserUpd,DateUpd,HistID,UserUpdHist,DateUpdHist) SELECT *,'skp',
	@user,getdate() FROM PendataanByOmzetDtl WHERE SPT IN (select SPT from #delsp)
INSERT INTO HistPenetapanByOmzet (NoKohir,KohirID,ObyekBadanID,TglPenetapan,TglJatuhTempo,
	MasaAwal,MasaAkhir,UrutTgl,JmlOmzetAwal,TarifPajak,Denda,Kenaikan,IsPaid,TglBayar,
	JmlBayar,TglKurangBayar,JmlKurangBayar,JmlPeringatan,FlowID,[Status],UserUpd,DateUpd,
	OpsID,OpsProv,OpsKota,DendaOpsProv,DendaOpsKota,HistID,UserUpdHist,DateUpdHist)
	SELECT *,'skp',@user,getdate() FROM PenetapanByOmzet WHERE KohirID = @id1
INSERT INTO HistNomorKohir (KohirID,MasaAwal,MasaAkhir,TglPenetapan,Penagih,WPID,
	TglKurangBayar,KohirKet,[Owner],SKRUPT,ValidJR,ValidPol,UserUpd,DateUpd,NTPD,
	TglNTPD,KodeBank,HistID,UserUpdHist,DateUpdHist) SELECT *,'skp',@user,getdate()
	FROM NomorKohir WHERE KohirID = @id1
DELETE FROM PendataanByOmzetDtl WHERE SPT IN (select SPT from #delsp)
DELETE FROM PendataanByOmzet WHERE SPT IN (select SPT from #delsp)
DELETE FROM PenetapanByOmzet WHERE KohirID = @id1
DELETE FROM NomorKohir WHERE KohirID = @id1
SET @cek = (select top 1 ObyekBadanID from PendataanByOmzet where ObyekBadanID = @ob)
if @cek is null begin UPDATE MsWP SET TglPendataan = null WHERE ObyekBadanID = @ob end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#delsp') DROP TABLE #delsp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#delnk') DROP TABLE #delnk
commit transaction;

CREATE PROCEDURE [dbo].[SP_DJR]
(@tgl datetime,@lok char(4)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#a') DROP TABLE #a
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b') DROP TABLE #b
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#c') DROP TABLE #c
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#d') DROP TABLE #d
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#e') DROP TABLE #e
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m') DROP TABLE #m
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pp')DROP TABLE #pp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd')DROP TABLE #pd
SELECT BendaharaID INTO #b FROM ((MsBendahara b LEFT JOIN MsPegawai p ON b.PegawaiID
	= p.PegawaiID) LEFT JOIN MsUPT u ON p.UPTID = u.UPTID) WHERE SS1 = @lok
DECLARE @rek char(8),@n char(7),@kdJR char(6) SELECT @rek=left(jasaraharja,8) FROM vw_header
SELECT TOP 1 @kdJR = KodeSKPD FROM MsUPT WHERE KodeUPT LIKE '9.99.00.02%' AND SS1 = @lok
SELECT OBN,s.TglBayar,vwplat,vwjnskend,SubKohir,FlowID,MasaAwal,MasaAkhir,TglPenetapan,vw_eks,
MerkID,Cylinder,BBMID,vwau,ThnBuat,Rangka,Mesin,o.NamaBadan,Warna,NoKTP,NoTelpBadan,o.WPID,
	o.Jenis,ModelID INTO #a FROM ((SetoranHist s LEFT JOIN vw_penetapanomzet o ON s.NoKohir
	= o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN MsWPData b ON o.WPID = b.WPID) WHERE
	BendaharaID IN (select * from #b) AND s.TglBayar=@tgl AND left(o.KodeRekening,8)=@rek
DELETE FROM #a WHERE SubKohir IN (SELECT p.SubKohir FROM ((#a p LEFT JOIN NomorKohir n ON
	p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD
	is null AND right(Keterangan,8)='00000000')
SELECT DISTINCT OBN,TglBayar,vwplat,vwjnskend,vw_eks,MerkID,Cylinder,BBMID,vwau,ThnBuat,
(select top 1 TglPenetapan from #a a where a.OBN = d.OBN order by MasaAkhir desc)AS TglPenetapan,
	(select top 1 FlowID   from #a a where a.OBN = d.OBN order by MasaAkhir desc)AS FlowID,
	(select top 1 SubKohir from #a a where a.OBN = d.OBN order by MasaAkhir desc)AS SubKohir,
	(select top 1 MasaAwal from #a a where a.OBN = d.OBN order by MasaAkhir desc)AS MasaAwal,
	(select top 1 MasaAkhir from #a a where a.OBN= d.OBN order by MasaAkhir desc)AS MasaAkhir,
	Rangka,Mesin,NamaBadan,Warna,NoKTP,NoTelpBadan,WPID,Jenis,(select top 1 rtrim(right(left(
		NamaJenisPendapatan,6),2)) from vw_obyekbadan v where left(KodeRekening,8)='4.9.9.02'
		and v.WPID = d.WPID) AS JR,ModelID INTO #e FROM #a d
SELECT OBN,TglBayar,vwplat,vwjnskend,FlowID,vw_eks,MerkID,Cylinder,BBMID,vwau,ThnBuat,
	SubKohir,Jenis,WPID,TglPenetapan,MasaAwal,MasaAkhir,Rangka,Mesin,NamaBadan,Warna,
	NoKTP,NoTelpBadan,(CASE WHEN JR = 'DP' THEN (case when vwjnskend='A01' then 'D2'
	else (case when vwjnskend='A02' then 'D3' else (case when vwjnskend='A03' then 'D4'
	else 'D1' end) end) end) ELSE
(CASE WHEN JR='A' THEN (case when ModelID='E92' then 'A2' else (case when ModelID='E93'
	then 'A3' else (case when ModelID='E91' then 'A4' else 'A1' end) end) end) ELSE
	(CASE WHEN JR='EP' THEN (case when vwjnskend='B02' then 'E1' else 'E2' end) ELSE
	(CASE WHEN JR IN ('B','C2','DU') THEN (case when JR='B' then 'B4'
		else (case when JR='C2' then 'C4' else 'D5' end) end) ELSE 
	(CASE WHEN JR='C1' THEN (case when vwjnskend='D03' then 'C2' else
		(case when vwjnskend='D02' then 'C3' else 'C1' end) end) ELSE
	(CASE WHEN JR='EU' THEN (case when vwjnskend='B02' then 'E3' else
		(case when vwjnskend='B01' then 'E4' else 'E5' end) end) ELSE
	(case when vwjnskend='C06' then 'F2' else (case when Cylinder > 2400 then 'F4'
	else 'F1' end) end) END) END) END) END) END) END) + ' ' AS JR INTO #c FROM #e
SELECT DISTINCT WPID,SubKohir,OBN,replace((dbo.TGL(TglBayar,'J') + @kdJR + (case when
	OBN = convert(varchar,a.WPID) then isnull((select top 1 left(left(h.ObyekBadanNo,2)
	+ left(substring(h.ObyekBadanNo,3,(dbo.CNP(substring(h.ObyekBadanNo,3,7),1)-1))+'    ',4)
	+ left(substring(h.ObyekBadanNo,(dbo.CNP(substring(h.ObyekBadanNo,3,7),1)+2),3)+'   ',3)
	+ space(9),9) from MsHistory h where h.WPID = a.WPID order by DateUpdHist desc),'') else
	left(left(OBN,2) + left(substring(OBN,3,(dbo.CNP(substring(OBN,3,7),1)-1))+'    ',4)
	+ left(substring(OBN,(dbo.CNP(substring(OBN,3,7),1)+2),3)+'   ',3) + space(9),9) end)
	+ left(SubKohir
---------------------------------------- BEBAS
	+ (case when OBN = convert(varchar,a.WPID) then isnull((select top 1 (case when
	PlatID='M' then 'N' else 'Y' end) from MsHistory h where h.WPID = a.WPID order by
	DateUpdHist desc),'') else isnull((select top 1 (case when PlatID='M' then 'N'
	else 'Y' end) from MsWPData h where h.WPID = a.WPID),'') end)	
---------------------------------------- BEBAS
	+ space(25),25) + --dbo.TGL(MasaAwal,'J')
	dbo.TGL((select top 1 s.MasaAwal from #a s where s.OBN
	= a.OBN order by MasaAwal),'J') + dbo.TGL(TglBayar,'J')
	+ left(left(left(vw_eks,(dbo.CNP(substring(vw_eks,2,1),2))) + ' ',2) + left(replace((
		replace(vw_eks,replace((left(left(vw_eks,(dbo.CNP(substring(vw_eks,2,1),2))) + ' ',2)),
		' ',''),'')),replace((left(substring(vw_eks,(dbo.CNP(substring(vw_eks,3,7),1) + 2),3)
		+ '   ',3)),' ',''),'') + '    ',4) + left(substring(vw_eks,(dbo.CNP(substring(vw_eks,
		3,7),1) + 2),3) + '   ',3) + space(9),9) + dbo.TGL((select top 1 s.MasaAkhir
		from #a s where s.OBN = a.OBN order by MasaAkhir desc),'J')
	+ (select top 1 dbo.DSM(PlatJR) from MsPlat p where p.PlatID = a.vwplat) + JR
	+ isnull((select top 1 left(KodeJR+' ',2) from MsJR p where p.Keterangan = a.Jenis)
		,'  ') + (select top 1 f.FlowJR from MsFlow f where f.FlowID = a.FlowID)
	+ left((convert(varchar,isnull(Cylinder,0)) + '     '),5)
	+ left((isnull(Rangka,'') + space(25)),25) + left((isnull(Mesin,'') + space(25)),25)
	+ left((convert(varchar,isnull(ThnBuat,0)) + '    '),4)
	+ left((isnull(replace(NamaBadan,',','.'),'') + space(35)),35)
	+ left((isnull(replace(vwau,',','.'),'') + space(65)),65)
	+ left((select top 1 isnull(replace(Merk,',','.'),'') from MsMerk m where m.MerkID
		= a.MerkID) + space(25),25) + @kdJR + left((isnull(replace(Warna,',','.'),'') +
		space(20)),20) + left((select top 1 isnull(replace(BBM,',','.'),'') from MsBBM b
		where b.BBMID = a.BBMID) + space(8),8) + 'JR'
	+ left(replace((replace(NoKTP,'.','')),' ','') + space(20),20)
	+ left((case when ltrim(rtrim(NoTelpBadan)) in ('','-') then '-' else '' end) +
	space(20),20)),'|',' ') AS DATA INTO #m FROM #c a GROUP BY OBN,TglBayar,vwplat,
	vwjnskend,SubKohir,FlowID,MasaAwal,MasaAkhir,TglPenetapan,vw_eks,MerkID,Cylinder,
	BBMID,vwau,ThnBuat,Rangka,Mesin,NamaBadan,Warna,NoKTP,NoTelpBadan,WPID,Jenis,JR
SELECT s.JmlBayar,isnull(Kenaikan,0) AS Naik,(select top 1 c.SubKohir from #c c where
c.OBN = o.OBN) AS SubKohir,OBN INTO #pp FROM SetoranHist s LEFT JOIN vw_penetapanomzet o
	ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID WHERE s.TglBayar = @tgl AND
	BendaharaID IN (select * from #b) AND ObyekBadanID IN (select ObyekBadanID from
	vw_obyekbadan where left(KodeRekening,8) = @rek)
SELECT isnull(JmlBayarDenda,0) AS JBD,(select top 1 c.SubKohir from #c c where
c.OBN = o.OBN) AS SubKohir,OBN INTO #pd FROM SetoranHist s LEFT JOIN vw_penetapanomzet o
	ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID WHERE s.TglBayar = @tgl AND
	BendaharaID IN (select * from #b) AND ObyekBadanID IN (select ObyekBadanID from
	vw_obyekbadan where left(KodeRekening,8) = @rek)
SELECT sum(JmlBayar) - sum(Naik) AS INI,SubKohir,OBN INTO #p FROM #pp
	GROUP BY SubKohir,OBN SELECT sum(JBD) AS INI,SubKohir,OBN INTO #d
	FROM #pd GROUP BY SubKohir,OBN SET @n = '0      ' SELECT left(DATA,88)
	+ isnull(left((replace(convert(varchar,p.INI),'.00','') + space(7)),7),@n)
	+ isnull(left((replace(convert(varchar,d.INI),'.00','') + space(7)),7),@n)
	+ @n+@n+@n+@n+@n+@n+@n+@n+@n + substring(DATA,89,425) + char(13) FROM ((#m m
	LEFT JOIN #p p ON substring(DATA,24,8) = p.SubKohir)
	LEFT JOIN #d d ON substring(DATA,24,8) = d.SubKohir)
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#a') DROP TABLE #a
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b') DROP TABLE #b
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#c') DROP TABLE #c
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#d') DROP TABLE #d
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#e') DROP TABLE #e
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m') DROP TABLE #m
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pp')DROP TABLE #pp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd')DROP TABLE #pd
commit tran;

CREATE PROCEDURE [dbo].[SP_DJR_ESP]
(@tgl datetime,@lok char(4)) AS begin tran
if (select top 1 BendaharaID from vw_bend where UPTID in (select UPTID
	from MsUPT where SS1=@lok)) is null begin SELECT '99' end else begin
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#ao')DROP TABLE #ao
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#bo')DROP TABLE #bo
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#co')DROP TABLE #co
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#po')DROP TABLE #po
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#io')DROP TABLE #io
CREATE TABLE #ao (ID int identity(1,1),DT varchar(1024)) INSERT INTO #ao
	exec SP_DJR @tgl,@lok SELECT replace(substring(DT,15,9),' ','') AS NP,
	right('00000'+convert(varchar,ID),5) AS ID,DT,isnull((select top 1 WPID
	from MsWPData where ObyekBadanNo=replace(substring(DT,15,9),' ','')),0)
	AS WI,substring(DT,24,8) AS SKP INTO #bo FROM #ao SELECT NP,ID,DT,
	isnull((select top 1 WPID from MsHistory where ObyekBadanNo=NP),0)
	AS WI INTO #io FROM #bo WHERE WI=0
UPDATE #bo SET WI=i.WI FROM #bo b LEFT JOIN #io i ON b.NP=i.NP WHERE b.WI=0
SELECT WPID AS WI,P08,JNS INTO #po FROM vw_phone WHERE WPID IN (select WI
	from #bo) DECLARE @id char(2),@pr varchar(20) SELECT @pr=upper(namaprop),
	@id=propid FROM vw_header
SELECT ObyekBadanNo AS NP,Pekerjaan,NoBPKB,GunaID,TglSah,TglSTNK,KodePos,
	RodaKend AS RK,Ke,Kelurahan,Kecamatan,KecamatanBadan AS KdKec,upper(
(select JenisKendaraan from MsJenisKendaraan j where j.Jenis = t.Jenis)) AS
	JK,(select top 1 upper(NamaTarif) from MsTarifKompleks w where w.MerkID
	= t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and w.JenisTarif
	= dbo.REP(t.Jenis)) AS TP,TglMutasi,TglDaftar,WPID AS WI,(select top 1
	convert(varchar,convert(dec(18,0),NilaiJual)) from MsTarifKompleks w
	where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat
	and w.JenisTarif = dbo.REP(t.Jenis)) AS NJ,(select top 1 convert(varchar,
	convert(dec(18,3),Bobot)) from MsTarifKompleks w where w.MerkID =
	t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and w.JenisTarif
	= dbo.REP(t.Jenis)) AS BT,(select upper(Kota) from MsKotaProp p where
	KotaPropID = @id+left(KecamatanBadan,2)) Kota,
	(select KelurahanBadan from MsWPData a where a.WPID = t.WPID) AS KdKel,
	convert(dec(18,0),isnull((select top 1 NilaiTarif from MsTarifKompleks
	where NamaTarif = '12 Bulan' and JenisTarif in (select top 1 JenisTarif
	from MsJenisTarif where NamaTarif in (select NamaJenisPendapatan from
	vw_obyekbadan w where w.WPID = t.WPID and left(NamaJenisPendapatan,3)
	= 'Gol'))),0)) AS PRT INTO #co FROM vw_obyekbadan t WHERE WPID
	IN (select WI from #bo) AND left(NamaJenisPendapatan,3) = 'PKB'
SELECT '00' AS A000,ID AS A001,'12' AS A002,substring(DT,1,8) AS A003,
	substring(DT,9,6) AS A004,NP AS A005,substring(DT,24,8) AS A006,
	substring(DT,49,8)AS A007,substring(DT,57,8)AS A008,replace(
	substring(DT,65,9),' ','') AS A009,substring(DT,74,8) AS A010,
	substring(DT,82,1) AS A011,substring(DT,83,3) AS A012,
	substring(DT,86,2) AS A013,substring(DT,88,1) AS A014,
	substring(DT,166,5) AS A015,upper(substring(DT,171,25))AS A016,
	upper(substring(DT,196,25))AS A017,substring(DT,221,4) AS A018,
	upper(substring(DT,225,35))AS A019,upper(substring(DT,260,65))AS A020,
	upper(substring(DT,325,25))AS A021,upper(substring(DT,350,6)) AS A022,
	upper(substring(DT,356,20))AS A023,upper(substring(DT,376,8)) AS A024,
	upper(isnull((select P08 from #po p where JNS='P' and p.WI=q.WI),'')
	+' '+ isnull((select P08 from #po p where JNS='F' and p.WI=q.WI),''))
	AS A025,replace(substring(DT,386,20),'0000000000000000','0') AS A026,
	isnull((select dbo.TGL(TglSTNK,'J') from #co c where c.WI=q.WI),'0')
	AS A027,isnull((select NoBPKB from #co c where c.WI=q.WI),'0') AS A028,
	0 AS A029,0 AS A030,isnull((select dbo.TGL(TglSah,'J') from #co c where
	c.WI=q.WI),'0') AS A031,0 AS A032,
	isnull((select JK from #co c where c.WI=q.WI),'0') AS A033,
	isnull((select TP from #co c where c.WI=q.WI),'0') AS A034,0 AS A035,
	isnull((select BT from #co c where c.WI=q.WI),'0') AS A036,0 AS A037,
	0 AS A038,isnull((select convert(varchar,RK) from #co c where
	c.WI=q.WI),'0') AS A039,0 AS A040,0 AS A041,0 AS A042,0 AS A043,
	isnull((select Guna from #co c left join MsGuna a on c.GunaID=a.GunaID
	where c.WI=q.WI),'0') AS A044,0 AS A045,0 AS A046,0 AS A047,0 AS A048,
	isnull((select upper(Pekerjaan) from #co c where c.WI=q.WI),'0')AS A049,
	0 AS A050,isnull((select Ke from #co c where c.WI=q.WI),'0') AS A051,
	0 AS A052,0 AS A053,
	@id + isnull((select KdKec from #co c where c.WI=q.WI),'') +
	isnull((select KdKel from #co c where c.WI=q.WI),'') AS A054,
	isnull((select upper(Kelurahan) from #co c where c.WI=q.WI),'') AS A055,
	isnull((select @id+KdKec from #co c where c.WI=q.WI),'') AS A056,
	isnull((select upper(Kecamatan) from #co c where c.WI=q.WI),'') AS A057,
	isnull((select @id+left(KdKec,2)from #co c where c.WI=q.WI),'') AS A058,
	isnull((select Kota from #co c where c.WI=q.WI),'') AS A059,@id AS A060,
	@pr AS A061,isnull((select KodePos from #co c where c.WI=q.WI),'') AS A062,
	0 AS A063,isnull((select dbo.TGL(TglDaftar,'J') from #co c where c.WI=q.WI),
	'0') AS A064,substring(DT,24,8) AS A065,0 AS A066,0 AS A067,isnull((select
	top 1 (case when FlowID=31 then '3A' else (case when FlowID in (61,63) then
	'1B' else (case when FlowID in (11,52) then '1A' else (case when FlowID in
	(51,53) then '3C' else (case when FlowID in(42,43,44,62) then '3D' else
	(case when FlowID=32 then '4A' else '2A' end) end) end) end) end) end) from
PenetapanByOmzet where KohirID=SKP and FlowID <> 21 order by FlowID desc),'2A')
	AS A068,isnull((select dbo.TGL(TglMutasi,'J') from #co c where c.WI=q.WI),
	'0') AS A069,0 AS A070,0 AS A071,0 AS A072,0 AS A073,0 AS A074,0 AS A075,
	0 AS A076,0 AS A077,0 AS A078,0 AS A079,0 AS A080,0 AS A081,0 AS A082,0 AS
	A083,0 AS A084,isnull((select NJ from #co c where c.WI=q.WI),'0') AS A085,
	0 AS A086,0 AS A087,0 AS A088,0 AS A089,0 AS A090,convert(dec(18,0),
	substring(DT,89,7)) - (case when isnull((select PRT from #co c where c.WI
	= q.WI),0) = 0 then 0 else isnull(convert(dec(18,0),substring(DT,89,7)) %
	isnull((select PRT from #co c where c.WI=q.WI),0),0) end) AS A091,
	substring(DT,96,7) AS A092,(case when isnull((select PRT from #co c where
	c.WI=q.WI),0) = 0 then 0 else isnull(convert(dec(18,0),substring(DT,89,7))
% isnull((select PRT from #co c where c.WI=q.WI),0),0) end) AS A093 FROM #bo q
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#ao')DROP TABLE #ao
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#bo')DROP TABLE #bo
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#co')DROP TABLE #co
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#po')DROP TABLE #po
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#io')DROP TABLE #io
end commit tran;

CREATE PROCEDURE [dbo].[SP_DJR_ESP_SUM]
(@harini datetime,@lok char(4)) AS begin tran declare @idbend varchar(3)
select top 1 @idbend = PegawaiID from vw_bend where StatPeg + StatBend = '11'
and UPTID in (select top 1 UPTID from MsUPT where right(SS1,2)=right(@lok,2))
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pk')  DROP TABLE #pk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#dn')  DROP TABLE #dn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bn')  DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pa')  DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#iw')  DROP TABLE #iw
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fiw') DROP TABLE #fiw
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd')  DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tpa') DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tda') DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tp')  DROP TABLE #tp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pnb') DROP TABLE #pnb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#jml') DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#gab') DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ht')  DROP TABLE #ht
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#out') DROP TABLE #out
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#freg')DROP TABLE #freg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#oreg')DROP TABLE #oreg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#end') DROP TABLE #end
DECLARE @dn dec(18,2),@pid char(1),@fpd int,@cu char(10),@tyl datetime,@pk dec(18,2),
@up dec(18,2),@ud dec(18,2),@iw dec(18,2),@fpp int,@jiw dec(18,2),@jrl dec(18,2),
@out dec(18,2),@reg dec(18,2),@fb1p int,@fb1d int,@fsp int,@fb2p int,@fiw int,@wil
char(2),@fnp int,@fnd int,@fsd int,@fb2d int,@fout int,@freg int,@fini int
SELECT @pk=0,@dn=0,@UP=0,@UD=0,@jrl=0,@jiw=0 SET @wil = (select right(SS1,2) from
	MsUPT where UPTID = (select UPTID from MsPegawai where PegawaiID = @idbend))
SET @tyl = isnull((select top 1 TglBayar from SetoranHist where TglBayar < @harini
	and year(TglBayar) = year(@harini) order by TglBayar desc),@harini)
SET @pid = (SELECT (case when (select KodeUPT from MsUPT where
	UPTID = (select UPTID from MsPegawai where PegawaiID=@idbend))
	= (select kode_badan from vw_header) then 'A' else 'U' end))
SELECT BendaharaID INTO #bn FROM MsBendahara b LEFT JOIN MsPegawai p
	ON b.PegawaiID = p.PegawaiID WHERE UPTID IN (select UPTID from
	MsPegawai where PegawaiID = @idbend)
if @tyl < @harini begin SELECT s.JmlBayar,h.NamaJenisPendapatan AS JP,
		s.NoKohir,SubKohir,s.TglBayar INTO #pk FROM (((SetoranHist s LEFT JOIN
		vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID)
		LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening)
		LEFT JOIN MsJenisPendapatan h ON j.ParentID = h.JenisPendapatanID)
		WHERE s.TglBayar <= @tyl AND j.FlagBendaBerharga='S' AND BendaharaID
		IN (select * from #bn) AND year(s.TglBayar) = year(@harini)
	DELETE FROM #pk WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pk p LEFT JOIN
	NomorKohir n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID
		= s.SubKohir) WHERE NTPD is null AND right(Keterangan,8)='00000000')
	SET @pk = isnull((select sum(JmlBayar) from #pk),0)
	SET @up = isnull((select sum(JmlBayar) from #pk where JP not like '%SWDK%'
		and JP not like '%PNBP%'),0) SELECT JmlBayarDenda AS JBD,
		d.NamaJenisPendapatan AS JP,s.NoKohir,SubKohir,s.TglBayar INTO #dn FROM
		((((SetoranHist s LEFT JOIN vw_penetapanomzet o ON s.NoKohir = o.NoKohir
		AND s.SubKohir = o.KohirID) LEFT JOIN MsJenisPendapatan j ON o.UsahaBadan
		= j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan d ON j.RekeningDenda
		= d.JenisPendapatanID) LEFT JOIN MsJenisPendapatan h ON d.ParentID =
		h.JenisPendapatanID) WHERE s.TglBayar <= @tyl AND JmlBayarDenda IS NOT NULL
		AND year(s.TglBayar) = year(@harini) AND BendaharaID IN (select * from #bn)
		AND JmlBayarDenda > 0 AND d.JenisPendapatanID IS NOT NULL
	DELETE FROM #dn WHERE NoKohir IN (SELECT p.NoKohir FROM ((#dn p LEFT JOIN
	NomorKohir n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID
		= s.SubKohir) WHERE NTPD is null AND right(Keterangan,8)='00000000')
	SET @dn = isnull((select sum(JBD) from #dn),0)
	SET @ud = isnull((select sum(JBD) from #dn where
		JP not like'%SWDK%' and JP not like'%PNBP%'),0)
	SET @jiw = isnull((SELECT sum(JKenaikan) FROM SetoranHist s LEFT JOIN
		vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID
	WHERE BendaharaID IN (select * from #bn) AND month(s.TglBayar) = month(@harini)
		AND year(s.TglBayar) = year(@harini) AND day(s.TglBayar) <= day(@harini)),0)
	SET @jrl = isnull((select sum(JmlBayar) from #pk where JP
		like '%SWDK%' and month(TglBayar) = month(@harini)),0)
	SET @jrl = @jrl + isnull((select sum(JBD) from #dn where
		JP like '%SWDK%' and month(TglBayar) = month(@harini)),0) end
SELECT * INTO #pd FROM PendataanByOmzetDtl d WHERE NoKohir IN
	(select NoKohir from SetoranHist where TglBayar = @harini)
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,isnull(sum(sp.JmlBayar),0) AS INI,
	Keterangan AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,LokasiKend,
	left(TransID,1) + '1.' + jh.NamaJenisPendapatan + (case when left(TransID,1)='2'
		then right(TransID,1) else '' end) AS JPH,NamaBadan,vwau,OBN,vwplat,TransID,
	sp.NoKohir,(select top 1 (case when NTPD is null then null else KohirKet end)
	from NomorKohir n where n.KohirID = sp.SubKohir) AS JNT,(select top 1 KohirKet
	from NomorKohir n where n.KohirID = sp.SubKohir) AS JKB,
(case when right(Keterangan,8)='00000000' then null else Keterangan end) AS JNC
	INTO #pa FROM ((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
	= op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON
	j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID
	= jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) WHERE
	j.KodeRekening NOT LIKE '4.1.4%' AND j.FlagBendaBerharga='S' AND sp.TglBayar
	= @harini AND BendaharaID IN (select * from #bn) GROUP BY TransID,LokasiKend,
	j.KodeRekening,Keterangan,vwplat,vwau,WPID,j.NamaJenisPendapatan,OBN,
	jh.NamaJenisPendapatan,SubKohir,NamaBadan,sp.NoKohir
DECLARE @jn int,@jk int,@js int,@jb int,@jt int,@ji int,@jl int,@LK char(2)
select @LK = right(SS1,2) from vw_bend b left join MsUPT u on b.UPTID =
	u.UPTID where PegawaiID = @idbend CREATE TABLE #ht (ht varchar(50))
insert into #ht select distinct JNC from #pa select @jn=count(ht)from #ht delete from #ht
insert into #ht select distinct OBN from #pa select @jk=count(ht)from #ht delete from #ht
insert into #ht select distinct SKP from #pa select @js=count(ht)from #ht delete from #ht
insert into #ht select distinct JKB from #pa select @jb=count(ht)from #ht delete from #ht
insert into #ht select distinct JNT from #pa select @jt=count(ht)from #ht delete from #ht
insert into #ht select distinct OBN from #pa where left(LokasiKend,2) = @LK
	select @ji=count(ht)from #ht delete from #ht
insert into #ht select distinct OBN from #pa where left(LokasiKend,2) <> @LK
	select @jl=count(ht)from #ht delete from #ht
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pa p LEFT JOIN
	NomorKohir n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID
	= s.SubKohir) WHERE NTPD is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
SELECT JKenaikan,p.NoKohir,SKP,p.Notice INTO #iw FROM #pa p LEFT JOIN vw_penetapanomzet o
ON p.NoKohir = o.NoKohir AND p.SKP = o.KohirID WHERE JPH = '31.SWDKLLJ' AND JKenaikan > 0
SET @iw = isnull((select sum(JKenaikan) from #iw),0) SELECT DISTINCT Notice INTO #fiw
	FROM #iw SET @fiw = isnull((select distinct count(Notice) from #fiw),0)
UPDATE #pa SET INI = INI - JKenaikan FROM #pa p LEFT JOIN #iw i ON p.SKP
	= i.SKP AND p.NoKohir = i.NoKohir WHERE JKenaikan IS NOT NULL
SELECT WPID,jd.KodeRekening AS REK,'D' AS JNS,isnull(sum(sp.JmlBayarDenda),0) AS INI,
	Keterangan AS Notice,jd.NamaJenisPendapatan AS JP,SubKohir AS SKP,left(TransID,1) +
	'2.' + jd.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1)
	else '' end) AS JPH,NamaBadan,vwau,OBN,vwplat,TransID,sp.NoKohir,WPID AS IDWP
	INTO #tda FROM (((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
	= op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j
	ON op.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda = jd.JenisPendapatanID) LEFT JOIN
MsJenisPendapatan jh ON jd.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd d ON sp.NoKohir
= d.NoKohir) WHERE sp.TglBayar=@harini AND JmlBayarDenda > 0 AND jd.JenisPendapatanID is
not null AND JmlBayarDenda is not null AND jd.KodeRekening LIKE '4.1.4%' AND BendaharaID
	IN (select * from #bn) GROUP BY TransID,jd.KodeRekening,Keterangan,vwplat,vwau,WPID,
	jd.NamaJenisPendapatan,OBN,jh.NamaJenisPendapatan,SubKohir,NamaBadan,sp.NoKohir
DELETE FROM #tda WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP
	= n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null
	AND right(Keterangan,8)='00000000')
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,NamaBadan,TransID,NoKohir,vwau,
	OBN,vwplat,WPID AS IDWP,(case when OBN <> convert(varchar,WPID) then (select
	(case when left(KecamatanBadan,2) <> KlasifikasiID then left(LokasiKend,2) else
	isnull((select top 1 left(KecamatanBadan,2) from vw_history h where h.WPID = v.WPID
	order by DateUpdHist desc),'') end) from MsWPData m where m.WPID = v.WPID) else
	isnull((select top 1 left(KecamatanBadan,2) from vw_history h where h.WPID = v.WPID
	order by DateUpdHist desc),'') end) AS IDLOK INTO #tpa FROM #pa v union
SELECT REK,JNS,isnull((select top 1 JKenaikan from #iw i where i.NoKohir = v.NoKohir),0)
	AS INI,Notice,SKP,JP + ' IWKBU' AS JP,JPH,NamaBadan,TransID,NoKohir,vwau,OBN,
	vwplat,WPID,(case when OBN <> convert(varchar,WPID) then (select (case when
	left(KecamatanBadan,2) <> KlasifikasiID then left(LokasiKend,2) else isnull(
	(select top 1 left(KecamatanBadan,2) from vw_history h where h.WPID = v.WPID
	order by DateUpdHist desc),'') end) from MsWPData m where m.WPID = v.WPID)
	else isnull((select top 1 left(KecamatanBadan,2) from vw_history h where
	h.WPID = v.WPID order by DateUpdHist desc),'') end) FROM #pa v WHERE NoKohir
	IN (select NoKohir from #iw) AND JPH = '31.SWDKLLJ' UPDATE #tpa SET OBN =
	dbo.VNP(OBN) + (case when OBN like '%lama' then ' nopol lama' else '' end)
SELECT DISTINCT REK,JNS,INI,Notice,SKP,JP,JPH INTO #pnb FROM #tpa
	union SELECT DISTINCT REK,JNS,INI,Notice,SKP,JP,JPH FROM #tda
SELECT DISTINCT replace(OBN,' ','') AS OBN INTO #freg FROM #tpa WHERE left(JPH,1) IN
	('1','2') AND IDLOK <> @wil union SELECT DISTINCT OBN FROM #tda WHERE left(JPH,1)
	IN ('1','2') AND IDWP IN (select IDWP from #tpa where left(JPH,1) in ('1','2')
	and IDLOK <> @wil)
SELECT SKP,JNS,isnull(INI,0) AS INI,(case when left(JPH,1)='1' then 'PKB' else 'BBN'
	end) AS JPH,replace(OBN,' ','') AS OBN INTO #oreg FROM #tpa WHERE left(JPH,1) IN
	('1','2') AND replace(OBN,' ','') IN (select OBN from #freg) union
SELECT SKP,JNS,isnull(INI,0),(case when left(JPH,1)='1' then 'PKB' else 'BBN' end),
	OBN FROM #tda WHERE left(JPH,1) IN ('1','2') AND OBN IN (select OBN from #freg)
CREATE TABLE #out (BBN dec(18,2),BBNDND dec(18,2),DND dec(18,2),PKB dec(18,2),OBN
varchar(20),SKP varchar(20)) --INSERT INTO #out exec SP_LH_PBKP_LUAR @idbend,@harini
SET @out = isnull((select sum(PKB)+sum(DND)+sum(BBN)+sum(BBNDND) from #out),0)
SET @fout= isnull((select count(distinct OBN) from #out),0)
SET @reg = isnull((select sum(INI) from #oreg),0)
SET @freg= isnull((select count(distinct OBN) FROM #oreg),0)
SELECT *,isnull((select sum(ini) from #tpa where JPH='11.PKB'),0)AS P11,
	isnull((select sum(ini)from #tpa where JPH='21.BBN-KB1'),0) AS P211,
	isnull((select sum(ini)from #tpa where JPH='21.BBN-KB2'),0) AS P212,
	isnull((select sum(ini)from #tpa where JPH='31.SWDKLLJ'
		and JP not like '% IWKBU'),0) AS P31,
	isnull((select sum(ini)from #pnb where JPH='41.PNBP'),0) AS P41,
	isnull((select sum(ini)from #tda where JPH='12.Denda PKB'),0) AS D12,
	isnull((select sum(ini)from #tda where JPH='22.Denda BBN-KB1'),0)AS D221,
	isnull((select sum(ini)from #tda where JPH='22.Denda BBN-KB2'),0)AS D222,
	isnull((select sum(ini)from #tda where JPH='32.Denda SWDKLLJ'),0)AS D32,
	isnull((select sum(ini)from #pnb where JPH='42.Denda PNBP'),0) AS D42,
	isnull((select sum(ini)from #tpa where JPH='33.IWKBU'),0) AS P33 INTO #tp FROM #tpa
SELECT p.*,isnull(d.INI,0) AS DENDA INTO #ini FROM #tp p LEFT JOIN #tda d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) ORDER BY REK
CREATE TABLE #jml (URUT int IDENTITY(1,1),REK varchar(100))
INSERT INTO #jml SELECT DISTINCT REK FROM #ini ORDER BY REK
SELECT URUT,i.* INTO #gab FROM #jml j LEFT JOIN #ini i ON j.REK = i.REK
SET @fini=isnull((select count(distinct OBN) from #gab where left(JPH,1) in ('1','2')),0)
SET @fpp =isnull((select count(distinct OBN) from #gab where JPH='11.PKB' and INI > 0),0)
SET @fpd =isnull((select count(distinct OBN) from #gab where JPH='11.PKB' and DENDA > 0),0)
SET @fb1p=isnull((select count(distinct OBN) from #gab where JPH='21.BBN-KB1' and INI > 0),0)
SET @fb1d=isnull((select count(distinct OBN) from #gab where JPH='21.BBN-KB1' and DENDA > 0),0)
SET @fb2p=isnull((select count(distinct OBN) from #gab where JPH='21.BBN-KB2' and INI > 0),0)
SET @fb2d=isnull((select count(distinct OBN) from #gab where JPH='21.BBN-KB2' and DENDA > 0),0)
SET @fsp =isnull((select count(distinct OBN) from #gab where JPH='31.SWDKLLJ' and INI > 0),0)
SET @fsd =isnull((select count(distinct OBN) from #gab where JPH='31.SWDKLLJ' and DENDA > 0),0)
SET @fnp =isnull((select count(distinct OBN) from #gab where JPH='41.PNBP' and INI > 0),0)
SET @fnd =isnull((select count(distinct OBN) from #gab where JPH='41.PNBP' and DENDA > 0),0)
UPDATE #gab SET INI = TarifPajak FROM #gab g LEFT JOIN #pd p ON g.NoKohir
	= p.NoKohir AND g.TransID = p.TransID WHERE JPH LIKE '4%'
UPDATE #gab SET DENDA = (case when INI=0 or g.TransID<>'43' or p.TransID<>'43'
	then 0 else (TarifPajak / INI * DENDA) end) FROM #gab g LEFT JOIN #pd p ON
	g.NoKohir = p.NoKohir AND g.TransID = p.TransID WHERE JPH LIKE '4%'
UPDATE #gab SET JP = (select top 1 JP from #gab b where b.SKP = g.SKP
	and JPH like '1%') FROM #gab g WHERE JPH NOT LIKE '3%'
UPDATE #gab SET JPH = (case when g.TransID='42' then '42' else '41' end) +
	'.PNBP - Biaya ' + t.Trans FROM #gab g LEFT JOIN MsTrans t ON g.TransID
	= t.TransID WHERE JPH LIKE '4%'
UPDATE #gab SET JPH = '33.IWKBU',DENDA = 0 WHERE JP LIKE '% IWKBU'
DECLARE @D12 dec(18,2),@D221 dec(18,2),@D222 dec(18,2)
SET @D12  = isnull((select sum(DENDA) from #gab where JPH='11.PKB'),0)
SET @D221 = isnull((select sum(DENDA) from #gab where JPH='21.BBN-KB1'),0)
SET @D222 = isnull((select sum(DENDA) from #gab where JPH='21.BBN-KB2'),0)
if (select count(URUT) from #gab) = 0 begin SELECT '00' AS RC,'0' AS total_harini,
	'0' AS total_sebelum,'0'AS skp,'0'AS notice,'0' AS kbayar,'0' AS ntpd,'0' AS
	jmkend,'0'AS jmlokal,'0'AS jmluar,'0'AS pnbp,'0'AS pnbp_den,'0' AS pnbp_unit,
	'0' AS pnbp_den_unit,'0'AS pnbp_sum,'0'AS iwkbu,'0'AS iwkbu_unit,'0' AS
	iwkbu_swd,'0' AS iwkbu_sum,'0' AS swd_sum,'0' AS swd,'0' AS swd_den,'0' AS
	swd_unit,'0' AS swd_den_unit,'0'AS swd_sum,'0'AS diluar,'0' AS kendluar,
	'0' AS diluar_unit,'0' AS kendluar_unit,'0' AS diluar_kendluar,'0'AS harini,
	'0' AS sebelum,'0'AS harini_unit,'0' AS harini_sum,'0' AS bbn2,'0'AS bbn2_den,
	'0' AS bbn2_unit,'0'AS bbn2_den_unit,'0'AS bbn2_sum,'0'AS bbn1,'0'AS bbn1_den,
	'0' AS bbn1_unit,'0'AS bbn1_den_unit,'0'AS bbn1_sum,'0'AS pkb,'0' AS pkb_den,
	'0' AS pkb_unit,'0' AS pkb_den_unit,'0' AS pkb_sum end else begin
SELECT DISTINCT P11,P211,P212,P31,P41,@D12 AS D12,@D221 AS D221,@D222 AS D222,D32,
	D42,@pk AS PYL,@dn AS DYL,@up AS UPL,@ud AS UDL,@tyl AS TYL,@jrl AS JRL,@jiw
	AS JIW,@jk AS JK,@ji AS JI,@jl AS JL,@js AS JS,@jn AS JN,@jb AS JB,@jt AS JT,
	@fpp AS FPP,@fpd AS FPD,@fb1p AS FB1P,@fb1d AS FB1D,@fb2p AS FB2P,@fb2d AS
	FB2D,@fsp AS FSP,@fsd AS FSD,@iw AS IW,@fiw AS FIW,@fnp AS FNP,@fnd AS FND,
	@out AS LUAR,@reg AS REG,@fini AS FINI,@fout AS FLUAR,@freg AS FREG INTO #end
	FROM #gab SELECT '00' AS RC,dbo.DSM((P11 + D12) + (P211 + D221) + (P212 + D222)
		+ (P31 + D32 + IW)) AS total_harini,dbo.DSM(PYL + DYL) AS total_sebelum,
	dbo.DSM(JS) AS skp,dbo.DSM(JN) AS notice,dbo.DSM(JB) AS kbayar,dbo.DSM(JT) AS
		ntpd,dbo.DSM(JK) AS jmkend,dbo.DSM(JI) AS jmlokal,dbo.DSM(JL) AS jmluar,
	dbo.DSM(P41) AS pnbp,dbo.DSM(D42) AS pnbp_den,dbo.DSM(FNP) AS pnbp_unit,
		dbo.DSM(FND) AS pnbp_den_unit,dbo.DSM(P41 + D42) AS pnbp_sum,dbo.DSM(IW)
		AS iwkbu,dbo.DSM(FIW) AS iwkbu_unit,dbo.DSM(P31 + D32 + IW) AS iwkbu_swd,
	dbo.DSM(JIW) AS iwkbu_sum,dbo.DSM((P31 + D32 + IW) + JRL - JIW) AS swd_sum,
	dbo.DSM(P31) AS swd,dbo.DSM(D32) AS swd_den,dbo.DSM(FSP) AS swd_unit,
		dbo.DSM(FSD) AS swd_den_unit,dbo.DSM(P31 + D32) AS swd_harini,
	dbo.DSM(LUAR) AS diluar,dbo.DSM(REG * -1) AS kendluar,dbo.DSM(FLUAR) AS
		diluar_unit,dbo.DSM(FREG * -1) AS kendluar_unit,dbo.DSM((P11+D12) +
		(P211+D221) + (P212+D222) + LUAR - REG) AS diluar_kendluar,
	dbo.DSM((P11 + D12) + (P211 + D221) + (P212 + D222)) AS harini,
		dbo.DSM(UPL + UDL) AS sebelum,dbo.DSM(FINI) AS harini_unit,
	dbo.DSM((P11+D12) + (P211+D221) + (P212+D222) + (UPL + UDL)) AS harini_sum,
	dbo.DSM(P212) AS bbn2,dbo.DSM(D222) AS bbn2_den,dbo.DSM(FB2P) AS bbn2_unit,
	dbo.DSM(FB2D) AS bbn2_den_unit,dbo.DSM(P212 + D222) AS bbn2_sum,dbo.DSM(P211)
		AS bbn1,dbo.DSM(D221) AS bbn1_den,dbo.DSM(FB1P) AS bbn1_unit,
		dbo.DSM(FB1D) AS bbn1_den_unit,dbo.DSM(P211 + D221) AS bbn1_sum,
	dbo.DSM(P11) AS pkb,dbo.DSM(D12) AS pkb_den,dbo.DSM(FPP) AS pkb_unit,
	dbo.DSM(FPD) AS pkb_den_unit,dbo.DSM(P11 + D12) AS pkb_sum FROM #end end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pk')  DROP TABLE #pk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#dn')  DROP TABLE #dn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bn')  DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pa')  DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#iw')  DROP TABLE #iw
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fiw') DROP TABLE #fiw
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd')  DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tpa') DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tda') DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tp')  DROP TABLE #tp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pnb') DROP TABLE #pnb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#jml') DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#gab') DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ht')  DROP TABLE #ht
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#out') DROP TABLE #out
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#freg')DROP TABLE #freg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#oreg')DROP TABLE #oreg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#end') DROP TABLE #end
commit tran;

CREATE PROCEDURE [dbo].[SP_DJREST]
(@tgl datetime,@lok char(4)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b') DROP TABLE #b
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#s') DROP TABLE #s
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m') DROP TABLE #m
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#d') DROP TABLE #d
DECLARE @rek char(8),@n char(7),@kdJR char(6),@propkd varchar(20)
SET @n = '0      ' SET @rek = (select left(jasaraharja,8) from vw_header)
SET @propkd = '|' + (select upper(namaprop) from vw_header) + '|' +
	(select ParamUnit from GeneralParameter where ParamID = 'jasaraharja')
SELECT DISTINCT BendaharaID INTO #b FROM ((MsBendahara b LEFT JOIN MsPegawai p ON
	b.PegawaiID = p.PegawaiID) LEFT JOIN MsUPT u ON p.UPTID = u.UPTID) WHERE SS1 = @lok
SELECT TOP 1 @kdJR = KodeSKPD FROM MsUPT WHERE KodeUPT LIKE '9.99.00.02%' AND SS1 = @lok
SELECT DISTINCT NilaiTarif AS sw INTO #s FROM MsTarifKompleks
	WHERE JenisTarif LIKE '90%' AND NamaTarif = '12 Bulan'
SELECT DISTINCT o.WPID,SubKohir,OBN,replace((dbo.TGL(s.TglBayar,'J') + @kdJR + (case when OBN = convert(varchar,o.WPID) then
	isnull((select top 1 left(left(h.ObyekBadanNo,2) + left(substring(h.ObyekBadanNo,3,(dbo.CNP(substring(h.ObyekBadanNo,3,7),
	1)-1)) + '    ',4) + left(substring(h.ObyekBadanNo,(dbo.CNP(substring(h.ObyekBadanNo,3,7),1)+2),3) + '   ',3) + space(9),9)
from MsHistory h where h.WPID = o.WPID order by DateUpdHist desc),'') else left(left(OBN,2) + left(substring(OBN,3,(dbo.CNP(
	substring(OBN,3,7),1)-1))+'    ',4) + left(substring(OBN,(dbo.CNP(substring(OBN,3,7),1)+2),3)+'   ',3) + space(9),9) end)
	+ left(SubKohir + space(25),25) + dbo.TGL(MasaAwal,'J') + dbo.TGL(s.TglBayar,'J')
	+ left(left(left(vw_eks,(dbo.CNP(substring(vw_eks,2,1),2))) + ' ',2) + left(replace((
		replace(vw_eks,replace((left(left(vw_eks,(dbo.CNP(substring(vw_eks,2,1),2))) + ' ',2)),' ',''),'')),
		replace((left(substring(vw_eks,(dbo.CNP(substring(vw_eks,3,7),1) + 2),3) + '   ',3)),' ',''),'') +
		'    ',4) + left(substring(vw_eks,(dbo.CNP(substring(vw_eks,3,7),1) + 2),3) + '   ',3) + space(9),9)
	+ dbo.TGL(dbo.YAD(OBN,s.TglBayar),'J') + (select top 1 dbo.DSM(PlatJR) from MsPlat p where p.PlatID = o.vwplat)
	+ left((select top 1 KodeJR from MsJenisKendaraan j left join MsJR r on j.JnsJR = r.JRID where j.Jenis = o.vwjnskend)
		+ '   ',3) + isnull((select top 1 left(KodeJR + ' ',2) from MsJR p where p.Keterangan = o.Jenis),'  ') +
	+ (select top 1 f.FlowJR from MsFlow f where o.FlowID = f.FlowID) + left((convert(varchar,isnull(Cylinder,0)) + '     '),5)
	+ left((isnull(Rangka,'') + space(25)),25) + left((isnull(Mesin,'') + space(25)),25)
	+ left((convert(varchar,isnull(ThnBuat,0)) + '    '),4)
	+ left((isnull(replace(o.NamaBadan,',','.'),'') + space(35)),35) + left((isnull(replace(vwau,',','.'),'') + space(65)),65)
	+ left((select top 1 isnull(replace(Merk,',','.'),'') from MsMerk m where m.MerkID = b.MerkID) + space(25),25) + @kdJR
	+ left((isnull(replace(Warna,',','.'),'') + space(20)),20) + left((select top 1 isnull(replace(BBM,',','.'),'') from MsBBM
		a where a.BBMID = b.BBMID) + space(8),8) + 'JR' + left(replace((replace(NoKTP,'.','')),' ','') + space(20),20)
	+ left((case when ltrim(rtrim(NoTelpBadan)) in ('','-') then '-' else '' end) + space(20),20)),'|',' ') AS DATA INTO #m
FROM ((SetoranHist s LEFT JOIN vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir =
	o.KohirID) LEFT JOIN MsWPData b ON o.WPID = b.WPID) WHERE BendaharaID IN (select * from #b)
	AND s.TglBayar = @tgl AND left(o.KodeRekening,8) = @rek GROUP BY OBN,s.TglBayar,vwplat,
	vwjnskend,SubKohir,FlowID,MasaAwal,MasaAkhir,TglPenetapan,vw_eks,MerkID,Cylinder,BBMID,vwau,
	ThnBuat,Rangka,Mesin,o.NamaBadan,Warna,NoKTP,NoTelpBadan,o.WPID,o.Jenis ORDER BY SubKohir
SELECT sum(s.JmlBayar) - isnull(sum(Kenaikan),0) AS INI,SubKohir INTO #p FROM SetoranHist s LEFT
	JOIN PenetapanByOmzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID WHERE BendaharaID
	IN (select * from #b) AND s.TglBayar = @tgl AND ObyekBadanID IN (select ObyekBadanID from
	vw_obyekbadan where left(KodeRekening,8) = @rek) GROUP BY SubKohir ORDER BY SubKohir
SELECT sum(s.JmlBayarDenda) AS INI,SubKohir INTO #d FROM SetoranHist s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID WHERE BendaharaID IN (select * from #b)
	AND s.TglBayar = @tgl AND ObyekBadanID IN (select ObyekBadanID from vw_obyekbadan
	where left(KodeRekening,8) = @rek) GROUP BY SubKohir ORDER BY SubKohir
SELECT @kdJR + '|' + replace(dbo.TGL(@tgl,'9'),'-','/') + '|' + substring(DATA,15,2) + '-'
	+ ltrim(rtrim(substring(DATA,17,4))) + '-' + substring(DATA,21,3) + '|' + left(DATA,88)
	+ (case when p.INI in (select sw from #s) then left((replace(convert(varchar,p.INI),'.00','') + space(7)),7) else @n end)
	+ left((replace(convert(varchar,d.INI),'.00','') + space(7)),7) + @n+@n + @n+@n + @n+@n + @n+@n
	+ (case when p.INI in (select sw from #s) then @n else left((replace(convert(varchar,p.INI),'.00','') + space(7)),7) end)
	+ substring(DATA,89,425) + @propkd FROM ((#m m LEFT JOIN #p p ON substring(DATA,24,8) = p.SubKohir)
	LEFT JOIN #d d ON substring(DATA,24,8) = d.SubKohir)
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b') DROP TABLE #b
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#s') DROP TABLE #s
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m') DROP TABLE #m
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#d') DROP TABLE #d
commit tran;

CREATE PROCEDURE [dbo].[SP_DPPT]
(@idtahu varchar(3),@idbuat varchar(3),@badan varchar(50),@pemda varchar(50),@alamat
varchar(50),@telp varchar(50),@kota varchar(50),@tgllap varchar(50),@bulan varchar(50),
@bln varchar(2),@thn varchar(4),@jns char(1),@cek char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tu') DROP TABLE #tu
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tb') DROP TABLE #tb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t0') DROP TABLE #t0
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t1') DROP TABLE #t1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t2') DROP TABLE #t2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t3') DROP TABLE #t3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t4') DROP TABLE #t4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t5') DROP TABLE #t5
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t6') DROP TABLE #t6
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#byr')DROP TABLE #skp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#skp')DROP TABLE #byr
DECLARE @jb varchar(50),@nm varchar(50),@np varchar(50),@jr char(8),@pl char(8),@cu char(10),
	@del varchar(5) SELECT @jr = left(jasaraharja,8),@pl = left(ditlantas,8) FROM vw_header
SELECT @jb=isnull(Jabatan,''),@nm=isnull(Nama,''),@np=isnull(NIP,''),@cu = left(KodeUPT,10)
	FROM MsPegawai p LEFT JOIN MsUPT u ON p.UPTID = u.UPTID WHERE PegawaiID = @idbuat
SELECT DISTINCT isnull(UsahaBadan,JenisPendapatanID) AS UsahaBadan,OwnerSKR AS UPT,j.KodeRekening
AS REK,NamaJenisPendapatan AS JNS INTO #tu FROM MsJenisPendapatan j LEFT JOIN vw_penetapanomzet o
	ON j.JenisPendapatanID = o.UsahaBadan WHERE FlagBendaBerharga = 'N' AND j.ParentID <> ''
SELECT NoKohir,SubKohir,BendaharaID INTO #tb FROM SetoranHist
	WHERE year(TglBayar)=@thn AND month(TglBayar) <= @bln
SELECT sum(JBayar) AS BYR,(select UPTID from vw_bend b where b.BendaharaID = t.BendaharaID)
	AS OwnerSKR,t.NoKohir,UsahaBadan INTO #t2 FROM #tb t LEFT JOIN vw_penetapanomzet v ON
	t.NoKohir = v.NoKohir AND t.SubKohir = v.KohirID GROUP BY UsahaBadan,t.NoKohir,BendaharaID
DELETE FROM #t2 WHERE NoKohir IN (SELECT p.NoKohir FROM ((#t2 p LEFT JOIN SetoranHist s ON
	p.NoKohir = s.NoKohir) LEFT JOIN NomorKohir n ON s.SubKohir = n.KohirID) WHERE NTPD is
	null AND right(Keterangan,8)='00000000')
SELECT * INTO #t0 FROM PenetapanByOmzet WHERE (year(MasaAwal)=@thn and month(MasaAwal) <= @bln
	and year(TglPenetapan)=@thn and month(TglPenetapan) <= @bln) OR NoKohir IN (select NoKohir
	from PendataanByOmzetDtl d left join PendataanByOmzet o on d.SPT = o.SPT
	where year(d.DateUpd)=@thn and month(d.DateUpd) <= @bln)
CREATE TABLE #t1 (SKP dec(18,2),OwnerSKR varchar(5),NoKohir varchar(8),UsahaBadan int)
INSERT INTO #t1 SELECT sum(Pajak)+sum(JDenda),OwnerSKR,NoKohir,UsahaBadan FROM vw_penetapanomzet
	WHERE NoKohir IN (select NoKohir from #t0) GROUP BY UsahaBadan,KodeRekening,OwnerSKR,NoKohir
INSERT INTO #t1 SELECT sum(Pajak)+sum(JDenda),OwnerSKR,NoKohir,UsahaBadan FROM vw_penetapanomzet
	WHERE NoKohir IN (select NoKohir from #t2 where NoKohir not in (select NoKohir from #t0))
	GROUP BY UsahaBadan,KodeRekening,OwnerSKR,NoKohir
SELECT sum(SKP) AS SKP,REK,UPT INTO #skp FROM #tu t LEFT JOIN #t1 t1 ON t.UsahaBadan = t1.UsahaBadan
	AND t.UPT = t1.OwnerSKR WHERE UPT is not null AND SKP is not null GROUP BY REK,UPT
SELECT sum(BYR) AS BYR,REK,UPT INTO #byr FROM #tu t LEFT JOIN #t2 t2 ON t.UsahaBadan = t2.UsahaBadan
	AND t.UPT = t2.OwnerSKR WHERE UPT is not null AND BYR is not null GROUP BY REK,UPT
SELECT isnull((select sum(BYR) from #byr t where t.UPT = u.UPT and t.REK = u.REK),0) AS BYR,
	   isnull((select sum(SKP) from #skp t where t.UPT = u.UPT and t.REK = u.REK),0) AS SKP,
	JNS,REK,UPT INTO #t3 FROM #tu u WHERE UPT is not null
SELECT * INTO #t6 FROM #t3 union SELECT DISTINCT 0,0,u.JNS,u.REK,t.UPT FROM #tu u CROSS JOIN
	#t3 t WHERE u.UPT is null SELECT DISTINCT NamaJenisPendapatan,KodeRekening,UPT INTO #t5
	FROM MsJenisPendapatan CROSS JOIN #t6 WHERE FlagBendaBerharga = 'N' AND ParentID <> ''
SELECT * INTO #t4 FROM #t6 union SELECT 0,0,* FROM #t5 t5
	WHERE KodeRekening + UPT NOT IN (select REK + UPT from #t6)
if @cu = '9.99.00.01' begin DELETE FROM #t4 WHERE left(REK,8) <> @pl end else
if @cu = '9.99.00.02' begin DELETE FROM #t4 WHERE left(REK,8) <> @jr end else
	begin DELETE FROM #t4 WHERE left(REK,8) IN (@pl,@jr) end
if @cek = '2' begin DELETE FROM #t4 WHERE SKP + BYR = 0 end
SELECT @del = UPTID FROM MsUPT WHERE left(KodeUPT,4) = '1.20' AND UPTID IN (select
	UPTID from MsUPT where SS1 = (select SS1 from MsUPT where UPTID = (select UPTID
	from MsPegawai where PegawaiID=@idbuat))) DELETE FROM #t4 WHERE UPT <> @del
SELECT BYR,SKP,JNS,REK,UPT,(select (select Kota from MsKotaProp k where k.KotaPropID = u.SS1)
	from MsUPT u where u.UPTID = t.UPT) AS KOTA,@jb AS JAB,@nm AS NAMA,@np AS NIP FROM #t4 t
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tu') DROP TABLE #tu
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tb') DROP TABLE #tb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t0') DROP TABLE #t0
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t1') DROP TABLE #t1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t2') DROP TABLE #t2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t3') DROP TABLE #t3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t4') DROP TABLE #t4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t5') DROP TABLE #t5
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t6') DROP TABLE #t6
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#byr')DROP TABLE #skp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#skp')DROP TABLE #byr
commit tran;

CREATE PROCEDURE [dbo].[SP_EPAD_OPSEN]
(@harini datetime,@lok char(4)) AS begin tran declare @idbend varchar(3),@ops char(1)
select top 1 @idbend = PegawaiID,@ops='K' from vw_bend where StatPeg+StatBend = '11'
	and UPTID in (select top 1 UPTID from MsUPT where right(SS1,2)=right(@lok,2))
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
CREATE TABLE #bn (BendID varchar(3)) insert into #bn SELECT DISTINCT BendaharaID
	FROM MsBendahara b LEFT JOIN MsPegawai p ON b.PegawaiID = p.PegawaiID
	WHERE UPTID = (select UPTID from MsPegawai where PegawaiID = @idbend)
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN
	(select NoKohir from SetoranHist where TglBayar=@harini)
SELECT s.* INTO #ppa FROM (((((SetoranHist s LEFT JOIN vw_penetapanomzet o ON s.NoKohir
	= o.NoKohir AND SubKohir = KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening
= o.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID)
LEFT JOIN #pd dtl ON s.NoKohir = dtl.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID)
	WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND
j.FlagBendaBerharga='S' AND s.TglBayar=@harini AND BendaharaID IN (select * from #bn)
AND s.NoKohir NOT IN (select p.NoKohir from ((PenetapanByOmzet p left join NomorKohir
	n on p.KohirID = n.KohirID) left join SetoranHist s on p.NoKohir = s.NoKohir)
	where right(Keterangan,8)='00000000' and NTPD is null)
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir n
	ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE
	NTPD is null AND right(s.Keterangan,8)='00000000')
SELECT o.WPID,j.KodeRekening AS REK,'P' AS JNS,(case when @ops='S' then sum(s.JmlBayar)
	else (case when @ops='K' then sum(vwopskota) else (case when sum(vwopsprov) +
	sum(vwopskota) = 0 then sum(s.JmlBayar) else sum(vwopsprov) end) end) end) AS INI,
	Keterangan AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,left(TransID,1)+'1.'
	+ jh.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1) else
	'' end) AS JPH,vwau,o.NamaBadan,OBN,vwplat,s.TglBayar,s.TglBayar AS TglPenetapan,
	LokasiKend,Rangka,Mesin,ThnBuat,MasaAwal,MasaAkhir
	INTO #pa FROM (((((#ppa s LEFT JOIN vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND
	SubKohir = KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening)
LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd t ON
	s.NoKohir = t.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID) WHERE j.KodeRekening
	NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND j.FlagBendaBerharga='S' AND
	s.TglBayar=@harini AND BendaharaID IN (select * from #bn) GROUP BY s.TglBayar,ThnBuat,
	j.KodeRekening,Keterangan,vwplat,vwau,o.WPID,MasaAwal,MasaAkhir,j.NamaJenisPendapatan,
jh.NamaJenisPendapatan,SubKohir,OBN,o.NamaBadan,TransID,LokasiKend,Rangka,Mesin,w.Jenis
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP
	= n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null
	AND right(Keterangan,8)='00000000')
SELECT s.* INTO #pda FROM (((((SetoranHist s LEFT JOIN vw_penetapanomzet o ON s.NoKohir
	= o.NoKohir AND SubKohir = KohirID) LEFT JOIN MsJenisPendapatan j ON o.UsahaBadan =
	j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda
	= jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON jd.ParentID
	= jh.JenisPendapatanID) LEFT JOIN #pd t ON s.NoKohir = t.NoKohir) WHERE
	s.TglBayar=@harini AND jd.KodeRekening NOT LIKE '4.1.4.07.9%' AND jd.KodeRekening
	LIKE '4.1.4%' AND jd.JenisPendapatanID is not null AND JmlBayarDenda is not null
	AND BendaharaID IN (select * from #bn) AND JmlBayarDenda > 0 AND s.NoKohir NOT IN
	(select p.NoKohir from ((PenetapanByOmzet p left join NomorKohir n on p.KohirID
		= n.KohirID) left join SetoranHist s on p.NoKohir = s.NoKohir)
		where right(Keterangan,8)='00000000' and NTPD is null)
SELECT o.WPID,jd.KodeRekening AS REK,'D' AS JNS,(case when @ops='S' then
	sum(JmlBayarDenda) else (case when @ops='K' then sum(vwdendaopskota) else (case
	when sum(vwdendaopsprov) + sum(vwdendaopskota) = 0 then sum(JmlBayarDenda) else
	sum(vwdendaopsprov) end) end) end) AS INI,Keterangan AS Notice,SubKohir AS SKP,
	jd.NamaJenisPendapatan AS JP,left(TransID,1) + '2.' + jd.NamaJenisPendapatan +
	(case when left(TransID,1)='2' then right(TransID,1) else '' end) AS JPH,vwau,
o.NamaBadan,OBN,vwplat,s.TglBayar,s.TglBayar AS TglPenetapan,LokasiKend,'' AS Rangka,
	'' AS Mesin,0 AS ThnBuat,MasaAwal,MasaAkhir INTO #da FROM (((((#pda s LEFT JOIN
	vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND SubKohir = KohirID) LEFT JOIN
MsJenisPendapatan j ON o.UsahaBadan = j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan
	jd ON j.RekeningDenda = jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON
	jd.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl ON s.NoKohir = dtl.NoKohir)
	WHERE jd.KodeRekening LIKE '4.1.4%' AND jd.KodeRekening NOT LIKE '4.1.4.07.9%'
	AND jd.JenisPendapatanID is not null AND s.TglBayar=@harini AND JmlBayarDenda
	is not null AND BendaharaID IN (select * from #bn) AND JmlBayarDenda > 0
	GROUP BY s.TglBayar,o.WPID,Keterangan,SubKohir,OBN,jd.KodeRekening,MasaAwal,
	MasaAkhir,LokasiKend,jd.NamaJenisPendapatan,TransID,jh.NamaJenisPendapatan,
	vwau,vwplat,o.NamaBadan
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,NamaBadan,LokasiKend,Rangka,Mesin,
	ThnBuat,'' AS vwau,TglBayar,TglPenetapan,MasaAwal,MasaAkhir,vwplat,(case when OBN =
	convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo+'lama' from MsHistory h
	where h.WPID = v.WPID order by DateUpdHist desc),'') else OBN end) AS OBN INTO #tpa
	FROM #pa v
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,NamaBadan,LokasiKend,Rangka,Mesin,
	ThnBuat,vwau,TglBayar,TglPenetapan,MasaAwal,MasaAkhir,vwplat,OBN INTO #tda FROM #da
DELETE FROM #tda WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP
	= n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null
	AND right(Keterangan,8)='00000000')
UPDATE #tpa SET OBN=dbo.VNP(OBN)+(case when OBN like'%lama' then' ex nopol' else'' end)
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #pkb FROM #tpa p LEFT JOIN #tda d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) WHERE left(p.JPH,1)='1'
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #bbn FROM #tpa p LEFT JOIN #tda d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) WHERE left(p.JPH,1)='2'
if (select count(SKP) from #pkb) = 0 begin
SELECT '00' AS RC,'' AS nopol,'' AS skp,'' AS pemilik,'' AS reg,'' AS kdrek,'' AS nmrek,
	'' AS awal,'' AS akhir,'' AS ppkb,'' AS dpkb,'' AS pbbn,'' AS dbbn,'' AS kdbayar,
	'' AS channel,'' AS ntpd end else begin
SELECT '00' AS RC,p.OBN AS nopol,p.SKP,p.NamaBadan AS pemilik,left(@lok,2) +
left(p.LokasiKend,2) AS reg,p.REK AS kdrek,p.JP AS nmrek,dbo.TGL(p.MasaAwal,8)
	AS awal,dbo.TGL(p.MasaAkhir,8) AS akhir,p.INI AS ppkb,p.DENDA AS dpkb,
	isnull(b.INI,0) AS pbbn,isnull(b.DENDA,0) AS dbbn,KohirKet AS kdbayar,
	(case when KodeBank='131' then 'BPD' else 'Online' end) AS channel,NTPD
	INTO #end FROM ((#pkb p LEFT JOIN #bbn b ON p.SKP = b.SKP AND p.Notice
	= b.Notice) LEFT JOIN NomorKohir ON p.SKP = KohirID)
if @ops <> 'S' begin DELETE FROM #end WHERE ppkb + dpkb + pbbn + dbbn = 0 end
SELECT RC,nopol,SKP,pemilik,reg,kdrek,nmrek,awal,akhir,dbo.DSM(ppkb) AS ppkb,
	dbo.DSM(dpkb) AS dpkb,dbo.DSM(pbbn) AS pbbn,dbo.DSM(dbbn) AS dbbn,kdbayar,
	channel,NTPD FROM #end end
commit tran;

CREATE PROCEDURE [dbo].[SP_EPEND_DU_BBN1]
(@tbbn int,@uptb char(4),@bln int) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b1') DROP TABLE #b1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#du') DROP TABLE #du
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tg') DROP TABLE #tg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jb1')DROP TABLE #jb1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jdu')DROP TABLE #jdu
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#e1') DROP TABLE #e1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#e2') DROP TABLE #e2
select distinct NamaBadan,ObyekBadanNo,WPID,'82'+left((case when OBN = convert(varchar,
	WPID) then isnull((select top 1 KecamatanBadan from MsHistory h where h.WPID =
	v.WPID order by DateUpdHist desc),'') else LokasiKend end),2) AS LOK,MasaAkhir
into #b1 from vw_penetapanomzet v where Jenis like 'BBN%' and FlowID='11' and KohirID
in (select KohirID from NomorKohir where NTPD is not null) and year(TglBayar) = @tbbn
	select convert(dec(18,0),count(distinct WPID)) AS JML,LOK into #jb1 from #b1
	group by LOK order by LOK
select distinct NamaBadan,ObyekBadanNo,WPID,'82'+left((case when OBN = convert(varchar,
	WPID) then isnull((select top 1 KecamatanBadan from MsHistory h where h.WPID =
	v.WPID order by DateUpdHist desc),'') else LokasiKend end),2) AS LOK,MasaAkhir
	into #du from vw_penetapanomzet v where Jenis like 'PKB%' and KohirID in (select
	KohirID from NomorKohir where NTPD is not null) and FlowID <> '11' and WPID in
	(select WPID from #b1) select convert(dec(18,0),count(distinct WPID)) AS JML,LOK
	into #jdu from #du group by LOK order by LOK
select * into #tg from #b1 b where WPID not in (select WPID from #du)
SELECT SingkatUPT AS WIL,isnull(s.JML,0) AS BBN1,isnull(s2.JML,0) AS DU,(case when
	isnull(s.JML,0) = 0 then 0 else isnull(convert(dec(18,2),(isnull(s2.JML,0) /
	isnull(s.JML,0) * 100)),0) end) AS PSDH,1 AS Urut,SS1 AS LOK,isnull(s.JML,0)
	- isnull(s2.JML,0) AS BELUM,(case when isnull(s.JML,0) = 0 then 0 else
isnull(convert(dec(18,2),((isnull(s.JML,0) - isnull(s2.JML,0)) / isnull(s.JML,0)
	* 100)),0) end) AS PBLM FROM ((MsUPT p LEFT JOIN #jb1 s ON SS1 = s.LOK)
	LEFT JOIN #jdu s2 ON SS1 = s2.LOK) WHERE SS1 is not null AND left(KodeUPT,11)
	IN (select kode_badan from vw_header) union
SELECT (select namaprop from vw_header),isnull(sum(s.JML),0),isnull(sum(s2.JML),0),
	(case when sum(s.JML) = 0 then 0 else isnull(convert(dec(18,2),(sum(s2.JML) /
	sum(s.JML) * 100)),0) end),0,'',isnull(sum(s.JML),0) - isnull(sum(s2.JML),0),
(case when isnull(sum(s.JML),0) = 0 then 0 else isnull(convert(dec(18,2),((isnull(
	sum(s.JML),0) - isnull(sum(s2.JML),0)) / isnull(sum(s.JML),0) * 100)),0) end)
	FROM ((MsKotaProp p LEFT JOIN #jb1 s ON KotaPropID = s.LOK) LEFT JOIN #jdu s2
	ON KotaPropID = s2.LOK) ORDER BY Urut,LOK
if @uptb <> '' begin
select (case when ObyekBadanNo = convert(varchar,WPID) then --isnull((select top 1
	--'ex '+dbo.VNP(ObyekBadanNo) from MsHistory h where h.WPID = v.WPID order by
	--DateUpdHist desc),'') 
	'ex nopol' else dbo.VNP(ObyekBadanNo) end) AS NOPOL,left(NamaBadan,30)
	+ (case when len(NamaBadan) > 30 then '...' else '' end) AS SUDAH,LOK,
	convert(date,MasaAkhir) AS PAJAKSD into #e1 from #du v group by WPID,
	NamaBadan,ObyekBadanNo,LOK,MasaAkhir
select (case when ObyekBadanNo = convert(varchar,WPID) then --isnull((select top 1
	--'ex '+dbo.VNP(ObyekBadanNo) from MsHistory h where h.WPID = v.WPID order by
	--DateUpdHist desc),'') 
	'ex nopol' else dbo.VNP(ObyekBadanNo) end) AS NOPOL,left(NamaBadan,30)
	+ (case when len(NamaBadan) > 30 then '...' else '' end) AS BELUM,LOK,
	convert(date,MasaAkhir) AS PAJAKSD into #e2 from #tg v group by WPID,
	NamaBadan,ObyekBadanNo,LOK,MasaAkhir
declare @akhir date SET @akhir = convert(varchar,@tbbn+1)+'-'+convert(varchar,
	@bln)+'-01' SET @akhir = dateadd(day,-1,dateadd(month,1,@akhir))
select * from #e2 where LOK = @uptb and PAJAKSD <= @akhir order by PAJAKSD end
--else begin
--	select * from #e2 where PAJAKSD <= @akhir order by PAJAKSD
--	select * from #e1 where PAJAKSD <= @akhir order by PAJAKSD end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b1') DROP TABLE #b1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#du') DROP TABLE #du
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tg') DROP TABLE #tg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jb1')DROP TABLE #jb1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jdu')DROP TABLE #jdu
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#e1') DROP TABLE #e1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#e2') DROP TABLE #e2
commit tran;

CREATE PROCEDURE [dbo].[SP_EPEND_FISIK]
(@upt varchar(5),@bln varchar(2),@thn varchar(4),@next varchar(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sp') DROP TABLE #sp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin')DROP TABLE #fin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ab') DROP TABLE #ab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lok')DROP TABLE #lok
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rek')DROP TABLE #rek
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra')DROP TABLE #pra
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#obn')DROP TABLE #obn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
SELECT BendaharaID,UPTID INTO #bn FROM vw_bend if @upt <> '' begin DELETE FROM #bn
	WHERE UPTID <> @upt end SELECT * INTO #sp FROM SetoranHist WHERE BendaharaID in
	(select BendaharaID from #bn) and month(TglBayar)=@bln and year(TglBayar)=@thn
SELECT * INTO #pd FROM PendataanByOmzetDtl d WHERE NoKohir IN (select NoKohir from #sp)
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,/*isnull(sum(sp.JmlBayar),0)*/
	(case when isnull(sum(vwopsprov),0) + isnull(sum(vwopskota),0) = 0 then
		isnull(sum(sp.JmlBayar),0) else isnull(sum(vwopsprov),0) end) AS INI,Keterangan
	AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,LokasiKend,left(TransID,1) +
	'1.' + jh.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1)
	else '' end) AS JPH,OBN,vwplat,TransID,sp.NoKohir,(select top 1 (case when NTPD is
	null then null else KohirKet end) from NomorKohir n where n.KohirID = sp.SubKohir)
	AS JNT,(select top 1 KohirKet from NomorKohir n where n.KohirID = sp.SubKohir) AS
	JKB,(case when right(Keterangan,8)='00000000' then null else Keterangan end) AS JNC,
	sp.TglBayar INTO #pa FROM ((((#sp sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
	= op.NoKohir) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = op.KodeRekening)
LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl
ON sp.NoKohir = dtl.NoKohir) WHERE left(j.KodeRekening,5) NOT IN ('4.1.4','4.9.9') AND
	j.FlagBendaBerharga='S' AND op.KodeRekening LIKE '4.1%' AND op.NoKohir IN (select
	NoKohir from #sp) GROUP BY TransID,j.KodeRekening,Keterangan,vwplat,WPID,sp.NoKohir,
	j.NamaJenisPendapatan,sp.TglBayar,OBN,LokasiKend,jh.NamaJenisPendapatan,SubKohir
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD
	is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP =
	n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null AND
	right(Keterangan,8)='00000000')
SELECT WPID,jd.KodeRekening AS REK,'D' AS JNS,/*isnull(sum(sp.JmlBayarDenda),0)*/
	(case when isnull(sum(vwdendaopsprov),0) + isnull(sum(vwdendaopskota),0) = 0 then
		isnull(sum(JmlBayarDenda),0) else isnull(sum(vwdendaopsprov),0) end) AS INI,
	Keterangan AS Notice,jd.NamaJenisPendapatan AS JP,SubKohir AS SKP,left(TransID,1) +
	'2.' + jd.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1)
else '' end) AS JPH,OBN,vwplat,TransID,sp.NoKohir,sp.TglBayar INTO #tda FROM (((((#sp sp
LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir) LEFT JOIN MsJenisPendapatan j
	ON op.UsahaBadan = j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd ON
	j.RekeningDenda = jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON
	jd.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd d ON sp.NoKohir = d.NoKohir) WHERE
	JmlBayarDenda > 0 AND jd.JenisPendapatanID is not null AND JmlBayarDenda is not null
	AND jd.KodeRekening LIKE '4.1.4%' AND op.KodeRekening LIKE '4.1%' AND op.NoKohir IN
	(select NoKohir from #sp) GROUP BY TransID,jd.KodeRekening,Keterangan,vwplat,WPID,
	jd.NamaJenisPendapatan,OBN,jh.NamaJenisPendapatan,SubKohir,sp.NoKohir,sp.TglBayar
DELETE FROM #tda WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP =
	n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null AND
	right(Keterangan,8)='00000000') DECLARE @tgl datetime SET @tgl = convert(datetime,
	@bln +'/01/'+@thn) SET @tgl = dateadd(day,-1,dateadd(month,1,@tgl))
SELECT * INTO #his FROM MsHistory WHERE WPID IN (select WPID from #pa)
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,TransID,NoKohir,(case when
	OBN = convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo from #his h
	where h.WPID = v.WPID order by DateUpdHist desc),'') else isnull((select top 1
	ObyekBadanNo from ((#his h left join SetoranHist a on h.LastSKP = a.SubKohir)
	left join SetoranHist b on a.Keterangan = b.Keterangan) where h.WPID = v.WPID
	and DateUpdHist > @tgl and SKP = b.SubKohir and ObyekBadanNo <> OBN),OBN) end)
	AS OBN,vwplat,TglBayar AS TGL INTO #tpa FROM #pa v
SELECT p.*,isnull(d.INI,0) AS DENDA INTO #ini FROM #tpa p LEFT JOIN #tda d ON p.SKP
	= d.SKP and p.Notice = d.Notice and left(p.JPH,1) = left(d.JPH,1) ORDER BY REK
CREATE TABLE #jml (URUT int IDENTITY(1,1),REK varchar(100))
INSERT INTO #jml SELECT DISTINCT REK FROM #ini ORDER BY REK
SELECT URUT,i.* INTO #gab FROM #jml j LEFT JOIN #ini i ON j.REK = i.REK DELETE FROM #gab
WHERE INI+DENDA = 0 SELECT DISTINCT INI,Notice,SKP,JPH,OBN,DENDA,TGL INTO #end FROM #gab
SELECT DISTINCT TGL,OBN,right(JPH,3) AS JPH INTO #obn FROM #end
DECLARE @lok varchar(4) SET @lok = (case when @upt='' then '' else (select SS1
	from MsUPT where UPTID=@upt) end) CREATE TABLE #ab (TGL datetime,JPH char(3),
	DND dec(18,2),POK dec(18,2),REK varchar(30),JP varchar(200),LOK char(2))
	INSERT INTO #ab exec ependapatan_malut.dbo.SP_EPEND_AB @lok,@bln,@thn
CREATE TABLE #fin (TGL datetime,JPH char(3),Denda dec(18,2),Pokok dec(18,2))
INSERT INTO #fin SELECT TGL,right(JPH,3),sum(DENDA),sum(INI) FROM #end
	GROUP BY TGL,right(JPH,3) INSERT INTO #fin SELECT TGL,JPH,sum(DND),
	sum(POK) FROM #ab GROUP BY TGL,JPH SELECT DISTINCT TGL,
isnull((select count(OBN) from #obn o where o.JPH='PKB' and o.TGL = f.TGL),0) AS FKB,
isnull((select count(OBN) from #obn o where o.JPH='KB1' and o.TGL = f.TGL),0) AS FB1,
isnull((select count(OBN) from #obn o where o.JPH='KB2' and o.TGL = f.TGL),0) AS FB2,
isnull((select sum(Pokok) from #fin p where p.JPH='PKB' and p.TGL = f.TGL),0) AS PKB,
isnull((select sum(Denda) from #fin p where p.JPH='PKB' and p.TGL = f.TGL),0) AS DKB,
isnull((select sum(Pokok) from #fin p where p.JPH='KB1' and p.TGL = f.TGL),0) AS PB1,
isnull((select sum(Denda) from #fin p where p.JPH='KB1' and p.TGL = f.TGL),0) AS DB1,
isnull((select sum(Pokok) from #fin p where p.JPH='KB2' and p.TGL = f.TGL),0) AS PB2,
isnull((select sum(Denda) from #fin p where p.JPH='KB2' and p.TGL = f.TGL),0) AS DB2,
isnull((select sum(Pokok) from #fin p where p.JPH<>'PKB'and p.TGL = f.TGL),0) AS BBN,
isnull((select sum(Denda) from #fin p where p.TGL=f.TGL),0) AS DND INTO #pra FROM #fin f
SELECT 1 AS Urut,PKB+BBN+DND AS JML,*,'0' AS CPK,'0' AS CNK,'0' AS CP1,'0' AS CN1,
	'0' AS CP2,'0' AS CN2,isnull((select sum(Pokok) + sum(Denda) from #fin p where
	p.JPH='PKB' and p.TGL = f.TGL),0) AS CJP,isnull((select sum(Pokok) + sum(Denda)
	from #fin p where left(p.JPH,2)='KB' and p.TGL = f.TGL),0) AS CJB FROM #pra f
	WHERE FKB+FB1+FB2+PKB+DKB+PB1+DB1+PB2+DB2+BBN > 0 union
SELECT 0,(select sum(PKB)+sum(BBN)+sum(DND) from #pra),null,(select sum(FKB) from #pra),
	(select sum(FB1) from #pra),(select sum(FB2) from #pra),(select sum(PKB) from #pra),
	(select sum(DKB) from #pra),(select sum(PB1) from #pra),(select sum(DB1) from #pra),
	(select sum(PB2) from #pra),(select sum(DB2) from #pra),(select sum(BBN) from #pra),
	(select sum(DND) from #pra),
	(select (case when (sum(PKB)+sum(BBN)+sum(DND)) = 0 then '0' else
		dbo.DSM(convert(dec(18,2),(sum(PKB)+sum(DKB))/(sum(PKB)+sum(BBN)+sum(DND))
		* 100)) end) from #pra),(select dbo.DSM(sum(PKB)+sum(DKB)) from #pra),
	(select (case when (sum(PKB)+sum(BBN)+sum(DND)) = 0 then '0' else
		dbo.DSM(convert(dec(18,2),(sum(PB1)+sum(DB1))/(sum(PKB)+sum(BBN)+sum(DND))
		* 100)) end) from #pra),(select dbo.DSM(sum(PB1)+sum(DB1)) from #pra),
	(select (case when (sum(PKB)+sum(BBN)+sum(DND)) = 0 then '0' else
		dbo.DSM(convert(dec(18,2),(sum(PB2)+sum(DB2))/(sum(PKB)+sum(BBN)+sum(DND))
		* 100)) end) from #pra),(select dbo.DSM(sum(PB2)+sum(DB2)) from #pra),0,0
	ORDER BY Urut,TGL DECLARE @cjp dec(18,2),@cjb dec(18,2)
SELECT @cjp = sum(p.INI+isnull(d.INI,0)) FROM #pa p LEFT JOIN #tda d ON p.SKP = d.SKP and
	p.Notice = d.Notice and left(p.JPH,1) = left(d.JPH,1) WHERE left(p.REK,8)='4.1.1.01'
SELECT @cjb = sum(p.INI+isnull(d.INI,0)) FROM #pa p LEFT JOIN #tda d ON p.SKP = d.SKP and
	p.Notice = d.Notice and left(p.JPH,1) = left(d.JPH,1) WHERE left(p.REK,8)='4.1.1.03'
SET @cjp = @cjp + isnull((select sum(POK)+sum(DND) FROM #ab WHERE JPH='PKB'),0)
SET @cjb = @cjb + isnull((select sum(POK)+sum(DND) FROM #ab WHERE JPH='KB1'),0)
--------------------------------------------------------------------------------
SELECT (case when sum(p.INI+isnull(d.INI,0)) = 0 then '0' else dbo.DSM(convert(dec(18,2),
	sum(p.INI+isnull(d.INI,0)) / (@cjp + @cjb) * 100)) end) AS PSN,dbo.DSM(sum(p.INI+
	isnull(d.INI,0))) AS JML,(select (select replace((replace(Kota,'Kabupaten ','')),
	'Kota ','') from MsKotaProp a where a.KotaPropID = u.SS1) from MsUPT u where u.UPTID
	= p.LokasiKend) AS UPT FROM #pa p LEFT JOIN #tda d ON p.SKP = d.SKP and left(p.JPH,1)
	= left(d.JPH,1) and p.Notice = d.Notice GROUP BY LokasiKend
--------------------------------------------------------------------------------
SELECT sum(isnull(d.INI,0)) AS JML,'Denda '+left(p.JP,3)+(case when left(p.JP,3)='PKB'
	then '' else '-KB' end) AS UPT,left(d.REK,11) AS REK,left(p.JP,3) + (case when
	left(p.JP,3)='PKB' then '' else '-KB' end) AS JNS INTO #rek FROM #pa p LEFT JOIN
	#tda d ON p.SKP = d.SKP and left(p.JPH,1) = left(d.JPH,1) and p.Notice = d.Notice
	WHERE d.REK IS NOT NULL GROUP BY left(p.JP,3),d.REK union SELECT sum(INI),JP,
	left(REK,11),(case when JP like 'PKB%' then 'PKB' else 'BBN-KB' end) FROM #pa
	GROUP BY JP,REK union
SELECT sum(POK),JP,left(REK,11),(case when JPH='PKB' then JPH else
	'BBN-KB' end) FROM #ab WHERE POK > 0 GROUP BY JP,left(REK,11),JPH
union SELECT sum(DND),JP,left(REK,11),(case when JPH='PKB' then JPH else
	'BBN-KB' end) FROM #ab WHERE DND > 0 GROUP BY JP,left(REK,11),JPH
UPDATE #rek SET UPT = replace((replace((replace(UPT,'BBN-KB ','')),'PKB ','')),
	'Kendaraan ','') UPDATE #rek SET UPT = (case when left(UPT,5)='Denda' then UPT
	else left(UPT,1) + substring(UPT,(case when left(UPT,1)='E' then 3 else 5 end),
	50) end) UPDATE #rek SET UPT = (case when left(UPT,5)='Denda' then UPT else
(case when left(UPT,1)='A' then 'Sedan, Jeep, Minibus' else (case when left(UPT,1)='B'
	then 'Bus, Microbus' else (case when left(UPT,1)='C' then 'Truck, Pick Up' else
	(case when left(UPT,1)='D' then 'Alat Berat' else 'Sepeda Motor' end) end) end)
	end) end),REK = (case when left(UPT,5)='Denda' then REK else left(UPT,1) end)
SELECT (case when sum(JML)=0 then '0' else dbo.DSM(convert(dec(18,2),100 * sum(JML)
	/ (case when JNS='PKB' then @cjp else @cjb end))) end) AS PSN,dbo.DSM(sum(JML))
	AS JML,UPT,REK,JNS FROM #rek GROUP BY UPT,REK,JNS ORDER BY REK
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sp') DROP TABLE #sp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin')DROP TABLE #fin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ab') DROP TABLE #ab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lok')DROP TABLE #lok
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rek')DROP TABLE #rek
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra')DROP TABLE #pra
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#obn')DROP TABLE #obn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
commit tran;

CREATE PROCEDURE [dbo].[SP_EPEND_FISIK_WIL]
(@upt varchar(5),@bln varchar(2),@thn varchar(4),@next varchar(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#vw') DROP TABLE #vw
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sp') DROP TABLE #sp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin')DROP TABLE #fin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra')DROP TABLE #pra
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#obn')DROP TABLE #obn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#upt')DROP TABLE #upt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ab') DROP TABLE #ab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lok')DROP TABLE #lok
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rek')DROP TABLE #rek
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tb0')DROP TABLE #tb0
SELECT UPTID INTO #upt FROM MsUPT WHERE LevelUPT = '3' AND left(KodeUPT,11) IN (select
kode_badan from vw_header) if @upt <> '' begin DELETE FROM #upt WHERE UPTID<>@upt end
SELECT * INTO #sp FROM SetoranHist WHERE month(TglBayar)=@bln AND year(TglBayar)=@thn
SELECT * INTO #vw FROM vw_penetapanomzet WHERE month(TglBayar)=@bln
	AND year(TglBayar)=@thn AND OwnerSKR IN (select * from #upt)
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir from #sp)
	AND NoKohir IN (select NoKohir from #vw where OwnerSKR in (select * from #upt))
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,
	(case when isnull(sum(vwopsprov),0) + isnull(sum(vwopskota),0) = 0 then
		isnull(sum(sp.JmlBayar),0) else isnull(sum(vwopsprov),0) end) AS INI,Keterangan
	AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,OwnerSKR,left(TransID,1)+'1.'
	+ jh.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1) else
	'' end) AS JPH,OBN,vwplat,TransID,sp.NoKohir,(select top 1 (case when NTPD is null
	then null else KohirKet end) from NomorKohir n where n.KohirID = sp.SubKohir) AS JNT,
	(select top 1 KohirKet from NomorKohir n where n.KohirID = sp.SubKohir) AS JKB,
	(case when right(Keterangan,8)='00000000' then null else Keterangan end) AS JNC,
	sp.TglBayar INTO #pa FROM ((((#sp sp LEFT JOIN #vw op ON sp.NoKohir = op.NoKohir)
	LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = op.KodeRekening) LEFT JOIN
	MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl
	ON sp.NoKohir = dtl.NoKohir) WHERE left(j.KodeRekening,5) NOT IN ('4.1.4','4.9.9')
	AND j.FlagBendaBerharga='S' AND op.KodeRekening LIKE '4.1%' GROUP BY TransID,
	j.KodeRekening,Keterangan,vwplat,WPID,SubKohir,j.NamaJenisPendapatan,sp.TglBayar,
	OBN,jh.NamaJenisPendapatan,sp.NoKohir,OwnerSKR
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD
	is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP =
	n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null AND
	right(Keterangan,8)='00000000')
SELECT WPID,jd.KodeRekening AS REK,'D' AS JNS,(case when
	isnull(sum(vwdendaopsprov),0) + isnull(sum(vwdendaopskota),0) = 0 then
	isnull(sum(JmlBayarDenda),0) else isnull(sum(vwdendaopsprov),0) end) AS INI,
Keterangan AS Notice,jd.NamaJenisPendapatan AS JP,SubKohir AS SKP,left(TransID,1) +
'2.' + jd.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1)
else '' end) AS JPH,OBN,vwplat,TransID,sp.NoKohir,sp.TglBayar INTO #tda FROM (((((#sp
	sp LEFT JOIN #vw op ON sp.NoKohir = op.NoKohir) LEFT JOIN MsJenisPendapatan j
	ON op.UsahaBadan = j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd ON
	j.RekeningDenda = jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON
	jd.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd d ON sp.NoKohir = d.NoKohir)
	WHERE JmlBayarDenda > 0 AND jd.JenisPendapatanID is not null AND JmlBayarDenda
	is not null AND op.KodeRekening LIKE '4.1%' AND jd.KodeRekening LIKE '4.1.4%'
	GROUP BY TransID,jd.KodeRekening,Keterangan,vwplat,WPID,sp.TglBayar,
	jd.NamaJenisPendapatan,SubKohir,OBN,jh.NamaJenisPendapatan,sp.NoKohir
DELETE FROM #tda WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP
	= n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null
	AND right(Keterangan,8)='00000000') DECLARE @tgl datetime SET @tgl = convert(
	datetime,@bln +'/01/'+@thn) SET @tgl = dateadd(day,-1,dateadd(month,1,@tgl))
SELECT * INTO #his FROM MsHistory WHERE WPID IN (select WPID from #pa)
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,TransID,NoKohir,(case when
	OBN = convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo from #his h
	where h.WPID = v.WPID order by DateUpdHist desc),'') else isnull((select top 1
	ObyekBadanNo from ((#his h left join SetoranHist a on h.LastSKP = a.SubKohir)
	left join SetoranHist b on a.Keterangan = b.Keterangan) where h.WPID = v.WPID
	and DateUpdHist > @tgl and SKP = b.SubKohir and ObyekBadanNo <> OBN),OBN) end)
	AS OBN,vwplat,TglBayar AS TGL INTO #tpa FROM #pa v
SELECT p.*,isnull(d.INI,0) AS DENDA INTO #ini FROM #tpa p LEFT JOIN #tda d ON p.SKP
	= d.SKP and p.Notice = d.Notice and left(p.JPH,1) = left(d.JPH,1) ORDER BY REK
CREATE TABLE #jml (URUT int IDENTITY(1,1),REK varchar(100))
INSERT INTO #jml SELECT DISTINCT REK FROM #ini ORDER BY REK
SELECT URUT,i.* INTO #gab FROM #jml j LEFT JOIN #ini i ON j.REK = i.REK DELETE FROM #gab
WHERE INI+DENDA = 0 SELECT DISTINCT INI,Notice,SKP,JPH,OBN,DENDA,TGL INTO #end FROM #gab
SELECT DISTINCT TGL,OBN,right(JPH,3) AS JPH INTO #obn FROM #end DECLARE @lok varchar(4)
SET @lok = (case when @upt='' then '' else (select SS1 from MsUPT where UPTID=@upt) end)
CREATE TABLE #ab (TGL datetime,JPH char(3),DND dec(18,2),POK dec(18,2),REK varchar(30),
	JP varchar(200),LOK char(2)) INSERT INTO #ab exec ependapatan_malut.dbo.SP_EPEND_AB
	@lok,@bln,@thn
CREATE TABLE #fin (TGL datetime,JPH char(3),Denda dec(18,2),Pokok dec(18,2))
INSERT INTO #fin SELECT TGL,right(JPH,3),sum(DENDA),sum(INI) FROM #end GROUP BY TGL,
	right(JPH,3) INSERT INTO #fin SELECT TGL,JPH,sum(DND),sum(POK) FROM #ab GROUP BY
	TGL,JPH SELECT DISTINCT TGL,
	isnull((select count(OBN)from #obn o where o.JPH='PKB' and o.TGL=f.TGL),0) AS FKB,
	isnull((select count(OBN)from #obn o where o.JPH='KB1' and o.TGL=f.TGL),0) AS FB1,
	isnull((select count(OBN)from #obn o where o.JPH='KB2' and o.TGL=f.TGL),0) AS FB2,
	isnull((select sum(Pokok)from #fin p where p.JPH='PKB' and p.TGL=f.TGL),0) AS PKB,
	isnull((select sum(Denda)from #fin p where p.JPH='PKB' and p.TGL=f.TGL),0) AS DKB,
	isnull((select sum(Pokok)from #fin p where p.JPH='KB1' and p.TGL=f.TGL),0) AS PB1,
	isnull((select sum(Denda)from #fin p where p.JPH='KB1' and p.TGL=f.TGL),0) AS DB1,
	isnull((select sum(Pokok)from #fin p where p.JPH='KB2' and p.TGL=f.TGL),0) AS PB2,
	isnull((select sum(Denda)from #fin p where p.JPH='KB2' and p.TGL=f.TGL),0) AS DB2,
	isnull((select sum(Pokok)from #fin p where p.JPH<>'PKB'and p.TGL=f.TGL),0) AS BBN,
	isnull((select sum(Denda)from #fin p where p.TGL=f.TGL),0) AS DND INTO #pra FROM #fin f
SELECT 1 AS Urut,PKB+BBN+DND AS JML,*,'0' AS CPK,'0' AS CNK,'0' AS CP1,'0' AS CN1,
	'0' AS CP2,'0' AS CN2,isnull((select sum(Pokok) + sum(Denda) from #fin p where
	p.JPH='PKB' and p.TGL = f.TGL),0) AS CJP,isnull((select sum(Pokok) + sum(Denda)
	from #fin p where left(p.JPH,2)='KB' and p.TGL = f.TGL),0) AS CJB INTO #tb0
	FROM #pra f WHERE FKB+FB1+FB2+PKB+DKB+PB1+DB1+PB2+DB2+BBN > 0 union
SELECT 0,(select sum(PKB)+sum(BBN)+sum(DND)from #pra),null,(select sum(FKB)from #pra),
	(select sum(FB1)from #pra),(select sum(FB2)from #pra),(select sum(PKB)from #pra),
	(select sum(DKB)from #pra),(select sum(PB1)from #pra),(select sum(DB1)from #pra),
	(select sum(PB2)from #pra),(select sum(DB2)from #pra),(select sum(BBN)from #pra),
	(select sum(DND)from #pra),
	(select (case when (sum(PKB)+sum(BBN)+sum(DND)) = 0 then '0' else
	dbo.DSM(convert(dec(18,2),(sum(PKB)+sum(DKB))/(sum(PKB)+sum(BBN)+sum(DND))
		* 100)) end) from #pra),(select dbo.DSM(sum(PKB)+sum(DKB)) from #pra),
	(select (case when (sum(PKB)+sum(BBN)+sum(DND)) = 0 then '0' else
	dbo.DSM(convert(dec(18,2),(sum(PB1)+sum(DB1))/(sum(PKB)+sum(BBN)+sum(DND))
		* 100)) end) from #pra),(select dbo.DSM(sum(PB1)+sum(DB1)) from #pra),
	(select (case when (sum(PKB)+sum(BBN)+sum(DND)) = 0 then '0' else
	dbo.DSM(convert(dec(18,2),(sum(PB2)+sum(DB2))/(sum(PKB)+sum(BBN)+sum(DND))
		* 100)) end) from #pra),(select dbo.DSM(sum(PB2)+sum(DB2)) from #pra),0,0
	SELECT * FROM #tb0 ORDER BY Urut,TGL DECLARE @cjp dec(18,2),@cjb dec(18,2)
SELECT @cjp = sum(p.INI+isnull(d.INI,0)) FROM #pa p LEFT JOIN #tda d ON
	p.SKP = d.SKP and p.Notice = d.Notice and left(p.JPH,1) = left(d.JPH,1)
	WHERE left(p.REK,8)='4.1.1.01' AND OwnerSKR IN (select * from #upt)
SELECT @cjb = sum(p.INI+isnull(d.INI,0)) FROM #pa p LEFT JOIN #tda d ON
	p.SKP = d.SKP and p.Notice = d.Notice and left(p.JPH,1) = left(d.JPH,1)
	WHERE left(p.REK,8)='4.1.1.03' AND OwnerSKR IN (select * from #upt)
SET @cjp = @cjp + isnull((select sum(POK)+sum(DND) FROM #ab WHERE JPH='PKB'),0)
SET @cjb = @cjb + isnull((select sum(POK)+sum(DND) FROM #ab WHERE JPH='KB1'),0)
-------------------- 01
SELECT sum(p.INI+isnull(d.INI,0)) AS JML,(select (select replace((replace(Kota,'Kota ',
	'')),'Kabupaten ','') from MsKotaProp a where a.KotaPropID = u.SS1) from MsUPT u
	where u.UPTID = p.OwnerSKR) AS UPT,(select (select Singkat from MsKotaProp a where
	a.KotaPropID = u.SS1) from MsUPT u where u.UPTID = p.OwnerSKR) AS Singkat,(select
	right(SS1,2) from MsUPT u where u.UPTID = p.OwnerSKR) AS Kode INTO #lok FROM #pa p
	LEFT JOIN #tda d ON p.SKP = d.SKP and left(p.JPH,1) = left(d.JPH,1) and p.Notice =
	d.Notice WHERE OwnerSKR IN (select * from #upt) GROUP BY OwnerSKR union
SELECT sum(DND)+sum(POK) AS JML,replace((replace(Kota,'Kabupaten ','')),'Kota ','') AS
	UPT,Singkat,LOK FROM #ab a LEFT JOIN MsKotaProp k ON right(k.KotaPropID,2) = a.LOK
	GROUP BY LOK,Kota,Singkat union SELECT 0,replace((replace(Kota,'Kabupaten ','')),
	'Kota ',''),Singkat,right(KotaPropID,2) FROM MsKotaProp WHERE KotaPropID NOT IN
	(select SS1 from MsUPT where UPTID in (select OwnerSKR from #pa) and LevelUPT='3'
	and left(KodeUPT,11) = (select kode_badan from vw_header))
SELECT (case when sum(JML)=0 then '0' else dbo.DSM(convert(dec(18,2),sum(JML) /
	(@cjp + @cjb) * 100)) end) AS PSN,dbo.DSM(sum(JML)) AS JML,UPT,Singkat,Kode
	FROM #lok WHERE UPT IS NOT NULL GROUP BY UPT,Singkat,Kode ORDER BY Kode
-------------------- 02
SELECT sum(isnull(d.INI,0)) AS JML,'Denda '+left(p.JP,3)+(case when left(p.JP,3)='PKB'
	then '' else '-KB' end) AS UPT,left(d.REK,11) AS REK,left(p.JP,3) + (case when
left(p.JP,3)='PKB' then '' else '-KB' end) AS JNS INTO #rek FROM #pa p LEFT JOIN #tda
	d ON p.SKP=d.SKP AND left(p.JPH,1) = left(d.JPH,1) AND p.Notice = d.Notice WHERE
	d.REK IS NOT NULL AND OwnerSKR IN (select * from #upt) GROUP BY left(p.JP,3),d.REK
union SELECT sum(INI),JP,left(REK,11),(case when JP like 'PKB%' then 'PKB' else
	'BBN-KB' end) FROM #pa WHERE OwnerSKR IN (select * from #upt) GROUP BY JP,REK
union SELECT sum(POK),JP,left(REK,11),(case when JPH='PKB' then JPH else
	'BBN-KB' end) FROM #ab WHERE POK > 0 GROUP BY JP,left(REK,11),JPH
union SELECT sum(DND),JP,left(REK,11),(case when JPH='PKB' then JPH else
	'BBN-KB' end) FROM #ab WHERE DND > 0 GROUP BY JP,left(REK,11),JPH
UPDATE #rek SET UPT = replace((replace((replace(UPT,'BBN-KB ','')),'PKB ','')),
	'Kendaraan ','') UPDATE #rek SET UPT = (case when left(UPT,5)='Denda' then UPT
	else left(UPT,1) + substring(UPT,(case when left(UPT,1)='E' then 3 else 5 end),
	50) end) UPDATE #rek SET UPT = (case when left(UPT,5)='Denda' then UPT else
(case when left(UPT,1)='A' then 'Sedan, Jeep, Minibus' else (case when left(UPT,1)='B'
	then 'Bus, Microbus' else (case when left(UPT,1)='C' then 'Truck, Pick Up' else
	(case when left(UPT,1)='D' then 'Alat Berat' else 'Sepeda Motor' end) end) end)
	end) end),REK = (case when left(UPT,5)='Denda' then REK else left(UPT,1) end)
SELECT (case when sum(JML)=0 then '0' else dbo.DSM(convert(dec(18,2),100 * sum(JML)
	/ (case when JNS='PKB' then @cjp else @cjb end))) end) AS PSN,dbo.DSM(sum(JML))
	AS JML,UPT,REK,JNS FROM #rek GROUP BY UPT,REK,JNS ORDER BY REK
-------------------- 03
if @next = 'Y' begin DECLARE @qp nvarchar(4000),@pi varchar(15),@hit int
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t3') DROP TABLE #t3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ct4')DROP TABLE #ct4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t4') DROP TABLE #t4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tj') DROP TABLE #tj
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ctj')DROP TABLE #ctj
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tj2')DROP TABLE #tj2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tk') DROP TABLE #tk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ctk')DROP TABLE #ctk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tk2')DROP TABLE #tk2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p1') DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p2') DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p3') DROP TABLE #p3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p4') DROP TABLE #p4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nx') DROP TABLE #nx
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#cnx')DROP TABLE #cnx
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gp') DROP TABLE #gp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gt') DROP TABLE #gt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tg') DROP TABLE #tg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ng') DROP TABLE #ng
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nt') DROP TABLE #nt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lo2')DROP TABLE #lo2
SELECT sum(p.INI+isnull(d.INI,0)) AS JML,(select (select replace((replace(Kota,'Kota ',
	'')),'Kabupaten ','') from MsKotaProp a where a.KotaPropID = u.SS1) from MsUPT u
	where u.UPTID = p.OwnerSKR) AS UPT,(select (select Singkat from MsKotaProp a
	where a.KotaPropID = u.SS1) from MsUPT u where u.UPTID = p.OwnerSKR) AS Singkat,
	(select right(SS1,2) from MsUPT u where u.UPTID = p.OwnerSKR) AS Kode,p.TglBayar,
	'0' AS CPK INTO #t3 FROM #pa p LEFT JOIN #tda d ON p.SKP = d.SKP AND left(p.JPH,1)
	= left(d.JPH,1) AND p.Notice = d.Notice GROUP BY p.TglBayar,OwnerSKR union
SELECT sum(DND)+sum(POK),replace((replace(Kota,'Kota ','')),'Kabupaten ',''),Singkat,
	LOK,TGL,'0' FROM #ab a LEFT JOIN MsKotaProp k ON a.LOK = right(k.KotaPropID,2)
	WHERE Singkat IS NOT NULL GROUP BY LOK,Singkat,Kota,TGL
CREATE TABLE #nx (JML dec(18,2),UPT varchar(50),SGKT varchar(50),Kode char(2),TGL datetime)
SET @qp = 'INSERT INTO #nx SELECT sum(JML),UPT,Singkat,Kode,TglBayar FROM #t3 GROUP BY UPT,
	Singkat,Kode,TglBayar' declare cu cursor for SELECT right(KotaPropID,2) FROM MsKotaProp
open cu fetch next from cu into @pi while @@fetch_status = 0 begin SET @qp = @qp + ' union
	SELECT DISTINCT 0,UPT,Singkat,Kode,TGL FROM #t3 a LEFT JOIN #tb0 t ON a.CPK=t.CPK WHERE
	Kode=' +@pi+' AND Urut=1 AND TGL NOT IN (select TglBayar from #t3 where Kode=' +@pi+')'
	fetch next from cu into @pi end close cu deallocate cu exec sys.sp_executesql @qp
SELECT count(Kode) AS JML,TGL INTO #cnx FROM #nx GROUP BY TGL DELETE FROM #nx
	WHERE TGL IN (select TGL from #cnx where JML < (select count(KotaPropID)
	from MsKotaProp)) SELECT * FROM #nx ORDER BY Kode,TGL
-------------------- 04
SELECT DISTINCT @hit = count(Kode) FROM #nx WHERE TGL = (select top 1 TGL from #nx)
SELECT convert(dec(18,0),sum(JML)/(@hit-isnull((select distinct count(UPT) from #nx n
	where n.TGL = x.TGL and JML = 0 group by TGL),0))) AS JML,TGL INTO #gp FROM #nx x
	GROUP BY TGL
SELECT convert(bigint,datediff(second,'1970-01-01',TGL)) * 1000 AS TS,
	(case when (select min(JML) from #nx n where n.TGL = g.TGL and n.JML > 0)
		= (select max(JML) from #nx n where n.TGL = g.TGL) then
	(select max(JML) from #nx n where n.TGL = g.TGL) else JML end) AS JML,TGL,
	isnull((select min(JML) from #nx n where n.TGL = g.TGL and n.JML > 0),0) AS MI,
	isnull((select max(JML) from #nx n where n.TGL = g.TGL),0) AS MA FROM #gp g
-------------------- 05
SELECT sum(p.INI+isnull(d.INI,0)) AS JML,p.JP,p.JP AS KD,p.TglBayar AS TG,'0' AS CP,
	(select right(SS1,2) from MsUPT u where u.UPTID = p.OwnerSKR) AS LK INTO #t4
	FROM #pa p LEFT JOIN #tda d ON left(p.JPH,1) = left(d.JPH,1) AND p.SKP = d.SKP
	AND p.Notice = d.Notice GROUP BY p.TglBayar,p.JP,OwnerSKR union SELECT sum(DND)
	+sum(POK),'D-0 Alat Berat','D',TGL,'0',LOK FROM #ab GROUP BY TGL,LOK
DELETE FROM #t4 WHERE TG IS NULL UPDATE #t4 SET JP = replace((replace(JP,'PKB ','')),
	'BBN-KB ','') UPDATE #t4 SET JP = substring(JP,(case when left(JP,1)='E' then 3
	else 5 end),50),KD = left(JP,1)
UPDATE #t4 SET JP = (case when KD='A' then 'Sedan, Jeep, Minibus' else (case when
	KD='B' then 'Bus, Microbus' else (case when KD='C' then 'Truck, Pick Up' else
	(case when KD='D' then 'Alat Berat' else 'Sepeda Motor' end) end) end) end)
SELECT count(JP) AS JML,TG INTO #ct4 FROM #t4 GROUP BY TG DELETE FROM #t4 WHERE TG
IN (select TG from #ct4 where JML < 4) SELECT DISTINCT JP,KD FROM #t4 ORDER BY KD
-------------------- 06
SELECT sum(JML) AS JML,JP,KD,TG,
	isnull((select sum(JML)from #t4 n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='01'),0)AS L01,
	isnull((select sum(JML)from #t4 n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='02'),0)AS L02,
	isnull((select sum(JML)from #t4 n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='03'),0)AS L03,
	isnull((select sum(JML)from #t4 n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='04'),0)AS L04,
	isnull((select sum(JML)from #t4 n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='05'),0)AS L05,
	isnull((select sum(JML)from #t4 n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='06'),0)AS L06,
	isnull((select sum(JML)from #t4 n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='07'),0)AS L07,
	isnull((select sum(JML)from #t4 n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='08'),0)AS L08,
	isnull((select sum(JML)from #t4 n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='71'),0)AS L71,
	isnull((select sum(JML)from #t4 n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='72'),0)AS L72 FROM #t4 t GROUP BY JP,KD,TG
union SELECT DISTINCT 0,a.JP,KD,t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #t4
	a ON t.CPK = a.CP WHERE (select top 1 b.JML from #t4 b where b.TG = t.TGL and
	b.KD = a.KD) IS NULL AND Urut=1 ORDER BY TG,KD
-------------------- 07
SELECT sum(p.INI+isnull(d.INI,0)) AS JML,p.vwplat AS KD,p.TglBayar AS TG,'0' AS CP,
	(select right(SS1,2) from MsUPT u where u.UPTID = p.OwnerSKR) AS LK INTO #tk
	FROM #pa p LEFT JOIN #tda d ON left(p.JPH,1) = left(d.JPH,1) AND p.SKP = d.SKP AND
	p.Notice = d.Notice GROUP BY p.TglBayar,p.vwplat,OwnerSKR union SELECT sum(DND) +
	sum(POK),'H',TGL,'0',LOK FROM #ab GROUP BY TGL,LOK DELETE FROM #tk WHERE TG IS NULL
SELECT count(KD) AS HIT,sum(JML) AS RP,TG INTO #ctk FROM #tk GROUP BY TG
DELETE FROM #tk WHERE TG IN (select TG from #ctk where RP=0 AND HIT=1)
SELECT sum(JML) AS JML,KD,TG,
	isnull((select sum(JML)from #tk n where n.KD=t.KD and n.TG=t.TG and LK='01'),0)AS L01,
	isnull((select sum(JML)from #tk n where n.KD=t.KD and n.TG=t.TG and LK='02'),0)AS L02,
	isnull((select sum(JML)from #tk n where n.KD=t.KD and n.TG=t.TG and LK='03'),0)AS L03,
	isnull((select sum(JML)from #tk n where n.KD=t.KD and n.TG=t.TG and LK='04'),0)AS L04,
	isnull((select sum(JML)from #tk n where n.KD=t.KD and n.TG=t.TG and LK='05'),0)AS L05,
	isnull((select sum(JML)from #tk n where n.KD=t.KD and n.TG=t.TG and LK='06'),0)AS L06,
	isnull((select sum(JML)from #tk n where n.KD=t.KD and n.TG=t.TG and LK='07'),0)AS L07,
	isnull((select sum(JML)from #tk n where n.KD=t.KD and n.TG=t.TG and LK='08'),0)AS L08,
	isnull((select sum(JML)from #tk n where n.KD=t.KD and n.TG=t.TG and LK='71'),0)AS L71,
	isnull((select sum(JML)from #tk n where n.KD=t.KD and n.TG=t.TG and LK='72'),0)AS L72
	FROM #tk t GROUP BY KD,TG union
SELECT DISTINCT 0,'H',t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tk a ON t.CPK=a.CP
WHERE Urut=1 AND(select top 1 b.JML from #tk b where b.TG=t.TGL and KD='H') IS NULL union
SELECT DISTINCT 0,'M',t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tk a ON t.CPK=a.CP
WHERE Urut=1 AND(select top 1 b.JML from #tk b where b.TG=t.TGL and KD='M') IS NULL union
SELECT DISTINCT 0,'K',t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tk a ON t.CPK=a.CP
WHERE Urut=1 AND(select top 1 b.JML from #tk b where b.TG=t.TGL and KD='K') IS NULL
	ORDER BY TG,KD
-------------------- 08
SELECT sum(p.INI+isnull(d.INI,0)) AS JML,p.JP,p.JP AS KD,p.TglBayar AS TG,p.vwplat
	AS PL,(select right(SS1,2) from MsUPT u where u.UPTID=p.OwnerSKR) AS LK INTO #p1
	FROM #pa p LEFT JOIN #tda d ON left(p.JPH,1)=left(d.JPH,1) AND p.Notice=d.Notice
	AND p.SKP=d.SKP GROUP BY p.TglBayar,p.JP,p.vwplat,OwnerSKR union
SELECT sum(DND) + sum(POK),'D-0 Alat Berat','D',TGL,'H',LOK FROM #ab GROUP BY TGL,LOK
DELETE FROM #p1 WHERE TG IS NULL UPDATE #p1 SET JP = replace((replace(JP,'PKB ','')),
	'BBN-KB ','') UPDATE #p1 SET JP = substring(JP,(case when left(JP,1)='E' then 3
	else 5 end),50),KD = left(JP,1)
UPDATE #p1 SET JP = (case when KD='A' then 'Sedan, Jeep, Minibus' else (case when
	KD='B' then 'Bus, Microbus' else (case when KD='C' then 'Truck, Pick Up' else
	(case when KD='D' then 'Alat Berat' else 'Sepeda Motor' end) end) end) end)
SELECT isnull((select top 1 PL from #p1 s where s.PL = p.PlatID
	and KD='A'),'A') AS KD,PlatID INTO #p2 FROM MsPlat p union
SELECT isnull((select top 1 PL from #p1 s where s.PL = p.PlatID
	and KD='B'),'B'),PlatID FROM MsPlat p union
SELECT isnull((select top 1 PL from #p1 s where s.PL = p.PlatID
	and KD='C'),'C'),PlatID FROM MsPlat p union
SELECT isnull((select top 1 PL from #p1 s where s.PL = p.PlatID
	and KD='D'),'D'),PlatID FROM MsPlat p union
SELECT isnull((select top 1 PL from #p1 s where s.PL = p.PlatID
	and KD='E'),'E'),PlatID FROM MsPlat p
SELECT @qp = 'SELECT dbo.DSM(convert(dec(18,2),sum(JML)/(select sum(JML) from #p1 s
where s.KD = p.KD) * 100)) AS PSN,JP,KD,PL'SELECT @qp=@qp+','+dbo.EPEND_QUE('01','X')
SELECT @qp=@qp+','+dbo.EPEND_QUE('02','X') SELECT @qp=@qp+','+dbo.EPEND_QUE('03','X')
SELECT @qp=@qp+','+dbo.EPEND_QUE('04','X') SELECT @qp=@qp+','+dbo.EPEND_QUE('05','X')
SELECT @qp=@qp+','+dbo.EPEND_QUE('06','X') SELECT @qp=@qp+','+dbo.EPEND_QUE('07','X')
SELECT @qp=@qp+','+dbo.EPEND_QUE('08','X') SELECT @qp=@qp+','+dbo.EPEND_QUE('71','X')
SELECT @qp=@qp+','+dbo.EPEND_QUE('72','X') SELECT @qp=@qp+' FROM #p1 p GROUP BY JP,KD,PL
union SELECT ''0'',(select top 1 JP from #p1 t where t.KD = p.KD),*,''0'',''0'',''0'',
''0'',''0'',''0'',''0'',''0'',''0'',''0'' FROM #p2 p WHERE PlatID<>KD AND (select top 1
JP from #p1 t where t.KD = p.KD) IS NOT NULL ORDER BY KD,PL' exec sys.sp_executesql @qp
-------------------- 09
SELECT DISTINCT Singkat,Kode FROM #lok WHERE Singkat IS NOT NULL
	union SELECT namaprop,'99' FROM vw_header ORDER BY Kode
-------------------- 10
CREATE TABLE #p3 (PL char(1),L01 varchar(6),L02 varchar(6),L03 varchar(6),L04 varchar(6),
L05 varchar(6),L06 varchar(6),L07 varchar(6),L08 varchar(6),L09 varchar(6),L10 varchar(6),
L99 varchar(6)) SELECT @qp='SELECT ''H'' AS PL' SELECT @qp=@qp+','+dbo.EPEND_QUE('01','H')
SELECT @qp=@qp+','+dbo.EPEND_QUE('02','H') SELECT @qp=@qp+','+dbo.EPEND_QUE('03','H')
SELECT @qp=@qp+','+dbo.EPEND_QUE('04','H') SELECT @qp=@qp+','+dbo.EPEND_QUE('05','H')
SELECT @qp=@qp+','+dbo.EPEND_QUE('06','H') SELECT @qp=@qp+','+dbo.EPEND_QUE('07','H')
SELECT @qp=@qp+','+dbo.EPEND_QUE('08','H') SELECT @qp=@qp+','+dbo.EPEND_QUE('71','H')
SELECT @qp=@qp+','+dbo.EPEND_QUE('72','H') SELECT @qp=@qp+','+dbo.EPEND_QUE('99','H')
INSERT INTO #p3 exec sys.sp_executesql @qp
SELECT @qp='SELECT ''M'' AS PL' SELECT @qp=@qp+','+dbo.EPEND_QUE('01','M')
SELECT @qp=@qp+','+dbo.EPEND_QUE('02','M') SELECT @qp=@qp+','+dbo.EPEND_QUE('03','M')
SELECT @qp=@qp+','+dbo.EPEND_QUE('04','M') SELECT @qp=@qp+','+dbo.EPEND_QUE('05','M')
SELECT @qp=@qp+','+dbo.EPEND_QUE('06','M') SELECT @qp=@qp+','+dbo.EPEND_QUE('07','M')
SELECT @qp=@qp+','+dbo.EPEND_QUE('08','M') SELECT @qp=@qp+','+dbo.EPEND_QUE('71','M')
SELECT @qp=@qp+','+dbo.EPEND_QUE('72','M') SELECT @qp=@qp+','+dbo.EPEND_QUE('99','M')
INSERT INTO #p3 exec sys.sp_executesql @qp
SELECT @qp='SELECT ''K'' AS PL' SELECT @qp=@qp+','+dbo.EPEND_QUE('01','K')
SELECT @qp=@qp+','+dbo.EPEND_QUE('02','K') SELECT @qp=@qp+','+dbo.EPEND_QUE('03','K')
SELECT @qp=@qp+','+dbo.EPEND_QUE('04','K') SELECT @qp=@qp+','+dbo.EPEND_QUE('05','K')
SELECT @qp=@qp+','+dbo.EPEND_QUE('06','K') SELECT @qp=@qp+','+dbo.EPEND_QUE('07','K')
SELECT @qp=@qp+','+dbo.EPEND_QUE('08','K') SELECT @qp=@qp+','+dbo.EPEND_QUE('71','K')
SELECT @qp=@qp+','+dbo.EPEND_QUE('72','K') SELECT @qp=@qp+','+dbo.EPEND_QUE('99','K')
INSERT INTO #p3 exec sys.sp_executesql @qp
SELECT (case when left(p.REK,8)='4.1.1.01' then 'P' else 'B' end) AS PL,sum(p.INI
	+isnull(d.INI,0)) AS JML,(select right(SS1,2) from MsUPT u where p.OwnerSKR =
	u.UPTID) AS LK INTO #p4 FROM #pa p LEFT JOIN #tda d ON p.Notice = d.Notice and
	left(p.JPH,1) = left(d.JPH,1) and p.SKP = d.SKP GROUP BY OwnerSKR,left(p.REK,8)
union SELECT left(JPH,1),sum(DND)+sum(POK),LOK FROM #ab GROUP BY LOK,left(JPH,1)
union SELECT 'P',0,right(KotaPropID,2) FROM MsKotaProp WHERE KotaPropID NOT
	IN (select SS1 from MsUPT where UPTID in (select OwnerSKR from #pa) and
	LevelUPT='3' and left(KodeUPT,11) = (select kode_badan from vw_header))
union SELECT 'B',0,right(KotaPropID,2) FROM MsKotaProp WHERE KotaPropID NOT
	IN (select SS1 from MsUPT where UPTID in (select OwnerSKR from #pa) and
	LevelUPT='3' and left(KodeUPT,11) = (select kode_badan from vw_header))
DELETE FROM #p4 WHERE PL='' OR LK=''
SELECT @qp='SELECT ''P'' AS PL' SELECT @qp=@qp+','+dbo.EPEND_QUE('01','P')
SELECT @qp=@qp+','+dbo.EPEND_QUE('02','P') SELECT @qp=@qp+','+dbo.EPEND_QUE('03','P')
SELECT @qp=@qp+','+dbo.EPEND_QUE('04','P') SELECT @qp=@qp+','+dbo.EPEND_QUE('05','P')
SELECT @qp=@qp+','+dbo.EPEND_QUE('06','P') SELECT @qp=@qp+','+dbo.EPEND_QUE('07','P')
SELECT @qp=@qp+','+dbo.EPEND_QUE('08','P') SELECT @qp=@qp+','+dbo.EPEND_QUE('71','P')
SELECT @qp=@qp+','+dbo.EPEND_QUE('72','P') SELECT @qp=@qp+','+dbo.EPEND_QUE('99','P')
INSERT INTO #p3 exec sys.sp_executesql @qp
SELECT @qp='SELECT ''B'' AS PL' SELECT @qp=@qp+','+dbo.EPEND_QUE('01','B')
SELECT @qp=@qp+','+dbo.EPEND_QUE('02','B') SELECT @qp=@qp+','+dbo.EPEND_QUE('03','B')
SELECT @qp=@qp+','+dbo.EPEND_QUE('04','B') SELECT @qp=@qp+','+dbo.EPEND_QUE('05','B')
SELECT @qp=@qp+','+dbo.EPEND_QUE('06','B') SELECT @qp=@qp+','+dbo.EPEND_QUE('07','B')
SELECT @qp=@qp+','+dbo.EPEND_QUE('08','B') SELECT @qp=@qp+','+dbo.EPEND_QUE('71','B')
SELECT @qp=@qp+','+dbo.EPEND_QUE('72','B') SELECT @qp=@qp+','+dbo.EPEND_QUE('99','B')
INSERT INTO #p3 exec sys.sp_executesql @qp SELECT * FROM #p3
-------------------- 11
DELETE FROM #pa WHERE REK NOT LIKE '4.1.1.01%' DELETE FROM #pa WHERE NoKohir NOT IN
	(select NoKohir from #vw where TglJatuhTempo < TglBayar and MasaAkhir < TglBayar
	and NoKohir in (select NoKohir from #pa))
SELECT sum(INI) AS JML,(select (select replace((replace(Kota,'Kabupaten ','')),
	'Kota ','') from MsKotaProp a where a.KotaPropID = u.SS1) from MsUPT u where
	u.UPTID = p.OwnerSKR) AS UPT,(select (select Singkat from MsKotaProp a where
	a.KotaPropID = u.SS1) from MsUPT u where u.UPTID = p.OwnerSKR) AS Singkat,
(select right(SS1,2) from MsUPT u where u.UPTID = p.OwnerSKR) AS Kode,TglBayar,
	'0' AS CPK INTO #tg FROM #pa p GROUP BY TglBayar,OwnerSKR
CREATE TABLE #ng (JML dec(18,2),UPT varchar(50),SGKT varchar(50),Kode char(2),TGL datetime)
SET @qp = 'INSERT INTO #ng SELECT sum(JML),UPT,Singkat,Kode,TglBayar FROM #tg GROUP BY UPT,
	Singkat,Kode,TglBayar' declare cu cursor for SELECT right(KotaPropID,2) FROM MsKotaProp
	open cu fetch next from cu into @pi while @@fetch_status = 0 begin SET @qp = @qp +
' union SELECT DISTINCT 0,UPT,Singkat,Kode,TGL FROM #tg a LEFT JOIN #tb0 t ON a.CPK = t.CPK
WHERE Kode='+@pi+' AND Urut=1 AND TGL NOT IN (select TglBayar from #tg where Kode='+@pi+')'
	fetch next from cu into @pi end close cu deallocate cu exec sys.sp_executesql @qp
SELECT sum(JML) AS JML,TGL INTO #nt FROM #ng GROUP BY TGL DELETE FROM #ng
	WHERE TGL IN (select TGL from #nt where JML = 0) SELECT * FROM #ng union
	SELECT sum(JML),'','','00',TGL FROM #ng GROUP BY TGL ORDER BY Kode,TGL
-------------------- 12
SELECT sum(INI) AS JML,vwplat AS KD,TglBayar AS TG,'0' AS CP,(select right(SS1,2) from
	MsUPT u where u.UPTID = p.OwnerSKR) AS LK INTO #tk2 FROM #pa p GROUP BY TglBayar,
	vwplat,OwnerSKR DELETE FROM #tk2 WHERE TG IS NULL SELECT sum(JML) AS JML,KD,TG,
	isnull((select sum(JML)from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='01'),0)AS L01,
	isnull((select sum(JML)from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='02'),0)AS L02,
	isnull((select sum(JML)from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='03'),0)AS L03,
	isnull((select sum(JML)from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='04'),0)AS L04,
	isnull((select sum(JML)from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='05'),0)AS L05,
	isnull((select sum(JML)from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='06'),0)AS L06,
	isnull((select sum(JML)from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='07'),0)AS L07,
	isnull((select sum(JML)from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='08'),0)AS L08,
	isnull((select sum(JML)from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='71'),0)AS L71,
	isnull((select sum(JML)from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='72'),0)AS L72
	FROM #tk2 t GROUP BY KD,TG union
SELECT DISTINCT 0,'H',t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tk2 a ON
	t.CPK=a.CP WHERE Urut=1 AND(select top 1 b.JML from #tk2 b where b.TG=t.TGL
	and KD='H') IS NULL AND t.TGL IN (select TG from #tk2) union
SELECT DISTINCT 0,'M',t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tk2 a ON
	t.CPK=a.CP WHERE Urut=1 AND(select top 1 b.JML from #tk2 b where b.TG=t.TGL
	and KD='M') IS NULL AND t.TGL IN (select TG from #tk2) union
SELECT DISTINCT 0,'K',t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tk2 a ON
	t.CPK=a.CP WHERE Urut=1 AND(select top 1 b.JML from #tk2 b where b.TG=t.TGL
	and KD='K') IS NULL AND t.TGL IN (select TG from #tk2) ORDER BY TG,KD
-------------------- 13
SELECT sum(INI) AS JML,(select (select replace((replace(Kota,'Kota ','')),'Kabupaten ',
	'') from MsKotaProp a where a.KotaPropID = u.SS1) from MsUPT u where p.OwnerSKR =
	u.UPTID) AS UPT,(select (select Singkat from MsKotaProp a where a.KotaPropID = u.SS1)
	from MsUPT u where u.UPTID = p.OwnerSKR) AS Singkat,(select right(SS1,2) from MsUPT u
	where u.UPTID = p.OwnerSKR) AS Kode INTO #lo2 FROM #pa p GROUP BY OwnerSKR union
SELECT 0,replace((replace(Kota,'Kabupaten ','')),'Kota ',''),Singkat,right(KotaPropID,2)
	FROM MsKotaProp WHERE KotaPropID NOT IN (select SS1 from MsUPT where UPTID in (select
	OwnerSKR from #pa) and LevelUPT='3' and left(KodeUPT,11) = (select kode_badan from
	vw_header)) SELECT @cjp = sum(INI) FROM #pa WHERE left(REK,8)='4.1.1.01'
SELECT (case when sum(JML)=0 then '0' else dbo.DSM(convert(dec(18,2),sum(JML) /
	@cjp * 100)) end) AS PSN,dbo.DSM(sum(JML)) AS JML,UPT,Singkat,Kode FROM #lo2
	WHERE UPT IS NOT NULL GROUP BY UPT,Singkat,Kode ORDER BY Kode
-------------------- 14
SELECT sum(INI) AS JML,JP,JP AS KD,TglBayar AS TG,'0' AS CP,(select right(SS1,2)
	from MsUPT u where u.UPTID = p.OwnerSKR) AS LK INTO #tj FROM #pa p GROUP BY
	TglBayar,JP,OwnerSKR DELETE FROM #tj WHERE TG IS NULL UPDATE #tj SET JP =
	replace((replace(JP,'BBN-KB ','')),'PKB ','') UPDATE #tj SET KD = left(JP,1)
UPDATE #tj SET JP = (case when KD='A' then 'Sedan, Jeep, Minibus' else (case when
	KD='B' then 'Bus, Microbus' else (case when KD='C' then 'Truck, Pick Up' else
	(case when KD='D' then 'Alat Berat' else 'Sepeda Motor' end) end) end) end)
SELECT sum(JML) AS JML,JP,KD,TG,
	isnull((select sum(JML)from #tj n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='01'),0)AS L01,
	isnull((select sum(JML)from #tj n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='02'),0)AS L02,
	isnull((select sum(JML)from #tj n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='03'),0)AS L03,
	isnull((select sum(JML)from #tj n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='04'),0)AS L04,
	isnull((select sum(JML)from #tj n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='05'),0)AS L05,
	isnull((select sum(JML)from #tj n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='06'),0)AS L06,
	isnull((select sum(JML)from #tj n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='07'),0)AS L07,
	isnull((select sum(JML)from #tj n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='08'),0)AS L08,
	isnull((select sum(JML)from #tj n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='71'),0)AS L71,
	isnull((select sum(JML)from #tj n where n.KD=t.KD
	and n.TG=t.TG and n.JP=t.JP and LK='72'),0)AS L72
	INTO #tj2 FROM #tj t GROUP BY JP,KD,TG union
SELECT DISTINCT 0,a.JP,KD,t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tj a ON
	t.CPK = a.CP WHERE t.TGL IN (select TG from #tj) AND (select top 1 b.JML from
	#tj b where b.TG = t.TGL and b.KD = a.KD) IS NULL AND Urut = 1 ORDER BY TG,KD
SELECT TG,sum(JML+L01+L02+L03+L04+L05+L06+L07+L08+L71+L72) AS CEK INTO #ctj FROM #tj2
	GROUP BY TG SELECT * FROM #tj2 WHERE TG NOT IN (select TG from #ctj where CEK=0)
-------------------- 15
SELECT DISTINCT @hit = count(Kode) FROM #ng WHERE TGL = (select top 1 TGL from #ng)
SELECT (case when isnull(@hit-isnull((select distinct count(UPT) from #ng n where
	n.TGL = x.TGL and JML = 0 group by TGL),0),0) = 0 then 0 else convert(dec(18,0),
	sum(JML)/(@hit-isnull((select distinct count(UPT) from #ng n where n.TGL = x.TGL
	and JML = 0 group by TGL),0))) end) AS JML,TGL INTO #gt FROM #ng x GROUP BY TGL
DELETE FROM #gt WHERE JML = 0
SELECT convert(bigint,datediff(second,'1970-01-01',TGL)) * 1000 AS TS,
	(case when (select min(JML) from #ng n where n.TGL = g.TGL and
	n.JML > 0) = (select max(JML) from #ng n where n.TGL = g.TGL) then
	isnull((select max(JML) from #ng n where n.TGL = g.TGL),0) else JML end) AS JML,
TGL,isnull((select min(JML) from #ng n where n.TGL = g.TGL and n.JML > 0),0) AS MI,
	isnull((select max(JML) from #ng n where n.TGL = g.TGL),0) AS MA FROM #gt g
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t3') DROP TABLE #t3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t4') DROP TABLE #t4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ct4')DROP TABLE #ct4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tj') DROP TABLE #tj
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ctj')DROP TABLE #ctj
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tj2')DROP TABLE #tj2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tk') DROP TABLE #tk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ctk')DROP TABLE #ctk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tk2')DROP TABLE #tk2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p1') DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p2') DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p3') DROP TABLE #p3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p4') DROP TABLE #p4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nx') DROP TABLE #nx
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#cnx')DROP TABLE #cnx
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gp') DROP TABLE #gp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gt') DROP TABLE #gt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tg') DROP TABLE #tg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ng') DROP TABLE #ng
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nt') DROP TABLE #nt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lo2')DROP TABLE #lo2 end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#vw') DROP TABLE #vw
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sp') DROP TABLE #sp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin')DROP TABLE #fin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra')DROP TABLE #pra
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#obn')DROP TABLE #obn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#upt')DROP TABLE #upt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ab') DROP TABLE #ab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lok')DROP TABLE #lok
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rek')DROP TABLE #rek
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tb0')DROP TABLE #tb0
commit tran;

CREATE PROCEDURE [dbo].[SP_EPEND_FISIK_WIL_NON]
(@upt varchar(5),@bln varchar(2),@thn varchar(4),@next varchar(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sp') DROP TABLE #sp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin')DROP TABLE #fin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra')DROP TABLE #pra
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#obn')DROP TABLE #obn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#upt')DROP TABLE #upt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ab') DROP TABLE #ab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lok')DROP TABLE #lok
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rek')DROP TABLE #rek
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tb0')DROP TABLE #tb0
SELECT UPTID INTO #upt FROM MsUPT WHERE LevelUPT = '3' AND left(KodeUPT,11) IN
(select kode_badan from vw_header) declare @kota char(4) SELECT @kota = kotaid
FROM vw_header if @upt <> '' begin DELETE FROM #upt WHERE UPTID <> @upt end
SELECT * INTO #sp FROM SetoranHist WHERE month(TglBayar)=@bln and year(TglBayar)=@thn
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir from #sp) AND
NoKohir IN (select NoKohir from vw_penetapanomzet where OwnerSKR in (select * from #upt))
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,isnull(sum(sp.JmlBayar),0) AS INI,Keterangan
	AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,OwnerSKR,left(TransID,1)+'1.'
	+ jh.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1) else
	'' end) AS JPH,OBN,vwplat,TransID,sp.NoKohir,(select top 1 (case when NTPD is null
	then null else KohirKet end) from NomorKohir n where n.KohirID = sp.SubKohir) AS JNT,
	(select top 1 KohirKet from NomorKohir n where n.KohirID = sp.SubKohir) AS JKB,
	(case when right(Keterangan,8)='00000000' then null else Keterangan end) AS JNC,
	sp.TglBayar INTO #pa FROM ((((#sp sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
	= op.NoKohir) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = op.KodeRekening)
LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl
	ON sp.NoKohir = dtl.NoKohir) WHERE left(j.KodeRekening,5) NOT IN ('4.1.4','4.9.9')
	AND j.FlagBendaBerharga='S' AND op.KodeRekening LIKE '4.1%' AND vwopsid = @kota
	GROUP BY TransID,j.KodeRekening,Keterangan,vwplat,WPID,SubKohir,OwnerSKR,vwopsid,
	j.NamaJenisPendapatan,sp.TglBayar,OBN,jh.NamaJenisPendapatan,sp.NoKohir
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD
	is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP =
	n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null AND
	right(Keterangan,8)='00000000')
SELECT WPID,jd.KodeRekening AS REK,'D' AS JNS,isnull(sum(JmlBayarDenda),0) AS INI,
	Keterangan AS Notice,jd.NamaJenisPendapatan AS JP,SubKohir AS SKP,left(TransID,1) +
	'2.' + jd.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1)
else '' end) AS JPH,OBN,vwplat,TransID,sp.NoKohir,sp.TglBayar INTO #tda FROM (((((#sp sp
LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir) LEFT JOIN MsJenisPendapatan j
	ON op.UsahaBadan = j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd ON
	j.RekeningDenda = jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON
	jd.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd d ON sp.NoKohir = d.NoKohir)
	WHERE JmlBayarDenda > 0 AND jd.JenisPendapatanID is not null AND JmlBayarDenda is
	not null AND op.KodeRekening LIKE '4.1%' AND jd.KodeRekening LIKE '4.1.4%' AND
	vwopsid = @kota GROUP BY TransID,jd.KodeRekening,Keterangan,vwplat,WPID,vwopsid,
	sp.TglBayar,jd.NamaJenisPendapatan,SubKohir,OBN,jh.NamaJenisPendapatan,sp.NoKohir
DELETE FROM #tda WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON SKP
	= KohirID) LEFT JOIN SetoranHist s ON KohirID = SubKohir) WHERE NTPD is null AND
	right(Keterangan,8)='00000000') DECLARE @tgl datetime SET @tgl = convert(datetime,
	@bln +'/01/'+@thn) SET @tgl = dateadd(day,-1,dateadd(month,1,@tgl))
SELECT * INTO #his FROM MsHistory WHERE WPID IN (select WPID from #pa)
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,TransID,NoKohir,(case when
	OBN = convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo from #his h
	where h.WPID = v.WPID order by DateUpdHist desc),'') else isnull((select top 1
	ObyekBadanNo from ((#his h left join SetoranHist a on h.LastSKP = a.SubKohir)
	left join SetoranHist b on a.Keterangan = b.Keterangan) where h.WPID = v.WPID
	and DateUpdHist > @tgl and SKP = b.SubKohir and ObyekBadanNo <> OBN),OBN) end)
	AS OBN,vwplat,TglBayar AS TGL INTO #tpa FROM #pa v
SELECT p.*,isnull(d.INI,0) AS DENDA INTO #ini FROM #tpa p LEFT JOIN #tda d ON p.SKP
	= d.SKP and p.Notice = d.Notice and left(p.JPH,1) = left(d.JPH,1) ORDER BY REK
CREATE TABLE #jml (URUT int IDENTITY(1,1),REK varchar(100))
INSERT INTO #jml SELECT DISTINCT REK FROM #ini ORDER BY REK
SELECT URUT,i.* INTO #gab FROM #jml j LEFT JOIN #ini i ON j.REK = i.REK DELETE FROM #gab
WHERE INI+DENDA = 0 SELECT DISTINCT INI,Notice,SKP,JPH,OBN,DENDA,TGL INTO #end FROM #gab
SELECT DISTINCT TGL,OBN,right(JPH,3) AS JPH INTO #obn FROM #end
DECLARE @lok varchar(4) SET @lok = (case when @upt='' then '' else (select SS1
	from MsUPT where UPTID=@upt) end) CREATE TABLE #ab (TGL datetime,JPH char(3),
	DND dec(18,2),POK dec(18,2),REK varchar(30),JP varchar(200),LOK char(2))
	INSERT INTO #ab exec ependapatan_malut.dbo.SP_EPEND_AB @lok,@bln,@thn
CREATE TABLE #fin (TGL datetime,JPH char(3),Denda dec(18,2),Pokok dec(18,2))
INSERT INTO #fin SELECT TGL,right(JPH,3),sum(DENDA),sum(INI) FROM #end
	GROUP BY TGL,right(JPH,3) INSERT INTO #fin SELECT TGL,JPH,sum(DND),
	sum(POK) FROM #ab GROUP BY TGL,JPH SELECT DISTINCT TGL,
isnull((select count(OBN) from #obn o where o.JPH='PKB' and o.TGL = f.TGL),0) AS FKB,
isnull((select count(OBN) from #obn o where o.JPH='KB1' and o.TGL = f.TGL),0) AS FB1,
isnull((select count(OBN) from #obn o where o.JPH='KB2' and o.TGL = f.TGL),0) AS FB2,
isnull((select sum(Pokok) from #fin p where p.JPH='PKB' and p.TGL = f.TGL),0) AS PKB,
isnull((select sum(Denda) from #fin p where p.JPH='PKB' and p.TGL = f.TGL),0) AS DKB,
isnull((select sum(Pokok) from #fin p where p.JPH='KB1' and p.TGL = f.TGL),0) AS PB1,
isnull((select sum(Denda) from #fin p where p.JPH='KB1' and p.TGL = f.TGL),0) AS DB1,
isnull((select sum(Pokok) from #fin p where p.JPH='KB2' and p.TGL = f.TGL),0) AS PB2,
isnull((select sum(Denda) from #fin p where p.JPH='KB2' and p.TGL = f.TGL),0) AS DB2,
isnull((select sum(Pokok) from #fin p where p.JPH<>'PKB'and p.TGL = f.TGL),0) AS BBN,
isnull((select sum(Denda) from #fin p where p.TGL=f.TGL),0) AS DND INTO #pra FROM #fin f
SELECT 1 AS Urut,PKB+BBN+DND AS JML,*,'0' AS CPK,'0' AS CNK,'0' AS CP1,'0' AS CN1,
	'0' AS CP2,'0' AS CN2,isnull((select sum(Pokok) + sum(Denda) from #fin p where
	p.JPH='PKB' and p.TGL = f.TGL),0) AS CJP,isnull((select sum(Pokok) + sum(Denda)
	from #fin p where left(p.JPH,2)='KB' and p.TGL = f.TGL),0) AS CJB INTO #tb0
	FROM #pra f WHERE FKB+FB1+FB2+PKB+DKB+PB1+DB1+PB2+DB2+BBN > 0 union
SELECT 0,(select sum(PKB)+sum(BBN)+sum(DND) from #pra),null,(select sum(FKB) from #pra),
	(select sum(FB1) from #pra),(select sum(FB2) from #pra),(select sum(PKB) from #pra),
	(select sum(DKB) from #pra),(select sum(PB1) from #pra),(select sum(DB1) from #pra),
	(select sum(PB2) from #pra),(select sum(DB2) from #pra),(select sum(BBN) from #pra),
	(select sum(DND) from #pra),
	(select (case when (sum(PKB)+sum(BBN)+sum(DND)) = 0 then '0' else
		dbo.DSM(convert(dec(18,2),(sum(PKB)+sum(DKB))/(sum(PKB)+sum(BBN)+sum(DND))
		* 100)) end) from #pra),(select dbo.DSM(sum(PKB)+sum(DKB)) from #pra),
	(select (case when (sum(PKB)+sum(BBN)+sum(DND)) = 0 then '0' else
		dbo.DSM(convert(dec(18,2),(sum(PB1)+sum(DB1))/(sum(PKB)+sum(BBN)+sum(DND))
		* 100)) end) from #pra),(select dbo.DSM(sum(PB1)+sum(DB1)) from #pra),
	(select (case when (sum(PKB)+sum(BBN)+sum(DND)) = 0 then '0' else
		dbo.DSM(convert(dec(18,2),(sum(PB2)+sum(DB2))/(sum(PKB)+sum(BBN)+sum(DND))
		* 100)) end) from #pra),(select dbo.DSM(sum(PB2)+sum(DB2)) from #pra),0,0
	SELECT * FROM #tb0 ORDER BY Urut,TGL DECLARE @cjp dec(18,2),@cjb dec(18,2)
SELECT @cjp = sum(p.INI+isnull(d.INI,0)) FROM #pa p LEFT JOIN #tda d ON
	p.SKP = d.SKP and p.Notice = d.Notice and left(p.JPH,1) = left(d.JPH,1)
	WHERE left(p.REK,8)='4.1.1.01' AND OwnerSKR IN (select * from #upt)
SELECT @cjb = sum(p.INI+isnull(d.INI,0)) FROM #pa p LEFT JOIN #tda d ON
	p.SKP = d.SKP and p.Notice = d.Notice and left(p.JPH,1) = left(d.JPH,1)
	WHERE left(p.REK,8)='4.1.1.03' AND OwnerSKR IN (select * from #upt)
SET @cjp = @cjp + isnull((select sum(POK)+sum(DND) FROM #ab WHERE JPH='PKB'),0)
SET @cjb = @cjb + isnull((select sum(POK)+sum(DND) FROM #ab WHERE JPH='KB1'),0)
---------------------------------------- 01 ----------------------------------------
SELECT sum(p.INI+isnull(d.INI,0)) AS JML,(select (select replace((replace(Kota,'Kota ',
	'')),'Kabupaten ','') from MsKotaProp a where a.KotaPropID = u.SS1) from MsUPT u
	where u.UPTID = p.OwnerSKR) AS UPT,(select (select Singkat from MsKotaProp a where
	a.KotaPropID = u.SS1) from MsUPT u where u.UPTID = p.OwnerSKR) AS Singkat,(select
	right(SS1,2) from MsUPT u where u.UPTID = p.OwnerSKR) AS Kode INTO #lok FROM #pa p
	LEFT JOIN #tda d ON p.SKP = d.SKP and left(p.JPH,1) = left(d.JPH,1) and p.Notice =
	d.Notice WHERE OwnerSKR IN (select * from #upt) GROUP BY OwnerSKR union
SELECT sum(DND)+sum(POK) AS JML,replace((replace(Kota,'Kabupaten ','')),'Kota ','') AS
	UPT,Singkat,LOK FROM #ab a LEFT JOIN MsKotaProp k ON right(k.KotaPropID,2) = a.LOK
	GROUP BY LOK,Kota,Singkat union SELECT 0,replace((replace(Kota,'Kabupaten ','')),
	'Kota ',''),Singkat,right(KotaPropID,2) FROM MsKotaProp WHERE KotaPropID NOT IN
	(select SS1 from MsUPT where UPTID in (select OwnerSKR from #pa) and LevelUPT='3'
	and left(KodeUPT,11) = (select kode_badan from vw_header))
SELECT (case when sum(JML)=0 then '0' else dbo.DSM(convert(dec(18,2),sum(JML) /
	(@cjp + @cjb) * 100)) end) AS PSN,dbo.DSM(sum(JML)) AS JML,UPT,Singkat,Kode
	FROM #lok WHERE UPT IS NOT NULL GROUP BY UPT,Singkat,Kode ORDER BY Kode
---------------------------------------- 02 ----------------------------------------
SELECT sum(isnull(d.INI,0)) AS JML,'Denda '+left(p.JP,3)+(case when left(p.JP,3)='PKB'
	then '' else '-KB' end) AS UPT,left(d.REK,11) AS REK,left(p.JP,3) + (case when
left(p.JP,3)='PKB' then '' else '-KB' end) AS JNS INTO #rek FROM #pa p LEFT JOIN #tda
	d ON p.SKP=d.SKP AND left(p.JPH,1) = left(d.JPH,1) AND p.Notice = d.Notice WHERE
	d.REK IS NOT NULL AND OwnerSKR IN (select * from #upt) GROUP BY left(p.JP,3),d.REK
union SELECT sum(INI),JP,left(REK,11),(case when JP like 'PKB%' then 'PKB' else
	'BBN-KB' end) FROM #pa WHERE OwnerSKR IN (select * from #upt) GROUP BY JP,REK
union SELECT sum(POK),JP,left(REK,11),(case when JPH='PKB' then JPH else
	'BBN-KB' end) FROM #ab WHERE POK > 0 GROUP BY JP,left(REK,11),JPH
union SELECT sum(DND),JP,left(REK,11),(case when JPH='PKB' then JPH else
	'BBN-KB' end) FROM #ab WHERE DND > 0 GROUP BY JP,left(REK,11),JPH
UPDATE #rek SET UPT = replace((replace((replace(UPT,'BBN-KB ','')),'PKB ','')),
	'Kendaraan ','') UPDATE #rek SET UPT = (case when left(UPT,5)='Denda' then UPT
	else left(UPT,1) + substring(UPT,(case when left(UPT,1)='E' then 3 else 5 end),
	50) end) UPDATE #rek SET UPT = (case when left(UPT,5)='Denda' then UPT else
(case when left(UPT,1)='A' then 'Sedan, Jeep, Minibus' else (case when left(UPT,1)='B'
	then 'Bus, Microbus' else (case when left(UPT,1)='C' then 'Truck, Pick Up' else
	(case when left(UPT,1)='D' then 'Alat Berat' else 'Sepeda Motor' end) end) end)
	end) end),REK = (case when left(UPT,5)='Denda' then REK else left(UPT,1) end)
SELECT (case when sum(JML)=0 then '0' else dbo.DSM(convert(dec(18,2),100 * sum(JML)
	/ (case when JNS='PKB' then @cjp else @cjb end))) end) AS PSN,dbo.DSM(sum(JML))
	AS JML,UPT,REK,JNS FROM #rek GROUP BY UPT,REK,JNS ORDER BY REK
---------------------------------------- 03 ----------------------------------------
if @next = 'Y' begin DECLARE @qp nvarchar(4000),@pi varchar(15),@hit int
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t3') DROP TABLE #t3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t4') DROP TABLE #t4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tj') DROP TABLE #tj
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tk') DROP TABLE #tk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tk2')DROP TABLE #tk2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p1') DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p2') DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p3') DROP TABLE #p3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p4') DROP TABLE #p4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nx') DROP TABLE #nx
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gp') DROP TABLE #gp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gt') DROP TABLE #gt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tg') DROP TABLE #tg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ng') DROP TABLE #ng
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nt') DROP TABLE #nt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lo2')DROP TABLE #lo2
SELECT sum(p.INI+isnull(d.INI,0)) AS JML,(select (select replace((replace(Kota,'Kota ',
	'')),'Kabupaten ','') from MsKotaProp a where a.KotaPropID = u.SS1) from MsUPT u
	where u.UPTID = p.OwnerSKR) AS UPT,(select (select Singkat from MsKotaProp a
	where a.KotaPropID = u.SS1) from MsUPT u where u.UPTID = p.OwnerSKR) AS Singkat,
	(select right(SS1,2) from MsUPT u where u.UPTID = p.OwnerSKR) AS Kode,p.TglBayar,
	'0' AS CPK INTO #t3 FROM #pa p LEFT JOIN #tda d ON p.SKP = d.SKP AND left(p.JPH,1)
	= left(d.JPH,1) AND p.Notice = d.Notice GROUP BY p.TglBayar,OwnerSKR union
SELECT sum(DND)+sum(POK),replace((replace(Kota,'Kota ','')),'Kabupaten ',''),Singkat,
	LOK,TGL,'0' FROM #ab a LEFT JOIN MsKotaProp k ON a.LOK = right(k.KotaPropID,2)
	WHERE Singkat IS NOT NULL GROUP BY LOK,Singkat,Kota,TGL
CREATE TABLE #nx (JML dec(18,2),UPT varchar(50),SGKT varchar(50),Kode char(2),TGL datetime)
SET @qp = 'INSERT INTO #nx SELECT sum(JML),UPT,Singkat,Kode,TglBayar FROM #t3 GROUP BY UPT,
	Singkat,Kode,TglBayar' declare cu cursor for SELECT right(KotaPropID,2) FROM MsKotaProp
	open cu fetch next from cu into @pi while @@fetch_status = 0 begin SET @qp = @qp +
' union SELECT DISTINCT 0,UPT,Singkat,Kode,TGL FROM #t3 a LEFT JOIN #tb0 t ON a.CPK = t.CPK
WHERE Kode='+@pi+' AND Urut=1 AND TGL NOT IN (select TglBayar from #t3 where Kode='+@pi+')'
	fetch next from cu into @pi end close cu deallocate cu exec sys.sp_executesql @qp
SELECT * FROM #nx ORDER BY Kode,TGL
---------------------------------------- 04 ----------------------------------------
SELECT DISTINCT @hit = count(Kode) FROM #nx WHERE TGL = (select top 1 TGL from #nx)
SELECT convert(dec(18,0),sum(JML)/(@hit-isnull((select distinct count(UPT) from #nx n
	where n.TGL = x.TGL and JML = 0 group by TGL),0))) AS JML,TGL INTO #gp FROM #nx x
	GROUP BY TGL
SELECT convert(bigint,datediff(second,'1970-01-01',TGL)) * 1000 AS TS,
	(case when (select min(JML) from #nx n where n.TGL = g.TGL and
	n.JML > 0) = (select max(JML) from #nx n where n.TGL = g.TGL) then
	(select max(JML) from #nx n where n.TGL = g.TGL) else JML end) AS JML,TGL,
	(select min(JML) from #nx n where n.TGL = g.TGL and n.JML > 0) AS MI,
	(select max(JML) from #nx n where n.TGL = g.TGL) AS MA FROM #gp g
---------------------------------------- 05 ----------------------------------------
SELECT sum(p.INI+isnull(d.INI,0)) AS JML,p.JP,p.JP AS KD,p.TglBayar AS TG,'0' AS CP,
	(select right(SS1,2) from MsUPT u where u.UPTID = p.OwnerSKR) AS LK INTO #t4
	FROM #pa p LEFT JOIN #tda d ON left(p.JPH,1) = left(d.JPH,1) AND p.SKP = d.SKP
	AND p.Notice = d.Notice GROUP BY p.TglBayar,p.JP,OwnerSKR union SELECT sum(DND)
	+sum(POK),'D-0 Alat Berat','D',TGL,'0',LOK FROM #ab GROUP BY TGL,LOK
DELETE FROM #t4 WHERE TG IS NULL UPDATE #t4 SET JP = replace((replace(JP,'PKB ','')),
	'BBN-KB ','') UPDATE #t4 SET JP = substring(JP,(case when left(JP,1)='E' then 3
	else 5 end),50),KD = left(JP,1) UPDATE #t4 SET JP = (case when KD='A' then
	'Sedan, Jeep, Minibus' else (case when KD='B' then 'Bus, Microbus' else (case
	when KD='C' then 'Truck, Pick Up' else (case when KD='D' then 'Alat Berat' else
	'Sepeda Motor' end) end) end) end) SELECT DISTINCT JP,KD FROM #t4 ORDER BY KD
---------------------------------------- 06 ----------------------------------------
SELECT sum(JML) AS JML,JP,KD,TG,
isnull((select sum(JML)from #t4 n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='01'),0)AS L01,
isnull((select sum(JML)from #t4 n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='02'),0)AS L02,
isnull((select sum(JML)from #t4 n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='03'),0)AS L03,
isnull((select sum(JML)from #t4 n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='04'),0)AS L04,
isnull((select sum(JML)from #t4 n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='05'),0)AS L05,
isnull((select sum(JML)from #t4 n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='06'),0)AS L06,
isnull((select sum(JML)from #t4 n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='07'),0)AS L07,
isnull((select sum(JML)from #t4 n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='08'),0)AS L08,
isnull((select sum(JML)from #t4 n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='71'),0)AS L71,
isnull((select sum(JML)from #t4 n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='72'),0)AS L72
	FROM #t4 t GROUP BY JP,KD,TG union SELECT DISTINCT 0,a.JP,KD,t.TGL,0,0,0,0,0,0,
	0,0,0,0 FROM #tb0 t LEFT JOIN #t4 a ON t.CPK = a.CP WHERE (select top 1 b.JML
	from #t4 b where b.TG = t.TGL and b.KD = a.KD) IS NULL AND Urut=1 ORDER BY TG,KD
---------------------------------------- 07 ----------------------------------------
SELECT sum(p.INI+isnull(d.INI,0)) AS JML,p.vwplat AS KD,p.TglBayar AS TG,'0' AS CP,
	(select right(SS1,2) from MsUPT u where u.UPTID = p.OwnerSKR) AS LK INTO #tk
	FROM #pa p LEFT JOIN #tda d ON left(p.JPH,1) = left(d.JPH,1) AND p.SKP = d.SKP
	AND p.Notice = d.Notice GROUP BY p.TglBayar,p.vwplat,OwnerSKR union
SELECT sum(DND)+sum(POK),'H',TGL,'0',LOK FROM #ab GROUP BY TGL,LOK
DELETE FROM #tk WHERE TG IS NULL SELECT sum(JML) AS JML,KD,TG,
isnull((select sum(JML) from #tk n where n.KD=t.KD and n.TG=t.TG and LK='01'),0) AS L01,
isnull((select sum(JML) from #tk n where n.KD=t.KD and n.TG=t.TG and LK='02'),0) AS L02,
isnull((select sum(JML) from #tk n where n.KD=t.KD and n.TG=t.TG and LK='03'),0) AS L03,
isnull((select sum(JML) from #tk n where n.KD=t.KD and n.TG=t.TG and LK='04'),0) AS L04,
isnull((select sum(JML) from #tk n where n.KD=t.KD and n.TG=t.TG and LK='05'),0) AS L05,
isnull((select sum(JML) from #tk n where n.KD=t.KD and n.TG=t.TG and LK='06'),0) AS L06,
isnull((select sum(JML) from #tk n where n.KD=t.KD and n.TG=t.TG and LK='07'),0) AS L07,
isnull((select sum(JML) from #tk n where n.KD=t.KD and n.TG=t.TG and LK='08'),0) AS L08,
isnull((select sum(JML) from #tk n where n.KD=t.KD and n.TG=t.TG and LK='71'),0) AS L71,
isnull((select sum(JML) from #tk n where n.KD=t.KD and n.TG=t.TG and LK='72'),0) AS L72
	FROM #tk t GROUP BY KD,TG union
SELECT DISTINCT 0,'H',t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tk a ON t.CPK=a.CP
WHERE Urut=1 AND(select top 1 b.JML from #tk b where b.TG=t.TGL and KD='H') IS NULL union
SELECT DISTINCT 0,'M',t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tk a ON t.CPK=a.CP
WHERE Urut=1 AND(select top 1 b.JML from #tk b where b.TG=t.TGL and KD='M') IS NULL union
SELECT DISTINCT 0,'K',t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tk a ON t.CPK=a.CP
WHERE Urut=1 AND(select top 1 b.JML from #tk b where b.TG=t.TGL and KD='K') IS NULL
	ORDER BY TG,KD
---------------------------------------- 08 ----------------------------------------
SELECT sum(p.INI+isnull(d.INI,0)) AS JML,p.JP,p.JP AS KD,p.TglBayar AS TG,p.vwplat
	AS PL,(select right(SS1,2) from MsUPT u where u.UPTID=p.OwnerSKR) AS LK INTO #p1
	FROM #pa p LEFT JOIN #tda d ON left(p.JPH,1)=left(d.JPH,1) AND p.Notice=d.Notice
	AND p.SKP=d.SKP GROUP BY p.TglBayar,p.JP,p.vwplat,OwnerSKR union
SELECT sum(DND) + sum(POK),'D-0 Alat Berat','D',TGL,'H',LOK FROM #ab GROUP BY TGL,LOK
DELETE FROM #p1 WHERE TG IS NULL UPDATE #p1 SET JP = replace((replace(JP,'PKB ','')),
	'BBN-KB ','') UPDATE #p1 SET JP = substring(JP,(case when left(JP,1)='E' then 3
	else 5 end),50),KD = left(JP,1)
UPDATE #p1 SET JP = (case when KD='A' then 'Sedan, Jeep, Minibus' else (case when
	KD='B' then 'Bus, Microbus' else (case when KD='C' then 'Truck, Pick Up' else
	(case when KD='D' then 'Alat Berat' else 'Sepeda Motor' end) end) end) end)
SELECT isnull((select top 1 PL from #p1 s where s.PL = p.PlatID
	and KD='A'),'A') AS KD,PlatID INTO #p2 FROM MsPlat p union
SELECT isnull((select top 1 PL from #p1 s where s.PL = p.PlatID
	and KD='B'),'B'),PlatID FROM MsPlat p union
SELECT isnull((select top 1 PL from #p1 s where s.PL = p.PlatID
	and KD='C'),'C'),PlatID FROM MsPlat p union
SELECT isnull((select top 1 PL from #p1 s where s.PL = p.PlatID
	and KD='D'),'D'),PlatID FROM MsPlat p union
SELECT isnull((select top 1 PL from #p1 s where s.PL = p.PlatID
	and KD='E'),'E'),PlatID FROM MsPlat p
SELECT @qp = 'SELECT dbo.DSM(convert(dec(18,2),sum(JML)/(select sum(JML) from #p1 s
where s.KD = p.KD) * 100)) AS PSN,JP,KD,PL'SELECT @qp=@qp+','+dbo.EPEND_QUE('01','X')
SELECT @qp=@qp+','+dbo.EPEND_QUE('02','X') SELECT @qp=@qp+','+dbo.EPEND_QUE('03','X')
SELECT @qp=@qp+','+dbo.EPEND_QUE('04','X') SELECT @qp=@qp+','+dbo.EPEND_QUE('05','X')
SELECT @qp=@qp+','+dbo.EPEND_QUE('06','X') SELECT @qp=@qp+','+dbo.EPEND_QUE('07','X')
SELECT @qp=@qp+','+dbo.EPEND_QUE('08','X') SELECT @qp=@qp+','+dbo.EPEND_QUE('71','X')
SELECT @qp=@qp+','+dbo.EPEND_QUE('72','X') SELECT @qp=@qp+' FROM #p1 p GROUP BY JP,KD,PL
union SELECT ''0'',(select top 1 JP from #p1 t where t.KD = p.KD),*,''0'',''0'',''0'',
''0'',''0'',''0'',''0'',''0'',''0'',''0'' FROM #p2 p WHERE PlatID<>KD AND (select top 1
JP from #p1 t where t.KD = p.KD) IS NOT NULL ORDER BY KD,PL' exec sys.sp_executesql @qp
---------------------------------------- 09 ----------------------------------------
SELECT DISTINCT Singkat,Kode FROM #lok WHERE Singkat IS NOT NULL
	union SELECT namaprop,'99' FROM vw_header ORDER BY Kode
---------------------------------------- 10 ----------------------------------------
CREATE TABLE #p3 (PL char(1),L01 varchar(6),L02 varchar(6),L03 varchar(6),L04 varchar(6),
L05 varchar(6),L06 varchar(6),L07 varchar(6),L08 varchar(6),L09 varchar(6),L10 varchar(6),
L99 varchar(6)) SELECT @qp='SELECT ''H'' AS PL' SELECT @qp=@qp+','+dbo.EPEND_QUE('01','H')
SELECT @qp=@qp+','+dbo.EPEND_QUE('02','H') SELECT @qp=@qp+','+dbo.EPEND_QUE('03','H')
SELECT @qp=@qp+','+dbo.EPEND_QUE('04','H') SELECT @qp=@qp+','+dbo.EPEND_QUE('05','H')
SELECT @qp=@qp+','+dbo.EPEND_QUE('06','H') SELECT @qp=@qp+','+dbo.EPEND_QUE('07','H')
SELECT @qp=@qp+','+dbo.EPEND_QUE('08','H') SELECT @qp=@qp+','+dbo.EPEND_QUE('71','H')
SELECT @qp=@qp+','+dbo.EPEND_QUE('72','H') SELECT @qp=@qp+','+dbo.EPEND_QUE('99','H')
INSERT INTO #p3 exec sys.sp_executesql @qp
SELECT @qp='SELECT ''M'' AS PL' SELECT @qp=@qp+','+dbo.EPEND_QUE('01','M')
SELECT @qp=@qp+','+dbo.EPEND_QUE('02','M') SELECT @qp=@qp+','+dbo.EPEND_QUE('03','M')
SELECT @qp=@qp+','+dbo.EPEND_QUE('04','M') SELECT @qp=@qp+','+dbo.EPEND_QUE('05','M')
SELECT @qp=@qp+','+dbo.EPEND_QUE('06','M') SELECT @qp=@qp+','+dbo.EPEND_QUE('07','M')
SELECT @qp=@qp+','+dbo.EPEND_QUE('08','M') SELECT @qp=@qp+','+dbo.EPEND_QUE('71','M')
SELECT @qp=@qp+','+dbo.EPEND_QUE('72','M') SELECT @qp=@qp+','+dbo.EPEND_QUE('99','M')
INSERT INTO #p3 exec sys.sp_executesql @qp
SELECT @qp='SELECT ''K'' AS PL' SELECT @qp=@qp+','+dbo.EPEND_QUE('01','K')
SELECT @qp=@qp+','+dbo.EPEND_QUE('02','K') SELECT @qp=@qp+','+dbo.EPEND_QUE('03','K')
SELECT @qp=@qp+','+dbo.EPEND_QUE('04','K') SELECT @qp=@qp+','+dbo.EPEND_QUE('05','K')
SELECT @qp=@qp+','+dbo.EPEND_QUE('06','K') SELECT @qp=@qp+','+dbo.EPEND_QUE('07','K')
SELECT @qp=@qp+','+dbo.EPEND_QUE('08','K') SELECT @qp=@qp+','+dbo.EPEND_QUE('71','K')
SELECT @qp=@qp+','+dbo.EPEND_QUE('72','K') SELECT @qp=@qp+','+dbo.EPEND_QUE('99','K')
INSERT INTO #p3 exec sys.sp_executesql @qp
SELECT (case when left(p.REK,8)='4.1.1.01' then 'P' else 'B' end) AS PL,sum(p.INI
	+isnull(d.INI,0)) AS JML,(select right(SS1,2) from MsUPT u where p.OwnerSKR =
	u.UPTID) AS LK INTO #p4 FROM #pa p LEFT JOIN #tda d ON p.Notice = d.Notice and
	left(p.JPH,1) = left(d.JPH,1) and p.SKP = d.SKP GROUP BY OwnerSKR,left(p.REK,8)
union SELECT left(JPH,1),sum(DND)+sum(POK),LOK FROM #ab GROUP BY LOK,left(JPH,1)
union SELECT 'P',0,right(KotaPropID,2) FROM MsKotaProp WHERE KotaPropID NOT
	IN (select SS1 from MsUPT where UPTID in (select OwnerSKR from #pa) and
	LevelUPT='3' and left(KodeUPT,11) = (select kode_badan from vw_header))
union SELECT 'B',0,right(KotaPropID,2) FROM MsKotaProp WHERE KotaPropID NOT
	IN (select SS1 from MsUPT where UPTID in (select OwnerSKR from #pa) and
	LevelUPT='3' and left(KodeUPT,11) = (select kode_badan from vw_header))
DELETE FROM #p4 WHERE PL='' OR LK=''
SELECT @qp='SELECT ''P'' AS PL' SELECT @qp=@qp+','+dbo.EPEND_QUE('01','P')
SELECT @qp=@qp+','+dbo.EPEND_QUE('02','P') SELECT @qp=@qp+','+dbo.EPEND_QUE('03','P')
SELECT @qp=@qp+','+dbo.EPEND_QUE('04','P') SELECT @qp=@qp+','+dbo.EPEND_QUE('05','P')
SELECT @qp=@qp+','+dbo.EPEND_QUE('06','P') SELECT @qp=@qp+','+dbo.EPEND_QUE('07','P')
SELECT @qp=@qp+','+dbo.EPEND_QUE('08','P') SELECT @qp=@qp+','+dbo.EPEND_QUE('71','P')
SELECT @qp=@qp+','+dbo.EPEND_QUE('72','P') SELECT @qp=@qp+','+dbo.EPEND_QUE('99','P')
INSERT INTO #p3 exec sys.sp_executesql @qp
SELECT @qp='SELECT ''B'' AS PL' SELECT @qp=@qp+','+dbo.EPEND_QUE('01','B')
SELECT @qp=@qp+','+dbo.EPEND_QUE('02','B') SELECT @qp=@qp+','+dbo.EPEND_QUE('03','B')
SELECT @qp=@qp+','+dbo.EPEND_QUE('04','B') SELECT @qp=@qp+','+dbo.EPEND_QUE('05','B')
SELECT @qp=@qp+','+dbo.EPEND_QUE('06','B') SELECT @qp=@qp+','+dbo.EPEND_QUE('07','B')
SELECT @qp=@qp+','+dbo.EPEND_QUE('08','B') SELECT @qp=@qp+','+dbo.EPEND_QUE('71','B')
SELECT @qp=@qp+','+dbo.EPEND_QUE('72','B') SELECT @qp=@qp+','+dbo.EPEND_QUE('99','B')
INSERT INTO #p3 exec sys.sp_executesql @qp SELECT * FROM #p3
---------------------------------------- 11 ----------------------------------------
DELETE FROM #pa WHERE REK NOT LIKE '4.1.1.01%' DELETE FROM #pa WHERE NoKohir NOT
	IN (select NoKohir from vw_penetapanomzet where TglJatuhTempo < TglBayar and
	MasaAkhir < TglBayar and NoKohir in (select NoKohir from #pa))
SELECT sum(INI) AS JML,(select (select replace((replace(Kota,'Kabupaten ','')),
	'Kota ','') from MsKotaProp a where a.KotaPropID = u.SS1) from MsUPT u where
	u.UPTID = p.OwnerSKR) AS UPT,(select (select Singkat from MsKotaProp a where
	a.KotaPropID = u.SS1) from MsUPT u where u.UPTID = p.OwnerSKR) AS Singkat,
(select right(SS1,2) from MsUPT u where u.UPTID = p.OwnerSKR) AS Kode,TglBayar,
	'0' AS CPK INTO #tg FROM #pa p GROUP BY TglBayar,OwnerSKR
CREATE TABLE #ng (JML dec(18,2),UPT varchar(50),SGKT varchar(50),Kode char(2),TGL datetime)
SET @qp = 'INSERT INTO #ng SELECT sum(JML),UPT,Singkat,Kode,TglBayar FROM #tg GROUP BY UPT,
	Singkat,Kode,TglBayar' declare cu cursor for SELECT right(KotaPropID,2) FROM MsKotaProp
	open cu fetch next from cu into @pi while @@fetch_status = 0 begin SET @qp = @qp +
' union SELECT DISTINCT 0,UPT,Singkat,Kode,TGL FROM #tg a LEFT JOIN #tb0 t ON a.CPK = t.CPK
WHERE Kode='+@pi+' AND Urut=1 AND TGL NOT IN (select TglBayar from #tg where Kode='+@pi+')'
	fetch next from cu into @pi end close cu deallocate cu exec sys.sp_executesql @qp
SELECT sum(JML) AS JML,TGL INTO #nt FROM #ng GROUP BY TGL DELETE FROM #ng
	WHERE TGL IN (select TGL from #nt where JML = 0) SELECT * FROM #ng union
	SELECT sum(JML),'','','00',TGL FROM #ng GROUP BY TGL ORDER BY Kode,TGL
---------------------------------------- 12 ----------------------------------------
SELECT sum(INI) AS JML,vwplat AS KD,TglBayar AS TG,'0' AS CP,(select right(SS1,2) from
	MsUPT u where u.UPTID = p.OwnerSKR) AS LK INTO #tk2 FROM #pa p GROUP BY TglBayar,
	vwplat,OwnerSKR DELETE FROM #tk2 WHERE TG IS NULL SELECT sum(JML) AS JML,KD,TG,
isnull((select sum(JML) from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='01'),0) AS L01,
isnull((select sum(JML) from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='02'),0) AS L02,
isnull((select sum(JML) from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='03'),0) AS L03,
isnull((select sum(JML) from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='04'),0) AS L04,
isnull((select sum(JML) from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='05'),0) AS L05,
isnull((select sum(JML) from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='06'),0) AS L06,
isnull((select sum(JML) from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='07'),0) AS L07,
isnull((select sum(JML) from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='08'),0) AS L08,
isnull((select sum(JML) from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='71'),0) AS L71,
isnull((select sum(JML) from #tk2 n where n.KD=t.KD and n.TG=t.TG and LK='72'),0) AS L72
	FROM #tk2 t GROUP BY KD,TG union
SELECT DISTINCT 0,'H',t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tk2 a ON
	t.CPK=a.CP WHERE Urut=1 AND(select top 1 b.JML from #tk2 b where b.TG=t.TGL
	and KD='H') IS NULL AND t.TGL IN (select TG from #tk2) union
SELECT DISTINCT 0,'M',t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tk2 a ON
	t.CPK=a.CP WHERE Urut=1 AND(select top 1 b.JML from #tk2 b where b.TG=t.TGL
	and KD='M') IS NULL AND t.TGL IN (select TG from #tk2) union
SELECT DISTINCT 0,'K',t.TGL,0,0,0,0,0,0,0,0,0,0 FROM #tb0 t LEFT JOIN #tk2 a ON
	t.CPK=a.CP WHERE Urut=1 AND(select top 1 b.JML from #tk2 b where b.TG=t.TGL
	and KD='K') IS NULL AND t.TGL IN (select TG from #tk2) ORDER BY TG,KD
---------------------------------------- 13 ----------------------------------------
SELECT sum(INI) AS JML,(select (select replace((replace(Kota,'Kota ','')),'Kabupaten ',
	'') from MsKotaProp a where a.KotaPropID = u.SS1) from MsUPT u where p.OwnerSKR =
	u.UPTID) AS UPT,(select (select Singkat from MsKotaProp a where a.KotaPropID = u.SS1)
	from MsUPT u where u.UPTID = p.OwnerSKR) AS Singkat,(select right(SS1,2) from MsUPT u
	where u.UPTID = p.OwnerSKR) AS Kode INTO #lo2 FROM #pa p GROUP BY OwnerSKR union
SELECT 0,replace((replace(Kota,'Kabupaten ','')),'Kota ',''),Singkat,right(KotaPropID,2)
	FROM MsKotaProp WHERE KotaPropID NOT IN (select SS1 from MsUPT where UPTID in (select
	OwnerSKR from #pa) and LevelUPT='3' and left(KodeUPT,11) = (select kode_badan from
	vw_header)) SELECT @cjp = sum(INI) FROM #pa WHERE left(REK,8)='4.1.1.01'
SELECT (case when sum(JML)=0 then '0' else dbo.DSM(convert(dec(18,2),sum(JML) /
	@cjp * 100)) end) AS PSN,dbo.DSM(sum(JML)) AS JML,UPT,Singkat,Kode FROM #lo2
	WHERE UPT IS NOT NULL GROUP BY UPT,Singkat,Kode ORDER BY Kode
---------------------------------------- 14 ----------------------------------------
SELECT sum(INI) AS JML,JP,JP AS KD,TglBayar AS TG,'0' AS CP,(select right(SS1,2)
	from MsUPT u where u.UPTID = p.OwnerSKR) AS LK INTO #tj FROM #pa p GROUP BY
	TglBayar,JP,OwnerSKR DELETE FROM #tj WHERE TG IS NULL UPDATE #tj SET JP =
	replace((replace(JP,'BBN-KB ','')),'PKB ','') UPDATE #tj SET KD = left(JP,1)
UPDATE #tj SET JP = (case when KD='A' then 'Sedan, Jeep, Minibus' else (case when
	KD='B' then 'Bus, Microbus' else (case when KD='C' then 'Truck, Pick Up' else
	(case when KD='D' then 'Alat Berat' else 'Sepeda Motor' end) end) end) end)
SELECT sum(JML) AS JML,JP,KD,TG,
isnull((select sum(JML)from #tj n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='01'),0)AS L01,
isnull((select sum(JML)from #tj n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='02'),0)AS L02,
isnull((select sum(JML)from #tj n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='03'),0)AS L03,
isnull((select sum(JML)from #tj n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='04'),0)AS L04,
isnull((select sum(JML)from #tj n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='05'),0)AS L05,
isnull((select sum(JML)from #tj n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='06'),0)AS L06,
isnull((select sum(JML)from #tj n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='07'),0)AS L07,
isnull((select sum(JML)from #tj n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='08'),0)AS L08,
isnull((select sum(JML)from #tj n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='71'),0)AS L71,
isnull((select sum(JML)from #tj n where n.KD=t.KD and n.TG=t.TG and n.JP=t.JP and LK='72'),0)AS L72
	FROM #tj t GROUP BY JP,KD,TG union SELECT DISTINCT 0,a.JP,KD,t.TGL,0,0,0,0,0,0,0,0,
	0,0 FROM #tb0 t LEFT JOIN #tj a ON t.CPK = a.CP WHERE t.TGL IN (select TG from #tj)
	AND (select top 1 b.JML from #tj b where b.TG = t.TGL and b.KD = a.KD) IS NULL AND
	Urut=1 ORDER BY TG,KD
---------------------------------------- 15 ----------------------------------------
SELECT DISTINCT @hit = count(Kode) FROM #ng WHERE TGL = (select top 1 TGL from #ng)
SELECT (case when isnull(@hit-isnull((select distinct count(UPT) from #ng n where
	n.TGL = x.TGL and JML = 0 group by TGL),0),0) = 0 then 0 else convert(dec(18,0),
	sum(JML)/(@hit-isnull((select distinct count(UPT) from #ng n where n.TGL = x.TGL
	and JML = 0 group by TGL),0))) end) AS JML,TGL INTO #gt FROM #ng x GROUP BY TGL
DELETE FROM #gt WHERE JML = 0
SELECT convert(bigint,datediff(second,'1970-01-01',TGL)) * 1000 AS TS,
	(case when (select min(JML) from #ng n where n.TGL = g.TGL and
	n.JML > 0) = (select max(JML) from #ng n where n.TGL = g.TGL) then
	isnull((select max(JML) from #ng n where n.TGL = g.TGL),0) else JML end) AS JML,
TGL,isnull((select min(JML) from #ng n where n.TGL = g.TGL and n.JML > 0),0) AS MI,
	isnull((select max(JML) from #ng n where n.TGL = g.TGL),0) AS MA FROM #gt g
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t3') DROP TABLE #t3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t4') DROP TABLE #t4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tj') DROP TABLE #tj
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tk') DROP TABLE #tk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tk2')DROP TABLE #tk2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p1') DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p2') DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p3') DROP TABLE #p3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#p4') DROP TABLE #p4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nx') DROP TABLE #nx
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gp') DROP TABLE #gp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gt') DROP TABLE #gt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tg') DROP TABLE #tg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ng') DROP TABLE #ng
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nt') DROP TABLE #nt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lo2')DROP TABLE #lo2 end
-------------------------------------------------------------------------------------
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sp') DROP TABLE #sp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin')DROP TABLE #fin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra')DROP TABLE #pra
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#obn')DROP TABLE #obn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#upt')DROP TABLE #upt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ab') DROP TABLE #ab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lok')DROP TABLE #lok
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rek')DROP TABLE #rek
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tb0')DROP TABLE #tb0
commit tran;

CREATE PROCEDURE [dbo].[SP_EPEND_LH_PBKP]
(@upt varchar(5),@tgl datetime,@p1 char(1),@p2 char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn')  DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa')  DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd')  DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa') DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda') DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tp')  DROP TABLE #tp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml') DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab') DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ht')  DROP TABLE #ht
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his') DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end') DROP TABLE #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin') DROP TABLE #fin
SELECT BendaharaID,UPTID INTO #bn FROM vw_bend if @upt not in ('','S') begin
	DELETE FROM #bn WHERE UPTID <> replace(@upt,'S','') end SELECT * INTO #pd
	FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir from SetoranHist
	where TglBayar = @tgl)
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,--isnull(sum(sp.JmlBayar),0) AS INI,
	(case when isnull(sum(vwopsprov),0) + isnull(sum(vwopskota),0) = 0 then
		isnull(sum(sp.JmlBayar),0) else isnull(sum(vwopsprov),0) end) AS INI,
	Keterangan AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,LokasiKend,
	left(TransID,1) + '1.' + jh.NamaJenisPendapatan + (case when left(TransID,1)='2'
	then right(TransID,1) else '' end) AS JPH,NamaBadan,vwau,OBN,vwplat,TransID,
	sp.NoKohir,(select top 1 (case when NTPD is null then null else KohirKet end)
	from NomorKohir n where n.KohirID = sp.SubKohir) AS JNT,(select top 1 KohirKet
	from NomorKohir n where n.KohirID = sp.SubKohir) AS JKB,
	(case when right(Keterangan,8)='00000000' then null else Keterangan end) AS JNC
	INTO #pa FROM ((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
	= op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON
	j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID
	= jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir)
	WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.FlagBendaBerharga='S' AND
		sp.TglBayar = @tgl AND BendaharaID IN (select BendaharaID from #bn)
	GROUP BY TransID,j.KodeRekening,Keterangan,vwplat,vwau,WPID,NamaBadan,
	j.NamaJenisPendapatan,OBN,jh.NamaJenisPendapatan,SubKohir,sp.NoKohir,
	LokasiKend
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pa p LEFT JOIN NomorKohir
	n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
SELECT WPID,jd.KodeRekening AS REK,'D' AS JNS,--isnull(sum(JmlBayarDenda),0) AS INI,
(case when isnull(sum(vwdendaopsprov),0) + isnull(sum(vwdendaopskota),0) = 0 then
	isnull(sum(JmlBayarDenda),0) else isnull(sum(vwdendaopsprov),0) end) AS INI,
Keterangan AS Notice,jd.NamaJenisPendapatan AS JP,SubKohir AS SKP,left(TransID,1) +
'2.' + jd.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1)
	else '' end) AS JPH,NamaBadan,vwau,OBN,vwplat,TransID,sp.NoKohir INTO #tda
FROM (((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir
	AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON op.UsahaBadan
	= j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda
	= jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON jd.ParentID =
	jh.JenisPendapatanID) LEFT JOIN #pd d ON sp.NoKohir = d.NoKohir) WHERE
sp.TglBayar=@tgl AND JmlBayarDenda > 0 AND jd.JenisPendapatanID is not null AND
JmlBayarDenda is not null AND jd.KodeRekening LIKE '4.1.4%' AND BendaharaID IN
	(select BendaharaID from #bn) GROUP BY TransID,jd.KodeRekening,Keterangan,
	vwplat,vwau,WPID,jd.NamaJenisPendapatan,OBN,jh.NamaJenisPendapatan,SubKohir,
	NamaBadan,sp.NoKohir
DELETE FROM #tda WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP
	= n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null
	AND right(Keterangan,8)='00000000')
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,NamaBadan,TransID,NoKohir,(case when
	OBN = convert(varchar,WPID) then isnull((select top 1 vw_al_usaha from vw_history h
	where h.WPID = v.WPID order by DateUpdHist desc),'') else vwau end) AS vwau,(case when
	OBN = convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo from MsHistory h
	where h.WPID = v.WPID order by DateUpdHist desc),'') else isnull((select top 1
	ObyekBadanNo from ((MsHistory h left join SetoranHist a on h.LastSKP = a.SubKohir)
	left join SetoranHist b on a.Keterangan = b.Keterangan) where DateUpdHist > @tgl
	and h.WPID = v.WPID and SKP = b.SubKohir and ObyekBadanNo <> OBN),OBN) end) AS OBN,
	vwplat INTO #tpa FROM #pa v SELECT *,
	isnull((select sum(ini) from #tpa where JPH='11.PKB'),0) AS P11,
	isnull((select sum(ini) from #tpa where JPH='21.BBN-KB1'),0) AS P211,
	isnull((select sum(ini) from #tpa where JPH='21.BBN-KB2'),0) AS P212,
	isnull((select sum(ini) from #tda where JPH='12.Denda PKB'),0) AS D12,
	isnull((select sum(ini) from #tda where JPH='22.Denda BBN-KB1'),0) AS D221,
	isnull((select sum(ini) from #tda where JPH='22.Denda BBN-KB2'),0) AS D222
	INTO #tp FROM #tpa
SELECT p.*,isnull(d.INI,0) AS DENDA INTO #ini FROM #tp p LEFT JOIN #tda d ON
p.Notice +p.SKP+ left(p.JPH,1) = d.Notice +d.SKP+ left(d.JPH,1) ORDER BY REK
CREATE TABLE #jml (URUT int IDENTITY(1,1),REK varchar(100)) INSERT INTO #jml
	SELECT DISTINCT REK FROM #ini ORDER BY REK
SELECT URUT,i.* INTO #gab FROM #jml j LEFT JOIN #ini i ON j.REK = i.REK
SELECT DISTINCT NamaBadan,ObyekBadanNo,LastSKP,vw_al_usaha INTO #his FROM vw_history
	WHERE vw_histid IN ('hw1','jb1') AND LastSKP + ObyekBadanNo IN (select distinct
	SKP + replace(OBN,' ','') from #gab) AND replace((replace((replace(NamaBadan,',',
	'')),'.','')),' ','') NOT IN (select distinct replace((replace((replace(NamaBadan,
	',','')),'.','')),' ','') from #gab) DELETE FROM #gab WHERE INI + DENDA = 0
UPDATE #gab SET NamaBadan = h.NamaBadan,vwau = h.vw_al_usaha FROM #his h LEFT
	JOIN #gab g ON h.ObyekBadanNo = replace(g.OBN,' ','') AND h.LastSKP = g.SKP
SELECT DISTINCT URUT,left(REK,11) AS REK,JNS,INI,Notice,SKP,JP,JPH,NamaBadan,
	OBN,vwplat,P11,P211,P212,D12,D221,D222,DENDA,INI+DENDA AS JML INTO #end
	FROM #gab g WHERE left(JPH,1) IN (@p1,@p2)
SELECT Notice,dbo.VNP(OBN) AS OBN,left(NamaBadan,15) + (case when len(NamaBadan) > 15
	then '...' else '' end) AS NamaBadan,REK,JP,sum(INI) AS Pokok,sum(DENDA) AS Denda,
	sum(JML) AS Jumlah INTO #fin FROM #end GROUP BY Notice,OBN,NamaBadan,REK,JP
SELECT 2 AS Urut,*,@tgl AS Tgl FROM #fin union SELECT 1,'','','JUMLAH',
	'','',(select sum(Pokok) from #fin),(select sum(Denda) from #fin),
	(select sum(Jumlah) from #fin),@tgl
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn')  DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa')  DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd')  DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa') DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda') DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tp')  DROP TABLE #tp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml') DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab') DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his') DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end') DROP TABLE #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin') DROP TABLE #fin
commit tran;

CREATE PROCEDURE [dbo].[SP_EPEND_LRPPD]
(@upt varchar(5),@t1 datetime,@t2 datetime) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ben') DROP TABLE #ben
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sdi') DROP TABLE #sdi
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb') DROP TABLE #seb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pseb')DROP TABLE #pseb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb1')DROP TABLE #seb1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb2')DROP TABLE #seb2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pini')DROP TABLE #pini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini1')DROP TABLE #ini1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini2')DROP TABLE #ini2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra') DROP TABLE #pra
SELECT BendaharaID,UPTID INTO #ben FROM vw_bend if @upt <> '' begin DELETE FROM #ben
	WHERE UPTID <> @upt end DECLARE @thn char(4),@t0 datetime SET @thn = year(@t1)
	SET @t0 = convert(datetime,'1/1/'+@thn)
---------------------------------------- SEB
SELECT s.* INTO #pra FROM ((SetoranHist s LEFT JOIN PenetapanByOmzet o ON s.NoKohir =
	o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID
	= v.ObyekBadanID) WHERE KodeRekening LIKE '4.1%' AND year(s.TglBayar)=@thn AND
	BendaharaID IN (select BendaharaID from #ben)
DELETE FROM #pra WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pra p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(s.Keterangan,8)='00000000')
SELECT sum(s.JmlBayar) AS SDSEB,UsahaBadan,'P' AS jns,KodeRekening AS REK INTO #pseb
	FROM ((#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir = o.NoKohir AND s.SubKohir
	= o.KohirID) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID = v.ObyekBadanID) WHERE
	KodeRekening LIKE '4.1%' AND (s.TglBayar between @t0 and dateadd(day,-1,@t1))
	GROUP BY UsahaBadan,KodeRekening union
SELECT sum(JmlBayarDenda),RekeningDenda,'D',(select d.KodeRekening from MsJenisPendapatan d
	where d.JenisPendapatanID = j.RekeningDenda) FROM (((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v ON
	o.ObyekBadanID = v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID =
	v.UsahaBadan) WHERE (s.TglBayar between @t0 and dateadd(day,-1,@t1)) AND v.KodeRekening
	LIKE '4.1%' GROUP BY j.RekeningDenda
SELECT KodeRekening AS REK,v.WPID INTO #seb1 FROM ((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v
	ON o.ObyekBadanID = v.ObyekBadanID) WHERE KodeRekening LIKE '4.1%' AND (s.TglBayar
	between @t0 and dateadd(day,-1,@t1)) union
SELECT (select d.KodeRekening from MsJenisPendapatan d where d.JenisPendapatanID =
	j.RekeningDenda),v.WPID FROM (((#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir =
	o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID =
	v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID = v.UsahaBadan)
	WHERE v.KodeRekening LIKE '4.1%' AND (s.TglBayar between @t0 and dateadd(day,-1,@t1))
SELECT count(WPID) AS JK,REK INTO #seb2 FROM #seb1 GROUP BY REK
	SELECT p.*,JK INTO #seb FROM #pseb p LEFT JOIN #seb2 s ON p.REK = s.REK
---------------------------------------- INI
SELECT sum(s.JmlBayar) AS INI,UsahaBadan,'P' AS jns,KodeRekening AS REK INTO #pini
	FROM ((#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir = o.NoKohir AND s.SubKohir
	= o.KohirID) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID = v.ObyekBadanID) WHERE
	KodeRekening LIKE '4.1%' AND (s.TglBayar between @t1 and @t2) GROUP BY UsahaBadan,
	KodeRekening union
SELECT sum(JmlBayarDenda),RekeningDenda,'D',(select d.KodeRekening from MsJenisPendapatan d
	where d.JenisPendapatanID = j.RekeningDenda) FROM (((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v ON
	o.ObyekBadanID = v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID
	= v.UsahaBadan) WHERE v.KodeRekening LIKE '4.1%' AND (s.TglBayar between @t1 and @t2)
	GROUP BY j.RekeningDenda
SELECT KodeRekening AS REK,v.WPID INTO #ini1 FROM ((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v
	ON o.ObyekBadanID = v.ObyekBadanID) WHERE (s.TglBayar between @t1 and @t2) AND
	KodeRekening LIKE '4.1%' union
SELECT (select d.KodeRekening from MsJenisPendapatan d where d.JenisPendapatanID =
	j.RekeningDenda),v.WPID FROM (((#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir =
	o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID =
	v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID = v.UsahaBadan)
	WHERE v.KodeRekening LIKE '4.1%' AND (s.TglBayar between @t1 and @t2)
SELECT count(WPID) AS JK,REK INTO #ini2 FROM #ini1 GROUP BY REK
SELECT p.*,JK INTO #ini FROM #pini p LEFT JOIN #ini2 s ON p.REK = s.REK
---------------------------------------- SDI
SELECT sum(s.JmlBayar) AS SDINI,UsahaBadan,'P' AS jns,KodeRekening AS REK INTO #sdi FROM ((
	#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID)
	LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID = v.ObyekBadanID) WHERE KodeRekening LIKE
	'4.1%' AND (s.TglBayar between @t0 and @t2) GROUP BY UsahaBadan,KodeRekening union
SELECT sum(JmlBayarDenda),RekeningDenda,'D',(select d.KodeRekening from MsJenisPendapatan d
	where d.JenisPendapatanID = j.RekeningDenda) FROM (((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v ON
	o.ObyekBadanID = v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID
	= v.UsahaBadan) WHERE v.KodeRekening LIKE '4.1%' AND (s.TglBayar between @t0 and @t2)
	GROUP BY j.RekeningDenda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra') DROP TABLE #pra
exec SP_LRP_END '','',@thn,@upt commit tran;

CREATE PROCEDURE [dbo].[SP_EPEND_LRPPD_WIL]
(@upt varchar(5),@t1 datetime,@t2 datetime) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sdi') DROP TABLE #sdi
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb') DROP TABLE #seb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pseb')DROP TABLE #pseb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb1')DROP TABLE #seb1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb2')DROP TABLE #seb2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pini')DROP TABLE #pini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini1')DROP TABLE #ini1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini2')DROP TABLE #ini2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra') DROP TABLE #pra
DECLARE @thn char(4),@t0 datetime SET @thn=year(@t1) SET @t0=convert(datetime,'1/1/'+@thn)
---------------------------------------- SEB
SELECT s.*,OwnerSKR INTO #pra FROM SetoranHist s LEFT JOIN vw_penetapanomzet o ON
	s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID WHERE KodeRekening LIKE '4.1%' AND
	year(s.TglBayar)=@thn if @upt<>'' begin DELETE FROM #pra WHERE OwnerSKR <> @upt end
DELETE FROM #pra WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pra p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(s.Keterangan,8)='00000000')
SELECT sum(s.JmlBayar) AS SDSEB,UsahaBadan,'P' AS jns,KodeRekening AS REK INTO #pseb
	FROM ((#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir = o.NoKohir AND s.SubKohir
	= o.KohirID) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID = v.ObyekBadanID) WHERE
	KodeRekening LIKE '4.1%' AND (s.TglBayar between @t0 and dateadd(day,-1,@t1))
	GROUP BY UsahaBadan,KodeRekening union
SELECT sum(JmlBayarDenda),RekeningDenda,'D',(select d.KodeRekening from MsJenisPendapatan d
	where d.JenisPendapatanID = j.RekeningDenda) FROM (((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v ON
	o.ObyekBadanID = v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID =
	v.UsahaBadan) WHERE (s.TglBayar between @t0 and dateadd(day,-1,@t1)) AND v.KodeRekening
	LIKE '4.1%' GROUP BY j.RekeningDenda
SELECT KodeRekening AS REK,v.WPID INTO #seb1 FROM ((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v
	ON o.ObyekBadanID = v.ObyekBadanID) WHERE KodeRekening LIKE '4.1%' AND (s.TglBayar
	between @t0 and dateadd(day,-1,@t1)) union
SELECT (select d.KodeRekening from MsJenisPendapatan d where d.JenisPendapatanID =
	j.RekeningDenda),v.WPID FROM (((#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir =
	o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID =
	v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID = v.UsahaBadan)
	WHERE v.KodeRekening LIKE '4.1%' AND (s.TglBayar between @t0 and dateadd(day,-1,@t1))
SELECT count(WPID) AS JK,REK INTO #seb2 FROM #seb1 GROUP BY REK
	SELECT p.*,JK INTO #seb FROM #pseb p LEFT JOIN #seb2 s ON p.REK = s.REK
---------------------------------------- INI
SELECT sum(s.JmlBayar) AS INI,UsahaBadan,'P' AS jns,KodeRekening AS REK INTO #pini
	FROM ((#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir = o.NoKohir AND s.SubKohir
	= o.KohirID) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID = v.ObyekBadanID) WHERE
	KodeRekening LIKE '4.1%' AND (s.TglBayar between @t1 and @t2) GROUP BY UsahaBadan,
	KodeRekening union
SELECT sum(JmlBayarDenda),RekeningDenda,'D',(select d.KodeRekening from MsJenisPendapatan d
	where d.JenisPendapatanID = j.RekeningDenda) FROM (((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v ON
	o.ObyekBadanID = v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID
	= v.UsahaBadan) WHERE v.KodeRekening LIKE '4.1%' AND (s.TglBayar between @t1 and @t2)
	GROUP BY j.RekeningDenda
SELECT KodeRekening AS REK,v.WPID INTO #ini1 FROM ((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v
	ON o.ObyekBadanID = v.ObyekBadanID) WHERE (s.TglBayar between @t1 and @t2) AND
	KodeRekening LIKE '4.1%' union
SELECT (select d.KodeRekening from MsJenisPendapatan d where d.JenisPendapatanID =
	j.RekeningDenda),v.WPID FROM (((#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir =
	o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID =
	v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID = v.UsahaBadan)
	WHERE v.KodeRekening LIKE '4.1%' AND (s.TglBayar between @t1 and @t2)
SELECT count(WPID) AS JK,REK INTO #ini2 FROM #ini1 GROUP BY REK
SELECT p.*,JK INTO #ini FROM #pini p LEFT JOIN #ini2 s ON p.REK = s.REK
---------------------------------------- SDI
SELECT sum(s.JmlBayar) AS SDINI,UsahaBadan,'P' AS jns,KodeRekening AS REK INTO #sdi FROM ((
	#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID)
	LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID = v.ObyekBadanID) WHERE KodeRekening LIKE
	'4.1%' AND (s.TglBayar between @t0 and @t2) GROUP BY UsahaBadan,KodeRekening union
SELECT sum(JmlBayarDenda),RekeningDenda,'D',(select d.KodeRekening from MsJenisPendapatan d
	where d.JenisPendapatanID = j.RekeningDenda) FROM (((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan v ON
	o.ObyekBadanID = v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID
	= v.UsahaBadan) WHERE v.KodeRekening LIKE '4.1%' AND (s.TglBayar between @t0 and @t2)
	GROUP BY j.RekeningDenda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra') DROP TABLE #pra
exec SP_LRP_END '','',@thn,@upt commit tran;

CREATE PROCEDURE [dbo].[SP_EPEND_REG_STS]
(@upt varchar(5),@t1 datetime,@t2 datetime) AS if @upt = '' begin SET @upt = '%' end
SELECT left(KodeRekening,11) AS Rekening,'S'+v.HeaderID,NoSTS,TglSetoran,d.JmlSetoran,
	NamaJenisPendapatan,SingkatUPT FROM ((vw_setoranupt v LEFT JOIN SetoranUPTDtl d
	ON v.HeaderID = d.HeaderID) LEFT JOIN MsJenisPendapatan p ON d.JenisPendapatanID
	= p.JenisPendapatanID) WHERE (TglSetoran between @t1 and @t2) AND UPTID LIKE @upt;

CREATE PROCEDURE [dbo].[SP_EPEND_REKON]
(@pd char(5),@jns char(3),@tgl datetime) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab') DROP TABLE #tab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#kid') DROP TABLE #kid
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#wpr') DROP TABLE #wpr
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#wil') DROP TABLE #wil
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#npo') DROP TABLE #npo
DECLARE @00 dec(18,0),@01 dec(18,0),@02 dec(18,0),@03 dec(18,0),@04 dec(18,0),@05
dec(18,0),@06 dec(18,0),@07 dec(18,0),@08 dec(18,0),@71 dec(18,0),@72 dec(18,0)
SELECT @01=RP FROM dbo.BPD(@tgl,@jns,8201,@pd)SELECT @02=RP FROM dbo.BPD(@tgl,@jns,8202,@pd)
SELECT @03=RP FROM dbo.BPD(@tgl,@jns,8203,@pd)SELECT @04=RP FROM dbo.BPD(@tgl,@jns,8204,@pd)
SELECT @05=RP FROM dbo.BPD(@tgl,@jns,8205,@pd)SELECT @06=RP FROM dbo.BPD(@tgl,@jns,8206,@pd)
SELECT @07=RP FROM dbo.BPD(@tgl,@jns,8207,@pd)SELECT @08=RP FROM dbo.BPD(@tgl,@jns,8208,@pd)
SELECT @71=RP FROM dbo.BPD(@tgl,@jns,8271,@pd)SELECT @72=RP FROM dbo.BPD(@tgl,@jns,8272,@pd)
SELECT @jns + ' ' + vwopsid + ' ' + @pd AS JENIS,(case when left(@pd,1)='P' then
	sum(vwopsprov) else sum(vwdendaopsprov) end) +
(case when vwopsid=8271 then isnull(@71,0)else(case when vwopsid=8272 then isnull(@72,0)else
(case when vwopsid=8201 then isnull(@01,0)else(case when vwopsid=8202 then isnull(@02,0)else
(case when vwopsid=8203 then isnull(@03,0)else(case when vwopsid=8204 then isnull(@04,0)else
(case when vwopsid=8205 then isnull(@05,0)else(case when vwopsid=8206 then isnull(@06,0)else
(case when vwopsid=8207 then isnull(@07,0)else(case when vwopsid=8208 then isnull(@08,0)else
0 end) end) end) end) end) end) end) end) end) end) AS RP INTO #tab FROM vw_penetapanomzet
	WHERE vwopsid <> '0000' and TglBayar = @tgl and left(Jenis,3) = @jns and KohirID
	not in (select KohirID from NomorKohir where NTPD is null) and vwopsid <> '8200'
	GROUP BY left(Jenis,3),vwopsid ORDER BY left(Jenis,3),vwopsid
SELECT * FROM #tab WHERE RP > 0 union SELECT @jns + ' 8200 ' + @pd AS JENIS,
(case when left(@pd,1)='P' then sum(vwopsprov) else sum(vwdendaopsprov) end)
	- isnull((select sum(RP) from #tab),0) AS RP FROM vw_penetapanomzet
	WHERE vwopsid <> '0000' AND TglBayar = @tgl and left(Jenis,3) = @jns
	and KohirID not in (select KohirID from NomorKohir where NTPD is null)
	and isnull((select sum(RP) from #tab),0) > 0 ORDER BY JENIS
create table #kid(id int identity(1,1),KID varchar(10))
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8201,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8202,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8203,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8204,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8205,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8206,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8207,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8208,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8271,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8272,@pd)
SELECT NmLokasiKend AS WIL,(case when left(@pd,1)='P' then sum(vwopsprov)
	else sum(vwdendaopsprov) end) AS RP INTO #wpr FROM vw_penetapanomzet
	WHERE vwopsid = '8200' and vwopsid <> '0000' and KohirID not in
	(select KohirID from NomorKohir where NTPD is null) and KohirID
	not in (select KID from #kid) and TglBayar=@tgl and left(Jenis,3)
	= @jns and NmLokasiKend is not null GROUP BY NmLokasiKend union
SELECT isnull((select top 1 (select top 1 (select top 1 Singkat from MsKotaProp
	u where u.KotaPropID = k.KotaPropID) from MsKecamatan k where KecamatanID =
	KecamatanBadan) from vw_history h where h.WPID = w.WPID order by DateUpdHist
	desc),'-----') AS WIL,(case when left(@pd,1)='P' then sum(vwopsprov)
	else sum(vwdendaopsprov) end) AS RP FROM vw_penetapanomzet w
	WHERE vwopsid = '8200' and vwopsid <> '0000' and KohirID not in
	(select KohirID from NomorKohir where NTPD is null) and KohirID
	not in (select KID from #kid) and TglBayar=@tgl and left(Jenis,3)
	= @jns and NmLokasiKend is null GROUP BY NmLokasiKend,w.WPID
SELECT WIL,sum(RP) AS RP INTO #wil FROM #wpr GROUP BY WIL
SELECT 0 AS Urut,'Jumlah' AS WIL,(select sum(RP) from #wil) AS RP union
SELECT (case when WIL = '-----' then 2 else 1 end) AS Urut, * FROM #wil
	WHERE RP > 0 ORDER BY Urut,WIL
SELECT NmLokasiKend AS WIL,dbo.VNP(OBN) AS NP,(case when left(@pd,1)='P'
	then sum(vwopsprov) else sum(vwdendaopsprov) end) AS RP INTO #npo
FROM vw_penetapanomzet v WHERE vwopsid = '8200' and vwopsid <> '0000' and KohirID
	not in (select KohirID from NomorKohir where NTPD is null) and KohirID not in
	(select KID from #kid) and TglBayar = @tgl and left(Jenis,3) = @jns and
	NmLokasiKend is not null GROUP BY OBN,v.WPID,NmLokasiKend union
SELECT isnull((select top 1 (select top 1 (select top 1 Singkat from MsKotaProp
	u where u.KotaPropID = k.KotaPropID) from MsKecamatan k where KecamatanID =
	KecamatanBadan) from vw_history h where h.WPID = v.WPID order by DateUpdHist
	desc),'-----') AS WIL,isnull((select top 1 'ex ' + dbo.VNP(ObyekBadanNo) from
	MsHistory h where h.WPID = v.WPID order by DateUpdHist desc),'') AS NP,(case
	when left(@pd,1)='P' then sum(vwopsprov) else sum(vwdendaopsprov) end) AS RP
FROM vw_penetapanomzet v WHERE vwopsid = '8200' and vwopsid <> '0000' and KohirID
	not in (select KohirID from NomorKohir where NTPD is null) and KohirID not in
(select KID from #kid) and TglBayar=@tgl and left(Jenis,3)=@jns and NmLokasiKend
	is null GROUP BY OBN,v.WPID,NmLokasiKend DELETE FROM #npo WHERE RP = 0
SELECT (case when WIL='-----' then 'X' else WIL end) AS Urut,
	(case when (select top 1 NP from #npo p where p.WIL = n.WIL
	order by NP) = NP then '<b>' + WIL + '</b>' else '' end) AS WIL,
	(case when WIL = '-----' then '' else (case when left(NP,2) <> 'DG' then
	(select top 1 dbo.VNP(ObyekBadanNo) + ' (ex nopol)' from MsHistory where
	convert(varchar,WPID) = replace(NP,' ','') order by DateUpdHist desc) else
	NP end) end) AS NP,(case when WIL = '-----' then dbo.RED(dbo.DSM(RP)) else
	dbo.DSM(RP) end) AS RP FROM #npo n WHERE RP > 0 union
SELECT DISTINCT WIL + 'X' AS Urut,'' AS WIL,dbo.RED('Jumlah ' + WIL) AS NP,
dbo.RED(dbo.DSM(isnull((select sum(RP) from #npo o where o.WIL = a.WIL),0)))
	AS RP FROM #npo a WHERE WIL <> '-----' AND RP > 0 ORDER BY Urut,NP
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab') DROP TABLE #tab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#kid') DROP TABLE #kid
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#wpr') DROP TABLE #wpr
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#wil') DROP TABLE #wil
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#npo') DROP TABLE #npo
commit tran;

CREATE PROCEDURE [dbo].[SP_ERI]
(@tglbayar varchar(50)) AS begin tran SELECT DISTINCT OBN AS Nopol,(select
	top 1 convert(date,MasaAwal) from NomorKohir n where n.WPID = o.WPID
	order by MasaAwal desc) AS AwalPajak FROM SetoranHist s LEFT JOIN
vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID
	WHERE vwins='N' AND s.TglBayar=convert(datetime,@tglbayar)
	ORDER BY OBN commit tran;

CREATE PROCEDURE [dbo].[SP_GAB]
(@s varchar(20)) AS
if @s <> '' begin DECLARE @t datetime SELECT @t=TglPenetapan FROM NomorKohir WHERE KohirID=@s
INSERT INTO #g (NPWPD,NM_USAHA,NM_PEMILIK,AL_USAHA,AL_PEMILIK,DET_NOREK,DET_JNSPAJAK,KOHIRID,
DET_PAJAK,NM_KEC,NM_KEL,JNS_KEND,MERK,THN_BUAT,WARNA_TNKB,WARNA_KEND,TGL_KETETAPAN,TGL_AWAL,
DET_DENDA,DET_NAIK,TGL_PER,TGL_TEMPO,DET_RP,DET_TOTAL,JAB_KEP,NM_KEP,NIP_KEP,JAB_KAS,NM_KAS,
NIP_KAS) exec SP_SKPD_REKAP '','','','','','','',@s,'1','N','','0','',0,@t,'',0,0 end;

CREATE PROCEDURE [dbo].[SP_GAB_SKPD]
(@01 varchar(20),@02 varchar(20),@03 varchar(20),@04 varchar(20),@05 varchar(20),@06 varchar(20),@07 varchar(20),
@08 varchar(20),@09 varchar(20),@10 varchar(20),@11 varchar(20),@12 varchar(20),@13 varchar(20),@14 varchar(20),
@15 varchar(20),@16 varchar(20),@17 varchar(20),@18 varchar(20),@19 varchar(20),@20 varchar(20)) AS
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h') DROP TABLE #h
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#g') DROP TABLE #g
create table #h (n int identity(1,1), s varchar(20)) insert into #h select @01 union select @02 union
select @03 union select @04 union select @05 union select @06 union select @07 union select @08 union
select @09 union select @10 union select @11 union select @12 union select @13 union select @14 union
select @15 union select @16 union select @17 union select @18 union select @19 union select @20
SET @01 = isnull((select s from #h where n= 1),'') SET @02 = isnull((select s from #h where n= 2),'')
SET @03 = isnull((select s from #h where n= 3),'') SET @04 = isnull((select s from #h where n= 4),'')
SET @05 = isnull((select s from #h where n= 5),'') SET @06 = isnull((select s from #h where n= 6),'')
SET @07 = isnull((select s from #h where n= 7),'') SET @08 = isnull((select s from #h where n= 8),'')
SET @09 = isnull((select s from #h where n= 9),'') SET @10 = isnull((select s from #h where n=10),'')
SET @11 = isnull((select s from #h where n=11),'') SET @12 = isnull((select s from #h where n=12),'')
SET @13 = isnull((select s from #h where n=13),'') SET @14 = isnull((select s from #h where n=14),'')
SET @15 = isnull((select s from #h where n=15),'') SET @16 = isnull((select s from #h where n=16),'')
SET @17 = isnull((select s from #h where n=17),'') SET @18 = isnull((select s from #h where n=18),'')
SET @19 = isnull((select s from #h where n=19),'') SET @20 = isnull((select s from #h where n=20),'')
CREATE TABLE #g (NPWPD varchar(100),NM_USAHA varchar(100),NM_PEMILIK varchar(100),AL_USAHA varchar(512),
AL_PEMILIK varchar(512),DET_NOREK varchar(50),DET_JNSPAJAK varchar(200),KOHIRID varchar(8),DET_PAJAK dec(18,2),
NM_KEC varchar(30),NM_KEL varchar(30),JNS_KEND varchar(30),MERK varchar(30),THN_BUAT varchar(100),WARNA_TNKB
varchar(2),WARNA_KEND varchar(50),TGL_KETETAPAN varchar(50),TGL_AWAL varchar(512),DET_DENDA dec(18,2),DET_NAIK
dec(18,2),TGL_PER varchar(100),TGL_TEMPO varchar(100),DET_RP varchar(1024),DET_TOTAL dec(18,2),JAB_KEP
varchar(100),NM_KEP varchar(50),NIP_KEP varchar(50),JAB_KAS varchar(100),NM_KAS varchar(50),NIP_KAS varchar(50))
exec SP_GAB @01 exec SP_GAB @02 exec SP_GAB @03 exec SP_GAB @04 exec SP_GAB @05 exec SP_GAB @06 exec SP_GAB @07
exec SP_GAB @08 exec SP_GAB @09 exec SP_GAB @10 exec SP_GAB @11 exec SP_GAB @12 exec SP_GAB @13 exec SP_GAB @14
exec SP_GAB @15 exec SP_GAB @16 exec SP_GAB @17 exec SP_GAB @18 exec SP_GAB @19 exec SP_GAB @20 SELECT * FROM #g
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#h') DROP TABLE #h
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#g') DROP TABLE #g;

CREATE PROCEDURE [dbo].[SP_GEN_CEK]
@awal datetime,@user varchar(20),@cek int OUTPUT AS DECLARE @ss char(2) SET @ss
	= (select top 1 right(SS1,2) from ((tblUser u left join MsPegawai p on u.[UID]
	= p.[UID]) left join MsUPT s on p.UPTID = s.UPTID) where u.[UID] = @user)
SELECT @cek = COUNT(WPID) FROM vw_obyekbadan WHERE KlasifikasiID = '' AND TglHapus is null
	AND TglSTNK is not null AND SdSTNK is not null AND TglData is not null AND Insidentil='N'
	AND NoBPKB is not null and len(ltrim(rtrim(NoBPKB))) >= 7 AND left(KecamatanBadan,2)=@ss
	AND ltrim(rtrim(Jenis))<>'' AND ltrim(rtrim(MerkID))<>'' AND ltrim(rtrim(Tipe))<>'' AND
	(datediff(day,AkhirSKP,convert(date,getdate())) between -60 and 0) AND AkhirSKP = @awal
	AND GroupBlokir is null AND left(dbo.TGL(AkhirSKP,'0'),5) = left(dbo.TGL(SdSTNK,'0'),5)
	AND year(AkhirSKP) < year(SdSTNK) AND left(KodeRekening,8) = '4.1.1.01';

CREATE PROCEDURE [dbo].[SP_GEN_HITGK]
(@aw datetime,@wp int)AS exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
if @aw < getdate() begin exec SP_HITGK @aw,@wp SET @aw = dateadd(year,1,@aw)
end end end end end end end end end end end end end end end end end end end end;

CREATE PROCEDURE [dbo].[SP_GEN_KB1]
(@np varchar(30),@nik varchar(16),@nrk varchar(5),@cek varchar(50),@usr varchar(20))
AS begin tran DECLARE @ret varchar(50),@rek char(8),@th char(2),@wp int,@tdy date,
@pkb int,@dkb int,@psw int,@dsw int,@aw date,@ak date,@cst1 date,@cst2 date,@cnik
varchar(16),@cblk date,@csk1 date,@csk2 date,@upt varchar(5),@cskp varchar(50),
@cbp int,@getkb int,@kdb varchar(20),@cnrk varchar(5),@cmut varchar(2),@tis int,
@ckb varchar(50),@obb int,@obs int,@ntp dec(18,2),@rjr char(8),@nosk varchar(20),
@nts dec(18,2),@cwp int,@tip int,@jt dec(18,2),@kid varchar(8),@ukid int,@usk int,
@cki2 varchar(50),@pl varchar(2),@DJR dec(18,2),@ekb varchar(50),@DND dec(18,2),
@kb2 varchar(20),@bid varchar(3),@bbn char(8)
select top 1 @bbn = left(KDPER,8) from MATANGD where left(NMPER,3) = 'BBN'
SELECT @ret = '',@DND = 0,@DJR = 0,@rjr = left(jasaraharja,8),@rek = rekpkb,
	@th = right(tahun_db,2),@tdy = convert(date,getdate()) FROM vw_header
IF isnull((SELECT TOP 1 ObyekBadanID FROM vw_obyekbadan WHERE left(KodeRekening,8)
	= @rek AND ObyekBadanNo = @np AND Insidentil = 'N' AND ltrim(rtrim(Tipe)) <> ''
	AND PlatID <> 'K' AND ltrim(rtrim(Jenis))<>'' AND ltrim(rtrim(MerkID)) <> ''),0)
	= 0 BEGIN if isnull((select WPID from MsWPData where ObyekBadanNo = @np and
	PlatID = 'K'),0) = 0 begin SET @ret = 'Data kendaraan tidak ditemukan' end
	else begin SET @ret = 'Kendaraan umum tidak dapat diproses' end END
ELSE BEGIN SELECT @wp = WPID,@cst1 = TglSTNK,@cnik = right(rtrim(NoKTP),16),@cmut =
	KlasifikasiID,@cbp = len(ltrim(rtrim(isnull(NoBPKB,'')))),@csk2 = AkhirSKP,@csk1
	= AwalSKP,@cst2 = SdSTNK,@cblk = TglPenghapusan,@cnrk = right(rtrim(Rangka),5),
	@cskp = isnull(LastSKP,'') FROM MsWPData WHERE ObyekBadanNo = @np
	SELECT TOP 1 @upt = UPTID FROM MsUPT WHERE LevelUPT = '3' AND right(SS1,2)
		IN (select left(KecamatanBadan,2) from MsWPData where WPID = @wp) AND
		left(KodeUPT,4) = (select left(kode_badan,4) from vw_header)
	declare @bup varchar(5) if @usr = 'SAMNAS' begin SET @bup = '637' end else
	begin SET @bup = @nik end SET @bid = isnull((select top 1 BendaharaID from
		vw_bend where StatBend + StatPeg = '11' and UPTID = @bup),isnull((select
		top 1 BendaharaID from vw_bend where StatBend + StatPeg in ('01','10')
		and UPTID=@bup),(select top 1 BendaharaID from vw_bend where UPTID=@bup)))
	if @cnrk <> @nrk begin SET @ret = 'Nomor Rangka tidak sesuai' end else begin
		if @bid is null begin SET @ret = 'Belum ada data Bendahara' end end
	if @usr = 'SAMNAS' begin if @nik <> @cnik begin
		SET @ret = 'NIK tidak sesuai' end end END
if @ret = '' begin
	declare @ckid varchar(50),@ctb date,@awal date,@ukb varchar(1)
	SET @ukb = '' SELECT TOP 1 @ckid = KohirID FROM NomorKohir WHERE WPID = @wp
	IF @ckid is null BEGIN SET @ret = 'Belum ada data pajak sebelumnya' END
	ELSE BEGIN if right(@cek,1) = 'X' begin SET @cek = replace(@cek,'X','')
		UPDATE NomorKohir SET KohirKet = '' WHERE KohirID = @cek
		UPDATE PenetapanByOmzet SET IsPaid = 'N',JmlBayar = null,JmlKurangBayar
			= null,TglBayar = null,UserUpd = @usr WHERE KohirID = @cek
		DELETE FROM SetoranHist WHERE SubKohir = @cek SET @cek = '' end
		SELECT TOP 1 @ckb = isnull(KohirKet,''),@ckid = KohirID,@ctb = TglBayar,
			@upt = [Owner] FROM NomorKohir LEFT JOIN SetoranHist ON KohirID =
			SubKohir WHERE WPID = @wp AND NTPD is null AND (Keterangan is null
			OR right(Keterangan,8)='00000000') AND TglBayar is null
		if @ckb is null begin
			SELECT TOP 1 @ckb = isnull(KohirKet,''),@ckid=KohirID,@ctb = TglBayar,
				@upt = [Owner] FROM NomorKohir LEFT JOIN SetoranHist ON KohirID =
				SubKohir WHERE WPID = @wp AND NTPD is null AND TglBayar <= @tdy
				AND (Keterangan is null OR right(Keterangan,8)='00000000')
				ORDER BY MasaAwal end
		if @ckb is not null begin declare @cj int,@cp int,@cb int
			SET @cb = (select top 1 WPID from vw_penetapanomzet where WPID = @wp and
				left(Jenis,3) = 'BBN' and KohirID in (select KohirID from NomorKohir
				where KohirKet = @ckb)) IF @cb = @wp BEGIN
				SET @ret = 'Pajak dalam proses di Samsat' END ELSE BEGIN
			select top 1 @cj=WPID from NomorKohir where WPID=@wp and ValidJR is null
			select top 1 @cp=WPID from NomorKohir where WPID=@wp and ValidPol is null
			if @cj is null and @cp is null begin SET @ukb = 'Y' end
			else begin SET @ret = 'Pajak dalam proses di Samsat' end END end
		else begin declare @cnp varchar(50),@cno varchar(50)
			SELECT TOP 1 @ckb = isnull(KohirKet,''),@ckid = KohirID,@ctb = TglBayar,
				@upt = [Owner],@cno = Keterangan,@cnp = NTPD FROM NomorKohir LEFT
				JOIN SetoranHist ON KohirID = SubKohir WHERE WPID = @wp AND (NTPD
				is not null OR (NTPD is null and right(Keterangan,8) <> '00000000'))
				if (@cnp is null and right(@cno,8) <> '00000000') OR
					@cnp is not null begin SET @ckb = '' end end END
	if isnull(@ckb,'') <> '' and @ukb = 'Y' and @ctb = @tdy begin
		SET @ukb = '' end if @cek <> '' begin SET @ckb = '' end
	if @ukb = 'Y' begin
	SET @ekb = isnull((SELECT TOP 1 (case when TglBayar < @tdy then '' else
		KohirKet end) FROM NomorKohir LEFT JOIN SetoranHist ON KohirID =
		SubKohir WHERE NTPD is null AND WPID = @wp AND (Keterangan is null
		OR right(Keterangan,8)='00000000')),'')
	if @ekb <> '' begin SET @kb2 = @ekb end else begin SET @kdb = ''
		exec @getkb = SP_KDB @np,@kdb = @kdb output SET @kb2 = @kdb end
	IF @ckb <> '' BEGIN declare @skp varchar(20) --------- Regenerate KB
		SELECT TOP 1 @awal = MasaAwal,@jt = datediff(day,@awal,@tdy),
			@skp = KohirID FROM NomorKohir WHERE KohirKet = @ckb
		exec SP_GEN_KB3 @skp,@jt,11,@rek,@bbn,@rjr,@th,@tdy,@awal,@bid,@usr,@kb2		
		SET @ckb = @kb2
		exec SP_GEN_KB2 @wp,@ckb,@tdy,@usr,@rjr,@rek,@bbn,@th,@upt,@bid,'' END
	ELSE BEGIN --------- Create KB
		SELECT @awal = MasaAwal,@jt = datediff(day,@awal,@tdy)
			FROM NomorKohir WHERE KohirID = @ckid
	if (select top 1 SubKohir from SetoranHist where SubKohir = @ckid) is null begin
	exec SP_GEN_KB3 @ckid,@jt,12,@rek,@bbn,@rjr,@th,@tdy,@awal,@bid,@usr,@kb2 end else
	begin exec SP_GEN_KB3 @ckid,@jt,11,@rek,@bbn,@rjr,@th,@tdy,@awal,@bid,@usr,@kb2 end		
		SET @ckb = @kb2
		exec SP_GEN_KB2 @wp,@ckb,@tdy,@usr,@rjr,@rek,@bbn,@th,@upt,@bid,'' END end
	if @ckb + @ret + @ukb = '' begin
		if @cmut <> '' begin SET @ret = 'Kendaraan dalam proses mutasi' end
		else begin if @cblk is not null begin SET @ret = 'Kendaraan diblokir' end
		else begin if @cbp < 7 begin SET @ret = 'Data BPKB tidak valid' end
		else begin if @cskp = '' or @cst1 is null or @cst2 is null or @csk1 is null
			or @csk2 is null begin SET @ret = 'Data STNK/masa pajak invalid' end
			else begin IF year(@cst2) - year(@cst1) <> 5 OR year(@csk2) > year(@cst2)
				OR right(dbo.TGL(@csk2,'8'),5) <> right(dbo.TGL(@cst1,'8'),5)
				OR right(dbo.TGL(@csk2,'8'),5) <> right(dbo.TGL(@cst2,'8'),5) OR
				@csk2 <= @cst1 BEGIN SET @ret = 'Data STNK/masa pajak invalid' END
				ELSE BEGIN if year(@cst2) <= year(@tdy) begin
					SET @ret = 'Waktu perpanjang STNK' end
				else begin if year(@csk2) < year(@tdy) - 3 begin
					SET @ret = 'Tagihan lebih dari 3 tahun' end
				else begin if datediff(day,@csk2,@tdy) < -60 begin
					SET @ret = 'Belum waktunya bayar pajak' end end end END
			end end end end end end
if @ret <> '' begin
	SELECT '0',(CASE WHEN @usr <> 'SAMNAS' THEN @ret ELSE
		(case when @ret = 'Kendaraan umum tidak dapat diproses' then
			'1008SEMENTARA HANYA MELAYANI KENDARAAN MILIK PERORANGAN'
		else (case when @ret = 'Kendaraan diblokir' then
			'1003BLOKIR KEPOLISIAN, SILAHKAN DATANG KE SAMSAT'
		else (case when @ret = 'Pajak dalam proses di Samsat' then
			'1005KENDARAAN SEDANG DALAM PROSES PENDAFTARAN DI SAMSAT'
	else (case when @ret = 'Belum waktunya bayar pajak' then
		'1002BELUM JATUH TEMPO PENGESAHAN STNK/BELUM MEMASUKI BATAS WAKTU PEMBAYARAN'
	else (case when @ret in ('Waktu perpanjang STNK','Data STNK/masa pajak invalid')
		then '1009SILAHKAN DATANG KE SAMSAT UNTUK MELAKUKAN PERPANJANGAN STNK'
	else (case when @ret = 'NIK tidak sesuai' then '1006PERLU VALIDASI NIK DI SAMSAT'
	else (case when @ret = 'Tunggakan' then
		'1001LEWAT JATUH TEMPO PENGESAHAN STNK, LAKUKAN PROSES PENDAFTARAN DI SAMSAT'
	else '0000'+ upper(@ret) end) end) end) end) end) end) end) END),null,null,null,
		null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,
		null,null,null,null,null,null,null,null,null,null,null,null,null end else begin
	IF @ckb = '' BEGIN --------- Create SKP
		SET @cwp = (select isnull((select top 1 WPID from vw_penetapanomzet where
		MasaAwal = @csk2 and WPID = @wp),0)) SET @aw = @csk2 SET @ak = dateadd(year,
			1,@csk2) if @csk2 > @tdy begin SET @csk2 = @tdy end
		select @tis = dbo.NTID(@wp,'tis') SELECT @nts = dbo.NTID(@wp,'nts')
		select @tip = dbo.NTID(@wp,'tip') SELECT @ntp = dbo.NTID(@wp,'ntp')
		if not (@cwp = 0 and @tis > 0 and @nts > 0 and @tip > 0 and @ntp > 0) begin
			SELECT '0','Data kendaraan tidak valid',null,null,null,null,null,null,null,
				null,null,null,null,null,null,null,null,null,null,null,null,null,null,
				null,null,null,null,null,null,null,null,null,null,null end else begin
			SELECT @usk = isnull(max(SKNo)+1,1) FROM MsUPT WHERE UPTID=@upt
			SET @nosk = right('0000000'+convert(varchar,@usk),8)
			UPDATE MsUPT SET SKNo = @usk,UserUpd = @usr,DateUpd = getdate()
			WHERE UPTID = @upt SELECT @ukid = LastNum+1 FROM TransactionControl
				WHERE JenisPendapatanID = 'KOHIRID'
			SELECT @kid = @th + right('00000'+convert(varchar,(@ukid)),6)
			INSERT INTO NomorKohir (KohirID,MasaAwal,MasaAkhir,TglPenetapan,Penagih,
				WPID,[Owner],SKRUPT,UserUpd,DateUpd) VALUES (@kid,@aw,@ak,@csk2,'',
				@wp,@upt,@nosk,@usr,getdate()) UPDATE TransactionControl SET LastNum
				= @ukid,LastDate = getdate() WHERE JenisPendapatanID = 'KOHIRID'
			exec SP_LAST_SKP 1,@kid,@csk2,@wp,@aw,@ak,@usr
			SELECT @pl = PlatID FROM MsWPData WHERE WPID = @wp
			SELECT @obb = ObyekBadanID FROM vw_obyekbadan WHERE
				WPID = @wp AND left(KodeRekening,8) = @rek
			SELECT @obs = ObyekBadanID FROM vw_obyekbadan WHERE
				WPID = @wp AND left(KodeRekening,8) = @rjr
			UPDATE MsWP SET TglPendataan = @csk2,UserUpd = @usr,DateUpd = getdate()
				WHERE TglPendataan IS NULL AND ObyekBadanID IN (@obb,@obs)
			exec SP_GEN_OMZET @csk2,@aw,@ak,@usr,@kid,@wp,@obb,@upt,@ntp,'11',@tip,@pl
			exec SP_GEN_OMZET @csk2,@aw,@ak,@usr,@kid,@wp,@obs,@upt,@nts,'31',@tis,@pl
			SELECT @pkb = Pajak,@dkb = JDenda FROM vw_penetapanomzet
				WHERE KohirID = @kid AND left(KodeRekening,8) = @rek
			SELECT @psw = Pajak,@dsw = JDenda FROM vw_penetapanomzet
				WHERE KohirID = @kid AND left(KodeRekening,8) = @rjr
			UPDATE NomorKohir SET ValidJR = @usr,ValidPol = @usr
				WHERE KohirID = @kid
			if @cek <> '' begin SET @ckb = @cek end else begin
				SET @kdb = '' exec @getkb = SP_KDB @np,@kdb = @kdb output
				SET @kb2 = @kdb SET @ckb = @kb2 if year(@ak) < year(@tdy)
				begin SET @cek = @kb2 end end
			UPDATE NomorKohir SET KohirKet = @ckb WHERE KohirID = @kid
			UPDATE PenetapanByOmzet SET IsPaid = 'Y',UserUpd = @usr,TglBayar = @tdy,
				DateUpd = getdate(),JmlBayar = TarifPajak + isnull(Kenaikan,0) +
				isnull(Denda,0) FROM PenetapanByOmzet WHERE KohirID = @kid
			SELECT @awal = MasaAwal,@jt = datediff(day,@awal,@tdy) FROM NomorKohir
				WHERE KohirID = @kid
		if (select top 1 SubKohir from SetoranHist where SubKohir = @kid) is null begin
		exec SP_GEN_KB3 @kid,@jt,13,@rek,@bbn,@rjr,@th,@tdy,@awal,@bid,@usr,null end
			exec SP_GEN_KB3 @kid,@jt,14,@rek,@bbn,@rjr,@th,@tdy,@awal,@bid,@usr,null
			UPDATE NomorKohir SET TglKurangBayar = @tdy WHERE KohirID = @kid end END
	if @ckb = '' begin SELECT '0','Data pajak tidak valid',null,null,null,null,null,
		null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,
		null,null,null,null,null,null,null,null,null,null,null,null end else begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bg') DROP TABLE #bg
	SELECT TOP 50 v.*,KodeRekening AS RK INTO #bg FROM vw_penetapanomzet v
		LEFT JOIN NomorKohir k ON v.KohirID = k.KohirID WHERE KohirKet = @ckb
SET @pkb = convert(int,isnull((select sum(Pajak) from #bg where RK like '4.1.1%'),0))
SET @dkb = convert(int,isnull((select sum(JDenda)from #bg where RK like '4.1.1%'),0))
SET @dsw = convert(int,isnull((select sum(JDenda)from #bg where RK like @rjr+'%'),0))
SET @psw = convert(int,isnull((select sum(Pajak) + sum(JKenaikan) from #bg where RK
	like @rjr + '%'),0)) SELECT @aw = min(MasaAwal),@ak = max(MasaAkhir) FROM #bg
	SELECT TOP 1 @cki2 = KohirID FROM NomorKohir LEFT JOIN SetoranHist ON KohirID =
		SubKohir WHERE WPID = @wp AND NTPD is null AND (right(Keterangan,8)='00000000'
		OR Keterangan is null) AND ValidJR is not null AND ValidPol is not null
		AND KohirID NOT IN (select KohirID from NomorKohir where KohirKet = @ckb)
		AND (TglBayar < @tdy or TglBayar is null)
		IF (select top 1 BendaharaID from SetoranHist where SubKohir = @cki2)
			NOT IN (select BendaharaID from vw_bend where UPTID = @upt) BEGIN
			SET @cki2 = @cki2+'X' END
	if @cki2 is null begin
		SELECT TOP 1 @cki2 = KohirID+'X' FROM NomorKohir LEFT JOIN SetoranHist
			ON KohirID = SubKohir WHERE WPID = @wp AND NTPD is null AND
			(right(Keterangan,8)='00000000' OR Keterangan is null) AND ValidJR
			is not null AND ValidPol is not null AND KohirID NOT IN (select
			KohirID from NomorKohir where KohirKet = @ckb) AND BendaharaID
			IN (select BendaharaID from vw_bend where UPTID <> @upt) end
	SELECT '1' AS [Status],NoKTP AS NIK,NamaBadan AS Nama,vw_al_usaha AS Alamat,
		KecamatanBadan AS KabKota,NoTelpBadan + ' ' + NoFaxBadan AS NoHp,
	dbo.VNPART(@np,1) AS KodeWilayah,dbo.VNPART(@np,2) AS Angka,dbo.VNPART(@np,3)
		AS Seri,Rangka AS NoRangka,Mesin AS NoMesin,convert(varchar,ThnBuat) AS
		Tahun,convert(varchar,Cylinder) AS CC,(select top 1 Merk from MsMerk m
		where m.MerkID = v.MerkID) AS Merk,isnull((select top 1 NamaTarif from
		MsTarifKompleks w where w.MerkID = v.MerkID and w.Tipe = v.Tipe and
		w.ThnBuat = v.ThnBuat and w.JenisTarif = dbo.REP(v.Jenis)),'') AS [Type],
		isnull((select JenisKendaraan from MsJenisKendaraan j where j.Jenis =
			v.Jenis),'') AS Model,isnull((select SNID from MsModel m left join
		MsRanmor r on m.RanmorID = r.RanmorID where m.ModelID = v.ModelID),'')
			AS Jenis,convert(varchar,RodaKend) AS Roda,right(BBMID,1) AS BBM,
		Warna AS WarnaKB,(select SNID from MsPlat p where p.PlatID = v.PlatID)
		AS TNKB,NoBPKB,dbo.TGL(SdSTNK,'8') AS STNK,dbo.TGL(@aw,'8') AS PKBLAMA,
	dbo.TGL(@ak,'8') AS PKBBARU,Ke AS MILIKKE,@pkb AS PokokPKB,@dkb AS DendaPKB,
		@psw AS PokokSWDKLLJ,@dsw AS DendaSWDKLLJ,0 AS PNBPPENGESAHAN,@ckb AS
		KodeBilling,dbo.TGL(@tdy,'8') + ' 23:59:00' AS TglJam,(case when @cek = ''
		then isnull(@cki2,'') else (case when datediff(day,@ak,@tdy) < -60 then
		isnull(@cki2,'') else @cek end) end) AS Cek FROM vw_obyekbadan v
		WHERE OBN = @np AND left(KodeRekening,8) = @rek
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bg') DROP TABLE #bg
	end end commit tran;

CREATE PROCEDURE [dbo].[SP_GEN_KB2]
(@wp int,@ckb varchar(50),@tdy date,@usr varchar(20),@rjr char(8),
@rek char(8),@bbn char(8),@th char(2),@upt varchar(5),@bid varchar(3),
@ckid varchar(8)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#gs') DROP TABLE #gs
CREATE TABLE #gs (KohirID varchar(8)) if @ckid = '' begin insert into #gs
	SELECT DISTINCT KohirID FROM NomorKohir LEFT JOIN SetoranHist ON KohirID
		= SubKohir WHERE WPID = @wp AND NTPD is null AND KohirKet <> @ckb AND
		ValidJR is not null AND ValidPol is not null AND right(Keterangan,8)
		= '00000000' end else begin insert into #gs
	SELECT DISTINCT KohirID FROM NomorKohir LEFT JOIN SetoranHist ON KohirID
		= SubKohir WHERE WPID = @wp AND NTPD is null AND KohirID <> @ckid AND
		ValidJR is not null AND ValidPol is not null AND (right(Keterangan,8)
		= '00000000' OR Keterangan is null)
	if isnull((select top 1 KohirID from NomorKohir left join SetoranHist on
		KohirID = SubKohir where KohirID = @ckid and TglBayar >= @tdy),'')
		= '' begin insert into #gs select @ckid end end
IF (select count(KohirID) from #gs) > 0 BEGIN
	declare @pi varchar(8),@awal date,@jt dec(18,2) declare cu cursor
	for select KohirID from #gs open cu fetch next from cu into @pi
while @@fetch_status = 0 begin select @jt = datediff(day,@awal,@tdy),
	@awal = MasaAwal from NomorKohir where KohirID = @pi
	exec SP_GEN_KB3 @pi,@jt,21,@rek,@bbn,@rjr,@th,@tdy,@awal,@bid,@usr,@ckb
if (select top 1 SubKohir from SetoranHist where SubKohir = @pi) is null begin
	exec SP_GEN_KB3 @pi,@jt,13,@rek,@bbn,@rjr,@th,@tdy,@awal,@bid,@usr,null end
else begin
	exec SP_GEN_KB3 @pi,@jt,22,@rek,@bbn,@rjr,@th,@tdy,@awal,@bid,@usr,null end
fetch next from cu into @pi end close cu deallocate cu END
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#gs') DROP TABLE #gs
commit tran;

CREATE PROCEDURE [dbo].[SP_GEN_KB3]
(@SKP varchar(50),@JT dec(18,2),@jns int,@pkb char(8),@bbn char(8),@rjr char(8),
@th char(2),@tdy date,@awal date,@bid varchar(3),@usr varchar(20),@KB varchar(50))
AS begin tran DECLARE @OP varchar(1),@DJR dec(18,2),@DND dec(18,2),@DBB dec(18,2),
@pbbn dec(18,2),@ppkb dec(18,2),@kbbn dec(18,2),@kpkb dec(18,2),@S1 varchar(20),
@S2 varchar(20) SELECT @OP = dbo.OPS(@awal),@usr = @usr + convert(varchar,@jns),
@DJR = 0,@DND = 0,@DBB = 0,@pbbn = 0,@ppkb = 0,@kbbn = 0,@kpkb = 0
SELECT @JT = datediff(day,@awal,@tdy) FROM NomorKohir WHERE KohirID = @SKP
IF @jns NOT IN (13,22) BEGIN
	IF isnull((select top 1 (case when vwopsid='' then '0' else vwopsid end) from
		vw_penetapanomzet where KohirID = @SKP and vwopsid not in (select kotaid
		from vw_header union select KotaPropID from MsKotaProp)),'') <> '' BEGIN
		--------- Hitung Pokok Pajak
		declare @OID char(4),@wpid int,@pl varchar(2),@obid int,@JOA dec(18,2),
		@PJK dec(18,2),@PRG dec(18,2),@opv dec(18,2),@okt dec(18,2)
		select top 1 @wpid = WPID,@pl = vwplat,@obid = ObyekBadanID,@JOA = JOA,
			@PJK = 0,@PRG = 0,@opv = 0,@okt = 0 from vw_penetapanomzet where
			left(KodeRekening,8) in (@pkb,@bbn) and KohirID = @SKP
		select @OID = (select propid from vw_header) + (case when @OP = 'Y' then
			(select left(KecamatanBadan,2) from MsWPData where WPID = @wpid)
			else '00' end)
		if @OP = 'Y' begin select @JOA = round(@JOA - (@JOA * MinNumPKB/100),0)
			from MsPlat where PlatID = @pl end
		select @PJK = (case when @OP = 'Y' then OpsNumPKB else NumPKB end) from
			MsPlat where PlatID = @pl
		select @PRG = isnull((select Progresif from vw_progresif where WPID = @wpid
			------------------------------ Bebas Kepemilikan Pribadi
			----and WPID not in (select WPID from MsWPData where GunaID = '02')
			------------------------------ Bebas Kepemilikan Pribadi	
			),0)
		if @PRG > 0 begin SET @PJK = @JOA * @PRG / 100 end
			else begin SET @PJK = @JOA * @PJK / 100
		IF @pl = 'K' BEGIN SET @PJK = @PJK * (case when (select PlatID + GunaID
			from vw_obyekbadan v where ObyekBadanID = @obid) <> 'K01' then 1
			else (SELECT (case when (select isnull((select top 1 UmumID from
			MsTarifKompleks w where w.MerkID = v.MerkID and w.Tipe = v.Tipe and
			w.ThnBuat = v.ThnBuat and w.JenisTarif = dbo.REP(v.Jenis)),'UO')
			from vw_obyekbadan v where ObyekBadanID = @obid) = 'UO' then UmOrg
			else UmBrg end) / 100 FROM MsPlat WHERE PlatID = 'K') end) END end
		SET @PJK = round(@PJK,0) SET @opv = @PJK
		if @OP = 'Y' begin SELECT @okt = round((@PJK * OpsPKB/100),0) FROM MsPlat
			WHERE PlatID = @pl SET @PJK = @PJK + @okt SET @opv = @PJK - @okt end
		--------- Update Pokok Pajak
		UPDATE SetoranHist SET Keterangan = @th+'00000000' WHERE SubKohir = @SKP
		UPDATE PenetapanByOmzet SET TglBayar = null,IsPaid = 'N',JmlBayar = null,
			JmlKurangBayar = null,TarifPajak = @PJK,OpsID = @OID,OpsProv = @opv,
			OpsKota = @okt FROM PenetapanByOmzet p LEFT JOIN vw_penetapanomzet v
			ON p.NoKohir = v.NoKohir WHERE left(KodeRekening,8) in (@pkb,@bbn)
			AND p.KohirID = @SKP
		UPDATE PenetapanByOmzet SET OpsID = left(@OID,2) + '00',TglBayar = null,
			IsPaid = 'N',JmlBayar = null,JmlKurangBayar = null,OpsProv = 0,
			OpsKota = 0 FROM PenetapanByOmzet p LEFT JOIN vw_penetapanomzet v ON
			p.NoKohir = v.NoKohir WHERE left(KodeRekening,8) not in (@pkb,@bbn)
			AND p.KohirID = @SKP END
	IF @JT > 0 BEGIN
		SELECT @DJR = dbo.ND(@JT,null,@SKP,@rjr,null)
		SELECT @DND = dbo.ND(@JT,@awal,@SKP,@pkb,@tdy),@ppkb = @DND
		if @OP = 'Y' begin
		SELECT @ppkb = round((round(@DND / Pajak * 100,0) * vwopsprov/100),0),
			@kpkb = @DND - @ppkb FROM vw_penetapanomzet WHERE KohirID = @SKP
			AND left(KodeRekening,8) = @pkb end
		if (select top 1 KohirID from vw_penetapanomzet where KohirID = @SKP
			and left(KodeRekening,8) = @bbn) = @SKP begin
			SELECT @DBB = dbo.ND(@JT,@awal,@SKP,@bbn,@tdy),@pbbn = @DBB
		if @OP = 'Y' begin
		SELECT @pbbn = round((round(@DBB / Pajak * 100,0) * vwopsprov/100),0),
			@kbbn = @DBB - @pbbn FROM vw_penetapanomzet WHERE KohirID = @SKP
			AND left(KodeRekening,8) = @bbn end end END
		UPDATE PenetapanByOmzet SET IsPaid = 'Y',Denda =
			(case when left(KodeRekening,8) = @rjr then @DJR else
			(case when left(KodeRekening,8) = @bbn then @DBB else
			(case when left(KodeRekening,8) = @pkb then @DND else
				0 end) end) end),DendaOpsProv =
			(case when left(KodeRekening,8) = @rjr then 0 else
			(case when left(KodeRekening,8) = @bbn then @pbbn else
			(case when left(KodeRekening,8) = @pkb then @ppkb else
				0 end) end) end),DendaOpsKota =
			(case when left(KodeRekening,8) = @rjr then 0 else
			(case when left(KodeRekening,8) = @bbn then @kbbn else
			(case when left(KodeRekening,8) = @pkb then @kpkb else
				0 end) end) end),
			TglBayar = @tdy,UserUpd = @usr,DateUpd = getdate()
			FROM PenetapanByOmzet p LEFT JOIN vw_penetapanomzet v
			ON p.NoKohir = v.NoKohir WHERE p.KohirID = @SKP
		UPDATE PenetapanByOmzet SET TglKurangBayar = (case when @awal >= @tdy
			then null else (case when JDenda > 0 then @tdy else null end) end),
			JmlBayar = TarifPajak + JKenaikan + JDenda FROM PenetapanByOmzet p
			LEFT JOIN vw_penetapanomzet v ON p.NoKohir = v.NoKohir
			WHERE p.KohirID = @SKP END
if @jns in (11,14,22) begin
	UPDATE SetoranHist SET JmlBayarDenda = JDenda,TglBayar = @tdy,JmlBayar
		= Pajak + JKenaikan,BendaharaID=@bid,DateUpd = getdate(),UserUpd =
		@usr FROM SetoranHist s LEFT JOIN vw_penetapanomzet v ON s.NoKohir
		= v.NoKohir WHERE SubKohir = @SKP end
else if @jns in (12,13) begin
	exec SP_SSPD 'T',@S1 output exec SP_SSPD 'T',@S2 output
	INSERT INTO SetoranHist (NoKohir,NoUrut,SubKohir,TglBayar,Transaksi,
		JmlBayar,JmlBayarDenda,NamaPenyetor,NoSSPD,Keterangan,BendaharaID,
		UserUpd,DateUpd)
	SELECT NoKohir,1,KohirID,@tdy,'T',Pajak + JKenaikan,JDenda,NamaBadan,
		(case when left(KodeRekening,8) in (@pkb,@bbn) then @S1 else @S2
		end),@th + '00000000',@bid,@usr,getdate() FROM vw_penetapanomzet
		WHERE KohirID = @SKP end
IF @KB is not null BEGIN
	UPDATE NomorKohir SET KohirKet = @KB,UserUpd = @usr,DateUpd = getdate(),
		TglKurangBayar = (case when @awal >= @tdy then null else @tdy end)
		WHERE KohirID = @SKP END commit tran;

CREATE PROCEDURE [dbo].[SP_GEN_KB9]
(@np varchar(30),@nik varchar(16),@nrk varchar(5),@usr varchar(20),
@urut int,@cek varchar(50) output) AS begin tran if @urut = 20 begin
select @cek = '' end else begin select @cek = Cek from #kb end
if @cek <> '' begin delete from #kb insert into #kb
exec SP_GEN_KB1 @np,@nik,@nrk,@cek,@usr end else begin

------------------------------ BEBAS ------------------------------

----BEBAS DENDA PKB - TNKB HITAM - KEPEMILIKAN PRIBADI

--UPDATE PenetapanByOmzet SET JmlBayar=TarifPajak,TglKurangBayar=null,
--	JmlKurangBayar = null,Denda=0,DendaOpsProv = 0,DendaOpsKota = 0
--	WHERE NoKohir IN (select NoKohir from vw_penetapanomzet where
--	FlowID in (21,22,23,31,41,44) and vwguna = '02' and KodeRekening
--	like '4.1.1.01%' and vwplat = 'H' and KohirID in (select KohirID
--	from NomorKohir where KohirKet in (select KodeBilling from #kb)))

--UPDATE SetoranHist SET JmlBayarDenda = 0
--	WHERE NoKohir IN (select NoKohir from vw_penetapanomzet where
--	FlowID in (21,22,23,31,41,44) and vwguna = '02' and KodeRekening
--	like '4.1.1.01%' and vwplat = 'H' and KohirID in (select KohirID
--	from NomorKohir where KohirKet in (select KodeBilling from #kb)))

----BEBAS POKOK PKB - TNKB HITAM - KEPEMILIKAN PRIBADI

--UPDATE PenetapanByOmzet SET JmlBayar = 0,TglKurangBayar = null,
--	TarifPajak = 0,JmlKurangBayar = null,Denda = 0,OpsProv = 0,
--	OpsKota = 0,DendaOpsProv = 0,DendaOpsKota = 0
--WHERE NoKohir IN (select NoKohir from vw_penetapanomzet where FlowID in
--(21,22,23,31,41,44) and KodeRekening like '4.1.1.01%' and vwguna = '02'
--and year(MasaAwal) < 2025 and vwplat='H' and KohirID in (select KohirID
--	from NomorKohir where KohirKet in (select KodeBilling from #kb)))

--UPDATE SetoranHist SET JmlBayarDenda = 0,JmlBayar = 0
--WHERE NoKohir IN (select NoKohir from vw_penetapanomzet where FlowID in
--(21,22,23,31,41,44) and KodeRekening like '4.1.1.01%' and vwguna = '02'
--and year(MasaAwal) < 2025 and vwplat='H' and KohirID in (select KohirID
--	from NomorKohir where KohirKet in (select KodeBilling from #kb)))

----BEBAS DENDA JR - TNKB HITAM - PAJAK TAHUN-TAHUN LALU

--UPDATE PenetapanByOmzet SET JmlBayar = TarifPajak,
--	Denda = 0,TglKurangBayar = null,JmlKurangBayar = null
--	WHERE NoKohir IN (select NoKohir from vw_penetapanomzet where
--	FlowID<>'11' and KodeRekening like '4.9.9.02%' and vwplat='H'
--	and year(MasaAwal) < 2025 and KohirID in (select KohirID from
--	NomorKohir where KohirKet in (select KodeBilling from #kb)))

--UPDATE SetoranHist SET JmlBayarDenda = 0
--	WHERE NoKohir IN (select NoKohir from vw_penetapanomzet where
--	FlowID<>'11' and KodeRekening like '4.9.9.02%' and vwplat='H'
--	and year(MasaAwal) < 2025 and KohirID in (select KohirID from
--	NomorKohir where KohirKet in (select KodeBilling from #kb)))

------------------------------ BEBAS ------------------------------

if @usr <> 'SAMNAS' begin SELECT * FROM #kb end else begin
SELECT [Status],NIK,Nama,Alamat,KabKota,NoHp,KodeWilayah,Angka,
	Seri,NoRangka,NoMesin,Tahun,CC,Merk,[Type],Model,Jenis,
	Roda,BBM,WarnaKB,TNKB,NoBPKB,STNK,PKBLAMA,PKBBARU,MILIKKE,
isnull((dbo.SIGNAL((select KodeBilling from #kb),1)),'') AS PokokPKB,
isnull((dbo.SIGNAL((select KodeBilling from #kb),2)),'') AS DendaPKB,
	PokokSWDKLLJ,DendaSWDKLLJ,PNBPPENGESAHAN,KodeBilling,TglJam,
isnull((dbo.SIGNAL((select KodeBilling from #kb),3)),'') AS PokokOps,
isnull((dbo.SIGNAL((select KodeBilling from #kb),4)),'') AS DendaOps,
isnull((dbo.SIGNAL((select KodeBilling from #kb),0)),'') AS KodeKota
	FROM #kb end end commit tran;

CREATE PROCEDURE [dbo].[SP_GEN_KDBYR]
@np varchar(30),@nik varchar(16),@nrk varchar(5),@usr varchar(20) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#kb') DROP TABLE #kb
CREATE TABLE #kb ([Status] char(1),NIK varchar(100),Nama varchar(500),Alamat
varchar(500),KabKota varchar(50),NoHp varchar(100),KodeWilayah varchar(5),Angka
varchar(5),Seri varchar(5),NoRangka varchar(100),NoMesin varchar(100),Tahun
char(4),CC varchar(10),Merk varchar(100),[Type] varchar(100),Model varchar(100),
Jenis varchar(2),Roda varchar(2),BBM varchar(2),WarnaKB varchar(50),TNKB
varchar(2),NoBPKB varchar(50),STNK char(10),PKBLAMA char(10),PKBBARU char(10),
MILIKKE varchar(2),PokokPKB int,DendaPKB int,PokokSWDKLLJ int,DendaSWDKLLJ int,
PNBPPENGESAHAN int,KodeBilling varchar(20),TglJam varchar(20),Cek varchar(50))
declare @cek varchar(50) insert into #kb exec SP_GEN_KB1 @np,@nik,@nrk,'',@usr
if (select [Status] from #kb) = '0' begin SELECT [Status],NIK AS Deskripsi
	FROM #kb end else begin exec SP_GEN_KB9 @np,@nik,@nrk,@usr,1,@cek output
declare @ur int declare cs cursor for select Seri from MsSeri where Seri < 20
open cs fetch next from cs into @ur while @@fetch_status = 0 begin
	if @cek <> '' begin exec SP_GEN_KB9 @np,@nik,@nrk,@usr,@ur,@cek output end
	SET @ur = @ur+1 fetch next from cs into @ur end close cs deallocate cs end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#kb') DROP TABLE #kb
commit tran;

CREATE PROCEDURE [dbo].[SP_GEN_OMZET]
(@data datetime,@awal datetime,@akhir datetime,@user varchar(20),@kid varchar(8),@wpid
int,@obid int,@uptd varchar(5),@JOA dec(18,2),@tx varchar(2),@it int,@pl varchar(2))
AS begin tran DECLARE @usp int,@nsp varchar(8),@unk int,@nk varchar(8),@OID char(4),
@op varchar(1),@PRG dec(18,2),@opv dec(18,2),@okt dec(18,2),@OMZ dec(18,2),@PJK
dec(18,2) SELECT @opv = 0,@okt = 0,@OMZ = @JOA,@op = dbo.OPS(@awal) SET @OID =
(select propid from vw_header) + (case when @tx = '31' then '00' else (case when
@op = 'Y' then (select left(KecamatanBadan,2) from MsWPData where WPID in (select
	WPID from vw_obyekbadan where ObyekBadanID = @obid)) else '00' end) end)
SELECT @usp=LastNum + 1 FROM TransactionControl WHERE JenisPendapatanID = 'NOMORSPT'
SELECT @nsp=right(tahun_db,2)+right('00000'+convert(varchar,(@usp)),6) FROM vw_header
SELECT @unk=LastNum + 1 FROM TransactionControl WHERE JenisPendapatanID = 'NOKOHIR'
SELECT @nk =right(tahun_db,2)+right('00000'+convert(varchar,(@unk)),6) FROM vw_header
IF @tx = '31' BEGIN SET @PJK = @JOA END ELSE BEGIN if @op = 'Y' begin select @JOA
	= round(@JOA - (@JOA * MinNumPKB / 100),0) from MsPlat where PlatID = @pl end
	select @PJK = (case when @op = 'Y' then OpsNumPKB else NumPKB end) from MsPlat
		where PlatID = @pl
	select @PRG = isnull((select Progresif from vw_progresif where WPID = @wpid
		------------------------------ Bebas Pribadi
		-----and WPID not in (select WPID from MsWPData where GunaID = '02')
		------------------------------ Bebas Pribadi	
		),0)
	if @PRG > 0 begin SET @PJK = @JOA * @PRG / 100 end
	else begin SET @PJK = @JOA * @PJK / 100
	IF @pl = 'K' BEGIN SET @PJK = @PJK * (case when (select PlatID + GunaID from
		vw_obyekbadan v where ObyekBadanID = @obid) <> 'K01' then 1 else (SELECT
		(case when (select isnull((select top 1 UmumID from MsTarifKompleks w
		where w.MerkID = v.MerkID and w.Tipe = v.Tipe and w.ThnBuat = v.ThnBuat
		and w.JenisTarif = dbo.REP(v.Jenis)),'UO') from vw_obyekbadan v where
		ObyekBadanID = @obid) = 'UO' then UmOrg else UmBrg end) / 100 FROM MsPlat
		WHERE PlatID = 'K') end) END end SET @PJK = round(@PJK,0) SET @opv = @PJK
	if @op = 'Y' begin SELECT @okt = round((@PJK * OpsPKB / 100),0) FROM MsPlat
		WHERE PlatID = @pl SET @PJK = @PJK + @okt SET @opv = @PJK - @okt end END
INSERT INTO PendataanByOmzet (SPT,ObyekBadanID,TglPendataan,MasaAwal,MasaAkhir,
UrutTgl,JmlOmzetAwal,TarifPajak,[Owner],FlowID,[Status],UserUpd,DateUpd) VALUES
	(@nsp,@obid,@data,@awal,@akhir,1,@JOA,@PJK,@uptd,'21','1',@user,getdate())
INSERT INTO PenetapanByOmzet (NoKohir,KohirID,ObyekBadanID,TglPenetapan,
	TglJatuhTempo,MasaAwal,MasaAkhir,UrutTgl,JmlOmzetAwal,TarifPajak,IsPaid,
	FlowID,[Status],UserUpd,DateUpd,OpsID,OpsProv,OpsKota) VALUES (@nk,@kid,
	@obid,@data,(case when @awal > @data then @awal else @data end),@awal,
	@akhir,1,@OMZ,@PJK,'N','21','1',@user,getdate(),@OID,@opv,@okt)
INSERT INTO PendataanByOmzetDtl (SPT,NoUrut,NoKohir,Lokasi,TransID,Ket1,UsahaID,
	TarifPajak,[Status],UserUpd,DateUpd) VALUES (@nsp,1,@nk,'',@tx,'',@it,@OMZ,
	'1',@user,getdate()) UPDATE TransactionControl SET LastNum = @usp,LastDate
	= getdate() WHERE JenisPendapatanID = 'NOMORSPT' UPDATE TransactionControl
	SET LastNum = @unk,LastDate = getdate() WHERE JenisPendapatanID = 'NOKOHIR'
commit tran;

CREATE PROCEDURE [dbo].[SP_GENERATE]
(@data datetime,@awal datetime,@uptd varchar(5),@user varchar(20)) AS begin tran
DECLARE @akhir datetime,@pid int,@ss char(2) SET @akhir = dateadd(year,1,@awal)
SET @ss = (select top 1 right(SS1,2) from ((tblUser u left join MsPegawai p on u.[UID]
	= p.[UID]) left join MsUPT s on p.UPTID = s.UPTID) where u.[UID] = @user)
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ps') DROP TABLE #ps
CREATE TABLE #ps (u int identity(1,1),WPID int not null) INSERT INTO #ps (WPID)
SELECT DISTINCT WPID FROM vw_obyekbadan WHERE KlasifikasiID = '' AND TglHapus is null
	AND TglSTNK is not null AND SdSTNK is not null AND TglData is not null AND Insidentil = 'N'
	AND NoBPKB is not null and len(ltrim(rtrim(NoBPKB))) >= 7 AND left(KecamatanBadan,2) = @ss
	AND ltrim(rtrim(Jenis)) <> '' AND ltrim(rtrim(MerkID)) <> '' AND ltrim(rtrim(Tipe)) <> ''
	AND (datediff(day,AkhirSKP,convert(date,getdate())) between -60 and 0) AND AkhirSKP = @awal
	AND GroupBlokir is null AND left(dbo.TGL(AkhirSKP,'0'),5) = left(dbo.TGL(SdSTNK,'0'),5)
	AND year(AkhirSKP) < year(SdSTNK) AND left(KodeRekening,8) = '4.1.1.01' DECLARE cur CURSOR
	FOR SELECT u FROM #ps OPEN cur FETCH NEXT FROM cur INTO @pid WHILE @@fetch_status = 0
	BEGIN DECLARE @wp int,@cwp int,@tip int,@tis int,@ntp dec(18,2),@nts dec(18,2)
	SELECT @wp = WPID FROM #ps WHERE u=@pid SET @cwp = (select isnull((select top 1 WPID
		from vw_penetapanomzet where MasaAkhir=@akhir and MasaAwal=@awal and WPID=@wp),0))
	SELECT @tis = dbo.NTID(@wp,'tis') SELECT @nts = dbo.NTID(@wp,'nts')
	SELECT @tip = dbo.NTID(@wp,'tip') SELECT @ntp = dbo.NTID(@wp,'ntp')
	if @cwp = 0 and @tis > 0 and @nts > 0 and @tip > 0 and @ntp > 0 begin DECLARE @ukid int,
		@kid varchar(8),@usk int,@nosk varchar(20),@obb int,@obs int,@pl varchar(2)
		SET @usk = (SELECT isnull((select max(SKNo)+1 FROM MsUPT where UPTID=@uptd),1))
		SET @nosk = right('0000000'+convert(varchar,@usk),8)
		UPDATE MsUPT SET SKNo = @usk,DateUpd = getdate() WHERE UPTID = @uptd
		SELECT @ukid = LastNum + 1 FROM TransactionControl WHERE JenisPendapatanID = 'KOHIRID'
	SET @kid = (select right(tahun_db,2) from vw_header)+right('00000'+convert(varchar,(@ukid)),6)
	INSERT INTO NomorKohir (KohirID,MasaAwal,MasaAkhir,TglPenetapan,Penagih,WPID,[Owner],SKRUPT,
		UserUpd,DateUpd) VALUES (@kid,@awal,@akhir,@data,'',@wp,@uptd,@nosk,@user,getdate())
	UPDATE TransactionControl SET LastNum=@ukid,LastDate=getdate() WHERE JenisPendapatanID='KOHIRID'
	UPDATE MsWPData SET LastSKP=@kid,TglSKP=@data,AwalSKP=@awal,AkhirSKP=@akhir,UserUpd=@user,
		DateUpd=getdate() WHERE WPID=@wp SELECT @pl = PlatID FROM MsWPData WHERE WPID = @wp
	SELECT @obb=ObyekBadanID FROM vw_obyekbadan WHERE WPID=@wp AND left(KodeRekening,8)='4.1.1.01'
	SELECT @obs=ObyekBadanID FROM vw_obyekbadan WHERE WPID=@wp AND left(KodeRekening,8)='4.9.9.02'
	UPDATE MsWP SET TglPendataan = @data WHERE ObyekBadanID IN (@obb,@obs) AND TglPendataan IS NULL
	exec SP_GEN_OMZET @data,@awal,@akhir,@user,@kid,@wp,@obb,@uptd,@ntp,'11',@tip,@pl
	exec SP_GEN_OMZET @data,@awal,@akhir,@user,@kid,@wp,@obs,@uptd,@nts,'31',@tis,@pl end
	FETCH NEXT FROM cur INTO @pid END CLOSE cur DEALLOCATE cur
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ps') DROP TABLE #ps commit tran;

CREATE PROCEDURE [dbo].[SP_GET_HITGK] (@thn int) AS
if @thn = 0 begin DELETE FROM MsPiutang FROM MsPiutang p LEFT JOIN MsWPData d ON p.WPID
	= d.WPID AND p.Nopol = d.ObyekBadanNo WHERE p.AkhirSKP <= d.AkhirSKP end else begin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ps') DROP TABLE #ps
DECLARE @pi int,@aw datetime,@wp int CREATE TABLE #ps (u int identity(1,1),WPID int,Tgl datetime)
INSERT INTO #ps (WPID,Tgl) SELECT WPID,AkhirSKP FROM MsWPData d WHERE KlasifikasiID='' AND
	Insidentil='N' AND Jenis<>'' AND MerkID<>'' AND Tipe<>'' AND year(AkhirSKP) <= @thn
	AND WPID NOT IN (select distinct WPID from MsPiutang) DELETE FROM #ps WHERE WPID IN
	(select distinct WPID from #ps d where isnull((SELECT TOP 1 TarifID FROM ((MsWPData w
LEFT JOIN MsJenisTarif j ON w.Jenis = j.Jenis) LEFT JOIN MsTarifKompleks t ON w.MerkID =
	t.MerkID AND w.Tipe = t.Tipe AND j.JenisTarif = t.JenisTarif AND w.ThnBuat = t.ThnBuat)
	WHERE w.WPID = d.WPID),0) = 0)
DECLARE cu CURSOR FOR SELECT u FROM #ps OPEN cu FETCH NEXT FROM cu INTO @pi
WHILE @@fetch_status = 0 begin SELECT @wp = WPID,@aw = Tgl FROM #ps WHERE u = @pi
exec SP_GEN_HITGK @aw,@wp FETCH NEXT FROM cu INTO @pi end CLOSE cu DEALLOCATE cu
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ps') DROP TABLE #ps end;

CREATE PROCEDURE [dbo].[SP_HARI]
(@pemda1 varchar(50),@badan1 varchar(50),@alamat1 varchar(50),@telepon1 varchar(100),
@tgl char(1),@bln1 varchar(50),@idbuat varchar(3),@tgllap datetime,@kota varchar(50),
@par varchar(10),@jns varchar(10),@bln varchar(2),@thn varchar(4)) AS begin tran
DECLARE @jr char(8),@po char(8),@nm varchar(50),@np varchar(50),@merk
	char(2),@jb varchar(50),@pem varchar(50),@upt char(10),@tnk char(1)
SELECT @pem = isnull(Kota,'') FROM MsKotaProp WHERE KotaPropID = @par
SET @merk = '%%' if len(@alamat1) = 3 begin SET @merk = right(@alamat1,2) end
SELECT @jr = left(jasaraharja,8),@po = left(ditlantas,8) FROM vw_header
SET @tnk=left(@alamat1,1) SELECT @upt=left(KodeUPT,10),@jb=isnull(Jabatan,''),
	@nm=isnull(Nama,''),@np=isnull(NIP,'') FROM MsPegawai p LEFT JOIN MsUPT u
	ON p.UPTID = u.UPTID WHERE PegawaiID = @idbuat
if @tgl = 'T' begin exec SP_HARI_TGK @tgllap,@par,@nm,@np,@jb,@jr,@po,@upt,@pem end else
if @tgl = 'E' begin exec SP_HARI_BTL @tgllap,@par,@nm,@np,@jb,@jr,@po,@upt,@pem end else
begin exec SP_HARI_SKP @tgl,@tgllap,@par,@nm,@np,@jb,@jr,@po,@upt,@pem end commit tran;

CREATE PROCEDURE [dbo].[SP_HARI_BTL]
(@tgllap datetime,@par varchar(10),@nm varchar(50),@np varchar(50),@jb varchar(50),
@jr char(8),@po char(8),@upt char(10),@pem varchar(50)) AS begin transaction
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p1')DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p2')DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p3')DROP TABLE #p3
SELECT h.NoKohir,right(Keterangan,8) + SubKohir AS KohirID,isnull(p.ObyekBadanID,o.ObyekBadanID) AS
	ObyekBadanID,h.JmlBayarDenda AS DENDA,isnull(a.RodaKend,b.RodaKend) AS RodaKend,isnull(a.WPID,
	b.WPID) AS WPID,isnull(a.OBN,b.OBN) AS OBN,isnull(p.TglPenetapan,o.TglPenetapan) AS TglPenetapan,
	isnull(a.MerkID,b.MerkID) AS vwmerk,h.TglBayar,isnull(p.MasaAwal,o.MasaAwal) AS MasaAwal,h.JmlBayar,
	isnull(p.MasaAkhir,o.MasaAkhir) AS MasaAkhir,isnull(a.KodeRekening,b.KodeRekening) AS KET2,
isnull(a.NamaJenisPendapatan,b.NamaJenisPendapatan) AS Jenis,isnull(a.KecamatanBadan,b.KecamatanBadan)
	AS LokasiKend,isnull(a.UsahaBadan,b.UsahaBadan) AS UsahaBadan INTO #p FROM ((((HistSetoranHist h
	LEFT JOIN PenetapanByOmzet p ON h.NoKohir = p.NoKohir and h.SubKohir = p.KohirID) LEFT JOIN
	HistPenetapanByOmzet o ON h.NoKohir = o.NoKohir and h.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan
	a ON p.ObyekBadanID = a.ObyekBadanID) LEFT JOIN vw_obyekbadan b ON o.ObyekBadanID = b.ObyekBadanID)
WHERE isnull(p.ObyekBadanID,o.ObyekBadanID) IN (select ObyekBadanID from vw_obyekbadan where KodeRekening
	like '4.1%') AND Keterangan NOT IN (select distinct Keterangan from SetoranHist) AND h.TglBayar =
	@tgllap AND BendaharaID IN (select distinct BendaharaID from ((MsBendahara b left join MsPegawai p
	on b.PegawaiID = p.PegawaiID) left join MsUPT u on p.UPTID = u.UPTID) where right(SS1,2)
	like (case when @par <> '' then right(@par,2) else '' end) + '%')
SELECT ObyekBadanID,NoKohir,MasaAwal,MasaAkhir,TglPenetapan,o.Jenis,TglBayar,JmlBayar AS TTP_SKPD,
	DENDA,KohirID,UsahaBadan,KET2,(case when OBN = convert(varchar,WPID) then isnull((select top 1
	ObyekBadanNo + ' nopol lama' from MsHistory h where h.WPID = o.WPID order by DateUpdHist desc)
	,'') else OBN end) AS OBN,LokasiKend,(select top 1 Merk from MsMerk m where m.MerkID = o.vwmerk)
	AS MERK,o.RodaKend,@pem AS PEMILIK,(select isnull((select top 1 t.NamaTarif from ((MsWPData w
	left join MsJenisTarif j on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID
	and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif) where w.WPID
	= o.WPID),'')) AS TIPE INTO #p1 FROM #p o
SELECT ObyekBadanID,NoKohir,MasaAwal,MasaAkhir,TglPenetapan,o.Jenis,TglBayar,JmlBayar AS STR_SKPD,KohirID,
	UsahaBadan,KET2,(case when OBN = convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo +
	' nopol lama' from MsHistory h where h.WPID = o.WPID order by DateUpdHist desc),'') else OBN end)
	AS OBN,LokasiKend,(select top 1 Merk from MsMerk m where m.MerkID = o.vwmerk) AS MERK,o.RodaKend,
	@pem AS PEMILIK,(select isnull((select top 1 t.NamaTarif from ((MsWPData w left join MsJenisTarif
	j on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.Tipe = t.Tipe
	and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif) where w.WPID = o.WPID),'')) AS TIPE
	INTO #p2 FROM #p o
UPDATE #p1 SET OBN = dbo.VNP(OBN) + (case when OBN like '%lama' then ' nopol lama' else '' end)
if @upt = '9.99.00.01' begin DELETE FROM #p1 WHERE left(KET2,8) <> @po
	DELETE FROM #p2 WHERE left(KET2,8) <> @po end else
if @upt = '9.99.00.02' begin DELETE FROM #p1 WHERE left(KET2,8) <> @jr
	DELETE FROM #p2 WHERE left(KET2,8) <> @jr end else begin
	DELETE FROM #p1 WHERE left(KET2,8) in (@po,@jr)
	DELETE FROM #p2 WHERE left(KET2,8) in (@po,@jr) end
SELECT a.*,STR_SKPD INTO #p3 FROM #p1 a LEFT JOIN #p2 b ON a.NoKohir = b.NoKohir AND
a.ObyekBadanID = b.ObyekBadanID DELETE FROM #p3 WHERE TTP_SKPD + DENDA + STR_SKPD = 0
SELECT KohirID AS DET_KOHIR,NamaBadan AS DET_NAMA,dbo.TGL(MasaAwal,'D') + ' - ' + dbo.TGL(MasaAkhir,'D')
	AS DET_URAIAN,TTP_SKPD,DENDA,STR_SKPD,PEMILIK,t.RodaKend AS KET1,KET2,t.Jenis AS DET_JENIS,TglBayar
	AS TGL_BYR,TglPenetapan AS TGL_TTP,vw_al_usaha AS ALAMAT,KodeRekening AS NOREK,(case when @par <> ''
	then '' else (select Singkat from MsKotaProp k where right(KotaPropID,2) = (case when t.OBN like
	'%nopol lama' then (select top 1 left(h.KecamatanBadan,2) from MsHistory h where h.WPID = b.WPID
	order by DateUpdHist desc) else left(KecamatanBadan,2) end)) end) AS NMPER,t.OBN AS NOPOL,
	@jb AS JAB_BUAT,@nm AS NM_BUAT,@np AS NIP_BUAT,getdate() AS TGL_TTD,MERK,t.TIPE FROM #p3 t
	LEFT JOIN vw_obyekbadan b ON t.ObyekBadanID = b.ObyekBadanID ORDER BY KohirID
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p1')DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p2')DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p3')DROP TABLE #p3 commit transaction;

CREATE PROCEDURE [dbo].[SP_HARI_SKP]
(@tgl char(1),@tgllap datetime,@par varchar(10),@nm varchar(50),@np varchar(50),
@jb varchar(50),@jr char(8),@po char(8),@upt char(10),@pem varchar(50)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p1')DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p2')DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p3')DROP TABLE #p3
SELECT * INTO #p FROM vw_penetapanomzet WHERE (case when @tgl='B' then TglBayar
	else TglPenetapan end) = @tgllap
SELECT ObyekBadanID,NoKohir,MasaAwal,MasaAkhir,TglPenetapan,o.Jenis,TglBayar,Pajak AS
	TTP_SKPD,JDenda+JKenaikan AS DENDA,KohirID,UsahaBadan,KodeRekening AS KET2,OwnerSKR,
	(case when OBN = convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo +
	' nopol lama' from MsHistory h where h.WPID = o.WPID order by DateUpdHist desc),'')
	else OBN end) AS OBN,LokasiKend,(select top 1 Merk from MsMerk m where m.MerkID
	= o.vwmerk) AS MERK,o.RodaKend,(case when @par <> '' and @tgl='B' then @pem else
	(select top 1 Kota from MsKotaProp k where k.KotaPropID = k.PropinsiID
		+ left(LokasiKend,2)) end) AS PEMILIK,
(select isnull((select top 1 t.NamaTarif from ((MsWPData w left join MsJenisTarif
	j on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID
	and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif)
	where w.WPID = o.WPID),'')) AS TIPE INTO #p1 FROM #p o
SELECT ObyekBadanID,NoKohir,MasaAwal,MasaAkhir,TglPenetapan,o.Jenis,TglBayar,JBayar
	AS STR_SKPD,KohirID,UsahaBadan,KodeRekening AS KET2,OwnerSKR,(case when OBN =
	convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo + ' nopol lama'
	from MsHistory h where h.WPID = o.WPID order by DateUpdHist desc),'') else OBN
	end) AS OBN,LokasiKend,
	(select top 1 Merk from MsMerk m where m.MerkID = o.vwmerk) AS MERK,o.RodaKend,
	(select top 1 Kota from MsKotaProp k where k.KotaPropID = (case when @par <> ''
	and @tgl='B' then @par else k.PropinsiID + left(LokasiKend,2) end)) AS PEMILIK,
(select isnull((select top 1 t.NamaTarif from ((MsWPData w left join MsJenisTarif
	j on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID
	and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif)
	where w.WPID = o.WPID),'')) AS TIPE INTO #p2 FROM #p o
UPDATE #p1 SET OBN = dbo.VNP(OBN) + (case when OBN
	like '%lama' then ' nopol lama' else '' end)
if @upt = '9.99.00.01' begin DELETE FROM #p1 WHERE left(KET2,8) <> @po
	DELETE FROM #p2 WHERE left(KET2,8) <> @po end else
if @upt = '9.99.00.02' begin DELETE FROM #p1 WHERE left(KET2,8) <> @jr
	DELETE FROM #p2 WHERE left(KET2,8) <> @jr end else begin
	DELETE FROM #p1 WHERE left(KET2,8) in (@po,@jr)
	DELETE FROM #p2 WHERE left(KET2,8) in (@po,@jr) end
IF @par <> '' BEGIN if @tgl = 'P' begin
	DELETE FROM #p1 WHERE left(LokasiKend,2) <> right(@par,2)
	DELETE FROM #p2 WHERE left(LokasiKend,2) <> right(@par,2) end else begin
DELETE FROM #p1 WHERE NoKohir NOT IN (select distinct NoKohir from (((SetoranHist s
	left join MsBendahara b on s.BendaharaID = b.BendaharaID) left join MsPegawai p
	on b.PegawaiID = p.PegawaiID) left join MsUPT u on p.UPTID = u.UPTID)
	where right(SS1,2) = right(@par,2))
DELETE FROM #p2 WHERE NoKohir NOT IN (select distinct NoKohir from (((SetoranHist s
	left join MsBendahara b on s.BendaharaID = b.BendaharaID) left join MsPegawai p
	on b.PegawaiID = p.PegawaiID) left join MsUPT u on p.UPTID = u.UPTID)
	where right(SS1,2) = right(@par,2)) end END
SELECT a.*,STR_SKPD INTO #p3 FROM #p1 a LEFT JOIN #p2 b ON a.NoKohir = b.NoKohir AND
	a.ObyekBadanID = b.ObyekBadanID DELETE FROM #p3 WHERE TTP_SKPD+DENDA+STR_SKPD = 0
SELECT KohirID AS DET_KOHIR,NamaBadan AS DET_NAMA,dbo.TGL(MasaAwal,'D') + ' - ' +
	dbo.TGL(MasaAkhir,'D') AS DET_URAIAN,TTP_SKPD,DENDA,STR_SKPD,PEMILIK,t.RodaKend
	AS KET1,KET2,t.Jenis AS DET_JENIS,TglBayar AS TGL_BYR,TglPenetapan AS TGL_TTP,
	vw_al_usaha AS ALAMAT,KodeRekening AS NOREK,(case when @par <> '' then '' else
(select Singkat from MsKotaProp k where right(KotaPropID,2) = (case when t.OBN like
	'%nopol lama' then (select top 1 left(h.KecamatanBadan,2) from MsHistory h where
	h.WPID = b.WPID order by DateUpdHist desc) else left(KecamatanBadan,2) end))
	end) AS NMPER,t.OBN AS NOPOL,@jb AS JAB_BUAT,@nm AS NM_BUAT,@np AS NIP_BUAT,
	getdate() AS TGL_TTD,MERK,t.TIPE FROM #p3 t LEFT JOIN vw_obyekbadan b
	ON t.ObyekBadanID = b.ObyekBadanID ORDER BY KohirID
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p1')DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p2')DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p3')DROP TABLE #p3
commit tran;

CREATE PROCEDURE [dbo].[SP_HARI_TGK]
(@tgllap datetime,@par varchar(10),@nm varchar(50),@np varchar(50),@jb varchar(50),
@jr char(8),@po char(8),@upt char(10),@pem varchar(50)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p1')DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p2')DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p3')DROP TABLE #p3
SELECT * INTO #p FROM vw_penetapanomzet WHERE TglJatuhTempo <= @tgllap
	AND JatuhTempo LIKE '%Jatuh Tempo%' AND NIsPaid <> 'Lunas'
SELECT ObyekBadanID,NoKohir,MasaAwal,MasaAkhir,TglPenetapan,o.Jenis,TglJatuhTempo
	AS TglBayar,Pajak AS TTP_SKPD,JDenda + JKenaikan AS DENDA,KohirID,UsahaBadan,
	KodeRekening AS KET2,OwnerSKR,LokasiKend,(select top 1 Merk from MsMerk m
	where m.MerkID = o.vwmerk) AS MERK,o.RodaKend,@pem AS PEMILIK,
(case when OBN = convert(varchar,o.WPID) then isnull((select top 1 ObyekBadanNo
	+ ' nopol lama' from MsHistory h where h.WPID = o.WPID order by DateUpdHist
	desc),'') else OBN end) AS OBN,
(select isnull((select top 1 t.NamaTarif from ((MsWPData w left join MsJenisTarif
	j on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID
	and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif)
	where w.WPID = o.WPID),'')) AS TIPE,o.WPID INTO #p1 FROM #p o
SELECT ObyekBadanID,NoKohir,MasaAwal,MasaAkhir,TglPenetapan,o.Jenis,TglJatuhTempo
	AS TglBayar,JBayar AS STR_SKPD,KohirID,UsahaBadan,KodeRekening AS KET2,OwnerSKR,
	LokasiKend,(select top 1 Merk from MsMerk m where m.MerkID = o.vwmerk) AS MERK,
	o.RodaKend,@pem AS PEMILIK,
(case when OBN = convert(varchar,o.WPID) then isnull((select top 1 ObyekBadanNo
	+ ' nopol lama' from MsHistory h where h.WPID = o.WPID order by DateUpdHist
	desc),'') else OBN end) AS OBN,
(select isnull((select top 1 t.NamaTarif from ((MsWPData w left join MsJenisTarif
	j on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID
	and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif)
	where w.WPID = o.WPID),'')) AS TIPE,o.WPID INTO #p2 FROM #p o
UPDATE #p1 SET OBN = dbo.VNP(OBN) + (case when OBN
	like '%lama' then ' nopol lama' else '' end)
if @upt = '9.99.00.01' begin DELETE FROM #p1 WHERE left(KET2,8) <> @po
	DELETE FROM #p2 WHERE left(KET2,8) <> @po end else
if @upt = '9.99.00.02' begin DELETE FROM #p1 WHERE left(KET2,8) <> @jr
	DELETE FROM #p2 WHERE left(KET2,8) <> @jr end else begin
	DELETE FROM #p1 WHERE left(KET2,8) in (@po,@jr)
	DELETE FROM #p2 WHERE left(KET2,8) in (@po,@jr) end
if @par <> '' begin DELETE FROM #p1 WHERE left(LokasiKend,2) <> right(@par,2)
	DELETE FROM #p2 WHERE left(LokasiKend,2) <> right(@par,2) end
SELECT a.*,STR_SKPD INTO #p3 FROM #p1 a LEFT JOIN #p2 b ON a.NoKohir = b.NoKohir AND
	a.ObyekBadanID = b.ObyekBadanID DELETE FROM #p3 WHERE TTP_SKPD+DENDA+STR_SKPD = 0
SELECT KohirID AS DET_KOHIR,NamaBadan AS DET_NAMA,dbo.TGL(MasaAwal,'D') + ' - ' +
	dbo.TGL(MasaAkhir,'D') AS DET_URAIAN,TTP_SKPD,DENDA,STR_SKPD,PEMILIK,t.RodaKend
	AS KET1,KET2,t.Jenis AS DET_JENIS,TglBayar AS TGL_BYR,TglPenetapan AS TGL_TTP,
	vw_al_usaha AS ALAMAT,KodeRekening AS NOREK,(case when @par <> '' then '' else
(select Singkat from MsKotaProp k where right(KotaPropID,2) = left(KecamatanBadan,2))
	end) AS NMPER,t.OBN AS NOPOL,@jb AS JAB_BUAT,@nm AS NM_BUAT,@np AS NIP_BUAT,
	getdate() AS TGL_TTD,MERK,t.TIPE FROM #p3 t LEFT JOIN vw_obyekbadan b
	ON t.ObyekBadanID = b.ObyekBadanID ORDER BY KohirID
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p1')DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p2')DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p3')DROP TABLE #p3
commit tran;

CREATE PROCEDURE [dbo].[SP_HARI_WIL]
(@idtahu varchar(4),@idbend varchar(4),@harini datetime,@cek char(1),@channel
varchar(50)) AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#npk')DROP TABLE #npk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nbb')DROP TABLE #nbb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),
@jbn varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),@pid char(1),
@upt varchar(5),@cu char(10),@ttd varchar(20) SELECT @upt = UPTID FROM MsPegawai
WHERE PegawaiID = @idbend SET @pid = (select (case when (select KodeUPT from MsUPT
	where UPTID = (select UPTID from MsPegawai where PegawaiID=@idbend)) = (select
	kode_badan from vw_header) then 'A' else 'U' end))
SET @ttd = isnull((select IbuKotaKab from MsKotaProp where KotaPropID = (select SS1
from MsUPT where UPTID = (select UPTID from MsPegawai where PegawaiID=@idbend))),'')
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID=@idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID=@idbend
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select distinct NoKohir from
	SetoranHist where year(TglBayar) = year(@harini) and month(TglBayar) = month(@harini))
SELECT sp.* INTO #ppa FROM (((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
= op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening
	= op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) LEFT JOIN MsWPData w ON op.WPID =
	w.WPID) WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%'
AND j.FlagBendaBerharga='S' AND year(sp.TglBayar)=year(@harini) and month(sp.TglBayar)
	= month(@harini) AND OwnerSKR = @upt AND sp.NoKohir NOT IN (select p.NoKohir from
	((PenetapanByOmzet p left join NomorKohir n on p.KohirID = n.KohirID) left join
	SetoranHist s on p.NoKohir = s.NoKohir) where right(Keterangan,8)='00000000' and
	NTPD is null)
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(s.Keterangan,8)='00000000')
SELECT op.WPID,j.KodeRekening AS REK,'P' AS JNS,(case when @ops='S' then
	sum(sp.JmlBayar) else (case when @ops='K' then sum(vwopskota) else (case when
	sum(vwopsprov) + sum(vwopskota) = 0 then sum(sp.JmlBayar) else sum(vwopsprov)
	end) end) end) AS INI,Keterangan AS Notice,SubKohir AS SKP,
	j.NamaJenisPendapatan AS JP,left(TransID,1) + '1.' +
	jh.NamaJenisPendapatan + (case when left(TransID,1) = '2' then right(TransID,1)
	else '' end) AS JPH,vwau,op.NamaBadan,OBN,vwplat,sp.TglBayar,op.TglPenetapan,
	NoBPKB,Rangka,Mesin,ThnBuat,isnull((select top 1 NamaTarif from MsTarifKompleks
	tk where tk.MerkID = w.MerkID and tk.Tipe = w.Tipe and tk.ThnBuat = w.ThnBuat
	and tk.JenisTarif = dbo.REP(w.Jenis)),'') AS TIPE,op.MasaAkhir,isnull((select
	top 1 Merk from MsMerk mr where mr.MerkID = w.MerkID),'') AS Merk,isnull((select
	top 1 Model from MsModel md where md.ModelID = w.ModelID),'') AS Model INTO #pa
	FROM (((((#ppa sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir
	AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening =
op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) LEFT JOIN MsWPData w ON op.WPID =
	w.WPID) WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%'
AND j.FlagBendaBerharga='S' AND year(sp.TglBayar)=year(@harini) AND month(sp.TglBayar)
	= month(@harini) AND OwnerSKR = @upt GROUP BY sp.TglBayar,j.KodeRekening,Keterangan,
	vwplat,vwau,op.WPID,j.NamaJenisPendapatan,w.ModelID,jh.NamaJenisPendapatan,
	SubKohir,OBN,TransID,op.NamaBadan,op.TglPenetapan,NoBPKB,Rangka,Mesin,ThnBuat,
	w.MerkID,w.Tipe,w.Jenis,op.MasaAkhir
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
SELECT sp.* INTO #pda FROM ((((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON
sp.NoKohir = op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan
	j ON op.UsahaBadan = j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd
	ON j.RekeningDenda = jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON
jd.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir)
	LEFT JOIN MsWPData w ON op.WPID = w.WPID) WHERE year(sp.TglBayar) = year(@harini)
	AND month(sp.TglBayar)=month(@harini) AND jd.KodeRekening NOT LIKE '4.1.4.07.9%'
	AND jd.KodeRekening LIKE '4.1.4%' AND jd.JenisPendapatanID is not null AND
	JmlBayarDenda is not null AND OwnerSKR = @upt AND JmlBayarDenda > 0 AND sp.NoKohir
	NOT IN (select p.NoKohir from ((PenetapanByOmzet p left join NomorKohir n on
	p.KohirID = n.KohirID) left join SetoranHist s on p.NoKohir = s.NoKohir) where
	right(Keterangan,8)='00000000' and NTPD is null)
SELECT op.WPID,jd.KodeRekening AS REK,'D' AS JNS,(case when @ops='S' then
	sum(JmlBayarDenda) else (case when @ops='K' then sum(vwdendaopskota)
	else (case when sum(vwdendaopsprov) + sum(vwdendaopskota) = 0 then sum(JmlBayarDenda)
	else sum(vwdendaopsprov) end) end) end) AS INI,Keterangan AS Notice,SubKohir AS SKP,
	jd.NamaJenisPendapatan AS JP,left(TransID,1) + '2.' + jd.NamaJenisPendapatan +
	(case when left(TransID,1) = '2' then right(TransID,1) else '' end) AS JPH,vwau,
	op.NamaBadan,OBN,vwplat,sp.TglBayar,op.TglPenetapan,'' AS NoBPKB,
	'' AS Rangka,'' AS Mesin,0 AS ThnBuat,'' AS TIPE,op.MasaAkhir,'' AS Merk,'' AS Model
	INTO #da FROM (((((#pda sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir
	AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON op.UsahaBadan
	= j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda =
jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON jd.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) WHERE jd.KodeRekening LIKE '4.1.4%'
	AND jd.KodeRekening NOT LIKE '4.1.4.07.9%' AND jd.JenisPendapatanID is not null AND
year(sp.TglBayar) = year(@harini) AND month(sp.TglBayar) = month(@harini) AND JmlBayarDenda
	is not null AND OwnerSKR = @upt AND JmlBayarDenda > 0 GROUP BY sp.TglBayar,op.WPID,
	Keterangan,SubKohir,OBN,jd.KodeRekening,op.MasaAkhir,jd.NamaJenisPendapatan,TransID,
	jh.NamaJenisPendapatan,vwau,op.TglPenetapan,vwplat,op.NamaBadan
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,isnull((select top 1 (select top 1 (select
	Singkat from MsKotaProp k where k.KotaPropID = u.SS1) from MsUPT u where u.UPTID
	= b.UPTID) from SetoranHist s left join vw_bend b on s.BendaharaID = b.BendaharaID
	where s.SubKohir = v.SKP),'') AS JP,JPH,NamaBadan,TIPE,Model,Merk,NoBPKB,Rangka,
	Mesin,ThnBuat,(case when OBN = convert(varchar,WPID) then isnull((select top 1
	vw_al_usaha from vw_history h where h.WPID = v.WPID order by DateUpdHist desc),'')
	else vwau end) AS vwau,TglBayar,TglPenetapan,MasaAkhir,vwplat,(case when OBN =
	convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo + space(10) + 'lama'
	from MsHistory h where h.WPID = v.WPID order by DateUpdHist desc),'') else OBN end)
	AS OBN INTO #tpa FROM #pa v
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,isnull((select top 1 (select top 1 (select
	Singkat from MsKotaProp k where k.KotaPropID = u.SS1) from MsUPT u where u.UPTID
	= b.UPTID) from SetoranHist s left join vw_bend b on s.BendaharaID = b.BendaharaID
	where s.SubKohir = v.SKP),'') AS JP,JPH,NamaBadan,TIPE,Model,Merk,NoBPKB,Rangka,
	Mesin,ThnBuat,vwau,TglBayar,TglPenetapan,MasaAkhir,vwplat,OBN INTO #tda FROM #da v
DELETE FROM #tda WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP
	= n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null
	AND right(Keterangan,8)='00000000')
UPDATE #tpa SET OBN=dbo.VNP(OBN)+(case when OBN like'%lama' then' nopol lama' else'' end)
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #pkb FROM #tpa p LEFT JOIN #tda d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) WHERE left(p.JPH,1)='1'
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #bbn FROM #tpa p LEFT JOIN #tda d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) WHERE left(p.JPH,1)='2'
CREATE TABLE #npk (SKP varchar(50),KodeBank varchar(50),CNL varchar(50))
CREATE TABLE #nbb (SKP varchar(50),KodeBank varchar(50),CNL varchar(50))
if @cek = 'O' begin DECLARE @kota varchar(50) SELECT @kota = Singkat FROM
	MsKotaProp WHERE KotaPropID = (select SS1 from MsUPT where UPTID=@upt)
	DELETE FROM #pkb WHERE JP=@kota DELETE FROM #bbn WHERE JP=@kota end
else if @cek = 'W' begin if @channel <> '' begin
INSERT INTO #npk SELECT DISTINCT SKP,KodeBank,char(13) + (case when KodeBank='000'
	then 'Signal' else 'Espay' end) FROM #pkb g LEFT JOIN NomorKohir n ON g.SKP =
	n.KohirID WHERE KohirID IN (select distinct SKP from #pkb) AND KodeBank <> '131'
INSERT INTO #nbb SELECT DISTINCT SKP,KodeBank,char(13) + (case when KodeBank='000'
	then 'Signal' else 'Espay' end) FROM #bbn g LEFT JOIN NomorKohir n ON g.SKP =
	n.KohirID WHERE KohirID IN (select distinct SKP from #bbn) AND KodeBank <> '131'
	if @channel = '0' begin
		DELETE FROM #pkb WHERE SKP IN (select SKP from #npk)
		DELETE FROM #bbn WHERE SKP IN (select SKP from #nbb) end else begin
		DELETE FROM #pkb WHERE SKP NOT IN (select SKP from #npk)
		DELETE FROM #bbn WHERE SKP NOT IN (select SKP from #nbb) end end end
SELECT isnull(b.INI,0) AS BBN,isnull(b.DENDA,0) AS BBNDENDA,p.DENDA,p.REK,p.JNS,
	p.INI,p.Notice,p.SKP + isnull((select CNL from #npk n where n.SKP = p.SKP),'')
	AS SKP,p.JP,p.JPH,p.NamaBadan,p.TIPE,p.Model,p.Merk,p.NoBPKB,p.Rangka,p.Mesin,
	p.ThnBuat,p.vwau,p.TglBayar,p.TglPenetapan,p.MasaAkhir,p.vwplat,p.OBN,@jth AS
JTAHU,@nmth AS NMTAHU,@npth AS NPTAHU,@pth AS PTAHU,@jbn AS JBEND,@nmbn AS NMBEND,
	@npbn AS NPBEND,@pbn AS PBEND,@ttd AS TTD INTO #end FROM #pkb p LEFT JOIN
	#bbn b ON p.SKP = b.SKP AND p.Notice = b.Notice if @ops <> 'S' begin
DELETE FROM #end WHERE INI + DENDA + BBN + BBNDENDA = 0 end SELECT * FROM #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#npk')DROP TABLE #npk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nbb')DROP TABLE #nbb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end')DROP TABLE #end
commit tran;

CREATE PROCEDURE [dbo].[SP_HIST_SETOR]
(@noskp varchar(20),@usr varchar(20)) AS begin tran
INSERT INTO HistSetoranHist (NoKohir,NoUrut,SubKohir,TglBayar,JmlBayar,JmlBayarDenda,Transaksi,
	NoSSPD,SSRDUPT,NamaPenyetor,STS,STSDenda,Keterangan,BendaharaID,UserUpd,DateUpd,HistID,
UserUpdHist,DateUpdHist) SELECT *,'dtb',@usr,getdate() FROM SetoranHist WHERE SubKohir=@noskp
UPDATE NomorKohir SET KohirKet='',ValidJR=null WHERE KohirID=@noskp UPDATE PenetapanByOmzet
SET IsPaid='N',JmlBayar=null,JmlKurangBayar=null,TglBayar=null,UserUpd=@usr,DateUpd=getdate()
	WHERE KohirID=@noskp DELETE FROM SetoranHist WHERE SubKohir=@noskp commit tran;

CREATE PROCEDURE [dbo].[SP_HIST_SETOR_EDT]
(@id varchar(8),@usr varchar(20),@ntpd varchar(50),@nopol varchar(30),@tgl datetime,
@setor varchar(256),@baru varchar(20),@lama varchar(20),@all char(1),@pg varchar(1),
@hist char(1)) AS begin tran IF @all = 'Y' BEGIN
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#etb') DROP TABLE #etb
CREATE TABLE #etb (KohirID varchar(8)) if @pg <> 'Y' begin
INSERT INTO #etb (KohirID) SELECT DISTINCT SubKohir FROM SetoranHist WHERE (right(Keterangan,8)='00000000'
	or Keterangan=@lama) AND TglBayar = @tgl AND SubKohir IN (select distinct k.KohirID from NomorKohir k
	left join vw_penetapanomzet v on k.KohirID = v.KohirID where ObyekBadanNo=@nopol) end else begin
INSERT INTO #etb (KohirID) SELECT DISTINCT SubKohir FROM SetoranHist WHERE (right(Keterangan,8)='00000000'
	or Keterangan=@lama) AND TglBayar = @tgl AND SubKohir IN (select distinct k.KohirID from NomorKohir k
	left join vw_penetapanomzet v on k.KohirID = v.KohirID where ObyekBadanNo=@nopol AND NTPD=@ntpd) end
if @hist = 'Y' begin
	INSERT INTO HistSetoranHist (NoKohir,NoUrut,SubKohir,TglBayar,JmlBayar,JmlBayarDenda,Transaksi,
		NoSSPD,SSRDUPT,NamaPenyetor,STS,STSDenda,Keterangan,BendaharaID,UserUpd,DateUpd,HistID,
		UserUpdHist,DateUpdHist) SELECT *,'etb',@usr,getdate() FROM SetoranHist WHERE SubKohir
		IN (select KohirID from #etb) end
UPDATE SetoranHist SET NamaPenyetor=@setor,Keterangan=@baru,UserUpd=@usr,
	DateUpd=getdate() WHERE SubKohir IN (select KohirID from #etb)
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#etb') DROP TABLE #etb
END ELSE BEGIN if @hist = 'Y' begin
INSERT INTO HistSetoranHist(NoKohir,NoUrut,SubKohir,TglBayar,JmlBayar,JmlBayarDenda,Transaksi,
	NoSSPD,SSRDUPT,NamaPenyetor,STS,STSDenda,Keterangan,BendaharaID,UserUpd,DateUpd,HistID,
UserUpdHist,DateUpdHist) SELECT *,'etb',@usr,getdate() FROM SetoranHist WHERE SubKohir=@id end
UPDATE SetoranHist SET NamaPenyetor=@setor,Keterangan=@baru,UserUpd=@usr,DateUpd=getdate()
	WHERE SubKohir=@id END commit tran;

CREATE PROCEDURE [dbo].[SP_HIST_SKPJR]
(@kohir varchar(8),@user varchar(20),@denda dec(18,2),@tglkb datetime)
AS begin tran DECLARE @cek int SET @cek = isnull((select HistoryID from
	HistPenetapanByOmzet where HistID = '001' and NoKohir = @kohir),0)
if @cek = 0 begin INSERT INTO HistPenetapanByOmzet (NoKohir,KohirID,ObyekBadanID,
	TglPenetapan,TglJatuhTempo,MasaAwal,MasaAkhir,UrutTgl,JmlOmzetAwal,TarifPajak,
	Denda,Kenaikan,IsPaid,TglBayar,JmlBayar,TglKurangBayar,JmlKurangBayar,
	JmlPeringatan,FlowID,[Status],UserUpd,DateUpd,OpsID,OpsProv,OpsKota,
	DendaOpsProv,DendaOpsKota,HistID,UserUpdHist,DateUpdHist)
SELECT NoKohir,KohirID,ObyekBadanID,TglPenetapan,TglJatuhTempo,MasaAwal,MasaAkhir,
	UrutTgl,JmlOmzetAwal,TarifPajak,Denda=@denda,Kenaikan,IsPaid,TglBayar,JmlBayar,
	TglKurangBayar=@tglkb,JmlKurangBayar = (case when @tglkb is null then null else
	TarifPajak + @denda + isnull(Kenaikan,0)-isnull(JmlBayar,0) end),JmlPeringatan,
	FlowID,[Status],UserUpd,DateUpd,OpsID,OpsProv,OpsKota,DendaOpsProv,DendaOpsKota,
	'001',@user,getdate() FROM PenetapanByOmzet WHERE NoKohir = @kohir end
commit tran;

CREATE PROCEDURE [dbo].[SP_HISTORY]
(@wpid int,@histid varchar(3),@user varchar(20)) AS begin tran
INSERT INTO MsHistory (WPID,ObyekBadanNo,NamaBadan,GrupUsahaID,KlasifikasiID,LokasiID,
	AlamatBadan,KotaBadan,KecamatanBadan,KelurahanBadan,RWBadan,RTBadan,NoTelpBadan,
	NoFaxBadan,NamaPemilik,NoKTP,Pekerjaan,AlamatPemilik,KotaPemilik,KecamatanPemilik,
	KelurahanPemilik,RWPemilik,RTPemilik,TglPendaftaran,TglPengesahan,KeteranganBlokir,
	TglPenghapusan,GroupBlokir,Insidentil,UserUpd,DateUpd,NopolEks,LastSKP,Jenis,
	MerkID,Tipe,ThnBuat,BBMID,Cylinder,Rangka,Mesin,NoBPKB,MilikID,GunaID,Ke,Warna,
	PlatID,NoSTNKB,DaftarSTNK,TglCetakSTNK,TglSTNK,SdSTNK,TglSKP,AwalSKP,AkhirSKP,
	HistID,UserUpdHist,DateUpdHist,TglMutasi,TglJualBeli,KodeLokasi,NomorDaftar,
	ModelID,NoSah1,TglSah1,NoSah2,TglSah2,NoSah3,TglSah3,NoSah4,TglSah4,LaporJual,
	NIKPemilik,NoTelpPemilik,Putih)
SELECT DISTINCT WPID,ObyekBadanNo,NamaBadan,GrupUsahaID,'',LokasiID,AlamatBadan,
	KotaBadan,KecamatanBadan,KelurahanBadan,RWBadan,RTBadan,NoTelpBadan,NoFaxBadan,
	NamaPemilik,NoKTP,Pekerjaan,AlamatPemilik,KotaPemilik,KecamatanPemilik,
KelurahanPemilik,RWPemilik,RTPemilik,TglPendaftaran,TglPengesahan,KeteranganBlokir,
	TglPenghapusan,GroupBlokir,Insidentil,UserUpd,DateUpd,NopolEks,LastSKP,Jenis,
	MerkID,Tipe,ThnBuat,BBMID,Cylinder,Rangka,Mesin,NoBPKB,MilikID,GunaID,Ke,Warna,
	PlatID,NoSTNKB,DaftarSTNK,TglCetakSTNK,TglSTNK,SdSTNK,TglSKP,AwalSKP,AkhirSKP,
	@histid,@user,getdate(),TglMutasi,TglJualBeli,KodeLokasi,NomorDaftar,ModelID,
	NoSah1,TglSah1,NoSah2,TglSah2,NoSah3,TglSah3,NoSah4,TglSah4,LaporJual,NIKPemilik,
	NoTelpPemilik,Putih FROM MsWPData WHERE WPID = @wpid commit tran;

CREATE PROCEDURE [dbo].[SP_HIT_APP]
(@wp int,@pPKB dec(18,2),@pBBN dec(18,2),@pSWD dec(18,2),@pSTNK dec(18,2),@pTNKB dec(18,2),
@dPKB dec(18,2),@dBBN dec(18,2),@dSWD dec(18,2),@dSTNK dec(18,2),@dTNKB dec(18,2),@badan1
varchar(50),@user varchar(20),@thn int,@t1 datetime,@t2 datetime) AS
SELECT DISTINCT WPID,BBM,JenisKendaraan,Merk,w.MerkID,t.NamaTarif,GunaID,Warna,PlatID,
	k.KendaraanID,Kendaraan,dbo.VNP(OBN) AS OBN,NamaBadan,w.Jenis,w.Tipe,Rangka,Mesin,
	w.ThnBuat,w.BBMID,IbuKotaKab,w.Cylinder,NoBPKB,MilikID,Ke,TglSTNK,SdSTNK,vw_al_usaha,
	dbo.VNP(NopolEks) AS NopolEks,isnull((select top 1 Nama from tblUser u left join
MsPegawai p on u.[UID] = p.[UID] where u.[UID] = @user),@user) AS UserID,(select FaxUPT
from MsUPT where UPTID = (select top 1 UPTID from MsPegawai where [UID]=@user)) AS FaxUPT
FROM ((((((((vw_obyekbadan w LEFT JOIN MsUPT u ON right(u.SS1,2)=left(w.KecamatanBadan,2)
	AND left(KodeUPT,4) = '1.20') LEFT JOIN MsKotaProp p ON right(p.KotaPropID,2) =
	left(w.KecamatanBadan,2)) LEFT JOIN MsMerk m ON w.MerkID = m.MerkID) LEFT JOIN
	MsBBM b ON w.BBMID = b.BBMID) LEFT JOIN MsJenisTarif j ON w.Jenis = j.Jenis)
	LEFT JOIN MsTarifKompleks t ON w.MerkID = t.MerkID AND w.Tipe = t.Tipe AND w.ThnBuat
	= t.ThnBuat AND j.JenisTarif = t.JenisTarif) LEFT JOIN MsJenisKendaraan k ON w.Jenis
	= k.Jenis) LEFT JOIN MsKendaraan e ON k.KendaraanID = e.KendaraanID) WHERE WPID = @wp;

CREATE PROCEDURE [dbo].[SP_HITGK]
(@awal datetime,@wp int) AS DECLARE @cp int
IF isnull((select top 1 PiutangID from MsPiutang where dateadd(year,-1,AkhirSKP)=@awal and WPID=@wp),0) = 0
BEGIN SET @cp = isnull((select top 1 PiutangID from MsPiutang where WPID = @wp and AkhirSKP = @awal),0)
if @cp > 0 begin INSERT INTO MsPiutang (WPID,Nopol,KecID,Jenis,AkhirSKP,Pokok) SELECT TOP 1 WPID,
	Nopol,KecID,Jenis,dateadd(year,1,@awal),Pokok FROM MsPiutang WHERE PiutangID = @cp end else
begin DECLARE @tip int,@ap varchar(11),@au varchar(11),@ab varchar(11),@p varchar(2),@ntp dec(18,2)
SELECT @tip = isnull((SELECT TOP 1 TarifID FROM ((MsWPData w LEFT JOIN MsJenisTarif j ON w.Jenis = j.Jenis)
	LEFT JOIN MsTarifKompleks t ON w.MerkID = t.MerkID AND w.Tipe = t.Tipe AND j.JenisTarif = t.JenisTarif
	AND w.ThnBuat = t.ThnBuat) WHERE WPID = @wp),0)
IF @tip > 0 BEGIN SELECT @p = PlatID FROM MsWPData WHERE WPID = @wp
	SELECT @ap = rekp_abpkb FROM vw_header SELECT @au = reku_abpkb FROM vw_header
	SELECT @ntp = isnull((SELECT TOP 1 NilaiTarif FROM ((MsWPData w LEFT JOIN MsJenisTarif j ON w.Jenis =
		j.Jenis) LEFT JOIN MsTarifKompleks t ON w.MerkID = t.MerkID AND w.Tipe = t.Tipe AND j.JenisTarif
		= t.JenisTarif AND w.ThnBuat = t.ThnBuat) WHERE WPID = @wp),0)
	SELECT @ab = (case when left(KodeRekening,11) in (@ap,@au) then 'Y' else '' end)
		FROM vw_obyekbadan WHERE left(KodeRekening,8) = '4.1.1.01' AND WPID = @wp
	if @p = 'K' begin SET @ntp = @ntp * isnull((select (case when @ab = '' then NumPKB else AbPKB end) *
	(case when isnull((select top 1 Umum from MsTarifKompleks t left join MsUmum u on t.UmumID = u.UmumID
		where TarifID = @tip),'UmOrg') = 'UmOrg' then UmOrg else UmBrg end) / 10000 from MsPlat where
		PlatID = 'K'),0) end else if @p = 'M' begin SET @ntp = @ntp / 100 end else if @p = 'H' begin
		SET @ntp = @ntp * (case when @ab = '' then 1.5 else 0.2 end) / 100 end
	if @ntp > 0 begin INSERT INTO MsPiutang (WPID,Nopol,KecID,Jenis,AkhirSKP,Pokok) SELECT WPID,ObyekBadanNo,
		KecamatanBadan,Jenis,dateadd(year,1,@awal),@ntp FROM MsWPData WHERE WPID = @wp end END end END;

CREATE PROCEDURE [dbo].[SP_HITSMS]
(@np varchar(30),@jns varchar(10)) AS begin transaction
DECLARE @tip int,@t1 datetime,@pk dec(18,2),@bn dec(18,2),@sw dec(18,2),@po dec(18,2),@dpk dec(18,2),
	@dbn dec(18,2),@dsw dec(18,2),@dpo dec(18,2) SET @pk=0 SET @bn=0 SET @sw=0 SET @po=0 SET @dpk=0
	SET @dbn=0 SET @dsw=0 SET @dpo=0
SET @np = replace((replace((replace((replace((replace((replace((replace((replace((replace((replace
	(@np,' ','')),'.','')),'-','')),'_','')),'=','')),'+','')),'/','')),'*','')),',','')),';','')
IF isnull((select WPID from MsWPData where ObyekBadanNo = @np),0) = 0 BEGIN
	SELECT '' AS nama,'' AS jml,'' AS pkb,'' AS swd,'' AS pol,'' AS masa,
		'' AS tipe,'' AS merk,'' AS bbn END ELSE BEGIN
	SET @tip = isnull((SELECT TOP 1 TarifID FROM ((MsWPData w LEFT JOIN MsJenisTarif j ON w.Jenis
		= j.Jenis) LEFT JOIN MsTarifKompleks t ON w.MerkID = t.MerkID AND w.Tipe = t.Tipe AND
		w.ThnBuat = t.ThnBuat AND j.JenisTarif = t.JenisTarif) WHERE ObyekBadanNo = @np),0)
	if @tip = 0 begin
		SELECT left(replace((replace((ltrim(rtrim(upper(NamaBadan)))),'  ',' ')),'  ',' '),20)
			AS nama,'' AS jml,'' AS pkb,'' AS swd,'' AS pol,'' AS masa,'' AS tipe,'' AS merk,
			'' AS bbn FROM MsWPData WHERE ObyekBadanNo = @np end else begin
		IF isnull((select top 1 v.WPID from vw_penetapanomzet v left join NomorKohir n
			on v.KohirID = n.KohirID where OBN = @np and (IsPaid = 'N' or (IsPaid = 'Y'
			and isnull(NTPD,'') = '' and v.KohirID in (select SubKohir from SetoranHist
			where right(Keterangan,8) = '00000000')))),0) > 0 BEGIN
		IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t') DROP TABLE #t
		SELECT left(replace((replace((ltrim(rtrim(upper(NamaBadan)))),'  ',' ')),'  ',' '),20)
			AS nama,sum(Pajak+JDenda+JKenaikan) AS Rp,KodeRekening AS Rek,v.MasaAwal,
			v.MasaAkhir INTO #t FROM vw_penetapanomzet v left join NomorKohir n
			on v.KohirID = n.KohirID where OBN = @np and (IsPaid = 'N' or (IsPaid = 'Y'
			and isnull(NTPD,'') = '' and v.KohirID in (select SubKohir from SetoranHist
			where right(Keterangan,8) = '00000000'))) GROUP BY Jenis,KodeRekening,
			v.MasaAwal,v.MasaAkhir,NamaBadan
		SELECT DISTINCT nama,'JML : ' + dbo.DSM((select isnull(sum(Rp),0) from #t)) AS jml,
			'PKB : ' + dbo.DSM((select isnull(sum(Rp),0) from #t where Rek like '4.1.1.01%'))
			AS pkb,'SWDK : ' + dbo.DSM((select isnull(sum(Rp),0) from #t where Rek like
			'4.9.9.02.01%')) AS swd,'PNBP : ' + dbo.DSM((select isnull(sum(Rp),0) from #t where
			Rek like '4.9.9.01.01%')) AS pol,isnull(dbo.TGL((select min(MasaAwal) from #t),'0')
			+ ' - ' + dbo.TGL((select max(MasaAkhir) from #t),'0'),'-') AS masa,
		(SELECT isnull((select top 1 left(convert(varchar,upper(t.NamaTarif)),15) from ((MsWPData w
			left join MsJenisTarif j on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID
			= t.MerkID and w.ThnBuat = t.ThnBuat and w.Tipe = t.Tipe and j.JenisTarif = t.JenisTarif)
			where w.WPID = o.WPID),'-') FROM vw_obyekbadan o WHERE OBN = @np AND KodeRekening LIKE
			'4.1.1.01%') AS tipe,
		(SELECT isnull((select top 1 left(upper(Merk),15) from MsMerk m where m.MerkID = o.MerkID),
			'-') FROM vw_obyekbadan o WHERE KodeRekening LIKE '4.1.1.01%' AND OBN = @np) AS merk,
			'BBN : ' + isnull(dbo.DSM((select sum(Rp) from #t where Rek like '4.1.1.03%')),'0')
			AS bbn FROM #t
		IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t') DROP TABLE #t END
		ELSE BEGIN SELECT @t1 = AwalSKP FROM MsWPData WHERE ObyekBadanNo = @np
			if @t1 is null begin SET @t1 = convert(date,getdate()) end
			else begin SET @t1 = dateadd(year,1,@t1) end
IF (@t1 > dateadd(month,2,getdate()) and datepart(year,@t1) = datepart(year,
	getdate())) OR datepart(year,@t1) > datepart(year,getdate()) BEGIN
	SELECT left(replace((replace((ltrim(rtrim(upper(NamaBadan)))),'  ',' ')),
		'  ',' '),20) AS nama,'' AS jml,'' AS pkb,'' AS swd,'' AS pol,(case when
		(@t1 > dateadd(month,2,getdate()) and datepart(year,@t1) = datepart(year,
		getdate())) OR datepart(year,@t1) > datepart(year,getdate()) then
		isnull(dbo.TGL(@t1,'0') + ' - ' + dbo.TGL(dateadd(year,1,@t1),'0'),'-') else
		isnull(dbo.TGL(dateadd(year,-1,@t1),'0') + ' - ' + dbo.TGL(@t1,'0'),'-') end)
		AS masa,'' AS tipe,'' AS merk,'' AS bbn FROM vw_obyekbadan o WHERE OBN = @np
		AND KodeRekening LIKE '4.1.1.01%' END ELSE BEGIN
	DECLARE @ap varchar(11),@au varchar(11),@p varchar(2),@um varchar(2),@ab varchar(11),@t datetime,
		@t2 datetime,@tcek datetime,@jta dec(18,2),@bln dec(18,2) SET @t = convert(date,getdate())
	if @t1 < @t begin SET @t2=dateadd(year,1,@t1) end if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end
	if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end
	if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end
	if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end
	if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end
	SELECT @p = PlatID,@um = isnull(GunaID,'02') FROM MsWPData WHERE ObyekBadanNo=@np
	SELECT @ap = rekp_abpkb FROM vw_header SELECT @au = reku_abpkb FROM vw_header
--------------------------------------------------------------Pokok PKB
	SELECT @pk = isnull((select top 1 NilaiTarif from ((MsWPData w left join MsJenisTarif j on
		w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.Tipe = t.Tipe
		and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif) where ObyekBadanNo = @np),0)
	SELECT @ab = (case when left(KodeRekening,11) in (@ap,@au) then 'Y' else '' end)
		FROM vw_obyekbadan WHERE KodeRekening LIKE '4.1.1.01%' AND OBN = @np
	if @p = 'K' begin SET @pk = @pk * isnull((select (case when @ab='' then NumPKB else AbPKB
		end) * (case when @um <> '01' then 100 else (case when isnull((select top 1 Umum from
		MsTarifKompleks t left join MsUmum u on t.UmumID = u.UmumID where TarifID=@tip),'UmOrg')
		= 'UmOrg' then UmOrg else UmBrg end) end) / 10000 from MsPlat where PlatID='K'),0) end
	else if @p = 'M' begin SET @pk = @pk / 100 end else begin SET @pk = @pk * (case when @ab=''
		then 1.5 else 0.2 end) / 100 end SET @pk = @pk * isnull(datediff(year,@t1,@t2),1)
--------------------------------------------------------------Pokok BBN
IF @jns = 'BBN' BEGIN
	SELECT @bn = isnull((select top 1 NilaiJual/100 from ((MsWPData w left join MsJenisTarif j on
		w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.Tipe = t.Tipe
		and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif) where ObyekBadanNo = @np),0)
	if @p = 'K' begin SET @bn = @bn * isnull((select (case when @ab='' then NumBBN2 else AbBBN2
		end) * (case when @um <> '01' then 100 else (case when isnull((select top 1 Umum from
		MsTarifKompleks t left join MsUmum u on t.UmumID = u.UmumID where TarifID=@tip),'UmOrg')
		= 'UmOrg' then UmOrg else UmBrg end) end) / 100 from MsPlat where PlatID='K'),0) end
	else begin SET @bn = @bn * (case when @ab='' then 1 else 0.075 end) end END
--------------------------------------------------------------Pokok SWDKLLJ
	SET @sw = isnull((select top 1 t.NilaiTarif from MsTarifKompleks t left join MsJenisTarif j
		on t.JenisTarif = j.JenisTarif where t.NamaTarif = '12 Bulan' and j.NamaTarif in (select
		top 1 NamaJenisPendapatan from vw_obyekbadan where KodeRekening like '4.9.9.02.01%' and
		OBN = @np)),0) * isnull(datediff(year,@t1,@t2),1)
	SET @po = isnull((select NilaiTarif from MsTarifKompleks where TarifID in (case when
		(select top 1 RodaKend from vw_obyekbadan where KodeRekening like '4.1.1.01%' and
			OBN = @np) = 2 then 18633 else 18632 end)),0)
SET @jta = datediff(day,@t1,getdate()) SET @bln = datediff(month,@t1,@t2)
IF @jta > 0 BEGIN declare @dtJR datetime,@tglJR datetime,@decJR dec(18,2),
	@decDJR dec(18,2),@icek int,@iplus int,@tlast datetime
--------------------------------------------------------------Denda SWDKLLJ
	IF @bln <= 12 BEGIN SET @dsw = (@sw / (@bln/12)) - 3000
		if @jta <= 90 begin SET @dsw = @dsw * 25/100 end else
		if @jta <= 180 begin SET @dsw = @dsw * 50/100 end else
		if @jta <= 270 begin SET @dsw = @dsw * 75/100 end
		if @dsw > 100000 begin SET @dsw = 100000 end END ELSE BEGIN
		SET @dtJR = @t1 SET @tglJR = @t1 SET @decJR = 0 SET @decDJR = 0
	while @dtJR < @t2 begin IF @tglJR < getdate() BEGIN SET @tglJR = @tglJR
		SET @decJR = datediff(day,@tglJR,getdate()) SET @dsw = (@sw/(@bln/12)) - 3000
		if @decJR <= 90 begin SET @dsw = @dsw * 25/100 end else
		if @decJR <= 180 begin SET @dsw = @dsw * 50/100 end else
		if @decJR <= 270 begin SET @dsw = @dsw * 75/100 end
		if @dsw > 100000 begin SET @dsw = 100000 end
		SET @decDJR = @decDJR + @dsw END SET @dtJR = dateadd(year,1,@dtJR)
		SET @tglJR = dateadd(year,1,@tglJR) end SET @dsw = @decDJR END
--------------------------------------------------------------Denda Lainnya
	if @jta <= 30 begin SET @jta = 1 end else begin
		SET @jta = datediff(month,@t1,getdate()) if @jta > 12 begin SET @jta = 12 end end
	SET @dpo = @po * 2/100 * @jta SET @dpk = @pk * 2/100 SET @dbn = @bn * 2/100
	IF @bln <= 12 BEGIN SET @dpk = @dpk * @jta SET @dbn = @dbn * @jta END
	ELSE BEGIN SET @dbn = @dbn * 12 SET @dpk = @dpk / (@bln/12)
		SET @tcek = dateadd(year,1,@t1) SET @icek = 1 SET @iplus = 0
		while @tcek < getdate() begin SET @tcek = dateadd(year,1,@tcek) SET @icek = @icek+1 end
		if @tcek > getdate() begin SET @icek = @icek - 1 SET @tlast = dateadd(year,@icek,@t1)
			SET @iplus = datediff(day,@tlast,getdate())
			if @iplus > 31 begin SET @iplus = datediff(month,@tlast,getdate()) end else begin
			SET @iplus = 1 end SET @dpk = (@dpk * @icek * 12) + (@dpk * @iplus) end END END
--------------------------------------------------------------Pokok/Denda PNBP-BBN
if @jns = 'BBN' begin SET @dpo = 0 SET @po =
	isnull((select NilaiTarif from MsTarifKompleks where TarifID in (case when (select top 1
		RodaKend from vw_obyekbadan where KodeRekening like '4.1.1.01%' and OBN = @np) = 2
		then 18634 else 18635 end)),0) +
	isnull((select NilaiTarif from MsTarifKompleks where TarifID in (case when (select top 1
		RodaKend from vw_obyekbadan where KodeRekening like '4.1.1.01%' and OBN = @np) = 2
		then 18630 else 18631 end)),0) end
--------------------------------------------------------------View Data
SELECT left(replace((replace((ltrim(rtrim(upper(NamaBadan)))),'  ',' ')),'  ',' '),20) AS nama,
	'JML : ' + dbo.DSM(@pk+@bn+@sw+@po + @dpk+@dbn+@dsw+@dpo) AS jml,'PKB : ' + dbo.DSM(@pk+@dpk)
	AS pkb,'SWDK : ' + dbo.DSM(@sw+@dsw) AS swd,'PNBP : ' + dbo.DSM(@po+@dpo) AS pol,
	isnull(dbo.TGL(@t1,'0') + ' - ' + dbo.TGL(isnull(@t2,dateadd(year,1,@t1)),'0'),'-') AS masa,
isnull((select top 1 left(convert(varchar,upper(t.NamaTarif)),15) from ((MsWPData w left join
	MsJenisTarif j on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and
	w.ThnBuat = t.ThnBuat and w.Tipe = t.Tipe and j.JenisTarif = t.JenisTarif) where w.WPID =
	o.WPID),'-') AS tipe,isnull((select top 1 left(upper(Merk),15) from MsMerk m where m.MerkID
	= o.MerkID),'-') AS merk,'BBN : ' + dbo.DSM(@bn+@dbn) AS bbn FROM vw_obyekbadan o
	WHERE KodeRekening LIKE '4.1.1.01%' AND OBN = @np END END end END commit transaction;

CREATE PROCEDURE [dbo].[SP_HITUNG]
(@wp int,@pPKB dec(18,2),@pBBN dec(18,2),@pSWD dec(18,2),@pSTNK dec(18,2),@pTNKB dec(18,2),
@dPKB dec(18,2),@dBBN dec(18,2),@dSWD dec(18,2),@dSTNK dec(18,2),@dTNKB dec(18,2),@badan1
varchar(50),@user varchar(20),@thn int,@t1 datetime,@t2 datetime) AS begin tran
SELECT DISTINCT WPID,BBM,JenisKendaraan,Merk,w.MerkID,t.NamaTarif,GunaID,Warna,PlatID,
	k.KendaraanID,Kendaraan,dbo.VNP(OBN) AS OBN,NamaBadan,w.Jenis,w.Tipe,Rangka,Mesin,
	w.ThnBuat,w.BBMID,IbuKotaKab,w.Cylinder,NoBPKB,MilikID,Ke,TglSTNK,SdSTNK,vw_al_usaha,
dbo.VNP(NopolEks) AS NopolEks,(select top 1 (select top 1 replace(Kota,'Kabupaten ','')
	from ((vw_bend bd left join MsUPT up on bd.UPTID = up.UPTID) left join MsKotaProp kp
	on up.SS1 = kp.KotaPropID) where bd.BendaharaID = sh.BendaharaID) from NomorKohir nk
left join SetoranHist sh on nk.KohirID = sh.SubKohir where nk.KohirKet = @badan1) AS UPT
FROM ((((((((vw_obyekbadan w LEFT JOIN MsUPT u ON right(u.SS1,2)=left(w.KecamatanBadan,2)
	AND left(KodeUPT,4) = '1.20') LEFT JOIN MsKotaProp p ON right(p.KotaPropID,2) =
	left(w.KecamatanBadan,2)) LEFT JOIN MsMerk m ON w.MerkID = m.MerkID) LEFT JOIN
	MsBBM b ON w.BBMID = b.BBMID) LEFT JOIN MsJenisTarif j ON w.Jenis = j.Jenis) LEFT JOIN
	MsTarifKompleks t ON w.MerkID = t.MerkID AND w.Tipe = t.Tipe AND w.ThnBuat = t.ThnBuat
	AND j.JenisTarif = t.JenisTarif) LEFT JOIN MsJenisKendaraan k ON w.Jenis = k.Jenis)
	LEFT JOIN MsKendaraan e ON k.KendaraanID = e.KendaraanID) WHERE WPID = @wp commit tran;

CREATE PROCEDURE [dbo].[SP_INFOBILL]
(@np varchar(10)) AS begin tran
DECLARE @tip int,@t1 datetime,@pk dec(18,2),@bn dec(18,2),@sw dec(18,2),@pjg dec(18,2),@sah dec(18,2),
@tnkb dec(18,2),@dpk dec(18,2),@dbn dec(18,2),@dsw dec(18,2),@dpo dec(18,2) SELECT @pk=0,@bn=0,@sw=0,
@dpk=0,@dbn=0,@dsw=0,@dpo=0,@pjg=0,@sah=0,@tnkb=0
SET @np = replace((replace((replace((replace((replace((replace((replace((replace((replace((replace
	(@np,' ','')),'.','')),'-','')),'_','')),'=','')),'+','')),'/','')),'*','')),',','')),';','')
IF isnull((select WPID from MsWPData where ObyekBadanNo = @np),0) = 0 BEGIN
	SELECT 'NOPOL TIDAK TERDAFTAR'AS STAT,'0'AS NOPOL,'0'AS MODEL,'0'AS MERK,'0'AS TIPE,'0'AS TAHUN,
		'0'AS PKB,'0'AS PKBDENDA,'0'AS SWDK,'0'AS SWDKDENDA,'0'AS SAHSTNK,'0'AS RODA END ELSE BEGIN
	SET @tip = isnull((SELECT TOP 1 TarifID FROM ((MsWPData w LEFT JOIN MsJenisTarif j ON w.Jenis =
		j.Jenis) LEFT JOIN MsTarifKompleks t ON w.MerkID = t.MerkID AND w.Tipe = t.Tipe AND w.ThnBuat
		= t.ThnBuat AND j.JenisTarif = t.JenisTarif) WHERE ObyekBadanNo = @np),0) if @tip = 0 begin
	SELECT 'DATA KENDARAAN INVALID'AS STAT,@np AS NOPOL,'0' AS MODEL,'0' AS MERK,'0' AS TIPE,'0'AS TAHUN,
		'0'AS PKB,'0'AS PKBDENDA,'0'AS SWDK,'0'AS SWDKDENDA,'0'AS SAHSTNK,'0'AS RODA end else begin
	IF isnull((select top 1 v.WPID from vw_penetapanomzet v left join NomorKohir n on v.KohirID =
		n.KohirID where OBN=@np and (IsPaid='N' or (IsPaid='Y' and isnull(NTPD,'')='' and v.KohirID
		in (select SubKohir from SetoranHist where right(Keterangan,8)='00000000')))),0) > 0 BEGIN
		IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t') DROP TABLE #t
		SELECT upper(NamaBadan) AS nama,sum(Pajak + JKenaikan) AS Pajak,sum(JDenda) AS Denda,KodeRekening
			AS Rek,FlowID,(select top 1 d.TarifPajak from PendataanByOmzetDtl d where d.NoKohir = v.NoKohir)
			AS Pol INTO #t FROM vw_penetapanomzet v left join NomorKohir n on v.KohirID = n.KohirID where
			OBN = @np and (IsPaid = 'N' or (IsPaid = 'Y' and isnull(NTPD,'') = '' and v.KohirID in (select
			SubKohir from SetoranHist where right(Keterangan,8)='00000000'))) GROUP BY Jenis,KodeRekening,
			NamaBadan,FlowID,v.NoKohir
		SELECT DISTINCT 'TAGIHAN EKSISTING' AS STAT,@np AS NOPOL,
			isnull((SELECT TOP 1 upper(JenisKendaraan) FROM MsWPData a LEFT JOIN MsJenisKendaraan
				b ON a.Jenis = b.Jenis WHERE ObyekBadanNo = @np),'0') AS MODEL,
			isnull((SELECT TOP 1 upper(Merk) FROM MsWPData a LEFT JOIN MsMerk b
				ON a.MerkID = b.MerkID WHERE ObyekBadanNo = @np),'0') AS MERK,
			isnull((SELECT (select top 1 upper(t.NamaTarif) from ((MsWPData w left join MsJenisTarif j
				on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.ThnBuat
				= t.ThnBuat and w.Tipe = t.Tipe and j.JenisTarif = t.JenisTarif) where w.WPID = o.WPID)
				FROM vw_obyekbadan o WHERE OBN = @np AND KodeRekening LIKE '4.1.1.01%'),'0') AS TIPE,
			(SELECT top 1 convert(varchar,(isnull(ThnBuat,0))) FROM MsWPData WHERE ObyekBadanNo = @np)
				AS TAHUN,dbo.DSM((select isnull(sum(Pajak),0) from #t where Rek like '4.1.1.01%')) AS PKB,
				dbo.DSM((select isnull(sum(Denda),0) from #t where Rek like '4.1.1.01%')) AS PKBDENDA,
				dbo.DSM((select isnull(sum(Pajak),0) from #t where Rek like '4.9.9.02.01%')) AS SWDK,
				dbo.DSM((select isnull(sum(Denda),0) from #t where Rek like '4.9.9.02.01%')) AS SWDKDENDA,
				'0' AS SAHSTNK,(SELECT top 1 convert(varchar,(isnull(RodaKend,0))) FROM vw_obyekbadan
				WHERE OBN = @np AND KodeRekening LIKE '4.1.1.01%') AS RODA FROM #t x
		IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t') DROP TABLE #t END
	ELSE BEGIN DECLARE @ap varchar(11),@au varchar(11),@p varchar(2),@um varchar(2),@t datetime,
		@t2 datetime,@tcek datetime,@jta dec(18,2),@bln dec(18,2) SET @t = convert(date,getdate())
		if @t1 < @t begin SET @t2=dateadd(year,1,@t1)end if @t2 < @t begin SET @t2=dateadd(year,1,@t2)end
		if @t2 < @t begin SET @t2=dateadd(year,1,@t2)end if @t2 < @t begin SET @t2=dateadd(year,1,@t2)end
		if @t2 < @t begin SET @t2=dateadd(year,1,@t2)end if @t2 < @t begin SET @t2=dateadd(year,1,@t2)end
		if @t2 < @t begin SET @t2=dateadd(year,1,@t2)end if @t2 < @t begin SET @t2=dateadd(year,1,@t2)end
		if @t2 < @t begin SET @t2=dateadd(year,1,@t2)end if @t2 < @t begin SET @t2=dateadd(year,1,@t2)end
		SELECT @p = PlatID,@um = isnull(GunaID,'02') FROM MsWPData WHERE ObyekBadanNo=@np
		SELECT @ap = rekp_abpkb FROM vw_header SELECT @au = reku_abpkb FROM vw_header
----Pokok PKB
	SELECT @pk = isnull((select top 1 NilaiTarif from ((MsWPData w left join MsJenisTarif j on
		w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.Tipe = t.Tipe
		and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif) where ObyekBadanNo = @np),0)
	if @p = 'K' begin SET @pk = @pk * isnull((select NumPKB * (case when @um <> '01' then 100 else
		(case when isnull((select top 1 Umum from MsTarifKompleks t left join MsUmum u on t.UmumID
		= u.UmumID where TarifID=@tip),'UmOrg') = 'UmOrg' then UmOrg else UmBrg end) end) / 10000
		from MsPlat where PlatID='K'),0) end else begin SELECT @pk = @pk * NumPKB / 100 from MsPlat
		where PlatID = @p end SET @pk = @pk * isnull(datediff(year,@t1,@t2),1)
	SET @sw = isnull((select top 1 t.NilaiTarif from MsTarifKompleks t left join MsJenisTarif j
		on t.JenisTarif = j.JenisTarif where t.NamaTarif = '12 Bulan' and j.NamaTarif in (select
		top 1 NamaJenisPendapatan from vw_obyekbadan where KodeRekening like '4.9.9.02.01%' and
		OBN = @np)),0) * isnull(datediff(year,@t1,@t2),1)
	SET @jta = datediff(day,@t1,getdate()) SET @bln = datediff(month,@t1,@t2)
	IF @jta > 0 BEGIN declare @dtJR datetime,@tglJR datetime,@decJR dec(18,2),
		@decDJR dec(18,2),@icek int,@iplus int,@tlast datetime
----Denda SWDKLLJ
	IF @bln <= 12 BEGIN SET @dsw = (@sw / (@bln/12)) - 3000
		if @jta <= 90 begin SET @dsw = @dsw * 25/100 end else
		if @jta <= 180 begin SET @dsw = @dsw * 50/100 end else
		if @jta <= 270 begin SET @dsw = @dsw * 75/100 end
		if @dsw > 100000 begin SET @dsw = 100000 end END ELSE BEGIN
		SET @dtJR = @t1 SET @tglJR = @t1 SET @decJR = 0 SET @decDJR = 0
	while @dtJR < @t2 begin IF @tglJR < getdate() BEGIN SET @tglJR = @tglJR
		SET @decJR = datediff(day,@tglJR,getdate()) SET @dsw = (@sw/(@bln/12)) - 3000
		if @decJR <= 90 begin SET @dsw = @dsw * 25/100 end else
		if @decJR <= 180 begin SET @dsw = @dsw * 50/100 end else
		if @decJR <= 270 begin SET @dsw = @dsw * 75/100 end
		if @dsw > 100000 begin SET @dsw = 100000 end
		SET @decDJR = @decDJR + @dsw END SET @dtJR = dateadd(year,1,@dtJR)
		SET @tglJR = dateadd(year,1,@tglJR) end SET @dsw = @decDJR END
----Denda Lainnya
	if @jta <= 30 begin SET @jta = 1 end else begin SET @jta = datediff(month,@t1,getdate())
	if @jta > 12 begin SET @jta = 12 end end SET @dpo = 0 SET @dpk = @pk * 2/100 SET @dbn = @bn * 2/100
	IF @bln <= 12 BEGIN SET @dpk = @dpk * @jta SET @dbn = @dbn * @jta END
	ELSE BEGIN SET @dbn = @dbn * 12 SET @dpk = @dpk / (@bln/12)
		SET @tcek = dateadd(year,1,@t1) SET @icek = 1 SET @iplus = 0
		while @tcek < getdate() begin SET @tcek = dateadd(year,1,@tcek) SET @icek = @icek+1 end
		if @tcek > getdate() begin SET @icek = @icek - 1 SET @tlast = dateadd(year,@icek,@t1)
			SET @iplus = datediff(day,@tlast,getdate())
			if @iplus > 31 begin SET @iplus = datediff(month,@tlast,getdate()) end else begin
			SET @iplus = 1 end SET @dpk = (@dpk * @icek * 12) + (@dpk * @iplus) end END END
	SELECT 'TAGIHAN BERIKUTNYA' AS STAT,ObyekBadanNo AS NOPOL,
		isnull((select top 1 upper(JenisKendaraan) from MsJenisKendaraan m where m.Jenis = o.Jenis),'-')
		AS MODEL,isnull((select top 1 upper(Merk) from MsMerk m where m.MerkID = o.MerkID),'-') AS MERK,
		isnull((select top 1 upper(t.NamaTarif) from ((MsWPData w left join MsJenisTarif j on w.Jenis
			= j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.ThnBuat = t.ThnBuat
			and w.Tipe = t.Tipe and j.JenisTarif = t.JenisTarif) where w.WPID = o.WPID),'-') AS TIPE,
		convert(varchar,(isnull(ThnBuat,0))) AS TAHUN,dbo.DSM(@pk) AS PKB,dbo.DSM(@dpk) AS PKBDENDA,
		dbo.DSM(@sw) AS SWDK,dbo.DSM(@dsw) AS SWDKDENDA,'0' AS SAHSTNK,convert(varchar,(isnull(RodaKend,
		0))) AS RODA FROM vw_obyekbadan o WHERE KodeRekening LIKE '4.1.1.01%' AND OBN = @np END end END
commit tran;

CREATE PROCEDURE [dbo].[SP_INFOPAJAK]
(@np varchar(30)) AS begin tran
IF isnull((SELECT TOP 1 ObyekBadanID FROM vw_obyekbadan o WHERE left(KodeRekening,8)
	= (select rekpkb from vw_header) AND ObyekBadanNo = @np AND Insidentil = 'N' AND
	ltrim(rtrim(Tipe)) <> '' AND ltrim(rtrim(Jenis)) <> '' AND ltrim(rtrim(MerkID)) <> ''),0)
	= 0 BEGIN SELECT '0','Data kendaraan tidak ditemukan',null,null,null,null,null,null,null,
	null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,null,
	null,null,null,null,null,null,null END ELSE BEGIN
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nt') DROP TABLE #nt
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ip') DROP TABLE #ip
	CREATE TABLE #nt (ST varchar(30),NP varchar(30),MD varchar(30),MR varchar(30),
	TP varchar(100),TH varchar(4),PKB varchar(30),PKBD varchar(30),SW varchar(30),
	SWD varchar(30),SAH varchar(30),RODA varchar(1)) INSERT INTO #nt exec SP_INFOBILL @np
CREATE TABLE #ip ([Status] char(1),NIK varchar(100),Nama varchar(500),Alamat varchar(500),
KabKota varchar(50),NoHp varchar(100),KodeWilayah varchar(5),Angka varchar(5),Seri varchar(5),
	NoRangka varchar(100),NoMesin varchar(100),Tahun char(4),CC varchar(10),Merk varchar(100),
	[Type] varchar(100),Model varchar(100),Jenis varchar(2),Roda varchar(2),BBM varchar(2),
	WarnaKB varchar(50),TNKB varchar(2),NoBPKB varchar(50),STNK char(10),PKBLAMA char(10),
PKBBARU char(10),MILIKKE varchar(2),PokokPKB int,DendaPKB int,PokokSWDKLLJ int,DendaSWDKLLJ
	int,PNBPPENGESAHAN int,TglJam varchar(20)) INSERT INTO #ip
SELECT '1' AS [Status],NoKTP AS NIK,NamaBadan AS Nama,vw_al_usaha AS Alamat,KecamatanBadan
	AS KabKota,NoTelpBadan + ' ' + NoFaxBadan AS NoHp,dbo.VNPART(@np,1) AS KodeWilayah,
dbo.VNPART(@np,2) AS Angka,dbo.VNPART(@np,3) AS Seri,Rangka AS NoRangka,Mesin AS NoMesin,
	convert(varchar,ThnBuat) AS Tahun,convert(varchar,Cylinder) AS CC,(select top 1 Merk
	from MsMerk m where m.MerkID = v.MerkID) AS Merk,isnull((select top 1 NamaTarif from
MsTarifKompleks w where w.MerkID = v.MerkID and w.Tipe = v.Tipe and w.ThnBuat = v.ThnBuat
	and w.JenisTarif = dbo.REP(v.Jenis)),'') AS [Type],isnull((select JenisKendaraan
	from MsJenisKendaraan j where j.Jenis = v.Jenis),'') AS Model,isnull((select SNID
	from MsModel m left join MsRanmor r on m.RanmorID = r.RanmorID where m.ModelID =
	v.ModelID),'') AS Jenis,convert(varchar,RodaKend) AS Roda,right(BBMID,1) AS BBM,
Warna AS WarnaKB,(select SNID from MsPlat p where p.PlatID = v.PlatID) AS TNKB,NoBPKB,
	dbo.TGL(SdSTNK,'8') AS STNK,dbo.TGL(isnull(AkhirSKP,getdate()),'8') AS PKBLAMA,
	dbo.TGL(dateadd(year,1,isnull(AkhirSKP,getdate())),'8') AS PKBBARU,Ke AS MILIKKE,
	(select convert(int,replace(PKB,'.','')) from #nt) AS PokokPKB,
	(select convert(int,replace(PKBD,'.',''))from #nt) AS DendaPKB,
	(select convert(int,replace(SW,'.',''))  from #nt) AS PokokSWDKLLJ,
	(select convert(int,replace(SWD,'.','')) from #nt) AS DendaSWDKLLJ,
	0 AS PNBPPENGESAHAN,dbo.TGL(getdate(),'8') + '00:00:00' AS TglJam
	FROM vw_obyekbadan v WHERE OBN = @np AND left(KodeRekening,8)
	= (select rekpkb from vw_header) SELECT * FROM #ip
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nt') DROP TABLE #nt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ip') DROP TABLE #ip
END commit tran;

CREATE PROCEDURE [dbo].[SP_INT_TBP]
(
@kdupt varchar(20),
@tgtbp1 varchar(10),
@tgtbp2 varchar(10) 
)
AS
DECLARE @t1 datetime,@t2 datetime,@upt varchar(20)
SET @t1 = convert(datetime,@tgtbp1)
SET @t2 = convert(datetime,@tgtbp2)
SET @upt = (case when @kdupt = '0' then '%' else @kdupt end)

DECLARE @DOKTTD varchar(20), @NIPTTD varchar(30), @NMTTD varchar(30), @JABTTD varchar(30)
SET @DOKTTD = 'tbp'
select top(1)NIPTTD,NMTTD,JABTTD INTO #PICTTD FROM INTEGRA49_MALUT.dbo.PICTTD WHERE DOKTTD=@DOKTTD
SET @NIPTTD = (SELECT NIPTTD FROM #PICTTD)
SET @NMTTD = (SELECT NMTTD FROM #PICTTD)
SET @JABTTD = (SELECT JABTTD FROM #PICTTD)

SELECT * FROM(
SELECT distinct datepart(year,sp.TglBayar) AS Tahun,
	right(Keterangan,8) AS No_Bukti,
	'2' AS Kd_Urusan,
	'20' AS Kd_Bidang,'14' AS Kd_Unit,'1' AS Kd_Sub,
	sp.TglBayar AS Tgl_Bukti, sp.STS AS NO_STS,    
	convert(VARCHAR(10),sp.TglBayar, 103) AS sTgl_Bukti, ---- 103: dd/MM/yyyy
	'' AS No_BKU, op.ObyekBadanNo as NOPOL,
	NamaBadan AS NAMA,op.vwau AS ALAMAT,'Penyetoran ' + replace(UPT,'UPTD ','') AS Uraian,
	isnull(@NMTTD, Nama) AS Nm_Penandatangan,
	isnull(@NIPTTD, NIP) AS Nip_Penandatangan,
	isnull(@JABTTD, Jabatan) AS Jbt_Penandatangan,
	/*sp.NoKohir + convert(varchar,NoUrut)*/ '' AS Cek FROM (((((SetoranHist sp
	LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir AND sp.SubKohir = op.KohirID)
	LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = op.KodeRekening)
	LEFT JOIN MsBendahara b ON sp.BendaharaID = b.BendaharaID)
	LEFT JOIN MsPegawai p ON b.PegawaiID = p.PegawaiID) 
	LEFT JOIN MsUPT u ON p.UPTID = u.UPTID)
	WHERE j.KodeRekening LIKE '4.1%' AND j.FlagBendaBerharga = 'S' AND KodeUPT LIKE @upt + '%'
	AND (sp.TglBayar between @t1 and @t2)
)A
ORDER BY Tgl_Bukti,No_Bukti;

CREATE PROCEDURE [dbo].[SP_INT_TBP_DET]
(
@kdupt varchar(20),
@tgtbp1 varchar(10),
@tgtbp2 varchar(10) 
)
AS

DECLARE @t1 datetime,@t2 datetime,@upt varchar(20)
SET @t1 = convert(datetime,@tgtbp1)
SET @t2 = convert(datetime,@tgtbp2)
SET @upt = (case when @kdupt = '0' then '%' else @kdupt end)	

SELECT * FROM(
SELECT datepart(year,sp.TglBayar) AS Tahun,right(Keterangan,8) AS No_Bukti,
	left(j.KodeRekening,1) AS Kd_Rek_1,substring(j.KodeRekening,3,1) AS Kd_Rek_2,substring(j.KodeRekening,5,1) AS Kd_Rek_3,
	substring(j.KodeRekening,7,2) AS Kd_Rek_4,substring(j.KodeRekening,10,2) AS Kd_Rek_5,
	sp.JmlBayar AS Nilai,
	/*sp.NoKohir + convert(varchar,NoUrut)*/ '' AS Cek FROM (((((SetoranHist sp
	LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir AND sp.SubKohir = op.KohirID)
	LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = op.KodeRekening)
	LEFT JOIN MsBendahara b ON sp.BendaharaID = b.BendaharaID)
	LEFT JOIN MsPegawai p ON b.PegawaiID = p.PegawaiID) LEFT JOIN MsUPT u ON p.UPTID = u.UPTID)
	WHERE j.KodeRekening LIKE '4.1%' AND j.FlagBendaBerharga = 'S' AND KodeUPT LIKE @upt + '%'
	AND (sp.TglBayar between @t1 and @t2) 
	union
SELECT datepart(year,sp.TglBayar),right(Keterangan,8),left(jd.KodeRekening,1),
	substring(jd.KodeRekening,3,1),substring(jd.KodeRekening,5,1),substring(jd.KodeRekening,7,2),
	'1' + (case when substring(jd.KodeRekening,11,1) = '1' then '3' else '4' end),
	sp.JmlBayarDenda as Nilai,
	/*sp.NoKohir + convert(varchar,NoUrut)*/ '' as Cek FROM ((((((SetoranHist sp
	LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir AND sp.SubKohir = op.KohirID)
	LEFT JOIN MsJenisPendapatan j ON op.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda = jd.JenisPendapatanID)
	LEFT JOIN MsBendahara b ON sp.BendaharaID = b.BendaharaID)
	LEFT JOIN MsPegawai p ON b.PegawaiID = p.PegawaiID) LEFT JOIN MsUPT u ON p.UPTID = u.UPTID)
	WHERE jd.KodeRekening LIKE '4.1.4.07.0%' AND (sp.TglBayar between @t1 and @t2)
	AND JmlBayarDenda > 0 AND JmlBayarDenda is not null AND KodeUPT LIKE @upt + '%'
	AND jd.JenisPendapatanID is not null
)A
ORDER BY No_Bukti;

CREATE PROCEDURE [dbo].[SP_JNS_ALATBERAT]
(@lok varchar(2)) AS begin tran DECLARE @pmd varchar(100)
SELECT @pmd = jenis_pemda + ' ' + namaprop FROM vw_header
SELECT ABID,Jenis,MerkID,Tipe,NomorAB,TglDaftar,Kecamatan,RodaKend,NamaBadan,Cylinder,ThnBuat,
	Jenis +' '+ (select top 1 JenisKendaraan from MsJenisKendaraan j where t.Jenis = j.Jenis)
	AS Kend,(select top 1 Merk from MsMerk m where m.MerkID = t.MerkID) AS Merk,Mesin,Rangka,
	vw_al_usaha,Warna,TglFaktur,PlatID,isnull((select top 1 NamaTarif from MsTarifKompleks w
where w.MerkID = t.MerkID and w.ThnBuat = t.ThnBuat and w.Tipe = t.Tipe and w.JenisTarif =
dbo.REP(Jenis)),'') AS TIPE,m.Kota,@pmd AS Pemda FROM vw_alatberat t LEFT JOIN MsKotaProp m
	ON left(t.KecamatanBadan,2) = right(KotaPropID,2) WHERE left(KodeRekening,8)='4.1.1.01'
	/*AND KecamatanBadan LIKE @lok + '%'*/ commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_DEALER]
(@jns varchar(1),@tgl datetime,@upt varchar(5)) AS begin tran
SELECT KBID,Jenis,MerkID,Tipe,NomorFaktur,TglDaftar,Kecamatan,RodaKend,NamaBadan,PlatID,Cylinder,ThnBuat,
	Jenis + ' ' + (select top 1 JenisKendaraan from MsJenisKendaraan j where t.Jenis = j.Jenis) AS Kend,
	(select top 1 Merk from MsMerk m where m.MerkID = t.MerkID) AS Merk,Mesin,Rangka,Warna,vw_al_usaha,
	UPT AS Dealer,TglFaktur,(case when @jns='D' then TglDaftar else TglFaktur end) AS TGL,isnull(
	(select top 1 NamaTarif from MsTarifKompleks w where w.MerkID = t.MerkID and w.ThnBuat = t.ThnBuat
	and w.Tipe = t.Tipe and w.JenisTarif = dbo.REP(Jenis)),'') AS TIPE FROM ((vw_kendbaru t LEFT JOIN
	MsPegawai p ON t.UsrDlr = p.[UID]) LEFT JOIN MsUPT u ON p.UPTID = u.UPTID) WHERE (case when @jns='D'
	then TglDaftar else TglFaktur end) = @tgl AND left(KodeRekening,8)='4.1.1.01' AND UsrDlr
	IN (select distinct [UID] from MsPegawai where UPTID like @upt + '%') commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_HARI]
(@pemda1 varchar(50),@badan1 varchar(50),@alamat1 varchar(50),@telepon1 varchar(100),@tgl char(1),
@bln1 varchar(50),@idbuat varchar(3),@tgllap varchar(50),@kota varchar(50),@par varchar(10),@jns
varchar(10),@hari datetime) AS begin tran DECLARE @tnk char(1),@nm varchar(50),@merk char(2),
@np varchar(50),@jb varchar(50),@jr varchar(8),@pm varchar(50),@pkb varchar(8),@kec varchar(5),
@kel varchar(3),@lok varchar(100)
SET @kec = (case when substring(@jns,3,2)='00' then left(@jns,2) else left(@jns,4) end)
SET @kel = (case when right(@jns,2)='00' then '' else right(@jns,2) end)
SET @lok = (case when len(@kec)=2 then '' else 'Kecamatan ' + (select Kecamatan from MsKecamatan
	where KecamatanID=@kec) end) + (case when @kel='' then '' else ' - Kelurahan ' + (select top 1
	Kelurahan from MsKelurahan where KecamatanID like @kec + '%' and KelurahanID = @kel) end)
SET @kec = @kec + '%' SET @kel = @kel + '%'
if len(@tgllap) > 3 begin SET @tgllap = left(@tgllap,1) end
if len(@alamat1) = 3 begin SET @merk = right(@alamat1,2) end else begin SET @merk = '%%' end
SELECT @jr = left(jasaraharja,8),@pkb = rekpkb FROM vw_header
SELECT @jb = isnull(Jabatan,''),@nm = isnull(Nama,''),@np = isnull(NIP,'')
	FROM MsPegawai WHERE PegawaiID = @idbuat SET @tnk = left(@alamat1,1)
SET @pm = isnull((select Kota from MsKotaProp where KotaPropID = @par),'')
DECLARE @jn varchar(9),@sk varchar(50),@a varchar(9),@b varchar(9),@rk varchar(3)
SET @rk = @tgllap SET @jn = (case when @rk in ('0','2','4') then '' else @rk end) + '%'
SET @a = (case when @rk in ('2','4') then @rk else 2 end)
SET @b = (case when @rk in ('2','4') then @rk else 4 end)
SET @sk = isnull((select Singkat from MsKotaProp where KotaPropID = @par),'')
DECLARE @H char(1),@K char(1),@M char(1) SET @H = 'H' SET @K = 'K' SET @M = 'M'
IF @tnk <> '0' BEGIN if @tnk='H' begin SET @K='H' SET @M='H' end else if @tnk='K' begin
	SET @H='K' SET @M='K' end else if @tnk='M' begin SET @K='M' SET @H='M' end END
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#i') DROP TABLE #i
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#i2')DROP TABLE #i2
SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,dbo.REP(Jenis) AS JNS,ObyekBadanNo INTO #i FROM MsWPData d
	WHERE Insidentil = 'N' AND KecamatanBadan LIKE @kec AND KelurahanBadan LIKE @kel AND Jenis
	LIKE @jn AND PlatID IN (@H,@K,@M) AND MerkID LIKE @merk + '%' AND AkhirSKP = @hari
SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,KeteranganBlokir,
	TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,NamaBadan,KodeRekening,TglSTNK,SdSTNK,
	NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,TglCetakSTNK,Cylinder,PlatID INTO #i2 FROM vw_obyekbadan
	WHERE left(KodeRekening,8) = @pkb AND WPID IN (select WPID from #i) AND RodaKend IN (@a,@b)
SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,UsahaBadan,
	dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,@pm AS PEMILIK,RodaKend,
	GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS TGL_TTP,t.Jenis + ' ' +
	(select top 1 JenisKendaraan from MsJenisKendaraan j where t.Jenis = j.Jenis) AS DET_JENIS,
	vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,@sk AS NMPER,RodaKend AS KET1,
	TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,TglCetakSTNK,t.ThnBuat,Cylinder,
	NopolEks,Warna,(select top 1 Merk from MsMerk m where m.MerkID = t.MerkID) AS MERK,isnull(
	(select top 1 NamaTarif from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe
	and w.ThnBuat = t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,
	@nm AS NM_BUAT,@np AS NIP_BUAT FROM #i2 b LEFT JOIN #i t ON b.WPID = t.WPID
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#i') DROP TABLE #i
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#i2')DROP TABLE #i2 commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK]
(@pemda1 varchar(50),@badan1 varchar(50),@alamat1 varchar(50),@telepon1 varchar(100),
@tgl char(1),@bln1 varchar(50),@idbuat varchar(3),@tgllap varchar(50),@kota varchar(50),
@par varchar(10),@jns varchar(10),@bln varchar(2),@thn varchar(4)) AS begin tran
DECLARE @jr char(8),@po char(8),@upt char(10),@tnk char(1),@merk char(2),@jb varchar(50),
	@lok varchar(100),@nm varchar(50),@np varchar(50),@pem varchar(50),@pkb varchar(8),
	@kec varchar(5),@kel varchar(3)
SET @kel = (case when right(@jns,2)='00' then '' else right(@jns,2) end)
SET @kec = (case when substring(@jns,3,2)='00' then left(@jns,2) else left(@jns,4) end)
SET @lok = (case when len(@kec) = 2 then '' else 'Kecamatan ' + (select Kecamatan
	from MsKecamatan where KecamatanID = @kec) end) + (case when @kel='' then '' else
	' - Kelurahan ' + (select top 1 Kelurahan from MsKelurahan where KecamatanID like
	@kec + '%' and KelurahanID = @kel) end) SET @kec = @kec+'%' SET @kel = @kel+'%'
SET @merk = '%%' if len(@alamat1) = 3 begin SET @merk = right(@alamat1,2) end
SELECT @jr = left(jasaraharja,8),@po = left(ditlantas,8),@pkb = rekpkb FROM vw_header
SELECT @upt=left(KodeUPT,10),@jb=isnull(Jabatan,''),@nm=isnull(Nama,''),@np=isnull(NIP,'')
	FROM MsPegawai p LEFT JOIN MsUPT u ON p.UPTID = u.UPTID WHERE PegawaiID = @idbuat
if len(@tgllap) > 3 begin SET @tgllap = left(@tgllap,1) end SET @tnk = left(@alamat1,1)
SELECT @pem = isnull(Kota,'') FROM MsKotaProp WHERE KotaPropID = @par
if @tgl in ('S','K') begin exec SP_JNS_PAJAK_DM @tgl,@bln1,@idbuat,@tgllap,@kota,@par,
	@kec,@kel,@lok,@bln,@thn,@nm,@np,@jb,@jr,@pkb,@pem,@tnk,@merk,@telepon1 end else
if @tgl in ('W','X','Y') begin exec SP_JNS_PAJAK_DS @tgl,@bln1,@idbuat,@tgllap,@kota,
	@par,@kec,@kel,@lok,@bln,@thn,@nm,@np,@jb,@jr,@pkb,@pem,@tnk,@merk,@telepon1 end
else if @tgl = 'C' begin exec SP_JNS_PAJAK_DI 'I',@bln1,@idbuat,@tgllap,@kota,@par,
	@kec,@kel,@lok,@bln,@thn,@nm,@np,@jb,@jr,@pkb,@pem,@tnk,@merk,@telepon1 end
else if @tgl = 'J' begin exec SP_JNS_PAJAK_JENIS @tgl,@bln1,@idbuat,@tgllap,@alamat1,
	@par,@kec,@kel,@lok,@bln,@thn,@nm,@np,@jb,@jr,@pkb,@pem,@tnk,@merk,@telepon1 end
else if @tgl in ('B','P') begin exec SP_JNS_PAJAK_BLN @tgl,@par,@bln,@thn,@nm,@np,
	@jb,@jr,@po,@upt,@pem end else if @tgl = '2' begin exec SP_JNS_PAJAK_TGK @par,
	@idbuat,@kota,@thn,@nm,@np,@jb,@jr,@pkb,@tnk,@tgllap end
else if @tgl = 'Q' begin exec SP_JNS_PAJAK_XLS @par,@bln,@thn end
else if @tgl = 'T' begin exec SP_JNS_PAJAK_BTG @par,@bln,@thn,@nm,@np,@jb,@jr,
	@po,@upt,@pem end else if @tgl = 'V' begin exec SP_JNS_PAJAK_XLV @jns end
else if @tgl = 'E' begin exec SP_JNS_PAJAK_BTL @par,@bln,@thn,@nm,@np,@jb,@pem end
else begin exec SP_JNS_PAJAK_DI @tgl,@bln1,@idbuat,@tgllap,@kota,@par,@kec,@kel,
	@lok,@bln,@thn,@nm,@np,@jb,@jr,@pkb,@pem,@tnk,@merk,@telepon1 end commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK_BLN]
(@tgl char(1),@par varchar(10),@bln varchar(2),@thn varchar(4),@nm varchar(50),@np varchar(50),
@jb varchar(50),@jr char(8),@po char(8),@upt char(10),@pem varchar(50)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p1')DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p2')DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p3')DROP TABLE #p3
SELECT * INTO #p FROM vw_penetapanomzet o WHERE year((case when @tgl='B' then TglBayar else
TglPenetapan end))=@thn AND month((case when @tgl='B'then TglBayar else TglPenetapan end))=@bln
SELECT ObyekBadanID,NoKohir,MasaAwal,MasaAkhir,TglPenetapan,o.Jenis,TglBayar,Pajak AS TTP_SKPD,
	JDenda + JKenaikan AS DENDA,KohirID,UsahaBadan,KodeRekening AS KET2,OwnerSKR,(case when OBN =
	convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo + ' nopol lama' from MsHistory h
	where h.WPID = o.WPID order by DateUpdHist desc),'') else OBN end) AS OBN,LokasiKend,
	(select top 1 Merk from MsMerk m where m.MerkID = o.vwmerk) AS MERK,o.RodaKend,
	(case when @par <> '' and @tgl='B' then @pem else (select top 1 Kota from MsKotaProp
		k where k.KotaPropID = k.PropinsiID + left(LokasiKend,2)) end) AS PEMILIK,
	(select isnull((select top 1 t.NamaTarif from ((MsWPData w left join MsJenisTarif j
		on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and
		w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif)
		where w.WPID = o.WPID),'')) AS TIPE INTO #p1 FROM #p o
SELECT ObyekBadanID,NoKohir,MasaAwal,MasaAkhir,TglPenetapan,o.Jenis,TglBayar,JBayar AS STR_SKPD,
	KohirID,UsahaBadan,KodeRekening AS KET2,OwnerSKR,(case when OBN = convert(varchar,WPID) then
	isnull((select top 1 ObyekBadanNo + ' nopol lama' from MsHistory h where h.WPID = o.WPID
		order by DateUpdHist desc),'') else OBN end) AS OBN,LokasiKend,
	(select top 1 Merk from MsMerk m where m.MerkID = o.vwmerk) AS MERK,o.RodaKend,
	(select top 1 Kota from MsKotaProp k where k.KotaPropID = (case when @par <> ''
	and @tgl='B' then @par else k.PropinsiID + left(LokasiKend,2) end)) AS PEMILIK,
	(select isnull((select top 1 t.NamaTarif from ((MsWPData w left join MsJenisTarif j
		on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and
		w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif)
		where w.WPID = o.WPID),'')) AS TIPE INTO #p2 FROM #p o
UPDATE #p1 SET OBN = dbo.VNP(OBN) + (case when OBN like '%lama' then ' nopol lama' else '' end)
UPDATE #p2 SET OBN = dbo.VNP(OBN) + (case when OBN like '%lama' then ' nopol lama' else '' end)
if @upt = '9.99.00.01' begin DELETE FROM #p1 WHERE left(KET2,8) <> @po
	DELETE FROM #p2 WHERE left(KET2,8) <> @po end else
if @upt = '9.99.00.02' begin DELETE FROM #p1 WHERE left(KET2,8) <> @jr
	DELETE FROM #p2 WHERE left(KET2,8) <> @jr end else begin
	DELETE FROM #p1 WHERE left(KET2,8) in (@po,@jr)
	DELETE FROM #p2 WHERE left(KET2,8) in (@po,@jr) end
IF @par <> '' BEGIN if @tgl = 'P' begin
	DELETE FROM #p1 WHERE left(LokasiKend,2) <> right(@par,2)
	DELETE FROM #p2 WHERE left(LokasiKend,2) <> right(@par,2) end else begin
DELETE FROM #p1 WHERE NoKohir NOT IN (select distinct NoKohir from (((SetoranHist s left join
	MsBendahara b on s.BendaharaID = b.BendaharaID) left join MsPegawai p on b.PegawaiID =
	p.PegawaiID) left join MsUPT u on p.UPTID = u.UPTID) where right(SS1,2) = right(@par,2))
DELETE FROM #p2 WHERE NoKohir NOT IN (select distinct NoKohir from (((SetoranHist s left join
	MsBendahara b on s.BendaharaID = b.BendaharaID) left join MsPegawai p on b.PegawaiID =
	p.PegawaiID) left join MsUPT u on p.UPTID = u.UPTID) where right(SS1,2) = right(@par,2))
	end END
SELECT p1.*,STR_SKPD INTO #p3 FROM #p1 p1 LEFT JOIN #p2 p2 ON
p1.NoKohir = p2.NoKohir AND p1.ObyekBadanID = p2.ObyekBadanID
SELECT KohirID AS DET_KOHIR,NamaBadan AS DET_NAMA,dbo.TGL(MasaAwal,'D') + ' - ' +
	dbo.TGL(MasaAkhir,'D') AS DET_URAIAN,TTP_SKPD,DENDA,STR_SKPD,PEMILIK,t.RodaKend
	AS KET1,KET2,t.Jenis AS DET_JENIS,TglBayar AS TGL_BYR,TglPenetapan AS TGL_TTP,
	vw_al_usaha AS ALAMAT,KodeRekening AS NOREK,(case when @par <> '' then '' else
(select Singkat from MsKotaProp k where right(KotaPropID,2) = (case when t.OBN like
	'%nopol lama' then (select top 1 left(h.KecamatanBadan,2) from MsHistory h where
	h.WPID = b.WPID order by DateUpdHist desc) else left(KecamatanBadan,2) end))
	end) AS NMPER,t.OBN AS NOPOL,@jb AS JAB_BUAT,@nm AS NM_BUAT,@np AS NIP_BUAT,
	getdate() AS TGL_TTD,MERK,t.TIPE FROM #p3 t LEFT JOIN vw_obyekbadan b
	ON t.ObyekBadanID = b.ObyekBadanID ORDER BY KohirID
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p1')DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p2')DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p3')DROP TABLE #p3
commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK_BTG]
(@par varchar(10),@bln varchar(2),@thn varchar(4),@nm varchar(50),@np varchar(50),@jb
varchar(50),@jr char(8),@po char(8),@upt char(10),@pem varchar(50)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pra1') DROP TABLE #pra1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pra2') DROP TABLE #pra2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab1a')DROP TABLE #tab1a
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab2a')DROP TABLE #tab2a
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab3a')DROP TABLE #tab3a
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab4a')DROP TABLE #tab4a
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#end')  DROP TABLE #end
SELECT ObyekBadanID,NoKohir,MasaAwal,MasaAkhir,TglPenetapan,o.Jenis,TglJatuhTempo AS TglBayar,
	Pajak AS TTP_SKPD,JDenda + JKenaikan AS DENDA,KohirID,UsahaBadan,KodeRekening AS KET2,
	OwnerSKR,o.ObyekBadanNo,LokasiKend,(select top 1 Merk from MsMerk m where m.MerkID = p.MerkID)
	AS MERK,o.RodaKend,@pem AS PEMILIK,(select isnull((select top 1 t.NamaTarif from ((MsWPData w
	left join MsJenisTarif j on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID =
	t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif) where
	w.WPID = p.WPID),'')) AS TIPE,o.WPID INTO #pra1 FROM vw_penetapanomzet o LEFT JOIN MsWPData p
	ON o.WPID = p.WPID WHERE JatuhTempo LIKE '%Jatuh Tempo%' AND NIsPaid <> 'Lunas' AND
	(year(TglJatuhTempo) < @thn OR (year(TglJatuhTempo) = @thn and month(TglJatuhTempo) <= @bln))
SELECT ObyekBadanID,NoKohir,MasaAwal,MasaAkhir,TglPenetapan,o.Jenis,TglJatuhTempo AS TglBayar,
	JBayar AS STR_SKPD,KohirID,UsahaBadan,KodeRekening AS KET2,OwnerSKR,o.ObyekBadanNo,LokasiKend,
	(select top 1 Merk from MsMerk m where m.MerkID = p.MerkID) AS MERK,o.RodaKend,@pem AS PEMILIK,
	(select isnull((select top 1 t.NamaTarif from ((MsWPData w left join MsJenisTarif j on w.Jenis
		= j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.Tipe = t.Tipe and
		w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif) where w.WPID = p.WPID),'')) AS TIPE,
	o.WPID INTO #pra2 FROM vw_penetapanomzet o LEFT JOIN MsWPData p ON o.WPID = p.WPID
	WHERE JatuhTempo LIKE '%Jatuh Tempo%' AND NIsPaid <> 'Lunas' AND (year(TglJatuhTempo)
	< @thn OR (year(TglJatuhTempo) = @thn and month(TglJatuhTempo) <= @bln))
if @upt = '9.99.00.01' begin DELETE FROM #pra1 WHERE left(KET2,8) <> @po
	DELETE FROM #pra2 WHERE left(KET2,8) <> @po end else
if @upt = '9.99.00.02' begin DELETE FROM #pra1 WHERE left(KET2,8) <> @jr
	DELETE FROM #pra2 WHERE left(KET2,8) <> @jr end else begin
	DELETE FROM #pra1 WHERE left(KET2,8) in (@po,@jr)
	DELETE FROM #pra2 WHERE left(KET2,8) in (@po,@jr) end
if @par <> '' begin DELETE FROM #pra1 WHERE left(LokasiKend,2) <> right(@par,2)
	DELETE FROM #pra2 WHERE left(LokasiKend,2) <> right(@par,2) end
SELECT * INTO #tab1a FROM #pra1 SELECT * INTO #tab2a FROM #pra2
SELECT t1.*,STR_SKPD INTO #tab3a FROM #tab1a t1 LEFT JOIN #tab2a t2
	ON t1.NoKohir = t2.NoKohir AND t1.ObyekBadanID = t2.ObyekBadanID
SELECT t3.*,TglBayar AS TGL_BYR,TglPenetapan AS TGL_TTP,t3.Jenis AS DET_JENIS,vw_al_usaha AS ALAMAT,
	NamaBadan AS DET_NAMA,t3.RodaKend AS KET1,KodeRekening AS NOREK,(select top 1 (select top 1
	Singkat from MsKotaProp u where u.KotaPropID = k.KotaPropID) from MsKecamatan k where KecamatanID
	= KecamatanBadan) AS NMPER,dbo.TGL(MasaAwal,'D') + ' - ' + dbo.TGL(MasaAkhir,'D') AS DET_URAIAN
	INTO #tab4a FROM #tab3a t3 LEFT JOIN vw_obyekbadan b ON t3.ObyekBadanID = b.ObyekBadanID
SELECT *,(case when ObyekBadanNo = convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo +
	space(10) + 'lama' from MsHistory h where h.WPID = v.WPID order by DateUpdHist desc),'') else
	ObyekBadanNo end) AS OBN INTO #end FROM #tab4a v
UPDATE #end SET OBN = dbo.VNP(OBN) + (case when OBN like '%lama' then ' nopol lama'
	else '' end) DELETE FROM #end WHERE TTP_SKPD + DENDA + STR_SKPD = 0
SELECT KohirID AS DET_KOHIR,DET_NAMA,DET_URAIAN,TTP_SKPD,DENDA,STR_SKPD,PEMILIK,KET1,KET2,
	DET_JENIS,TGL_BYR,TGL_TTP,ALAMAT,NOREK,NMPER,OBN AS NOPOL,@jb AS JAB_BUAT,@nm AS
	NM_BUAT,@np AS NIP_BUAT,getdate() AS TGL_TTD,MERK,TIPE FROM #end ORDER BY KohirID
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pra1') DROP TABLE #pra1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pra2') DROP TABLE #pra2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab1a')DROP TABLE #tab1a
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab2a')DROP TABLE #tab2a
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab3a')DROP TABLE #tab3a
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab4a')DROP TABLE #tab4a
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#end')  DROP TABLE #end
commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK_BTL]
(@par varchar(10),@bln varchar(2),@thn varchar(4),@nm varchar(50),
@np varchar(50),@jb varchar(50),@pem varchar(50)) AS begin transaction
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p1')DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p2')DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p3')DROP TABLE #p3
SELECT h.NoKohir,right(Keterangan,8) + SubKohir AS KohirID,isnull(p.ObyekBadanID,o.ObyekBadanID)
	AS ObyekBadanID,h.JmlBayarDenda AS DENDA,isnull(a.RodaKend,b.RodaKend) AS RodaKend,
	isnull(a.WPID,b.WPID) AS WPID,isnull(a.OBN,b.OBN) AS OBN,isnull(p.TglPenetapan,o.TglPenetapan)
	AS TglPenetapan,isnull(a.MerkID,b.MerkID) AS vwmerk,h.TglBayar,isnull(p.MasaAwal,o.MasaAwal)
	AS MasaAwal,h.JmlBayar,isnull(p.MasaAkhir,o.MasaAkhir) AS MasaAkhir,isnull(a.KodeRekening,
	b.KodeRekening) AS KET2,isnull(a.NamaJenisPendapatan,b.NamaJenisPendapatan) AS Jenis,
	isnull(a.KecamatanBadan,b.KecamatanBadan) AS LokasiKend,isnull(a.UsahaBadan,b.UsahaBadan)
	AS UsahaBadan INTO #p FROM ((((HistSetoranHist h LEFT JOIN PenetapanByOmzet p ON h.NoKohir
	= p.NoKohir and h.SubKohir = p.KohirID) LEFT JOIN HistPenetapanByOmzet o ON h.NoKohir
	= o.NoKohir AND h.SubKohir = o.KohirID) LEFT JOIN vw_obyekbadan a ON p.ObyekBadanID =
	a.ObyekBadanID) LEFT JOIN vw_obyekbadan b ON o.ObyekBadanID = b.ObyekBadanID)
	WHERE Keterangan NOT IN (select distinct Keterangan from SetoranHist) AND year(h.TglBayar)
	= @thn AND month(h.TglBayar) = @bln AND isnull(p.ObyekBadanID,o.ObyekBadanID) IN
	(select ObyekBadanID from vw_obyekbadan where KodeRekening like '4.1%') AND BendaharaID
	IN (select distinct BendaharaID from ((MsBendahara b left join MsPegawai p on b.PegawaiID
	= p.PegawaiID) left join MsUPT u on p.UPTID = u.UPTID) where right(SS1,2) like (case when
	@par <> '' then right(@par,2) else '' end) + '%')
SELECT ObyekBadanID,NoKohir,MasaAwal,MasaAkhir,TglPenetapan,o.Jenis,TglBayar,JmlBayar AS TTP_SKPD,
	DENDA,KohirID,UsahaBadan,KET2,(case when OBN = convert(varchar,WPID) then isnull((select top 1
	ObyekBadanNo + ' nopol lama' from MsHistory h where h.WPID = o.WPID order by DateUpdHist desc),
	'') else OBN end) AS OBN,LokasiKend,(select top 1 Merk from MsMerk m where m.MerkID = o.vwmerk)
	AS MERK,o.RodaKend,@pem AS PEMILIK,
	(select isnull((select top 1 t.NamaTarif from ((MsWPData w left join MsJenisTarif j on w.Jenis
		= j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.Tipe = t.Tipe and
		w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif) where w.WPID = o.WPID),'')) AS TIPE
	INTO #p1 FROM #p o
SELECT ObyekBadanID,NoKohir,MasaAwal,MasaAkhir,TglPenetapan,o.Jenis,TglBayar,JmlBayar AS STR_SKPD,
	KohirID,UsahaBadan,KET2,(case when OBN = convert(varchar,WPID) then isnull((select top 1
	ObyekBadanNo + ' nopol lama' from MsHistory h where h.WPID = o.WPID order by DateUpdHist desc),
	'') else OBN end) AS OBN,LokasiKend,(select top 1 Merk from MsMerk m where m.MerkID = o.vwmerk)
	AS MERK,o.RodaKend,@pem AS PEMILIK,
	(select isnull((select top 1 t.NamaTarif from ((MsWPData w left join MsJenisTarif j on w.Jenis
		= j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.Tipe = t.Tipe and
		w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif) WHERE w.WPID = o.WPID),'')) AS TIPE
	INTO #p2 FROM #p o
UPDATE #p1 SET OBN = dbo.VNP(OBN) + (case when OBN like '%lama' then ' nopol lama' else '' end)
SELECT a.*,STR_SKPD INTO #p3 FROM #p1 a LEFT JOIN #p2 b ON a.NoKohir = b.NoKohir AND
a.ObyekBadanID = b.ObyekBadanID DELETE FROM #p3 WHERE TTP_SKPD + DENDA + STR_SKPD = 0
SELECT KohirID AS DET_KOHIR,NamaBadan AS DET_NAMA,dbo.TGL(MasaAwal,'D') + ' - ' + dbo.TGL(MasaAkhir,'D')
	AS DET_URAIAN,TTP_SKPD,DENDA,STR_SKPD,PEMILIK,t.RodaKend AS KET1,KET2,t.Jenis AS DET_JENIS,TglBayar
	AS TGL_BYR,TglPenetapan AS TGL_TTP,vw_al_usaha AS ALAMAT,KodeRekening AS NOREK,(case when @par <> ''
	then '' else (select Singkat from MsKotaProp k where right(KotaPropID,2) = (case when t.OBN like
	'%nopol lama' then (select top 1 left(h.KecamatanBadan,2) from MsHistory h where h.WPID = b.WPID
	order by DateUpdHist desc) else left(KecamatanBadan,2) end)) end) AS NMPER,t.OBN AS NOPOL,
	@jb AS JAB_BUAT,@nm AS NM_BUAT,@np AS NIP_BUAT,getdate() AS TGL_TTD,MERK,t.TIPE FROM #p3 t
	LEFT JOIN vw_obyekbadan b ON t.ObyekBadanID = b.ObyekBadanID ORDER BY KohirID
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p') DROP TABLE #p
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p1')DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p2')DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p3')DROP TABLE #p3 commit transaction;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK_DI]
(@tgl char(1),@bln1 varchar(50),@idbuat varchar(3),@rk varchar(3),@kota varchar(50),
@par varchar(10),@kec varchar(5),@kel varchar(3),@lok varchar(100),@bln varchar(2),
@thn varchar(4),@nm varchar(50),@np varchar(50),@jb varchar(50),@jr varchar(8),@pkb
varchar(8),@pm varchar(50),@tnk char(1),@merk char(2),@tipe varchar(100)) AS begin tran
----------------------------------- M : Jumlah per Model ----------------------------------
IF @tgl = 'M' BEGIN
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#m')DROP TABLE #m
	SELECT count(WPID) AS N,left(ModelID,1) AS M,left(KecamatanBadan,2) AS K,
		PlatID AS P INTO #m FROM MsWPData WHERE Insidentil='N' AND Jenis IS NOT
		NULL GROUP BY left(KecamatanBadan,2),left(ModelID,1),PlatID ORDER BY
		left(KecamatanBadan,2),left(ModelID,1)
	SELECT DISTINCT @jb AS JAB,@nm AS NM,@np AS NIP,(case when left(K,1)='7' then
		'0' else '1' end) + K AS KD,(select upper(Singkat) from MsKotaProp k where
		right(KotaPropID,2) = m.K) AS WIL,'' AS P,
		isnull((select sum(N)from #m j where M='A'and j.K=m.K),0) AS NA,
		isnull((select sum(N)from #m j where M='B'and j.K=m.K),0) AS NB,
		isnull((select sum(N)from #m j where M='C'and j.K=m.K),0) AS NC,
		isnull((select sum(N)from #m j where M='D'and j.K=m.K),0) AS ND,
		isnull((select sum(N)from #m j where M='E'and j.K=m.K),0) AS NE,
		isnull((select sum(N)from #m j where j.K=m.K),0) AS NT FROM #m m
	union SELECT DISTINCT @jb AS JAB,@nm AS NM,@np AS NIP,(case when left(K,1)='7'
		then '0' else '1' end) + K AS KD,(select upper(Singkat) from MsKotaProp k
		where right(KotaPropID,2) = m.K) AS WIL,P,
		isnull((select sum(N)from #m j where M='A'and j.K=m.K and j.P=m.P),0) AS NA,
		isnull((select sum(N)from #m j where M='B'and j.K=m.K and j.P=m.P),0) AS NB,
		isnull((select sum(N)from #m j where M='C'and j.K=m.K and j.P=m.P),0) AS NC,
		isnull((select sum(N)from #m j where M='D'and j.K=m.K and j.P=m.P),0) AS ND,
		isnull((select sum(N)from #m j where M='E'and j.K=m.K and j.P=m.P),0) AS NE,
		isnull((select sum(N)from #m j where j.K=m.K and j.P=m.P),0) AS NT FROM #m m
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#m')DROP TABLE #m END
----------------------------------- Laporan Lainnya ---------------------------------------
ELSE BEGIN DECLARE @b1 int,@b2 int,@jn varchar(9),@sk varchar(50),@a varchar(9),@b varchar(9)
	SET @jn = (case when @rk in ('0','2','4') then '' else @rk end) + '%'
	SET @a = (case when @rk in ('2','4') then @rk else 2 end)
	SET @b = (case when @rk in ('2','4') then @rk else 4 end)
	if @bln='0' begin SET @b1='1' SET @b2='12' end else begin SET @b1=@bln SET @b2=@b1 end
	SET @sk = isnull((select Singkat from MsKotaProp where KotaPropID = @par),'')
	DECLARE @H char(1),@K char(1),@M char(1) SET @H = 'H' SET @K = 'K' SET @M = 'M'
	IF @tnk <> '0' BEGIN if @tnk='H' begin SET @K='H' SET @M='H' end else if @tnk='K'
		begin SET @H='K' SET @M='K' end else begin SET @K='M' SET @H='M' end END
----------------------------------- I : Daftar Induk --------------------------------------
if @tgl = 'I' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#i') DROP TABLE #i
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#i2')DROP TABLE #i2
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,dbo.REP(Jenis) AS JNS,ObyekBadanNo INTO #i
		FROM MsWPData WHERE Insidentil='N' AND KecamatanBadan LIKE @kec AND KelurahanBadan
		LIKE @kel AND Jenis LIKE @jn AND PlatID IN (@H,@K,@M) AND MerkID LIKE @merk + '%'
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,Cylinder,PlatID,NoKTP INTO #i2 FROM vw_obyekbadan WHERE RodaKend
		IN (@a,@b) AND left(KodeRekening,8) = @pkb AND WPID IN (select WPID from #i)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,@pm
		AS PEMILIK,RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,
	TglSKP AS TGL_TTP,t.Jenis + ' ' + (select top 1 JenisKendaraan from MsJenisKendaraan
		j where t.Jenis = j.Jenis) AS DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan + (case
		when NoKTP='0000000000000000' then '' else char(13) + NoKTP end) AS DET_NAMA,
		KodeRekening AS NOREK,@sk AS NMPER,RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,
		NoSTNKB,DaftarSTNK,Mesin,Rangka,TglCetakSTNK,t.ThnBuat,Cylinder,NopolEks,Warna,
	(select top 1 Merk from MsMerk m where m.MerkID = t.MerkID) AS MERK,isnull((select
	top 1 NamaTarif from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe
		and w.ThnBuat = t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,
		@nm AS NM_BUAT,@np AS NIP_BUAT FROM #i2 b LEFT JOIN #i t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#i') DROP TABLE #i
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#i2')DROP TABLE #i2 end
----------------------------------- R : Bahan Bakar Solar ---------------------------------
else if @tgl = 'R' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#r') DROP TABLE #r
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,dbo.REP(Jenis) AS JNS INTO #r FROM MsWPData d
		WHERE Insidentil='N' AND KecamatanBadan LIKE @kec AND KelurahanBadan LIKE @kel AND
		Jenis LIKE @jn AND PlatID IN (@H,@K,@M) AND MerkID LIKE @merk + '%' AND BBMID='02'
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,
		@pm AS PEMILIK,RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS
		TGL_DAFT,TglSKP AS TGL_TTP,t.Jenis + ' ' + (select top 1 JenisKendaraan from
		MsJenisKendaraan j where t.Jenis = j.Jenis) AS DET_JENIS,vw_al_usaha AS ALAMAT,
		NamaBadan AS DET_NAMA,KodeRekening AS NOREK,@sk AS NMPER,RodaKend AS KET1,
		TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,TglCetakSTNK,
		t.ThnBuat,Cylinder,NopolEks,Warna,(select top 1 Merk from MsMerk m where
	m.MerkID = b.MerkID) AS MERK,isnull((select top 1 NamaTarif from MsTarifKompleks w
		where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and
		w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,@np AS NIP_BUAT
		FROM #r t LEFT JOIN vw_obyekbadan b ON t.WPID = b.WPID WHERE left(KodeRekening,8)
		= @pkb AND RodaKend IN (@a,@b)
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#r') DROP TABLE #r end
----------------------------------- N : Kendaraan Baru ------------------------------------
else if @tgl = 'N' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#n') DROP TABLE #n
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#n2')DROP TABLE #n2
	SELECT ObyekBadanID INTO #n2 FROM vw_obyekbadan v WHERE Jenis LIKE @jn AND KecamatanBadan
		LIKE @kec AND LokKelID LIKE @kel AND PlatID IN (@H,@K,@M) AND Insidentil = 'N' AND
		MerkID LIKE @merk + '%' AND left(KodeRekening,8) = @pkb AND RodaKend IN (@a,@b)
		AND WPID IN (select WPID from MsHistory where HistID = 'new' AND year(TglDaftar)
		= @thn AND (month(TglDaftar) between @b1 and @b2))
	SELECT WPID,ObyekBadanID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,AwalSKP,
		AkhirSKP,TglSKP,TglDaftar,LastSKP,ObyekBadanNo,dbo.REP(Jenis) AS JNS,(select top 1
		Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,UsahaBadan,Kecamatan,
		TglCetakSTNK,Cylinder,NopolEks,Warna,Jenis + ' ' + (select top 1 JenisKendaraan
		from MsJenisKendaraan k where k.Jenis = d.Jenis) AS DET_JENIS,RodaKend,TglHapus,
		KeteranganBlokir,GroupBlokir,NamaBadan,KodeRekening,TglSTNK,SdSTNK,PlatID,NoBPKB,
		NoSTNKB,DaftarSTNK,Mesin,Rangka,vw_al_usaha INTO #n FROM vw_obyekbadan d WHERE
		ObyekBadanID IN (select ObyekBadanID from #n2)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,Jenis,TglDaftar,LastSKP AS KohirID,UsahaBadan,
		dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,WPID,PEMILIK,RodaKend,
		GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS TGL_TTP,
		DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,NMPER,
		RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,ThnBuat,Cylinder,NopolEks,Warna,MERK,isnull((select top 1 NamaTarif
		from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #n t
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#n') DROP TABLE #n
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#n2')DROP TABLE #n2 end
----------------------------------- H : Habis Masa STNK -----------------------------------
else if @tgl = 'H' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#h') DROP TABLE #h
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#h2')DROP TABLE #h2
	if @thn = year(getdate()) and @bln = '0' begin SET @b2 = month(getdate()) end
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis) AS JNS,
		(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,Jenis + ' ' +
		(select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis = d.Jenis) AS
	DET_JENIS,ObyekBadanNo INTO #h FROM MsWPData d WHERE Jenis LIKE @jn AND KecamatanBadan
		LIKE @kec AND KelurahanBadan LIKE @kel AND SdSTNK is not null AND TglSTNK is not
		null AND Insidentil='N' AND ((year(SdSTNK) = @thn and month(SdSTNK) <= @b2) or
		year(SdSTNK) < @thn) AND MerkID LIKE @merk + '%' AND PlatID IN (@H,@K,@M)
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,Cylinder,PlatID INTO #h2 FROM vw_obyekbadan WHERE left(KodeRekening,8)
		= @pkb AND WPID IN (select WPID from #h) AND RodaKend IN (@a,@b)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,UsahaBadan,
		dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,PEMILIK,RodaKend,
		GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS TGL_TTP,
		DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,NMPER,
		RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,t.ThnBuat,Cylinder,NopolEks,Warna,MERK,isnull((select top 1 NamaTarif
		from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #h2 b LEFT JOIN #h t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#h') DROP TABLE #h
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#h2')DROP TABLE #h2 end
----------------------------------- F : Periode Habis STNK --------------------------------
else if @tgl = 'F' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#f') DROP TABLE #f
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#f2')DROP TABLE #f2
	if @thn = year(getdate()) and @bln = '0' begin SET @b2 = month(getdate()) end
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis) AS JNS,
		(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,Jenis + ' ' +
		(select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis = d.Jenis) AS
	DET_JENIS,ObyekBadanNo INTO #f FROM MsWPData d WHERE Jenis LIKE @jn AND KecamatanBadan
		LIKE @kec AND KelurahanBadan LIKE @kel AND (month(SdSTNK) between @b1 and @b2) AND
	year(SdSTNK) = @thn AND SdSTNK is not null AND TglSTNK is not null AND Insidentil='N'
		AND MerkID LIKE @merk + '%' AND PlatID IN (@H,@K,@M)
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,Cylinder,PlatID INTO #f2 FROM vw_obyekbadan WHERE left(KodeRekening,8)
		= @pkb AND WPID IN (select WPID from #f) AND RodaKend IN (@a,@b)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,PEMILIK,
		RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS
		TGL_TTP,DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,
		NMPER,RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,t.ThnBuat,Cylinder,NopolEks,Warna,MERK,isnull((select top 1 NamaTarif
		from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #f2 b LEFT JOIN #f t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#f') DROP TABLE #f
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#f2')DROP TABLE #f2 end
----------------------------------- A : Jadwal Sah STNK -----------------------------------
else if @tgl = 'A' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#a') DROP TABLE #a
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#a2')DROP TABLE #a2
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis) AS JNS,
		(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,Jenis + ' ' +
		(select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis = d.Jenis) AS
		DET_JENIS,ObyekBadanNo,isnull(isnull(isnull(isnull(AkhirSKP,AwalSKP),SdSTNK),TglSTNK),
		TglPengesahan) AS Tgl INTO #a FROM MsWPData d WHERE Jenis LIKE @jn AND KecamatanBadan
	LIKE @kec AND KelurahanBadan LIKE @kel AND MerkID LIKE @merk + '%' AND Insidentil='N' AND
		PlatID IN (@H,@K,@M) AND (month(isnull(isnull(isnull(isnull(AkhirSKP,AwalSKP),SdSTNK),
		TglSTNK),TglPengesahan)) between @b1 and @b2) DELETE FROM #a WHERE year(Tgl) > @thn
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,Cylinder,PlatID INTO #a2 FROM vw_obyekbadan WHERE left(KodeRekening,8)
		= @pkb AND WPID IN (select WPID from #a) AND RodaKend IN (@a,@b)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,PEMILIK,
		RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS
		TGL_TTP,DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,
		NMPER,RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,t.ThnBuat,Cylinder,NopolEks,Warna,MERK,isnull((select top 1 NamaTarif
		from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #a2 b LEFT JOIN #a t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#a') DROP TABLE #a
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#a2')DROP TABLE #a2 end
----------------------------------- G : Pengesahan STNK -----------------------------------
else if @tgl = 'G' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#g') DROP TABLE #g
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#g2')DROP TABLE #g2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#g3')DROP TABLE #g3
	if @thn = year(getdate()) and @bln = '0' begin SET @b2 = month(getdate()) end
	SELECT DISTINCT TglBayar,WPID INTO #g3 FROM vw_penetapanomzet WHERE year(TglBayar) =
		@thn AND (month(TglBayar) between @b1 and @b2) AND left(KodeRekening,8) = @pkb
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis) AS JNS,
		(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,Jenis + ' ' +
		(select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis = d.Jenis) AS
		DET_JENIS,ObyekBadanNo,(select top 1 TglBayar from #g3 o where o.WPID = d.WPID)
		AS Sah INTO #g FROM MsWPData d WHERE Jenis LIKE @jn AND KecamatanBadan LIKE @kec
		AND KelurahanBadan LIKE @kel AND WPID IN (select distinct WPID from #g3) AND
		Insidentil='N' AND SdSTNK is not null AND TglSTNK is not null AND MerkID LIKE
		@merk + '%' AND PlatID IN (@H,@K,@M)
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,Cylinder,PlatID INTO #g2 FROM vw_obyekbadan WHERE left(KodeRekening,8)
		= @pkb AND WPID IN (select WPID from #g) AND RodaKend IN (@a,@b)
	SELECT ObyekBadanID,AwalSKP,Sah AS AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,PEMILIK,
	RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS TGL_TTP,
		DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,NMPER,
		RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,t.ThnBuat,Cylinder,NopolEks,Warna,MERK,isnull((select top 1 NamaTarif
		from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #g2 b LEFT JOIN #g t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#g') DROP TABLE #g
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#g2')DROP TABLE #g2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#g3')DROP TABLE #g3 end
----------------------------------- O : Blokir Kendaraan ----------------------------------
else if @tgl = 'O' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#o') DROP TABLE #o
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#o2')DROP TABLE #o2
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis) AS JNS,
		(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,Jenis + ' ' +
		(select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis = d.Jenis) AS
	DET_JENIS,ObyekBadanNo INTO #o FROM MsWPData d WHERE Jenis LIKE @jn AND KecamatanBadan
		LIKE @kec AND KelurahanBadan LIKE @kel AND ((year(TglPenghapusan) = @thn and
		month(TglPenghapusan) <= @b2) or year(TglPenghapusan) < @thn) AND TglPenghapusan
		is not null AND Insidentil='N' AND MerkID LIKE @merk + '%' AND PlatID IN (@H,@K,@M)
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,Cylinder,PlatID INTO #o2 FROM vw_obyekbadan WHERE left(KodeRekening,8)
		= @pkb AND WPID IN (select WPID from #o) AND RodaKend IN (@a,@b)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,PEMILIK,
		RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS
	TGL_TTP,DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,
		NMPER,RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,t.ThnBuat,Cylinder,NopolEks,Warna,MERK,isnull((select top 1 NamaTarif
		from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #o2 b LEFT JOIN #o t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#o') DROP TABLE #o
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#o2')DROP TABLE #o2 end
----------------------------------- L : Kepemilikan --------------------------------------
if @tgl = 'L' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#l') DROP TABLE #l
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#l2')DROP TABLE #l2
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,dbo.REP(Jenis) AS JNS,ObyekBadanNo,
		(case when datepart(year,TglPengesahan) < ThnBuat then ThnBuat else
			datepart(year,TglPengesahan) end) AS TGL INTO #l FROM MsWPData
		WHERE Insidentil = 'N' AND KecamatanBadan LIKE @kec AND KelurahanBadan LIKE
		@kel AND Jenis LIKE @jn AND PlatID IN (@H,@K,@M) AND MerkID LIKE @merk + '%'
		AND (case when datepart(year,TglPengesahan) < ThnBuat then ThnBuat else
			datepart(year,TglPengesahan) end) <= @thn
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
	TglCetakSTNK,Cylinder,PlatID,BBMID,GunaID INTO #l2 FROM vw_obyekbadan WHERE RodaKend
		IN (@a,@b) AND left(KodeRekening,8) = @pkb AND WPID IN (select WPID from #l)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,
		@pm AS PEMILIK,RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS
		TGL_DAFT,TglSKP AS TGL_TTP,t.Jenis + ' ' + (select top 1 JenisKendaraan from
		MsJenisKendaraan j where t.Jenis = j.Jenis) AS DET_JENIS,vw_al_usaha AS ALAMAT,
		NamaBadan AS DET_NAMA,KodeRekening AS NOREK,@sk AS NMPER,RodaKend AS KET1,
		TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,TglCetakSTNK,
		t.ThnBuat,Cylinder,NopolEks,Warna,(select top 1 Merk from MsMerk m where m.MerkID
		= t.MerkID) AS MERK,isnull((select top 1 NamaTarif from MsTarifKompleks w where
		w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and w.JenisTarif
		= t.JNS),'') AS TIPE,isnull((select top 1 BBM from MsBBM a where a.BBMID =
		b.BBMID),'') AS BBM,isnull((select top 1 NilaiJual from MsTarifKompleks w where
		w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and w.JenisTarif
		= t.JNS),0) AS NJKB,isnull((select top 1 NilaiTarif * (case when PlatID='H' then
		1.5/100 else 1/100 * (case when PlatID='M' then 1 else (case when GunaID <> '01'
		then 1 else (select (case when UmumID='UO' or UmumID is null then UmOrg else
		UmBrg end) / 100 from MsPlat p where p.PlatID = b.PlatID) end) end) end) from
		MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0) AS NPKB,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #l2 b LEFT JOIN #l t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#l') DROP TABLE #l
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#l2')DROP TABLE #l2 end
----------------------------------- U : Data Tunggakan ------------------------------------
else if @tgl in ('U','2') begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u') DROP TABLE #u
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u2')DROP TABLE #u2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u3')DROP TABLE #u3
	if @thn = year(getdate()) and @bln = '0' begin SET @b2 = month(getdate()) end
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis)
		AS JNS,(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,
	Jenis+' '+ (select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis =
	d.Jenis) AS DET_JENIS,ObyekBadanNo INTO #u FROM MsWPData d WHERE Jenis LIKE @jn
		AND KecamatanBadan LIKE @kec AND KelurahanBadan LIKE @kel AND ((year(AkhirSKP)
		= @thn and month(AkhirSKP) <= @b2) or year(AkhirSKP) < @thn) AND Insidentil='N'
		AND AkhirSKP is not null AND MerkID LIKE @merk + '%' AND PlatID IN (@H,@K,@M)
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,vw_al_usaha,
		(case when ltrim(rtrim(NoTelpBadan))='-' then '' else NoTelpBadan end)AS Telp,
		(case when ltrim(rtrim(NoFaxBadan)) ='-' then '' else NoFaxBadan end) AS Fax,
	NopolEks,ObyekBadanID,UsahaBadan,Warna,NamaBadan,KodeRekening,SdSTNK,Mesin,Rangka,
		PlatID,isnull(GunaID,'02') AS GunaID INTO #u2 FROM vw_obyekbadan WHERE left(
		KodeRekening,8)=@pkb AND WPID IN (select WPID from #u) AND RodaKend IN (@a,@b)
	SELECT convert(dec(18,2),isnull((select top 1 NilaiTarif from MsTarifKompleks k
		left join MsJenisTarif j on k.JenisTarif = j.JenisTarif where k.NamaTarif =
		'12 bulan' and j.NamaTarif = v.NamaJenisPendapatan),0)) AS SWD,u.WPID INTO #u3
		FROM #u2 u LEFT JOIN vw_obyekbadan v ON left(v.KodeRekening,11)='4.9.9.02.01'
		AND u.WPID = v.WPID
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,Warna,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,
		t.WPID,(case when @tgl = 'U' then PEMILIK else isnull((select KotaPropID from
		MsKecamatan c where b.Kecamatan = c.Kecamatan),'') end) AS PEMILIK,RodaKend,
		DET_JENIS,vw_al_usaha,NamaBadan,KodeRekening AS NOREK,NopolEks,NMPER,RodaKend
		AS KET1,SdSTNK,PlatID,Mesin,Rangka,t.ThnBuat,MERK,
	dbo.HITGK(ObyekBadanNo,PlatID,GunaID,AwalSKP,'',isnull((select top 1 TarifID
	from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),isnull((select top 1 NilaiTarif from
		MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),'P') AS POKOK,
	dbo.HITGK(ObyekBadanNo,PlatID,GunaID,AwalSKP,'',isnull((select top 1 TarifID
	from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),isnull((select top 1 NilaiTarif from
		MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),'D') AS DENDA,Telp +' '+ Fax AS TELP,
		convert(dec(18,2),isnull((select SWD from #u3 s where s.WPID = b.WPID),0) *
		(case when (datediff(day,AwalSKP,convert(date,getdate()))/365) > 5 then 5 else
		(case when (datediff(day,AwalSKP,convert(date,getdate()))/365) = 0 then 1 else
	(datediff(day,AwalSKP,convert(date,getdate()))/365) end) end)) AS SWD,(case when
		@tgl = '2' then '' else isnull((select top 1 NamaTarif from MsTarifKompleks
		w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat
		and w.JenisTarif = t.JNS),'') end) AS TIPE,@jb AS JAB,@nm AS NM,@np AS NIP
		FROM #u2 b LEFT JOIN #u t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u') DROP TABLE #u
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u2')DROP TABLE #u2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u3')DROP TABLE #u3 end
----------------------------------- 3 : Data Teguran ------------------------------------
else if @tgl = '3' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#t') DROP TABLE #t
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#t2')DROP TABLE #t2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#t3')DROP TABLE #t3
	if @thn = year(getdate()) and @bln = '0' begin SET @b2 = month(getdate()) end
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis)
		AS JNS,(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,
	Jenis+' '+ (select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis =
	d.Jenis) AS DET_JENIS,ObyekBadanNo INTO #t FROM MsWPData d WHERE Jenis LIKE @jn
		AND KecamatanBadan LIKE @kec AND KelurahanBadan LIKE @kel AND Insidentil='N'
		AND AkhirSKP is not null AND MerkID LIKE @merk + '%' AND PlatID IN (@H,@K,@M)
		AND WPID IN (select WPID from Penagihan where year(TglTeguran) = @thn and
		(month(TglTeguran) between @b1 and @b2))
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,vw_al_usaha,
		(case when ltrim(rtrim(NoTelpBadan))='-' then '' else NoTelpBadan end)AS Telp,
		(case when ltrim(rtrim(NoFaxBadan)) ='-' then '' else NoFaxBadan end) AS Fax,
	NopolEks,ObyekBadanID,UsahaBadan,Warna,NamaBadan,KodeRekening,SdSTNK,Mesin,Rangka,
		PlatID,isnull(GunaID,'02') AS GunaID INTO #t2 FROM vw_obyekbadan WHERE left(
		KodeRekening,8)=@pkb AND WPID IN (select WPID from #t) AND RodaKend IN (@a,@b)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,(select TglTeguran from
		Penagihan p where p.PenagihanID = c.PenagihanID) AS TglDaftar,LastSKP
		AS KohirID,UsahaBadan,Warna,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok
		AS LokasiKend,t.WPID,PEMILIK,RodaKend,DET_JENIS,vw_al_usaha,NamaBadan,
		KodeRekening AS NOREK,NopolEks,NMPER,RodaKend AS KET1,(select MasaAkhir
		from Penagihan p where p.PenagihanID = c.PenagihanID) AS SdSTNK,PlatID,
		Mesin,(select Nama from Penagihan p left join MsPegawai m on p.Petugas
		= m.PegawaiID where p.PenagihanID = c.PenagihanID) AS Rangka,t.ThnBuat,
		MERK,isnull((select PokokPKB + PokokBBN from Penagihan p
			where p.PenagihanID = c.PenagihanID),0) AS POKOK,
		isnull((select DendaPKB + DendaBBN from Penagihan p
			where p.PenagihanID = c.PenagihanID),0) AS DENDA,
		Telp + ' ' + Fax AS TELP,
		isnull((select PokokSWD + DendaSWD from Penagihan p
			where p.PenagihanID = c.PenagihanID),0) AS SWD,
		isnull((select top 1 NamaTarif from MsTarifKompleks w where w.MerkID
			= t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and
			w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB,@nm AS NM,@np AS
			NIP FROM ((#t2 b LEFT JOIN #t t ON b.WPID = t.WPID) LEFT JOIN
			Penagihan c ON b.WPID = c.WPID)
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#t') DROP TABLE #t
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#t2')DROP TABLE #t2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#t3')DROP TABLE #t3 end
----------------------------------- @ : Data Proyeksi ------------------------------------
else if @tgl = '@' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#x') DROP TABLE #x
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#x2')DROP TABLE #x2
	if @thn = year(getdate()) and @bln = '0' begin SET @b2 = month(getdate()) end
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,dbo.REP(Jenis) AS JNS,ObyekBadanNo INTO #x
		FROM MsWPData d WHERE KecamatanBadan LIKE @kec AND KelurahanBadan LIKE @kel
		AND ((year(AkhirSKP)=@thn and month(AkhirSKP)<=@b2) or year(AkhirSKP)<@thn)
		AND Insidentil='N' AND AkhirSKP is not null
	SELECT WPID,AwalSKP,AkhirSKP,LastSKP,ObyekBadanID,KodeRekening,PlatID,
		isnull(GunaID,'02') AS GunaID INTO #x2 FROM vw_obyekbadan WHERE
		left(KodeRekening,8)=@pkb AND WPID IN (select WPID from #x)
	SELECT ObyekBadanID,t.Jenis,LastSKP AS KohirID,dbo.VNP(ObyekBadanNo) AS OBN,
	dbo.HITGK(ObyekBadanNo,PlatID,GunaID,AwalSKP,'',isnull((select top 1 TarifID
	from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),isnull((select top 1 NilaiTarif from
		MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),'P') AS POKOK,
	dbo.HITGK(ObyekBadanNo,PlatID,GunaID,AwalSKP,'',isnull((select top 1 TarifID
	from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),isnull((select top 1 NilaiTarif from
		MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),'D') AS DENDA
		FROM #x2 b LEFT JOIN #x t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#x') DROP TABLE #x
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#x2')DROP TABLE #x2 end
END commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK_DI_SUM]
(@tgl char(1),@bln1 varchar(50),@idbuat varchar(3),@rk varchar(3),@kota varchar(50),
@par varchar(10),@kec varchar(5),@kel varchar(3),@lok varchar(100),@bln varchar(2),
@thn varchar(4),@nm varchar(50),@np varchar(50),@jb varchar(50),@jr varchar(8),@pkb
varchar(8),@pm varchar(50),@tnk char(1),@merk char(2),@tipe varchar(100)) AS begin tran
----------------------------------- M : Jumlah per Model ----------------------------------
IF @tgl = 'M' BEGIN
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#m')DROP TABLE #m
	SELECT count(WPID) AS N,left(ModelID,1) AS M,left(KecamatanBadan,2) AS K,
		PlatID AS P INTO #m FROM MsWPData WHERE Insidentil='N' AND Jenis IS NOT
		NULL GROUP BY left(KecamatanBadan,2),left(ModelID,1),PlatID ORDER BY
		left(KecamatanBadan,2),left(ModelID,1)
	SELECT DISTINCT @jb AS JAB,@nm AS NM,@np AS NIP,(case when left(K,1)='7' then
		'0' else '1' end) + K AS KD,(select upper(Singkat) from MsKotaProp k where
		right(KotaPropID,2) = m.K) AS WIL,'' AS P,
		isnull((select sum(N)from #m j where M='A'and j.K=m.K),0) AS NA,
		isnull((select sum(N)from #m j where M='B'and j.K=m.K),0) AS NB,
		isnull((select sum(N)from #m j where M='C'and j.K=m.K),0) AS NC,
		isnull((select sum(N)from #m j where M='D'and j.K=m.K),0) AS ND,
		isnull((select sum(N)from #m j where M='E'and j.K=m.K),0) AS NE,
		isnull((select sum(N)from #m j where j.K=m.K),0) AS NT FROM #m m
	union SELECT DISTINCT @jb AS JAB,@nm AS NM,@np AS NIP,(case when left(K,1)='7'
		then '0' else '1' end) + K AS KD,(select upper(Singkat) from MsKotaProp k
		where right(KotaPropID,2) = m.K) AS WIL,P,
		isnull((select sum(N)from #m j where M='A'and j.K=m.K and j.P=m.P),0) AS NA,
		isnull((select sum(N)from #m j where M='B'and j.K=m.K and j.P=m.P),0) AS NB,
		isnull((select sum(N)from #m j where M='C'and j.K=m.K and j.P=m.P),0) AS NC,
		isnull((select sum(N)from #m j where M='D'and j.K=m.K and j.P=m.P),0) AS ND,
		isnull((select sum(N)from #m j where M='E'and j.K=m.K and j.P=m.P),0) AS NE,
		isnull((select sum(N)from #m j where j.K=m.K and j.P=m.P),0) AS NT FROM #m m
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#m')DROP TABLE #m END
----------------------------------- Laporan Lainnya ---------------------------------------
ELSE BEGIN DECLARE @b1 int,@b2 int,@jn varchar(9),@sk varchar(50),@a varchar(9),@b varchar(9)
	SET @jn = (case when @rk in ('0','2','4') then '' else @rk end) + '%'
	SET @a = (case when @rk in ('2','4') then @rk else 2 end)
	SET @b = (case when @rk in ('2','4') then @rk else 4 end)
	if @bln='0' begin SET @b1='1' SET @b2='12' end else begin SET @b1=@bln SET @b2=@b1 end
	SET @sk = isnull((select Singkat from MsKotaProp where KotaPropID = @par),'')
	DECLARE @H char(1),@K char(1),@M char(1) SET @H = 'H' SET @K = 'K' SET @M = 'M'
	IF @tnk <> '0' BEGIN if @tnk='H' begin SET @K='H' SET @M='H' end else if @tnk='K'
		begin SET @H='K' SET @M='K' end else begin SET @K='M' SET @H='M' end END
----------------------------------- I : Daftar Induk --------------------------------------
if @tgl = 'I' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#i') DROP TABLE #i
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#i2')DROP TABLE #i2
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,dbo.REP(Jenis) AS JNS,ObyekBadanNo INTO #i
		FROM MsWPData WHERE Insidentil='N' AND KecamatanBadan LIKE @kec AND KelurahanBadan
		LIKE @kel AND Jenis LIKE @jn AND PlatID IN (@H,@K,@M) AND MerkID LIKE @merk + '%'
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,Cylinder,PlatID,NoKTP INTO #i2 FROM vw_obyekbadan WHERE RodaKend
		IN (@a,@b) AND left(KodeRekening,8) = @pkb AND WPID IN (select WPID from #i)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,@pm
		AS PEMILIK,RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,
	TglSKP AS TGL_TTP,t.Jenis + ' ' + (select top 1 JenisKendaraan from MsJenisKendaraan
		j where t.Jenis = j.Jenis) AS DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan + (case
		when NoKTP='0000000000000000' then '' else char(13) + NoKTP end) AS DET_NAMA,
		KodeRekening AS NOREK,@sk AS NMPER,RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,
		NoSTNKB,DaftarSTNK,Mesin,Rangka,TglCetakSTNK,t.ThnBuat,Cylinder,NopolEks,Warna,
	(select top 1 Merk from MsMerk m where m.MerkID = t.MerkID) AS MERK,isnull((select
	top 1 NamaTarif from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe
		and w.ThnBuat = t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,
		@nm AS NM_BUAT,@np AS NIP_BUAT FROM #i2 b LEFT JOIN #i t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#i') DROP TABLE #i
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#i2')DROP TABLE #i2 end
----------------------------------- R : Bahan Bakar Solar ---------------------------------
else if @tgl = 'R' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#r') DROP TABLE #r
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,dbo.REP(Jenis) AS JNS INTO #r FROM MsWPData d
		WHERE Insidentil='N' AND KecamatanBadan LIKE @kec AND KelurahanBadan LIKE @kel AND
		Jenis LIKE @jn AND PlatID IN (@H,@K,@M) AND MerkID LIKE @merk + '%' AND BBMID='02'
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,
		@pm AS PEMILIK,RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS
		TGL_DAFT,TglSKP AS TGL_TTP,t.Jenis + ' ' + (select top 1 JenisKendaraan from
		MsJenisKendaraan j where t.Jenis = j.Jenis) AS DET_JENIS,vw_al_usaha AS ALAMAT,
		NamaBadan AS DET_NAMA,KodeRekening AS NOREK,@sk AS NMPER,RodaKend AS KET1,
		TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,TglCetakSTNK,
		t.ThnBuat,Cylinder,NopolEks,Warna,(select top 1 Merk from MsMerk m where
	m.MerkID = b.MerkID) AS MERK,isnull((select top 1 NamaTarif from MsTarifKompleks w
		where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and
		w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,@np AS NIP_BUAT
		FROM #r t LEFT JOIN vw_obyekbadan b ON t.WPID = b.WPID WHERE left(KodeRekening,8)
		= @pkb AND RodaKend IN (@a,@b)
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#r') DROP TABLE #r end
----------------------------------- N : Kendaraan Baru ------------------------------------
else if @tgl = 'N' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#n') DROP TABLE #n
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#n2')DROP TABLE #n2
	SELECT ObyekBadanID INTO #n2 FROM vw_obyekbadan v WHERE Jenis LIKE @jn AND KecamatanBadan
		LIKE @kec AND LokKelID LIKE @kel AND PlatID IN (@H,@K,@M) AND Insidentil = 'N' AND
		MerkID LIKE @merk + '%' AND left(KodeRekening,8) = @pkb AND RodaKend IN (@a,@b)
		AND WPID IN (select WPID from MsHistory where HistID = 'new' AND year(TglDaftar)
		= @thn AND (month(TglDaftar) between @b1 and @b2))
	SELECT WPID,ObyekBadanID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,AwalSKP,
		AkhirSKP,TglSKP,TglDaftar,LastSKP,ObyekBadanNo,dbo.REP(Jenis) AS JNS,(select top 1
		Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,UsahaBadan,Kecamatan,
		TglCetakSTNK,Cylinder,NopolEks,Warna,Jenis + ' ' + (select top 1 JenisKendaraan
		from MsJenisKendaraan k where k.Jenis = d.Jenis) AS DET_JENIS,RodaKend,TglHapus,
		KeteranganBlokir,GroupBlokir,NamaBadan,KodeRekening,TglSTNK,SdSTNK,PlatID,NoBPKB,
		NoSTNKB,DaftarSTNK,Mesin,Rangka,vw_al_usaha INTO #n FROM vw_obyekbadan d WHERE
		ObyekBadanID IN (select ObyekBadanID from #n2)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,Jenis,TglDaftar,LastSKP AS KohirID,UsahaBadan,
		dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,WPID,PEMILIK,RodaKend,
		GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS TGL_TTP,
		DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,NMPER,
		RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,ThnBuat,Cylinder,NopolEks,Warna,MERK,isnull((select top 1 NamaTarif
		from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #n t
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#n') DROP TABLE #n
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#n2')DROP TABLE #n2 end
----------------------------------- H : Habis Masa STNK -----------------------------------
else if @tgl = 'H' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#h') DROP TABLE #h
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#h2')DROP TABLE #h2
	if @thn = year(getdate()) and @bln = '0' begin SET @b2 = month(getdate()) end
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis) AS JNS,
		(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,Jenis + ' ' +
		(select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis = d.Jenis) AS
	DET_JENIS,ObyekBadanNo INTO #h FROM MsWPData d WHERE Jenis LIKE @jn AND KecamatanBadan
		LIKE @kec AND KelurahanBadan LIKE @kel AND SdSTNK is not null AND TglSTNK is not
		null AND Insidentil='N' AND ((year(SdSTNK) = @thn and month(SdSTNK) <= @b2) or
		year(SdSTNK) < @thn) AND MerkID LIKE @merk + '%' AND PlatID IN (@H,@K,@M)
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,Cylinder,PlatID INTO #h2 FROM vw_obyekbadan WHERE left(KodeRekening,8)
		= @pkb AND WPID IN (select WPID from #h) AND RodaKend IN (@a,@b)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,UsahaBadan,
		dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,PEMILIK,RodaKend,
		GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS TGL_TTP,
		DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,NMPER,
		RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,t.ThnBuat,Cylinder,NopolEks,Warna,MERK,isnull((select top 1 NamaTarif
		from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #h2 b LEFT JOIN #h t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#h') DROP TABLE #h
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#h2')DROP TABLE #h2 end
----------------------------------- F : Periode Habis STNK --------------------------------
else if @tgl = 'F' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#f') DROP TABLE #f
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#f2')DROP TABLE #f2
	if @thn = year(getdate()) and @bln = '0' begin SET @b2 = month(getdate()) end
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis) AS JNS,
		(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,Jenis + ' ' +
		(select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis = d.Jenis) AS
	DET_JENIS,ObyekBadanNo INTO #f FROM MsWPData d WHERE Jenis LIKE @jn AND KecamatanBadan
		LIKE @kec AND KelurahanBadan LIKE @kel AND (month(SdSTNK) between @b1 and @b2) AND
	year(SdSTNK) = @thn AND SdSTNK is not null AND TglSTNK is not null AND Insidentil='N'
		AND MerkID LIKE @merk + '%' AND PlatID IN (@H,@K,@M)
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,Cylinder,PlatID INTO #f2 FROM vw_obyekbadan WHERE left(KodeRekening,8)
		= @pkb AND WPID IN (select WPID from #f) AND RodaKend IN (@a,@b)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,PEMILIK,
		RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS
		TGL_TTP,DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,
		NMPER,RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,t.ThnBuat,Cylinder,NopolEks,Warna,MERK,isnull((select top 1 NamaTarif
		from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #f2 b LEFT JOIN #f t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#f') DROP TABLE #f
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#f2')DROP TABLE #f2 end
----------------------------------- A : Jadwal Sah STNK -----------------------------------
else if @tgl = 'A' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#a') DROP TABLE #a
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#a2')DROP TABLE #a2
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis) AS JNS,
		(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,Jenis + ' ' +
		(select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis = d.Jenis) AS
		DET_JENIS,ObyekBadanNo,isnull(isnull(isnull(isnull(AkhirSKP,AwalSKP),SdSTNK),TglSTNK),
		TglPengesahan) AS Tgl INTO #a FROM MsWPData d WHERE Jenis LIKE @jn AND KecamatanBadan
	LIKE @kec AND KelurahanBadan LIKE @kel AND MerkID LIKE @merk + '%' AND Insidentil='N' AND
		PlatID IN (@H,@K,@M) AND (month(isnull(isnull(isnull(isnull(AkhirSKP,AwalSKP),SdSTNK),
		TglSTNK),TglPengesahan)) between @b1 and @b2) DELETE FROM #a WHERE year(Tgl) > @thn
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,Cylinder,PlatID INTO #a2 FROM vw_obyekbadan WHERE left(KodeRekening,8)
		= @pkb AND WPID IN (select WPID from #a) AND RodaKend IN (@a,@b)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,PEMILIK,
		RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS
		TGL_TTP,DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,
		NMPER,RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,t.ThnBuat,Cylinder,NopolEks,Warna,MERK,isnull((select top 1 NamaTarif
		from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #a2 b LEFT JOIN #a t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#a') DROP TABLE #a
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#a2')DROP TABLE #a2 end
----------------------------------- G : Pengesahan STNK -----------------------------------
else if @tgl = 'G' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#g') DROP TABLE #g
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#g2')DROP TABLE #g2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#g3')DROP TABLE #g3
	if @thn = year(getdate()) and @bln = '0' begin SET @b2 = month(getdate()) end
	SELECT DISTINCT TglBayar,WPID INTO #g3 FROM vw_penetapanomzet WHERE year(TglBayar) =
		@thn AND (month(TglBayar) between @b1 and @b2) AND left(KodeRekening,8) = @pkb
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis) AS JNS,
		(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,Jenis + ' ' +
		(select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis = d.Jenis) AS
		DET_JENIS,ObyekBadanNo,(select top 1 TglBayar from #g3 o where o.WPID = d.WPID)
		AS Sah INTO #g FROM MsWPData d WHERE Jenis LIKE @jn AND KecamatanBadan LIKE @kec
		AND KelurahanBadan LIKE @kel AND WPID IN (select distinct WPID from #g3) AND
		Insidentil='N' AND SdSTNK is not null AND TglSTNK is not null AND MerkID LIKE
		@merk + '%' AND PlatID IN (@H,@K,@M)
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,Cylinder,PlatID INTO #g2 FROM vw_obyekbadan WHERE left(KodeRekening,8)
		= @pkb AND WPID IN (select WPID from #g) AND RodaKend IN (@a,@b)
	SELECT ObyekBadanID,AwalSKP,Sah AS AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,PEMILIK,
	RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS TGL_TTP,
		DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,NMPER,
		RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,t.ThnBuat,Cylinder,NopolEks,Warna,MERK,isnull((select top 1 NamaTarif
		from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #g2 b LEFT JOIN #g t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#g') DROP TABLE #g
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#g2')DROP TABLE #g2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#g3')DROP TABLE #g3 end
----------------------------------- O : Blokir Kendaraan ----------------------------------
else if @tgl = 'O' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#o') DROP TABLE #o
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#o2')DROP TABLE #o2
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis) AS JNS,
		(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,Jenis + ' ' +
		(select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis = d.Jenis) AS
	DET_JENIS,ObyekBadanNo INTO #o FROM MsWPData d WHERE Jenis LIKE @jn AND KecamatanBadan
		LIKE @kec AND KelurahanBadan LIKE @kel AND ((year(TglPenghapusan) = @thn and
		month(TglPenghapusan) <= @b2) or year(TglPenghapusan) < @thn) AND TglPenghapusan
		is not null AND Insidentil='N' AND MerkID LIKE @merk + '%' AND PlatID IN (@H,@K,@M)
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,Cylinder,PlatID INTO #o2 FROM vw_obyekbadan WHERE left(KodeRekening,8)
		= @pkb AND WPID IN (select WPID from #o) AND RodaKend IN (@a,@b)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,PEMILIK,
		RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS TGL_DAFT,TglSKP AS
	TGL_TTP,DET_JENIS,vw_al_usaha AS ALAMAT,NamaBadan AS DET_NAMA,KodeRekening AS NOREK,
		NMPER,RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
		TglCetakSTNK,t.ThnBuat,Cylinder,NopolEks,Warna,MERK,isnull((select top 1 NamaTarif
		from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #o2 b LEFT JOIN #o t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#o') DROP TABLE #o
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#o2')DROP TABLE #o2 end
----------------------------------- L : Kepemilikan --------------------------------------
if @tgl = 'L' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#l') DROP TABLE #l
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#l2')DROP TABLE #l2
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,dbo.REP(Jenis) AS JNS,ObyekBadanNo,
		(case when datepart(year,TglPengesahan) < ThnBuat then ThnBuat else
			datepart(year,TglPengesahan) end) AS TGL INTO #l FROM MsWPData
		WHERE Insidentil = 'N' AND KecamatanBadan LIKE @kec AND KelurahanBadan LIKE
		@kel AND Jenis LIKE @jn AND PlatID IN (@H,@K,@M) AND MerkID LIKE @merk + '%'
		AND (case when datepart(year,TglPengesahan) < ThnBuat then ThnBuat else
			datepart(year,TglPengesahan) end) <= @thn
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,GroupBlokir,
		KeteranganBlokir,TglHapus,vw_al_usaha,NopolEks,ObyekBadanID,UsahaBadan,Warna,
		NamaBadan,KodeRekening,TglSTNK,SdSTNK,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,
	TglCetakSTNK,Cylinder,PlatID,BBMID,GunaID INTO #l2 FROM vw_obyekbadan WHERE RodaKend
		IN (@a,@b) AND left(KodeRekening,8) = @pkb AND WPID IN (select WPID from #l)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,t.WPID,
		@pm AS PEMILIK,RodaKend,GroupBlokir,KeteranganBlokir,TglHapus,TglDaftar AS
		TGL_DAFT,TglSKP AS TGL_TTP,t.Jenis + ' ' + (select top 1 JenisKendaraan from
		MsJenisKendaraan j where t.Jenis = j.Jenis) AS DET_JENIS,vw_al_usaha AS ALAMAT,
		NamaBadan AS DET_NAMA,KodeRekening AS NOREK,@sk AS NMPER,RodaKend AS KET1,
		TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,TglCetakSTNK,
		t.ThnBuat,Cylinder,NopolEks,Warna,(select top 1 Merk from MsMerk m where m.MerkID
		= t.MerkID) AS MERK,isnull((select top 1 NamaTarif from MsTarifKompleks w where
		w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and w.JenisTarif
		= t.JNS),'') AS TIPE,isnull((select top 1 BBM from MsBBM a where a.BBMID =
		b.BBMID),'') AS BBM,isnull((select top 1 NilaiJual from MsTarifKompleks w where
		w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and w.JenisTarif
		= t.JNS),0) AS NJKB,isnull((select top 1 NilaiTarif * (case when PlatID='H' then
		1.5/100 else 1/100 * (case when PlatID='M' then 1 else (case when GunaID <> '01'
		then 1 else (select (case when UmumID='UO' or UmumID is null then UmOrg else
		UmBrg end) / 100 from MsPlat p where p.PlatID = b.PlatID) end) end) end) from
		MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0) AS NPKB,@jb AS JAB_BUAT,@nm AS NM_BUAT,
		@np AS NIP_BUAT FROM #l2 b LEFT JOIN #l t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#l') DROP TABLE #l
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#l2')DROP TABLE #l2 end
----------------------------------- U : Data Tunggakan ------------------------------------
else if @tgl in ('U','2') begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#s1')DROP TABLE #s1
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#s2')DROP TABLE #s2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u') DROP TABLE #u
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u2')DROP TABLE #u2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u3')DROP TABLE #u3
	if @thn = year(getdate()) and @bln = '0' begin SET @b2 = month(getdate()) end
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis)
		AS JNS,(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,
	Jenis+' '+ (select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis =
	d.Jenis) AS DET_JENIS,ObyekBadanNo INTO #u FROM MsWPData d WHERE Jenis LIKE @jn
		AND KecamatanBadan LIKE @kec AND KelurahanBadan LIKE @kel AND ((year(AkhirSKP)
		= @thn and month(AkhirSKP) <= @b2) or year(AkhirSKP) < @thn) AND Insidentil='N'
		AND AkhirSKP is not null AND MerkID LIKE @merk + '%' AND PlatID IN (@H,@K,@M)
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,vw_al_usaha,
		(case when ltrim(rtrim(NoTelpBadan))='-' then '' else NoTelpBadan end)AS Telp,
		(case when ltrim(rtrim(NoFaxBadan)) ='-' then '' else NoFaxBadan end) AS Fax,
	NopolEks,ObyekBadanID,UsahaBadan,Warna,NamaBadan,KodeRekening,SdSTNK,Mesin,Rangka,
		PlatID,isnull(GunaID,'02') AS GunaID INTO #u2 FROM vw_obyekbadan WHERE left(
		KodeRekening,8)=@pkb AND WPID IN (select WPID from #u) AND RodaKend IN (@a,@b)
	SELECT convert(dec(18,2),isnull((select top 1 NilaiTarif from MsTarifKompleks k
		left join MsJenisTarif j on k.JenisTarif = j.JenisTarif where k.NamaTarif =
		'12 bulan' and j.NamaTarif = v.NamaJenisPendapatan),0)) AS SWD,u.WPID INTO #u3
		FROM #u2 u LEFT JOIN vw_obyekbadan v ON left(v.KodeRekening,11)='4.9.9.02.01'
		AND u.WPID = v.WPID
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,TglDaftar,LastSKP AS KohirID,
		UsahaBadan,Warna,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok AS LokasiKend,
		t.WPID,(case when @tgl = 'U' then PEMILIK else isnull((select KotaPropID from
		MsKecamatan c where b.Kecamatan = c.Kecamatan),'') end) AS PEMILIK,RodaKend,
		DET_JENIS,vw_al_usaha,NamaBadan,KodeRekening AS NOREK,NopolEks,NMPER,RodaKend
		AS KET1,SdSTNK,PlatID,Mesin,Rangka,t.ThnBuat,MERK,
	dbo.HITGK(ObyekBadanNo,PlatID,GunaID,AwalSKP,'',isnull((select top 1 TarifID
	from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),isnull((select top 1 NilaiTarif from
		MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),'P') AS POKOK,
	dbo.HITGK(ObyekBadanNo,PlatID,GunaID,AwalSKP,'',isnull((select top 1 TarifID
	from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),isnull((select top 1 NilaiTarif from
		MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),'D') AS DENDA,Telp +' '+ Fax AS TELP,
		convert(dec(18,2),isnull((select SWD from #u3 s where s.WPID = b.WPID),0) *
		(case when (datediff(day,AwalSKP,convert(date,getdate()))/365) > 5 then 5 else
		(case when (datediff(day,AwalSKP,convert(date,getdate()))/365) = 0 then 1 else
	(datediff(day,AwalSKP,convert(date,getdate()))/365) end) end)) AS SWD,(case when
		@tgl = '2' then '' else isnull((select top 1 NamaTarif from MsTarifKompleks
		w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat
		and w.JenisTarif = t.JNS),'') end) AS TIPE,@jb AS JAB,@nm AS NM,@np AS NIP
		INTO #s1 FROM #u2 b LEFT JOIN #u t ON b.WPID = t.WPID
	SELECT year(AkhirSKP) AS Tahun,count(ObyekBadanNo) AS Fisik,sum(convert(dec(18,0),
		POKOK)) AS P,sum(convert(dec(18,0),DENDA)) AS D,(case when left(DET_JENIS,1)='B'
		then 'Mobil Bus' else (case when left(DET_JENIS,1)='C' then 'Mobil Barang' else
		substring(DET_JENIS,5,50) end) end) AS Jenis,sum(convert(dec(18,0),POKOK)) +
	sum(convert(dec(18,0),DENDA)) AS Jml INTO #s2 FROM #s1 GROUP BY AkhirSKP,DET_JENIS
		ORDER BY year(AkhirSKP),DET_JENIS
	SELECT @sk AS Wilayah,Tahun,Jenis,sum(Fisik) AS Fisik,sum(P) AS Pokok,sum(D) AS
		Denda,sum(Jml) AS Jumlah FROM #s2 GROUP BY Tahun,Jenis ORDER BY Tahun,Jenis
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#s1')DROP TABLE #s1
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#s2')DROP TABLE #s2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u') DROP TABLE #u
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u2')DROP TABLE #u2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#u3')DROP TABLE #u3 end
----------------------------------- 3 : Data Teguran ------------------------------------
else if @tgl = '3' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#t') DROP TABLE #t
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#t2')DROP TABLE #t2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#t3')DROP TABLE #t3
	if @thn = year(getdate()) and @bln = '0' begin SET @b2 = month(getdate()) end
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,@pm AS PEMILIK,@sk AS NMPER,dbo.REP(Jenis)
		AS JNS,(select top 1 Merk from MsMerk m where m.MerkID = d.MerkID) AS MERK,
	Jenis+' '+ (select top 1 JenisKendaraan from MsJenisKendaraan k where k.Jenis =
	d.Jenis) AS DET_JENIS,ObyekBadanNo INTO #t FROM MsWPData d WHERE Jenis LIKE @jn
		AND KecamatanBadan LIKE @kec AND KelurahanBadan LIKE @kel AND Insidentil='N'
		AND AkhirSKP is not null AND MerkID LIKE @merk + '%' AND PlatID IN (@H,@K,@M)
		AND WPID IN (select WPID from Penagihan where year(TglTeguran) = @thn and
		(month(TglTeguran) between @b1 and @b2))
	SELECT WPID,AwalSKP,AkhirSKP,TglSKP,TglDaftar,LastSKP,Kecamatan,RodaKend,vw_al_usaha,
		(case when ltrim(rtrim(NoTelpBadan))='-' then '' else NoTelpBadan end)AS Telp,
		(case when ltrim(rtrim(NoFaxBadan)) ='-' then '' else NoFaxBadan end) AS Fax,
	NopolEks,ObyekBadanID,UsahaBadan,Warna,NamaBadan,KodeRekening,SdSTNK,Mesin,Rangka,
		PlatID,isnull(GunaID,'02') AS GunaID INTO #t2 FROM vw_obyekbadan WHERE left(
		KodeRekening,8)=@pkb AND WPID IN (select WPID from #t) AND RodaKend IN (@a,@b)
	SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,t.Jenis,(select TglTeguran from
		Penagihan p where p.PenagihanID = c.PenagihanID) AS TglDaftar,LastSKP
		AS KohirID,UsahaBadan,Warna,dbo.VNP(ObyekBadanNo) AS ObyekBadanNo,@lok
		AS LokasiKend,t.WPID,PEMILIK,RodaKend,DET_JENIS,vw_al_usaha,NamaBadan,
		KodeRekening AS NOREK,NopolEks,NMPER,RodaKend AS KET1,(select MasaAkhir
		from Penagihan p where p.PenagihanID = c.PenagihanID) AS SdSTNK,PlatID,
		Mesin,(select Nama from Penagihan p left join MsPegawai m on p.Petugas
		= m.PegawaiID where p.PenagihanID = c.PenagihanID) AS Rangka,t.ThnBuat,
		MERK,isnull((select PokokPKB + PokokBBN from Penagihan p
			where p.PenagihanID = c.PenagihanID),0) AS POKOK,
		isnull((select DendaPKB + DendaBBN from Penagihan p
			where p.PenagihanID = c.PenagihanID),0) AS DENDA,
		Telp + ' ' + Fax AS TELP,
		isnull((select PokokSWD + DendaSWD from Penagihan p
			where p.PenagihanID = c.PenagihanID),0) AS SWD,
		isnull((select top 1 NamaTarif from MsTarifKompleks w where w.MerkID
			= t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and
			w.JenisTarif = t.JNS),'') AS TIPE,@jb AS JAB,@nm AS NM,@np AS
			NIP FROM ((#t2 b LEFT JOIN #t t ON b.WPID = t.WPID) LEFT JOIN
			Penagihan c ON b.WPID = c.WPID)
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#t') DROP TABLE #t
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#t2')DROP TABLE #t2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#t3')DROP TABLE #t3 end
----------------------------------- @ : Data Proyeksi ------------------------------------
else if @tgl = '@' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#x') DROP TABLE #x
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#x2')DROP TABLE #x2
	if @thn = year(getdate()) and @bln = '0' begin SET @b2 = month(getdate()) end
	SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,dbo.REP(Jenis) AS JNS,ObyekBadanNo INTO #x
		FROM MsWPData d WHERE KecamatanBadan LIKE @kec AND KelurahanBadan LIKE @kel
		AND ((year(AkhirSKP)=@thn and month(AkhirSKP)<=@b2) or year(AkhirSKP)<@thn)
		AND Insidentil='N' AND AkhirSKP is not null
	SELECT WPID,AwalSKP,AkhirSKP,LastSKP,ObyekBadanID,KodeRekening,PlatID,
		isnull(GunaID,'02') AS GunaID INTO #x2 FROM vw_obyekbadan WHERE
		left(KodeRekening,8)=@pkb AND WPID IN (select WPID from #x)
	SELECT ObyekBadanID,t.Jenis,LastSKP AS KohirID,dbo.VNP(ObyekBadanNo) AS OBN,
	dbo.HITGK(ObyekBadanNo,PlatID,GunaID,AwalSKP,'',isnull((select top 1 TarifID
	from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),isnull((select top 1 NilaiTarif from
		MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),'P') AS POKOK,
	dbo.HITGK(ObyekBadanNo,PlatID,GunaID,AwalSKP,'',isnull((select top 1 TarifID
	from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),isnull((select top 1 NilaiTarif from
		MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat
		= t.ThnBuat and w.JenisTarif = t.JNS),0),'D') AS DENDA
		FROM #x2 b LEFT JOIN #x t ON b.WPID = t.WPID
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#x') DROP TABLE #x
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#x2')DROP TABLE #x2 end
END commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK_DM]
(@tgl char(1),@bln1 varchar(50),@idbuat varchar(3),@rk varchar(3),@kota varchar(50),
@par varchar(10),@kec varchar(5),@kel varchar(3),@lok varchar(100),@bln varchar(2),
@thn varchar(4),@nama varchar(50),@nip varchar(50),@jab varchar(50),@jr varchar(8),
@pkb varchar(8),@pem varchar(50),@tnk char(1),@merk char(2),@tipe varchar(100))
AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p') DROP TABLE #p
DECLARE @b1 varchar(2),@b2 varchar(2),@r1 varchar(9),@r2 varchar(9),@sk varchar(50),
@H char(1),@K char(1),@M char(1) SET @H = 'H' SET @K = 'K' SET @M = 'M'
IF @tnk <> '0' BEGIN if @tnk='H' begin SET @K='H' SET @M='H' end else if @tnk='K' begin
	SET @H='K' SET @M='K' end else if @tnk='M' begin SET @K='M' SET @H='M' end END
SET @r1 = (case when @rk in ('2','4') then @rk else 2 end)
SET @r2 = (case when @rk in ('2','4') then @rk else 4 end)
SET @sk = isnull((select top 1 Singkat from MsKotaProp where KotaPropID = @par),'')
if @bln='0' begin SET @b1='1' SET @b2='12' end
if @bln<>'0' begin SET @b1=@bln SET @b2=@b1 end
SELECT Jenis,convert(datetime,convert(date,DateUpdHist)) AS TGL,ObyekBadanNo AS NOPOL,
	Kecamatan,WPID,@sk AS NMPER,(case when left(Jenis,1)='D' then 2 else 4 end) AS RODA,
	KecamatanBadan,vw_al_usaha,NamaBadan,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,
	Mesin,Rangka,TglCetakSTNK,ThnBuat,Cylinder,NopolEks,Warna,MerkID,@pem AS PEMILIK,
	isnull((select top 1 NamaTarif from MsTarifKompleks w where w.MerkID = t.MerkID and
	w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and w.JenisTarif = dbo.REP(t.Jenis)),'')
	AS TIPE,@jab AS JAB_BUAT,@nama AS NM_BUAT,@nip AS NIP_BUAT INTO #p FROM vw_history t
	WHERE Jenis LIKE (case when @rk in ('0','2','4') then '' else @rk end) + '%' AND
	KecamatanBadan LIKE @kec AND left(vw_histid,2)='m' + @tgl AND LokKelID LIKE @kel
	AND PlatID IN (@H,@K,@M) AND MerkID LIKE @merk + '%'
UPDATE #p SET NopolEks=dbo.VNP(NopolEks) UPDATE #p SET NOPOL=dbo.VNP(NOPOL)
if @tgl = 'S' begin ------------------ S : Mutasi Masuk
SELECT DISTINCT 0 AS ObyekBadanID,null AS AwalSKP,null AS AkhirSKP,null AS TglSKP,p.Jenis,
	TGL AS DateUpdHist,'' AS KohirID,'' AS UsahaBadan,(case when a.NopolEks = p.NOPOL then
	a.ObyekBadanNo else p.NOPOL end) AS ObyekBadanNo,@lok AS LokasiKend,p.WPID,PEMILIK,
	p.RODA AS RodaKend,p.KecamatanBadan,p.Jenis + ' ' + (select top 1 JenisKendaraan from
		MsJenisKendaraan jk where p.Jenis = jk.Jenis) AS DET_JENIS,p.vw_al_usaha AS ALAMAT,
	p.NamaBadan AS DET_NAMA,'' AS NOREK,NMPER,p.TglSTNK,p.SdSTNK,p.PlatID,p.NoBPKB,p.NoSTNKB,
	p.DaftarSTNK,p.Mesin,p.Rangka,p.TglCetakSTNK,p.ThnBuat,p.Cylinder,p.NopolEks,
	isnull(replace(((case when left(p.NopolEks,2) <> left(NOPOL,2) then 'Luar Propinsi'
	else (select Kota from MsKotaProp where KotaPropID = (select top 1 left(KotaBadan,2)
	+ left(KecamatanBadan,2) from MsHistory where HistID='mk1' and ObyekBadanNo =
	replace(p.NopolEks,' ',''))) end)),'Kabupaten ','Kab '),'') AS Warna,
	(select top 1 Merk from MsMerk m where m.MerkID = p.MerkID) AS MERK,p.TIPE,JAB_BUAT,
	NM_BUAT,NIP_BUAT FROM #p p LEFT JOIN MsWPData a ON p.NOPOL = a.NopolEks AND p.WPID
	= a.WPID WHERE year(TGL) = @thn AND p.RODA IN (@r1,@r2) AND (month(TGL) between @b1
	and @b2) end else begin ------------------ K : Mutasi Keluar
SELECT DISTINCT 0 AS ObyekBadanID,null AS AwalSKP,null AS AkhirSKP,null AS TglSKP,Jenis,TGL
	AS DateUpdHist,'' AS KohirID,'' AS UsahaBadan,NOPOL AS ObyekBadanNo,@lok AS LokasiKend,
	WPID,PEMILIK,RODA AS RodaKend,KecamatanBadan,Jenis + ' ' + (select top 1 JenisKendaraan
	from MsJenisKendaraan j where j.Jenis = p.Jenis) AS DET_JENIS,vw_al_usaha AS ALAMAT,
	NamaBadan AS DET_NAMA,'' AS NOREK,NMPER,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,
	Mesin,Rangka,TglCetakSTNK,ThnBuat,Cylinder,NopolEks,
	isnull(replace(((case when (select KotaBadan from MsWPData a where a.WPID = p.WPID) =
	(select propid+'00' from vw_header) then (select Kota from MsKotaProp where KotaPropID
	= (select left(KotaBadan,2) + left(KecamatanBadan,2) from MsWPData a where a.WPID =
	p.WPID)) else (select Kota from MsKota where KotaID = (select KotaBadan from MsWPData
	a where a.WPID = p.WPID)) end)),'Kabupaten ','Kab '),'') AS Warna,
	(select top 1 Merk from MsMerk m where m.MerkID = p.MerkID) AS MERK,p.TIPE,JAB_BUAT,
	NM_BUAT,NIP_BUAT FROM #p p WHERE RODA IN (@r1,@r2) AND year(TGL)=@thn AND (month(TGL)
	between @b1 and @b2) end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p') DROP TABLE #p commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK_DS]
(@tgl char(1),@bln1 varchar(50),@idbuat varchar(3),@rk varchar(3),@kota varchar(50),
@par varchar(10),@kec varchar(5),@kel varchar(3),@lok varchar(100),@bln varchar(2),
@thn varchar(4),@nama varchar(50),@nip varchar(50),@jab varchar(50),@jr varchar(8),
@pkb varchar(8),@pem varchar(50),@tnk char(1),@merk char(2),@tipe varchar(100)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#n') DROP TABLE #n
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#s') DROP TABLE #s
DECLARE @b1 varchar(2),@b2 varchar(2),@r1 varchar(9),@r2 varchar(9),@sk varchar(50),
@H char(1),@K char(1),@M char(1) SET @H = 'H' SET @K = 'K' SET @M = 'M'
IF @tnk <> '0' BEGIN if @tnk='H' begin SET @K='H' SET @M='H' end else if @tnk='K' begin
	SET @H='K' SET @M='K' end else if @tnk='M' begin SET @K='M' SET @H='M' end END
SET @r1 = (case when @rk in ('2','4') then @rk else 2 end)
SET @r2 = (case when @rk in ('2','4') then @rk else 4 end)
SET @sk = isnull((select top 1 Singkat from MsKotaProp where KotaPropID = @par),'')
if @bln='0' begin SET @b1='1' SET @b2='12' end if @bln<>'0' begin SET @b1=@bln SET @b2=@b1 end
SELECT WPID,ObyekBadanNo,Jenis,PlatID,NoBPKB,KecamatanBadan,NamaBadan,NopolEks,Warna,NoSTNKB,
	(case when left(Jenis,1)='D' then 2 else 4 end) AS RODA,TglCetakSTNK,DaftarSTNK,Cylinder
TglSTNK,SdSTNK,Mesin,Rangka,ThnBuat,Cylinder,MerkID,Tipe,AlamatBadan,TglPengesahan AS TglSKP
	INTO #n FROM MsHistory t WHERE Jenis LIKE (case when @rk in ('0','2','4') then '' else @rk
	end)+'%' AND KelurahanBadan LIKE @kel AND KecamatanBadan LIKE @kec AND left(HistID,2)='pr'
	AND PlatID IN (@H,@K,@M) AND MerkID LIKE @merk+'%' AND (case when left(Jenis,1)='D' then
	2 else 4 end) IN (@r1,@r2) AND (month(TglCetakSTNK) between @b1 and @b2) AND
	year(TglCetakSTNK) = @thn
SELECT DISTINCT 0 AS ObyekBadanID,null AS AwalSKP,null AS AkhirSKP,TglSKP,Jenis,null
	AS DateUpdHist,'' AS KohirID,'' AS UsahaBadan,TglSTNK,SdSTNK,TglCetakSTNK,PlatID,NoBPKB,
	ObyekBadanNo,@lok AS LokasiKend,WPID,@pem AS PEMILIK,RODA AS RodaKend,KecamatanBadan,Jenis
	+ ' ' + (select top 1 JenisKendaraan from MsJenisKendaraan j where j.Jenis = t.Jenis) AS
	DET_JENIS,NamaBadan AS DET_NAMA,'' AS NOREK,@sk AS NMPER,NoSTNKB,DaftarSTNK,Mesin,Rangka,
	isnull((select top 1 vw_al_usaha from vw_history v where v.WPID = t.WPID),AlamatBadan) AS
ALAMAT,ThnBuat,Cylinder,dbo.VNP(NopolEks) AS NopolEks,Warna,(select top 1 Merk from MsMerk m
	where m.MerkID = t.MerkID) AS MERK,isnull((select top 1 NamaTarif from MsTarifKompleks w
	where w.MerkID = t.MerkID and w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and w.JenisTarif
	= dbo.REP(t.Jenis)),'') AS TIPE,dbo.VNP(ObyekBadanNo) AS OBN,@jab AS JAB_BUAT,@nama AS
	NM_BUAT,@nip AS NIP_BUAT INTO #s FROM #n t if @tgl = 'X' begin
----------------------------------- X : Data STNK Baru -----------------------------------
SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,Jenis,DateUpdHist,KohirID,UsahaBadan,OBN AS
	ObyekBadanNo,LokasiKend,WPID,PEMILIK,RodaKend,KecamatanBadan,DET_JENIS,ALAMAT,DET_NAMA,
	NOREK,NMPER,TglSTNK,SdSTNK,PlatID,NoBPKB,NoSTNKB,DaftarSTNK,Mesin,Rangka,TglCetakSTNK,
	ThnBuat,Cylinder,NopolEks,Warna,MERK,TIPE,JAB_BUAT,NM_BUAT,NIP_BUAT FROM #s WHERE
	datediff(month,TglSKP,TglCetakSTNK) between 0 and 6 end else if @tgl = 'W' begin
----------------------------------- W : Pencetakan STNK -----------------------------------
SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,Jenis,DateUpdHist AS TglDaftar,KohirID,
	UsahaBadan,OBN AS ObyekBadanNo,LokasiKend,WPID,PEMILIK,RodaKend,null AS GroupBlokir,
	'' AS KeteranganBlokir,null AS TglHapus,DateUpdHist AS TGL_DAFT,null AS TGL_TTP,
	DET_JENIS,ALAMAT,DET_NAMA,NOREK,NMPER,RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,
	NoSTNKB,DaftarSTNK,Mesin,Rangka,TglCetakSTNK,ThnBuat,Cylinder,NopolEks,Warna,MERK,
	TIPE,JAB_BUAT,NM_BUAT,NIP_BUAT FROM #s end else begin
----------------------------------- Y : STNK Perpanjangan -----------------------------------
SELECT ObyekBadanID,AwalSKP,AkhirSKP,TglSKP,Jenis,DateUpdHist AS TglDaftar,KohirID,
	UsahaBadan,OBN AS ObyekBadanNo,LokasiKend,WPID,PEMILIK,RodaKend,null AS GroupBlokir,
	'' AS KeteranganBlokir,null AS TglHapus,DateUpdHist AS TGL_DAFT,null AS TGL_TTP,
	DET_JENIS,ALAMAT,DET_NAMA,NOREK,NMPER,RodaKend AS KET1,TglSTNK,SdSTNK,PlatID,NoBPKB,
	NoSTNKB,DaftarSTNK,Mesin,Rangka,TglCetakSTNK,ThnBuat,Cylinder,NopolEks,Warna,MERK,
TIPE,JAB_BUAT,NM_BUAT,NIP_BUAT FROM #s WHERE TglCetakSTNK >= dateadd(year,5,TglSKP) end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#n') DROP TABLE #n
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#s') DROP TABLE #s
commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK_JENIS]
(@tgl char(1),@bln1 varchar(50),@idbuat varchar(3),@rk varchar(3),@kota varchar(50),
@par varchar(10),@kec varchar(5),@kel varchar(3),@lok varchar(100),@bln varchar(2),
@thn varchar(4),@nm varchar(50),@np varchar(50),@jb varchar(50),@jr varchar(8),@pkb
varchar(8),@pm varchar(50),@tnk char(1),@merk char(2),@tipe varchar(100)) AS begin tran
-------------------------------- J : Jumlah per Jenis --------------------------------
IF @tgl = 'J' BEGIN
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#j') DROP TABLE #j
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#j2')DROP TABLE #j2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#j3')DROP TABLE #j3
	SELECT DISTINCT right(KotaPropID,2) AS Kec,KendaraanID AS Jns INTO #j
		FROM MsKotaProp CROSS JOIN MsKendaraan WHERE KendaraanID NOT IN ('K','P')
	SELECT WPID,left(Jenis,1) AS Jns,left(KecamatanBadan,2) AS Kec,Jenis,PlatID
		INTO #j2 FROM MsWPData WHERE Jenis IS NOT NULL AND Insidentil = 'N' AND
		PlatID LIKE '%'+replace(@kota,'0','')
	SELECT count(WPID) AS N,Jns,Kec,Jenis,PlatID INTO #j3 FROM #j2 GROUP BY Jns,
	Kec,Jenis,PlatID SELECT DISTINCT Jenis,@jb AS JAB,@nm AS NM,@np AS NIP,
	(select JenisKendaraan from MsJenisKendaraan k where k.Jenis = t.Jenis) AS JK,
	isnull((select sum(N)from #j3 j where Kec='71' and j.Jenis = t.Jenis),0)AS s71,
	isnull((select sum(N)from #j3 j where Kec='72' and j.Jenis = t.Jenis),0)AS s72,
	isnull((select sum(N)from #j3 j where Kec='01' and j.Jenis = t.Jenis),0)AS s01,
	isnull((select sum(N)from #j3 j where Kec='02' and j.Jenis = t.Jenis),0)AS s02,
	isnull((select sum(N)from #j3 j where Kec='03' and j.Jenis = t.Jenis),0)AS s03,
	isnull((select sum(N)from #j3 j where Kec='04' and j.Jenis = t.Jenis),0)AS s04,
	isnull((select sum(N)from #j3 j where Kec='05' and j.Jenis = t.Jenis),0)AS s05,
	isnull((select sum(N)from #j3 j where Kec='06' and j.Jenis = t.Jenis),0)AS s06,
	isnull((select sum(N)from #j3 j where Kec='07' and j.Jenis = t.Jenis),0)AS s07,
	isnull((select sum(N)from #j3 j where Kec='08' and j.Jenis = t.Jenis),0)AS s08,
	(select Singkat from MsKotaProp where KotaPropID like '%71') AS n71,
	(select Singkat from MsKotaProp where KotaPropID like '%72') AS n72,
	(select Singkat from MsKotaProp where KotaPropID like '%01') AS n01,
	(select Singkat from MsKotaProp where KotaPropID like '%02') AS n02,
	(select Singkat from MsKotaProp where KotaPropID like '%03') AS n03,
	(select Singkat from MsKotaProp where KotaPropID like '%04') AS n04,
	(select Singkat from MsKotaProp where KotaPropID like '%05') AS n05,
	(select Singkat from MsKotaProp where KotaPropID like '%06') AS n06,
	(select Singkat from MsKotaProp where KotaPropID like '%07') AS n07,
	(select Singkat from MsKotaProp where KotaPropID like '%08') AS n08
	FROM #j3 t union SELECT DISTINCT 'X',@jb,@nm,@np,'TOTAL',
	isnull((select sum(N)from #j3 where Kec='71'),0),
	isnull((select sum(N)from #j3 where Kec='72'),0),
	isnull((select sum(N)from #j3 where Kec='01'),0),
	isnull((select sum(N)from #j3 where Kec='02'),0),
	isnull((select sum(N)from #j3 where Kec='03'),0),
	isnull((select sum(N)from #j3 where Kec='04'),0),
	isnull((select sum(N)from #j3 where Kec='05'),0),
	isnull((select sum(N)from #j3 where Kec='06'),0),
	isnull((select sum(N)from #j3 where Kec='07'),0),
	isnull((select sum(N)from #j3 where Kec='08'),0),
	(select Singkat from MsKotaProp where KotaPropID like '%71'),
	(select Singkat from MsKotaProp where KotaPropID like '%72'),
	(select Singkat from MsKotaProp where KotaPropID like '%01'),
	(select Singkat from MsKotaProp where KotaPropID like '%02'),
	(select Singkat from MsKotaProp where KotaPropID like '%03'),
	(select Singkat from MsKotaProp where KotaPropID like '%04'),
	(select Singkat from MsKotaProp where KotaPropID like '%05'),
	(select Singkat from MsKotaProp where KotaPropID like '%06'),
	(select Singkat from MsKotaProp where KotaPropID like '%07'),
	(select Singkat from MsKotaProp where KotaPropID like '%08')
	FROM #j3 t union SELECT DISTINCT KendaraanID,@jb,@nm,@np,Kendaraan,
	isnull((select sum(N)from #j3 j where Kec='71' and Jns = KendaraanID),0),
	isnull((select sum(N)from #j3 j where Kec='72' and Jns = KendaraanID),0),
	isnull((select sum(N)from #j3 j where Kec='01' and Jns = KendaraanID),0),
	isnull((select sum(N)from #j3 j where Kec='02' and Jns = KendaraanID),0),
	isnull((select sum(N)from #j3 j where Kec='03' and Jns = KendaraanID),0),
	isnull((select sum(N)from #j3 j where Kec='04' and Jns = KendaraanID),0),
	isnull((select sum(N)from #j3 j where Kec='05' and Jns = KendaraanID),0),
	isnull((select sum(N)from #j3 j where Kec='06' and Jns = KendaraanID),0),
	isnull((select sum(N)from #j3 j where Kec='07' and Jns = KendaraanID),0),
	isnull((select sum(N)from #j3 j where Kec='08' and Jns = KendaraanID),0),
	(select Singkat from MsKotaProp where KotaPropID like '%71'),
	(select Singkat from MsKotaProp where KotaPropID like '%72'),
	(select Singkat from MsKotaProp where KotaPropID like '%01'),
	(select Singkat from MsKotaProp where KotaPropID like '%02'),
	(select Singkat from MsKotaProp where KotaPropID like '%03'),
	(select Singkat from MsKotaProp where KotaPropID like '%04'),
	(select Singkat from MsKotaProp where KotaPropID like '%05'),
	(select Singkat from MsKotaProp where KotaPropID like '%06'),
	(select Singkat from MsKotaProp where KotaPropID like '%07'),
	(select Singkat from MsKotaProp where KotaPropID like '%08')
	FROM MsKendaraan e WHERE KendaraanID NOT IN ('K','P')
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#j') DROP TABLE #j
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#j2')DROP TABLE #j2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#j3')DROP TABLE #j3
END commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK_SUM]
(@pemda1 varchar(50),@badan1 varchar(50),@alamat1 varchar(50),@telepon1 varchar(100),
@tgl char(1),@bln1 varchar(50),@idbuat varchar(3),@tgllap varchar(50),@kota varchar(50),
@par varchar(10),@jns varchar(10),@bln varchar(2),@thn varchar(4)) AS begin tran
DECLARE @jr char(8),@po char(8),@upt char(10),@tnk char(1),@merk char(2),@jb varchar(50),
	@lok varchar(100),@nm varchar(50),@np varchar(50),@pem varchar(50),@pkb varchar(8),
	@kec varchar(5),@kel varchar(3)
SET @kel = (case when right(@jns,2)='00' then '' else right(@jns,2) end)
SET @kec = (case when substring(@jns,3,2)='00' then left(@jns,2) else left(@jns,4) end)
SET @lok = (case when len(@kec) = 2 then '' else 'Kecamatan ' + (select Kecamatan
	from MsKecamatan where KecamatanID = @kec) end) + (case when @kel='' then '' else
	' - Kelurahan ' + (select top 1 Kelurahan from MsKelurahan where KecamatanID like
	@kec + '%' and KelurahanID = @kel) end) SET @kec = @kec+'%' SET @kel = @kel+'%'
SET @merk = '%%' if len(@alamat1) = 3 begin SET @merk = right(@alamat1,2) end
SELECT @jr = left(jasaraharja,8),@po = left(ditlantas,8),@pkb = rekpkb FROM vw_header
SELECT @upt=left(KodeUPT,10),@jb=isnull(Jabatan,''),@nm=isnull(Nama,''),@np=isnull(NIP,'')
	FROM MsPegawai p LEFT JOIN MsUPT u ON p.UPTID = u.UPTID WHERE PegawaiID = @idbuat
if len(@tgllap) > 3 begin SET @tgllap = left(@tgllap,1) end SET @tnk = left(@alamat1,1)
SELECT @pem = isnull(Kota,'') FROM MsKotaProp WHERE KotaPropID = @par
if @tgl in ('S','K') begin exec SP_JNS_PAJAK_DM @tgl,@bln1,@idbuat,@tgllap,@kota,@par,
	@kec,@kel,@lok,@bln,@thn,@nm,@np,@jb,@jr,@pkb,@pem,@tnk,@merk,@telepon1 end else
if @tgl in ('W','X','Y') begin exec SP_JNS_PAJAK_DS @tgl,@bln1,@idbuat,@tgllap,@kota,
	@par,@kec,@kel,@lok,@bln,@thn,@nm,@np,@jb,@jr,@pkb,@pem,@tnk,@merk,@telepon1 end
else if @tgl = 'C' begin exec SP_JNS_PAJAK_DI 'I',@bln1,@idbuat,@tgllap,@kota,@par,
	@kec,@kel,@lok,@bln,@thn,@nm,@np,@jb,@jr,@pkb,@pem,@tnk,@merk,@telepon1 end
else if @tgl = 'J' begin exec SP_JNS_PAJAK_JENIS @tgl,@bln1,@idbuat,@tgllap,@alamat1,
	@par,@kec,@kel,@lok,@bln,@thn,@nm,@np,@jb,@jr,@pkb,@pem,@tnk,@merk,@telepon1 end
else if @tgl in ('B','P') begin exec SP_JNS_PAJAK_BLN @tgl,@par,@bln,@thn,@nm,@np,
	@jb,@jr,@po,@upt,@pem end else if @tgl = '2' begin exec SP_JNS_PAJAK_TGK @par,
	@idbuat,@kota,@thn,@nm,@np,@jb,@jr,@pkb,@tnk,@tgllap end
else if @tgl = 'Q' begin exec SP_JNS_PAJAK_XLS @par,@bln,@thn end
else if @tgl = 'T' begin exec SP_JNS_PAJAK_BTG @par,@bln,@thn,@nm,@np,@jb,@jr,
	@po,@upt,@pem end else if @tgl = 'V' begin exec SP_JNS_PAJAK_XLV @jns end
else if @tgl = 'E' begin exec SP_JNS_PAJAK_BTL @par,@bln,@thn,@nm,@np,@jb,@pem end
else begin exec SP_JNS_PAJAK_DI_SUM @tgl,@bln1,@idbuat,@tgllap,@kota,@par,@kec,@kel,
	@lok,@bln,@thn,@nm,@np,@jb,@jr,@pkb,@pem,@tnk,@merk,@telepon1 end commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK_TGK]
(@par char(2),@buat varchar(3),@kota varchar(50),@thn varchar(4),@nm varchar(50),
@np varchar(50),@jb varchar(50),@jr varchar(8),@pkb varchar(8),@tnk char(1),@rk
varchar(3)) AS begin tran DECLARE @t int,@jns varchar(50),@plat varchar(20)
SET @plat = (case when @tnk='H' then 'Pribadi' else (case when @tnk='K' then
	'Umum' else (case when @tnk='M' then 'Pemerintah' else '' end) end) end)
SET @jns = (case when @rk='0' then '' else (case when len(@rk)=3 then (select
JenisKendaraan from MsJenisKendaraan where Jenis=@rk) else (case when @rk='2'
	then 'Roda 2 dan 3' else (case when @rk='4' then 'Roda 4' else (select
	Kendaraan from MsKendaraan where KendaraanID=@rk) end) end) end) end)
SET @t=year(getdate()) SET @jns = (case when @plat+@jns='' then ''
	else (case when @plat<>'' and @jns='' then 'Kendaraan ' + @plat
	else (case when @jns<>'' and @plat='' then 'Kendaraan ' + @jns
	else 'Kendaraan ' + @jns + ' - ' + @plat end) end) end)
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#a') DROP TABLE #a
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#b') DROP TABLE #b
CREATE TABLE #b (ObyekBadanID int,AwalSKP datetime,AkhirSKP datetime,TglSKP
datetime,Jenis varchar(50),TglDaftar datetime,KohirID varchar(50),UsahaBadan
varchar(10),Warna varchar(50),ObyekBadanNo varchar(50),LokasiKend varchar(100),
WPID int,PEMILIK varchar(50),RodaKend tinyint,DET_JENIS varchar(50),vw_al_usaha
varchar(1024),NamaBadan varchar(100),NOREK varchar(50),NopolEks varchar(50),
	NMPER varchar(50),KET1 tinyint,SdSTNK datetime,PlatID varchar(2),Mesin
	varchar(50),Rangka varchar(50),ThnBuat int,MERK varchar(50),POKOK int,
DENDA int,TELP varchar(100),SWD dec(18,2),TIPE varchar(100),JAB varchar(50),
NM varchar(50),NIP varchar(50)) insert into #b exec SP_JNS_PAJAK_DI '2','',
@buat,@rk,@kota,@par,'%','%','','0',@thn,@nm,@np,@jb,@jr,@pkb,'',@tnk,'%%',''
SELECT year(AkhirSKP) AS TH,PEMILIK AS W,(select count(ObyekBadanID) from #b
	a where a.PEMILIK=b.PEMILIK and year(a.AkhirSKP) = year(b.AkhirSKP)) AS J,
isnull(sum(convert(dec(18,0),POKOK)),0)+isnull(sum(convert(dec(18,0),DENDA)),0)
	AS N INTO #a FROM #b b GROUP BY PEMILIK,year(AkhirSKP),JAB,NM,NIP
SELECT KotaPropID,replace((replace(Kota,'Kota ','')),'Kabupaten ','') AS Kota,
isnull((select J from #a where TH=@t-14 and W=KotaPropID),0)AS J14,
isnull((select N from #a where TH=@t-14 and W=KotaPropID),0)AS N14,@t-14 AS T14,
isnull((select J from #a where TH=@t-13 and W=KotaPropID),0)AS J13,
isnull((select N from #a where TH=@t-13 and W=KotaPropID),0)AS N13,@t-13 AS T13,
isnull((select J from #a where TH=@t-12 and W=KotaPropID),0)AS J12,
isnull((select N from #a where TH=@t-12 and W=KotaPropID),0)AS N12,@t-12 AS T12,
isnull((select J from #a where TH=@t-11 and W=KotaPropID),0)AS J11,
isnull((select N from #a where TH=@t-11 and W=KotaPropID),0)AS N11,@t-11 AS T11,
isnull((select J from #a where TH=@t-10 and W=KotaPropID),0)AS J10,
isnull((select N from #a where TH=@t-10 and W=KotaPropID),0)AS N10,@t-10 AS T10,
isnull((select J from #a where TH=@t-9 and W=KotaPropID),0) AS J09,
isnull((select N from #a where TH=@t-9 and W=KotaPropID),0) AS N09,@t-9 AS T09,
isnull((select J from #a where TH=@t-8 and W=KotaPropID),0) AS J08,
isnull((select N from #a where TH=@t-8 and W=KotaPropID),0) AS N08,@t-8 AS T08,
isnull((select J from #a where TH=@t-7 and W=KotaPropID),0) AS J07,
isnull((select N from #a where TH=@t-7 and W=KotaPropID),0) AS N07,@t-7 AS T07,
isnull((select J from #a where TH=@t-6 and W=KotaPropID),0) AS J06,
isnull((select N from #a where TH=@t-6 and W=KotaPropID),0) AS N06,@t-6 AS T06,
isnull((select J from #a where TH=@t-5 and W=KotaPropID),0) AS J05,
isnull((select N from #a where TH=@t-5 and W=KotaPropID),0) AS N05,@t-5 AS T05,
isnull((select J from #a where TH=@t-4 and W=KotaPropID),0) AS J04,
isnull((select N from #a where TH=@t-4 and W=KotaPropID),0) AS N04,@t-4 AS T04,
isnull((select J from #a where TH=@t-3 and W=KotaPropID),0) AS J03,
isnull((select N from #a where TH=@t-3 and W=KotaPropID),0) AS N03,@t-3 AS T03,
isnull((select J from #a where TH=@t-2 and W=KotaPropID),0) AS J02,
isnull((select N from #a where TH=@t-2 and W=KotaPropID),0) AS N02,@t-2 AS T02,
isnull((select J from #a where TH=@t-1 and W=KotaPropID),0) AS J01,
isnull((select N from #a where TH=@t-1 and W=KotaPropID),0) AS N01,@t-1 AS T01,
isnull((select J from #a where TH=@t-0 and W=KotaPropID),0) AS J00,
isnull((select N from #a where TH=@t-0 and W=KotaPropID),0) AS N00,@t-0 AS T00,
isnull((select top 1 JAB from #b),'') AS JAB,isnull((select top 1 NM from #b),'')
AS NM,isnull((select top 1 NIP from #b),'') AS NIP,@jns AS JNS FROM MsKotaProp k
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#a') DROP TABLE #a
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#b') DROP TABLE #b
commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK_XLS]
(@par varchar(10),@bln varchar(2),@thn varchar(4)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
SELECT BendaharaID INTO #bn FROM MsBendahara b LEFT JOIN MsPegawai p ON b.PegawaiID = p.PegawaiID
	WHERE UPTID IN (select UPTID from MsUPT where SS1 like @par+'%' and left(KodeUPT,4)='1.20')
SELECT * INTO #pd FROM PendataanByOmzetDtl d WHERE NoKohir IN (select NoKohir
	from SetoranHist where year(TglBayar) = @thn AND month(TglBayar) = @bln)
SELECT op.WPID,j.KodeRekening AS REK,'P' AS JNS,sum(sp.JmlBayar) AS INI,Keterangan AS Notice,
	SubKohir AS SKP,j.NamaJenisPendapatan AS JP,left(TransID,1) + '1.' + jh.NamaJenisPendapatan
	+ (case when left(TransID,1) = '2' then right(TransID,1) else '' end) AS JPH,vwau,
	op.NamaBadan,OBN,vwplat,sp.TglBayar,TglPenetapan,NoBPKB,Rangka,Mesin,ThnBuat,isnull(
	(select top 1 NamaTarif from MsTarifKompleks tk where tk.MerkID = w.MerkID and tk.Tipe =
		w.Tipe and tk.ThnBuat = w.ThnBuat and tk.JenisTarif = dbo.REP(w.Jenis)),'') AS TIPE,
	MasaAkhir,isnull((select top 1 Merk from MsMerk mr where mr.MerkID = w.MerkID),'') AS Merk,
	isnull((select top 1 Model from MsModel md where md.ModelID = w.ModelID),'') AS Model
INTO #pa FROM (((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir and
	sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = op.KodeRekening)
	LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl ON
	sp.NoKohir = dtl.NoKohir) LEFT JOIN MsWPData w ON op.WPID = w.WPID) WHERE j.KodeRekening
	NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND j.FlagBendaBerharga = 'S' AND
	year(sp.TglBayar)= @thn AND month(sp.TglBayar) = @bln AND BendaharaID IN (select BendaharaID
	from #bn) GROUP BY sp.TglBayar,j.KodeRekening,Keterangan,vwplat,vwau,op.WPID,
	j.NamaJenisPendapatan,w.ModelID,jh.NamaJenisPendapatan,SubKohir,OBN,TransID,op.NamaBadan,
	TglPenetapan,NoBPKB,Rangka,Mesin,ThnBuat,w.MerkID,w.Tipe,w.Jenis,MasaAkhir
SELECT op.WPID,jd.KodeRekening AS REK,'D' AS JNS,sum(sp.JmlBayarDenda) AS INI,Keterangan AS Notice,
	SubKohir AS SKP,jd.NamaJenisPendapatan AS JP,left(TransID,1) + '2.' + jd.NamaJenisPendapatan
	+ (case when left(TransID,1) = '2' then right(TransID,1) else '' end) AS JPH,vwau,
	op.NamaBadan,OBN,vwplat,sp.TglBayar,TglPenetapan,'' AS NoBPKB,'' AS Rangka,'' AS Mesin,
	0 AS ThnBuat,'' AS TIPE,MasaAkhir,'' AS Merk,'' AS Model INTO #da FROM (((((SetoranHist sp
LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir and sp.SubKohir = op.KohirID) LEFT JOIN
	MsJenisPendapatan j ON op.UsahaBadan = j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd
	ON j.RekeningDenda = jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON jd.ParentID
	= jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) WHERE jd.KodeRekening
	NOT LIKE '4.1.4.07.9%' AND jd.KodeRekening LIKE '4.1.4%' AND jd.JenisPendapatanID is not null
	AND year(sp.TglBayar) = @thn AND month(sp.TglBayar) = @bln AND JmlBayarDenda is not null
	AND BendaharaID IN (select BendaharaID from #bn) AND JmlBayarDenda > 0 GROUP BY sp.TglBayar,
	op.WPID,Keterangan,SubKohir,OBN,jd.KodeRekening,jd.NamaJenisPendapatan,TransID,
	jh.NamaJenisPendapatan,vwau,op.NamaBadan,TglPenetapan,vwplat,MasaAkhir
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,NamaBadan,TIPE,Model,Merk,NoBPKB,Rangka,
	Mesin,ThnBuat,(case when OBN = convert(varchar,WPID) then isnull((select top 1 vw_al_usaha
	from vw_history h where h.WPID = v.WPID order by DateUpdHist desc),'') else vwau end)
	AS vwau,TglBayar,TglPenetapan,MasaAkhir,vwplat,OBN INTO #tpa FROM #pa v
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,NamaBadan,TIPE,Model,Merk,NoBPKB,Rangka,
	Mesin,ThnBuat,vwau,TglBayar,TglPenetapan,MasaAkhir,vwplat,OBN INTO #tda FROM #da v
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #pkb FROM #tpa p LEFT JOIN #tda d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) WHERE left(p.JPH,1) = '1'
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #bbn FROM #tpa p LEFT JOIN #tda d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) WHERE left(p.JPH,1) = '2'
SELECT p.INI,p.DENDA,isnull(b.INI,0) AS BBN,isnull(b.DENDA,0) AS BBNDENDA,p.TglPenetapan,
	p.TglBayar,p.MasaAkhir,p.OBN,p.SKP,p.Notice,p.NamaBadan,p.Merk,p.Rangka,p.ThnBuat,
	p.vwau,(case when p.vwplat='H' then 'HITAM' else (case when p.vwplat='K' then 'KUNING'
	else 'MERAH' end) end) AS PLAT,left(p.REK,11) AS REK,(select top 1 left(KodeRekening,11)
	from vw_obyekbadan v where v.OBN = p.OBN and KodeRekening like '4.1.1.03%') AS REKBBN
	FROM #pkb p LEFT JOIN #bbn b ON p.Notice + p.SKP = b.Notice + b.SKP ORDER BY p.TglBayar
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his commit tran;

CREATE PROCEDURE [dbo].[SP_JNS_PAJAK_XLV]
(@jns varchar(10)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#v1')DROP TABLE #v1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#v2')DROP TABLE #v2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#v3')DROP TABLE #v3
SELECT WPID,Jenis,MerkID,Tipe,ThnBuat,dbo.REP(Jenis) AS JNS,ObyekBadanNo,isnull((select
	top 1 KohirID from NomorKohir n where n.WPID = b.WPID order by MasaAkhir desc),'')
	AS KID,isnull((select top 1 isnull((select top 1 right(Keterangan,8) from SetoranHist
	s where s.SubKohir = n.KohirID),'') from NomorKohir n where n.WPID = b.WPID order by
	MasaAkhir desc),'') AS Notice,isnull((select top 1 KohirID from NomorKohir n where
	n.WPID = b.WPID order by MasaAkhir desc),isnull(LastSKP,'')) AS SKP,(select Singkat
	from MsKotaProp k where right(k.KotaPropID,2) = left(b.KecamatanBadan,2)) AS Samsat
INTO #v1 FROM MsWPData b WHERE Insidentil='N' AND left(KecamatanBadan,2) = left(@jns,2)
SELECT WPID,AkhirSKP,TglSKP,LastSKP,RodaKend,vw_al_usaha,NopolEks,Warna,NamaBadan,MilikID,
	KodeRekening,TglSTNK,SdSTNK,Mesin,Rangka,Cylinder,PlatID,AwalSKP,BBMID,TglSah,GunaID,
isnull((select top 1 TarifID from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe
	= t.Tipe and w.ThnBuat = t.ThnBuat and w.JenisTarif = dbo.REP(t.Jenis)),0) AS TIP,
isnull((select top 1 NilaiTarif from MsTarifKompleks w where w.MerkID = t.MerkID and w.Tipe
	= t.Tipe and w.ThnBuat = t.ThnBuat and w.JenisTarif = dbo.REP(t.Jenis)),0) AS PK,
	'' AS AB,NamaJenisPendapatan AS KJ,NoKTP INTO #v2 FROM vw_obyekbadan t WHERE WPID IN
	(select WPID from #v1) AND left(KodeRekening,8) = (select rekpkb from vw_header)
SELECT AkhirSKP,TglSKP,Notice,SKP AS LastSKP,ObyekBadanNo,Samsat,SdSTNK,ThnBuat,NopolEks,
	dbo.HITGK(ObyekBadanNo,PlatID,GunaID,AwalSKP,AB,TIP,PK,'P') AS TgkPokok,Warna,PlatID,
	dbo.HITGK(ObyekBadanNo,PlatID,GunaID,AwalSKP,AB,TIP,PK,'D') AS TgkDenda,Mesin,TglSah,
	isnull((select top 1 Pajak from vw_penetapanomzet a where a.KohirID
		= t.KID and left(KodeRekening,8) = '4.1.1.01'),0) AS PokPKB,		
	isnull((select top 1 Denda from vw_penetapanomzet a where a.KohirID
		= t.KID and left(KodeRekening,8) = '4.1.1.01'),0) AS DenPKB,
	isnull((select top 1 Pajak from vw_penetapanomzet a where a.KohirID
		= t.KID and left(KodeRekening,8) = '4.1.1.03'),0) AS PokBBN,
	isnull((select top 1 Denda from vw_penetapanomzet a where a.KohirID
		= t.KID and left(KodeRekening,8) = '4.1.1.03'),0) AS DenBBN,
	isnull((select top 1 NamaTarif from MsTarifKompleks w where w.MerkID = t.MerkID and
		w.Tipe = t.Tipe and w.ThnBuat = t.ThnBuat and w.JenisTarif = t.JNS),'') AS TIPE,
	(select top 1 Merk from MsMerk m where m.MerkID = t.MerkID) AS MERK,RodaKend,Rangka,
	(select top 1 Guna from MsGuna a where a.GunaID = b.GunaID) AS MILIK,vw_al_usaha,
	(select top 1 BBM from MsBBM a where a.BBMID = b.BBMID) AS BBM,Cylinder,NamaBadan,
	(select top 1 JenisKendaraan from MsJenisKendaraan j where t.Jenis = j.Jenis) AS JENIS,
	(case when left(KJ,3)='PKB' then (case when left(KJ,5)='PKB E' then 'E' else substring(
	KJ,5,3) end) else '' end) AS KdJns,NoKTP FROM #v2 b LEFT JOIN #v1 t ON b.WPID = t.WPID
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#v1')DROP TABLE #v1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#v2')DROP TABLE #v2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#v3')DROP TABLE #v3
commit tran;

---------------------- Maluku dan Malut

CREATE PROCEDURE [dbo].[SP_KASUMUM]
(@idtahu varchar(4),@idbuat varchar(4),@badan varchar(50),@pemda varchar(50),
@alamat varchar(50),@telp varchar(50),@kota varchar(50),@tgl datetime,
@cek char(1)) AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
if @ops <> 'P' and @cek = '2' begin SELECT 0 AS URUT,null AS TGL,'' AS KDPER,
	'' AS NMPER,0 AS JINI,0 AS SSDYL,0 AS SINI,0 AS TRM,0 AS STS,'' AS NoSTS,
	'' AS TANGGAL,'' AS JAB_TAHU,'' AS NM_TAHU,'' AS NIP_TAHU,'' AS PKT_TAHU,
	'' AS JAB_BUAT,'' AS NM_BUAT,'' AS NIP_BUAT,'' AS PKT_BUAT end else begin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#vpo') DROP TABLE #vpo
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#vsh') DROP TABLE #vsh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#vst') DROP TABLE #vst
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pyl') DROP TABLE #pyl
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#dyl') DROP TABLE #dyl
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ben') DROP TABLE #ben
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sdyl')DROP TABLE #sdyl
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sts') DROP TABLE #sts
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab') DROP TABLE #tab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end1')DROP TABLE #end1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end2')DROP TABLE #end2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end3')DROP TABLE #end3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#cek') DROP TABLE #cek
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end') DROP TABLE #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin') DROP TABLE #fin
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pkth varchar(50),@jbu
	varchar(50),@pid varchar(5),@nmbu varchar(50),@npbu varchar(50),@pkbu varchar(50),
	@awal datetime,@awper datetime,@akhir datetime,@jsdyl dec(18,2),@jini dec(18,2),
	@jtrm dec(18,2),@ssdyl dec(18,2),@sini dec(18,2),@jsts dec(18,2),@tgl2 varchar(50)
SET @pid = (SELECT (case when (select KodeUPT from MsUPT where UPTID = (select UPTID
	from MsPegawai where PegawaiID = @idbuat)) = (select kode_badan from vw_header)
	then 'A' else (select UPTID from MsPegawai where PegawaiID = @idbuat) end))
CREATE TABLE #ben (BendaharaID varchar(2)) if @pid = 'A' begin
	INSERT INTO #ben SELECT BendaharaID FROM MsBendahara end else begin
	INSERT INTO #ben SELECT BendaharaID FROM MsBendahara WHERE PegawaiID
	IN (select PegawaiID from MsPegawai where UPTID = (select UPTID from
	MsPegawai where PegawaiID = @idbuat)) end
SET @awal = convert(datetime,'1/1/'+convert(varchar,year(@tgl)))
SET @akhir=dateadd(day,-1,convert(datetime,convert(varchar,month(@tgl))
	+'/1/'+convert(varchar,year(@tgl))))
SET @awper= convert(datetime,convert(varchar,month(@tgl)) + '/1/' +
convert(varchar,year(@tgl))) SET @tgl2 = isnull((SELECT dbo.TGL(@tgl,'A')),'')
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pkth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idtahu
SELECT @jbu=isnull(Jabatan,''),@nmbu=isnull(Nama,''),@npbu=isnull(NIP,''),
	@pkbu=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idbuat
SELECT ObyekBadanID AS OBID,NoKohir,KodeRekening AS KDPER,KohirID,vwdendaopsprov,
vwdendaopskota,vwopsprov,vwopskota,UsahaBadan AS UB INTO #vpo FROM vw_penetapanomzet
	WHERE year(TglBayar) = year(@tgl) SELECT * INTO #vsh FROM SetoranHist WHERE
	NoKohir IN (select NoKohir from #vpo) AND BendaharaID IN (select * from #ben)
SELECT (case when @ops='S' then JmlBayar else (case when @ops='K' then vwopskota else
	(case when vwopsprov + vwopskota = 0 then JmlBayar else vwopsprov end) end) end)
	AS JmlBayar,SubKohir,s.NoKohir,TglBayar,BendaharaID,Transaksi,STS,STSDenda,
(case when @ops='S' then JmlBayarDenda else (case when @ops='K' then vwdendaopskota
	else (case when vwdendaopsprov + vwdendaopskota = 0 then JmlBayarDenda else
	vwdendaopsprov end) end) end) AS JmlBayarDenda INTO #vst FROM #vsh s LEFT JOIN
	#vpo o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID
SELECT OBID,'o' + s.NoKohir + SubKohir AS KOHIR,TglBayar AS TGL,isnull(JmlBayar,0)
	AS TRM,KDPER,Transaksi INTO #ini FROM #vst s LEFT JOIN #vpo v ON s.NoKohir =
	v.NoKohir WHERE (TglBayar between @awper and @tgl) AND isnull(JmlBayar,0) > 0
	AND BendaharaID IN (select * from #ben) AND KDPER NOT LIKE '4.1.4.07.9%' AND
	KDPER NOT LIKE '4.9%' union
SELECT OBID,'o' + s.NoKohir + SubKohir,TglBayar,isnull(JmlBayarDenda,0),(select
	KodeRekening from MsJenisPendapatan where JenisPendapatanID = (select RekeningDenda
	from MsJenisPendapatan where JenisPendapatanID = UB)),Transaksi FROM #vst s LEFT
	JOIN #vpo v ON s.NoKohir = v.NoKohir WHERE (TglBayar between @awper and @tgl) AND
	isnull(JmlBayarDenda,0) > 0 AND BendaharaID IN (select * from #ben) AND
(select KodeRekening from MsJenisPendapatan where JenisPendapatanID = (select RekeningDenda
	from MsJenisPendapatan where JenisPendapatanID = UB)) NOT LIKE '4.1.4.07.9%' AND
(select KodeRekening from MsJenisPendapatan where JenisPendapatanID = (select RekeningDenda
	from MsJenisPendapatan where JenisPendapatanID = UB)) NOT LIKE '4.9%' union
SELECT 0,'-',TglSetoran,JmlSetoran,(select top 1 KodeRekening from MsJenisPendapatan j
	where j.JenisPendapatanID = d.JenisPendapatanID),'S' FROM SetoranUPTDtl d LEFT JOIN
	SetoranUPTHdr h ON d.HeaderID = h.HeaderID WHERE StatusBayar='3' AND (TglSetoran
	between @awper and @tgl) AND d.HeaderID NOT IN (select STS from #vst where STS is
	not null) AND BendaharaID IN (select * from #ben)
SET @jini = (SELECT isnull((select sum(TRM) from #ini where Transaksi='S'),0)) + (SELECT isnull(
	(select sum(isnull(JmlBayar,0) + isnull(JmlBayarDenda,0)) FROM #vst s LEFT JOIN #vpo v
	ON s.NoKohir = v.NoKohir WHERE (TglBayar between @awper and @tgl) AND KDPER NOT LIKE '4.9%'
	AND KDPER NOT LIKE '4.1.4.07.9%' AND isnull(JmlBayar,0) + isnull(JmlBayarDenda,0) > 0 AND
	BendaharaID IN (select * from #ben) union
	SELECT sum(isnull(JmlBayar,0) + isnull(JmlBayarDenda,0)) FROM #vst h LEFT JOIN #vpo v
	ON h.NoKohir = v.NoKohir WHERE (TglBayar between @awper and @tgl) AND KDPER NOT LIKE '4.9%'
	AND KDPER NOT LIKE '4.1.4.07.9%' AND isnull(JmlBayar,0) + isnull(JmlBayarDenda,0) > 0 AND
	BendaharaID IN (select * from #ben)),0))
SELECT OBID,'o' + s.NoKohir + SubKohir AS KOHIR,TglBayar AS TGL,isnull(JmlBayar,0) AS TRM,KDPER,
	Transaksi INTO #sdyl FROM #vst s LEFT JOIN #vpo v ON s.NoKohir = v.NoKohir WHERE
	(TglBayar between @awal and @akhir) AND isnull(JmlBayar,0) > 0 AND BendaharaID IN (select
	BendaharaID from #ben) AND KDPER NOT LIKE '4.9%' AND KDPER NOT LIKE '4.1.4.07.9%' union
SELECT OBID,'o' + s.NoKohir + SubKohir,TglBayar,isnull(JmlBayarDenda,0),(select KodeRekening
	from MsJenisPendapatan where JenisPendapatanID = (select RekeningDenda from MsJenisPendapatan
	where JenisPendapatanID = UB)),Transaksi FROM #vst s LEFT JOIN #vpo v ON s.NoKohir
	= v.NoKohir WHERE (TglBayar between @awal and @akhir) AND isnull(JmlBayarDenda,0) > 0
	AND BendaharaID IN (select * from #ben) AND
(select KodeRekening from MsJenisPendapatan where JenisPendapatanID = (select RekeningDenda
	from MsJenisPendapatan where JenisPendapatanID = UB)) NOT LIKE '4.1.4.07.9%' AND
(select KodeRekening from MsJenisPendapatan where JenisPendapatanID = (select RekeningDenda
	from MsJenisPendapatan where JenisPendapatanID = UB)) NOT LIKE '4.9%' union
SELECT 0,'-',TglSetoran,JmlSetoran,(select top 1 KodeRekening from MsJenisPendapatan j where
	j.JenisPendapatanID = d.JenisPendapatanID),'S' FROM SetoranUPTDtl d LEFT JOIN SetoranUPTHdr
	h ON d.HeaderID = h.HeaderID WHERE StatusBayar='3' AND (TglSetoran between @awal and @akhir)
	AND d.HeaderID NOT IN (select distinct STS from #vst where STS is not null) AND
	BendaharaID IN (select * from #ben)
SET @jsdyl = (select isnull((select sum(TRM) from #sdyl where Transaksi='S'),0)) + (select isnull(
	(SELECT sum(isnull(JmlBayar,0) + isnull(JmlBayarDenda,0)) FROM #vst s LEFT JOIN #vpo v
	ON s.NoKohir = v.NoKohir WHERE (TglBayar between @awal and @akhir) AND isnull(JmlBayar,0) +
	isnull(JmlBayarDenda,0) > 0 AND KDPER NOT LIKE '4.9%' AND KDPER NOT LIKE '4.1.4.07.9%' AND
	BendaharaID IN (select * from #ben) union
SELECT sum(isnull(JmlBayar,0) + isnull(JmlBayarDenda,0)) FROM #vst h LEFT JOIN #vpo v
	ON h.NoKohir = v.NoKohir WHERE (TglBayar between @awal and @akhir) AND KDPER NOT
	LIKE '4.9%' AND KDPER NOT LIKE '4.1.4.07.9%' AND BendaharaID IN (select * from #ben)
	AND isnull(JmlBayar,0) + isnull(JmlBayarDenda,0) > 0),0))
SET @jtrm = (select isnull(@jsdyl,0) + isnull(@jini,0))
SET @ssdyl = (SELECT isnull(sum(JmlSetoran),0) FROM SetoranUPTDtl d LEFT JOIN SetoranUPTHdr h
	ON d.HeaderID = h.HeaderID WHERE StatusBayar='3' AND (TglSetoran between @awal and @akhir)
	AND BendaharaID IN (select * from #ben))
SELECT TglSetoran AS TGL,KodeRekening AS KDPER,isnull(sum(JmlSetoran),0) AS STS INTO #sts
	FROM ((SetoranUPTDtl d LEFT JOIN SetoranUPTHdr h ON d.HeaderID = h.HeaderID) LEFT JOIN
	MsJenisPendapatan j ON d.JenisPendapatanID = j.JenisPendapatanID) WHERE StatusBayar='3'
	AND (TglSetoran between @awper and @tgl) AND BendaharaID IN (select * from #ben)
	GROUP BY KodeRekening,TglSetoran
SET @sini = (select isnull(sum(STS),0) from #sts where (TGL between @awper and @tgl)
	AND KDPER is not null) SET @jsts = (select isnull(@ssdyl,0) + isnull(@sini,0))
SELECT DISTINCT TGL,KDPER INTO #tab FROM #ini union SELECT DISTINCT TGL,KDPER
	FROM #sts union SELECT DISTINCT @tgl,KodeRekening FROM MsJenisPendapatan
	WHERE FlagBendaBerharga='S' AND [Status]='1'
CREATE TABLE #end1 (URUT int IDENTITY(1,1),TGL datetime,KDPER varchar(30),NMPER
	varchar(100),JSDYL dec(18,2),JINI dec(18,2),JTRM dec(18,2),SSDYL dec(18,2),
	SINI dec(18,2),JSTS dec(18,2),TRM dec(18,2),STS dec(18,2)) INSERT INTO #end1
SELECT TGL,KDPER,(select top 1 NamaJenisPendapatan from MsJenisPendapatan j where
	FlagBendaBerharga='S' and t.KDPER = j.KodeRekening) AS NMPER,@jsdyl AS JSDYL,
	@jini AS JINI,@jtrm AS JTRM,@ssdyl AS SSDYL,@sini AS SINI,@jsts AS JSTS,
(select isnull(sum(TRM),0) from #ini i where i.KDPER = t.KDPER and i.TGL = t.TGL) AS TRM,
(select isnull(sum(STS),0) from #sts s where s.KDPER = t.KDPER and s.TGL = t.TGL) AS STS
	FROM #tab t WHERE (select isnull(sum(TRM),0) from #ini i where i.KDPER = t.KDPER and
	i.TGL = t.TGL) + (select isnull(sum(STS),0) from #sts s where s.KDPER = t.KDPER and
	s.TGL = t.TGL) > 0 AND (TGL between @awper and @tgl) ORDER BY TGL,KDPER
if @ops <> 'P' begin UPDATE #end1 SET STS = 0,SINI = 0,SSDYL = 0,JSTS = 0 end
IF @ops <> 'P' AND isnull((select sum(TRM) from #end1),0) = 0 BEGIN
if @cek = '1' begin
	SELECT 0 AS URUT,null AS TGL,'' AS KDPER,'' AS NMPER,0 AS JSDYL,0 AS JINI,0 AS
		JTRM,0 AS SSDYL,0 AS SINI,0 AS JSTS,0 AS TRM,0 AS STS,'' AS TANGGAL,0 AS FS,
		'' AS JAB_TAHU,'' AS NM_TAHU,'' AS NIP_TAHU,'' AS PKT_TAHU,'' AS JAB_BUAT,
		'' AS NM_BUAT,'' AS NIP_BUAT,'' AS PKT_BUAT end else begin
	SELECT 0 AS URUT,null AS TGL,'' AS KDPER,'' AS NMPER,0 AS JINI,0 AS SSDYL,0 AS
		SINI,0 AS TRM,0 AS STS,'' AS NoSTS,'' AS TANGGAL,'' AS JAB_TAHU,'' AS NM_TAHU,
		'' AS NIP_TAHU,'' AS PKT_TAHU,'' AS JAB_BUAT,'' AS NM_BUAT,'' AS NIP_BUAT,
		'' AS PKT_BUAT end END ELSE BEGIN
if @cek = '1' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#f1') DROP TABLE #f1
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#f2') DROP TABLE #f2
	SELECT DISTINCT KDPER,WPID,TGL INTO #f1 FROM #ini i LEFT JOIN MsWP m ON i.OBID
		= m.ObyekBadanID SELECT count(WPID) AS JML,KDPER,TGL INTO #f2 FROM #f1 GROUP
		BY KDPER,TGL SELECT *,@tgl2 AS TANGGAL,(select JML from #f2 f where f.KDPER =
		e.KDPER and f.TGL = e.TGL) AS FS,@jth AS JAB_TAHU,@nmth AS NM_TAHU,@npth AS
		NIP_TAHU,@pkth AS PKT_TAHU,@jbu AS JAB_BUAT,@nmbu AS NM_BUAT,@npbu AS NIP_BUAT,
		@pkbu AS PKT_BUAT FROM #end1 e ORDER BY URUT
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#f1') DROP TABLE #f1
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#f2') DROP TABLE #f2
end else begin
	SELECT isnull(sum(s.JmlBayar),0) AS TRM,KDPER INTO #pyl FROM #vst s LEFT JOIN
		#vpo o ON o.NoKohir = s.NoKohir WHERE (s.TglBayar between @awal and @akhir)
		AND isnull(s.JmlBayar,0) > 0 AND OBID is not null AND BendaharaID
		IN (select * from #ben) GROUP BY KDPER
	SELECT isnull(sum(JmlBayarDenda),0) AS TRM,KDPER INTO #dyl FROM #vst s LEFT JOIN
		#vpo o ON o.NoKohir = s.NoKohir WHERE (s.TglBayar between @awal and @akhir)
		AND isnull(JmlBayarDenda,0) > 0 AND OBID is not null AND BendaharaID
		IN (select * from #ben) AND UB IN (select JenisPendapatanID from
	MsJenisPendapatan j where j.JenisPendapatanID = o.UB and j.RekeningDenda
		in (select JenisPendapatanID from MsJenisPendapatan p where j.RekeningDenda
		= p.JenisPendapatanID)) GROUP BY KDPER
	CREATE TABLE #end2 (URUT int,TGL datetime,KDPER varchar(30),NMPER varchar(100),
		JINI dec(18,2),SSDYL dec(18,2),SINI dec(18,2),STS dec(18,2),NoSTS varchar(50),
		JPID varchar(10)) INSERT INTO #end2
	SELECT DISTINCT URUT,TGL,KDPER,NMPER,0,(case when e.KDPER = m.KodeRekening
		then isnull((select TRM from #pyl p where p.KDPER = e.KDPER),0)
		else isnull((select TRM from #dyl d where d.KDPER = e.KDPER),0) end),
		0,u.JmlSetoran,NoSTS,j.JenisPendapatanID FROM ((((#end1 e LEFT JOIN
		MsJenisPendapatan j ON e.KDPER = j.KodeRekening) LEFT JOIN SetoranUPTDtl u
		ON j.JenisPendapatanID = u.JenisPendapatanID)
	LEFT JOIN SetoranUPTHdr h ON u.HeaderID = h.HeaderID AND e.TGL = h.TglSetoran)
	LEFT JOIN MsJenisPendapatan m ON e.KDPER = m.KodeRekening AND m.FlagBendaBerharga
		= 'N') WHERE j.FlagBendaBerharga = 'S'
	SELECT * INTO #end3 FROM #end2 e WHERE STS > 0 AND NoSTS IS NOT NULL union
	SELECT URUT,TGL,KDPER,NMPER,JINI,SSDYL,SINI,STS,isnull(NoSTS,'NULL'),JPID
		FROM #end2 WHERE STS > 0 AND URUT NOT IN (select distinct URUT from #end2
		where STS > 0 and NoSTS is not null)
	SELECT count(urut) AS jml,urut INTO #cek FROM #end3 GROUP BY urut
	SELECT e.URUT,TGL,KDPER,NMPER,JINI,SSDYL,SINI,isnull((case when @pid = 'A' then
	(select sum(TargetPendapatan) from MsTargetPendapatan t where t.JenisPendapatanID
		= e.JPID and TahunPendapatan = year(@tgl)) else (select sum(Nilai) from
		MsTargetWilayah w where w.JPID = e.JPID and Tahun = year(@tgl) and KPID in
		(select SS1 from MsUPT where UPTID=@pid)) end),0) AS TRM,STS,NoSTS,@tgl2 AS
		TANGGAL,@jth AS JAB_TAHU,@nmth AS NM_TAHU,@npth AS NIP_TAHU,@pkth AS PKT_TAHU,
		@jbu AS JAB_BUAT,@nmbu AS NM_BUAT,@npbu AS NIP_BUAT,@pkbu AS PKT_BUAT INTO #end
		FROM #cek c LEFT JOIN #end3 e ON c.URUT = e.URUT WHERE NoSTS <> 'NULL'
	if @pid <> 'A' begin DELETE FROM #end WHERE NoSTS NOT IN
		(select NoSTS from SetoranUPTHdr where UPTID=@pid) end
	SELECT * INTO #fin FROM #end union SELECT DISTINCT 0,@tgl,KDPER,(select top 1
		NamaJenisPendapatan from MsJenisPendapatan j where FlagBendaBerharga='S'
		and s.KDPER = j.KodeRekening),0,
		(case when KDPER in (select top 1 KodeRekening from MsJenisPendapatan m
			where m.KodeRekening = s.KDPER and FlagBendaBerharga = 'N') then
			isnull((select TRM from #pyl p where p.KDPER = s.KDPER),0) else
			isnull((select TRM from #dyl d where d.KDPER = s.KDPER),0) end),0,
		isnull((case when @pid = 'A' then
(select sum(TargetPendapatan) from MsTargetPendapatan t where t.JenisPendapatanID
	= (select JenisPendapatanID from MsJenisPendapatan j where j.KodeRekening =
	s.KDPER and FlagBendaBerharga='S') and TahunPendapatan = year(@tgl)) else
(select sum(Nilai) from MsTargetWilayah w where w.JPID = (select JenisPendapatanID
from MsJenisPendapatan j where j.KodeRekening = s.KDPER and FlagBendaBerharga='S')
	and Tahun=year(@tgl) and KPID in (select SS1 from MsUPT where UPTID=@pid))
	end),0),0,'NULL',@tgl2,@jth,@nmth,@npth,@pkth,@jbu,@nmbu,@npbu,@pkbu
	FROM #sdyl s WHERE KDPER NOT IN (select distinct KDPER from #end)
	SELECT * FROM #fin WHERE JINI + SSDYL + SINI + TRM + STS > 0 ORDER BY URUT end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#vpo') DROP TABLE #vpo
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#vsh') DROP TABLE #vsh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#vst') DROP TABLE #vst
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pyl') DROP TABLE #pyl
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#dyl') DROP TABLE #dyl
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ben') DROP TABLE #ben
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sdyl')DROP TABLE #sdyl
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sts') DROP TABLE #sts
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab') DROP TABLE #tab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end1')DROP TABLE #end1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end2')DROP TABLE #end2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end3')DROP TABLE #end3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#cek') DROP TABLE #cek
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#end') DROP TABLE #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin') DROP TABLE #fin
END end commit tran;

CREATE PROCEDURE [dbo].[SP_KDB]
@np varchar(20),@kdb varchar(20) OUTPUT AS begin tran DECLARE @no int
SELECT @no=LastNum+1 FROM TransactionControl WHERE JenisPendapatanID='KDBYR'
SET @kdb = (select propsn from vw_header) + (select left(KotaBadan,2) +
left(KecamatanBadan,2) from MsWPData where ObyekBadanNo=@np) + right(
convert(varchar,year(getdate())),2) + right('00000000'+convert(varchar,
@no),8) UPDATE TransactionControl SET LastNum=@no,LastDate=getdate()
WHERE JenisPendapatanID='KDBYR' commit tran;

---------------------- Maluku Utara

CREATE PROCEDURE [dbo].[SP_KDBAYAR]
(@kdb varchar(20)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#kb') DROP TABLE #kb
SELECT TOP 50 v.*,KohirKet,KodeRekening AS RK,v.TglJatuhTempo AS JT,TglBayar AS
	TB INTO #kb FROM vw_penetapanomzet v LEFT JOIN NomorKohir k ON v.KohirID =
	k.KohirID WHERE KohirKet=@kdb
SELECT TOP 1 dbo.VNP(OBN) AS NOPOL,NoKTP,isnull((select top 1 Merk from MsMerk m
	where m.MerkID = w.MerkID),'') AS MERK,v.NamaBadan AS NAMA,vwau AS ALAMAT,
	isnull((select top 1 JenisKendaraan from MsJenisKendaraan j where j.Jenis =
	w.Jenis),'') AS JNS,isnull((select top 1 k.NamaTarif from MsTarifKompleks k
left join MsJenisTarif j on k.JenisTarif = j.JenisTarif where k.MerkID = w.MerkID
and k.Tipe = w.Tipe and k.ThnBuat = w.ThnBuat and j.Jenis = w.Jenis),'') AS TIPE,
	convert(int,isnull((select sum(Pajak) from #kb where RK like
	'4.1.1.01%' and year(MasaAwal) >= year(getdate())),0))AS PKBPOK,
	convert(int,isnull((select sum(Pajak) from #kb where RK like
	'4.1.1.01%' and year(MasaAwal) < year(getdate())),0)) AS PKBTGK,
	convert(int,isnull((select sum(JDenda)from #kb
		where RK like '4.1.1.01%'),0)) AS PKBDEN,TB,
	convert(int,isnull((select sum(Pajak) from #kb
		where RK like '4.1.1.03%'),0)) AS BBNPOK,
	convert(int,isnull((select sum(JDenda)from #kb
		where RK like '4.1.1.03%'),0)) AS BBNDEN,
	convert(int,isnull((select sum(Pajak) + sum(JKenaikan)
	from #kb where RK like '4.9.9.02%'),0)) AS SWDKLLJPOK,
	convert(int,isnull((select sum(JDenda)from #kb
		where RK like '4.9.9.02%'),0)) AS SWDKLLJDEN,
	convert(int,isnull((select sum(Pajak) from #kb
		where RK like '4.9.9.01%'),0)) AS PNBPPOK,
	convert(int,isnull((select sum(JDenda)from #kb
		where RK like '4.9.9.01%'),0)) AS PNBPDEN,
	convert(int,isnull((select sum(Pajak) + sum(JDenda)
		from #kb),0)) AS TOTAL,ThnBuat,NopolEks,
	convert(int,isnull((select sum(vwopsprov) from #kb
		where RK like '4.1.1.01%'),0)) AS PKBPOKPROV,
	convert(int,isnull((select sum(vwopskota) from #kb
		where RK like '4.1.1.01%'),0)) AS PKBPOKKOTA,
	convert(int,isnull((select sum(vwopsprov) from #kb
		where RK like '4.1.1.03%'),0)) AS BBNPOKPROV,
	convert(int,isnull((select sum(vwopskota) from #kb
		where RK like '4.1.1.03%'),0)) AS BBNPOKKOTA,
	convert(int,isnull((select sum(vwdendaopsprov) from #kb
		where RK like '4.1.1.01%'),0)) AS PKBDENPROV,
	convert(int,isnull((select sum(vwdendaopskota) from #kb
		where RK like '4.1.1.01%'),0)) AS PKBDENKOTA,
	convert(int,isnull((select sum(vwdendaopsprov) from #kb
		where RK like '4.1.1.03%'),0)) AS BBNDENPROV,
	convert(int,isnull((select sum(vwdendaopskota) from #kb
		where RK like '4.1.1.03%'),0)) AS BBNDENKOTA
	FROM #kb v LEFT JOIN MsWPData w ON v.WPID = w.WPID
	GROUP BY OBN,NoKTP,vwau,Mesin,Rangka,TB,MerkID,Tipe,v.NamaBadan,
	KecamatanBadan,w.Jenis,ThnBuat,Warna,KotaBadan,ThnBuat,NopolEks
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#kb') DROP TABLE #kb
commit tran;

CREATE PROCEDURE [dbo].[SP_KOHIR]
@blth char(4),@NoKohir varchar(8) OUTPUT AS begin tran
DECLARE @LastNum int if @blth <> '9999' begin
SELECT @LastNum = LastNum + 1 FROM TransactionControl
	WHERE JenisPendapatanID = 'KOHIRID'
SET @NoKohir = (select right(tahun_db,2) from vw_header)
	+ right('00000'+convert(varchar,@LastNum),6)
UPDATE TransactionControl SET LastNum = @LastNum,LastDate
	= getdate() WHERE JenisPendapatanID = 'KOHIRID' end
else if @blth = '9999' begin
SELECT @LastNum = LastNum + 1 FROM TransactionControl
	WHERE JenisPendapatanID = 'NOKOHIR'
SET @NoKohir = (select right(tahun_db,2) from vw_header)
	+ right('00000'+convert(varchar,@LastNum),6)
UPDATE TransactionControl SET LastNum = @LastNum,LastDate
	= getdate() WHERE JenisPendapatanID = 'NOKOHIR' end
commit tran;

CREATE PROCEDURE [dbo].[SP_LAST_SKP]
(@jns int,@skp varchar(8),@tgl datetime,@wpid int,@awal datetime,
@akhir datetime,@user varchar(20)) AS begin tran DECLARE @cwp int
IF @jns = 1 BEGIN SET @cwp = isnull((select WPID from MsWPData where
	WPID=@wpid and (AkhirSKP <= @akhir or AkhirSKP is null)),0)
	if @cwp = @wpid begin exec SP_HISTORY @wpid,'sk1',@user UPDATE MsWPData
		SET LastSKP=@skp,AwalSKP=@awal,AkhirSKP=@akhir,TglSKP=@tgl
		WHERE WPID=@wpid exec SP_HISTORY @wpid,'sk2',@user end END
ELSE BEGIN DECLARE @sk varchar(50),@tg datetime,@aw datetime,@ak datetime,
	@ck varchar(8) SET @ck = isnull((select top 1 KohirID from NomorKohir
	where WPID=@wpid order by MasaAkhir desc),'')
	IF @ck <> '' BEGIN exec SP_HISTORY @wpid,'sk3',@user
		SELECT TOP 1 @ak=MasaAkhir,@aw=MasaAwal,@tg=TglPenetapan,@sk=KohirID
			FROM NomorKohir WHERE KohirID=@ck UPDATE MsWPData SET TglSKP=@tg,
			AkhirSKP=@ak,AwalSKP=@aw,LastSKP=@sk WHERE WPID=@wpid
		exec SP_HISTORY @wpid,'sk2',@user END ELSE BEGIN
		SET @cwp = isnull((select top 1 HistoryID from MsHistory
			where WPID=@wpid and HistID='sk1' order by HistoryID),0)
		if @cwp = 0 begin UPDATE MsWPData SET LastSKP=null,TglSKP=null,
			AwalSKP=null,AkhirSKP=null WHERE WPID=@wpid end
		else begin exec SP_HISTORY @wpid,'sk3',@user
			SELECT TOP 1 @sk=LastSKP,@tg=TglSKP,@aw=AwalSKP,@ak=AkhirSKP FROM
				MsHistory WHERE HistoryID=@cwp UPDATE MsWPData SET TglSKP=@tg,
				LastSKP=@sk,AwalSKP=@aw,AkhirSKP=@ak WHERE WPID=@wpid
			exec SP_HISTORY @wpid,'sk2',@user end END END commit tran;

CREATE PROCEDURE [dbo].[SP_LDBH]
(@idtahu varchar(3),@idbuat varchar(3),@badan1 varchar(100),@pemda1 varchar(100),
@alamat1 varchar(100),@telepon1 varchar(100),@kota1 varchar(100),@tgllap1
varchar(100),@cek char(1),@thang varchar(4),@awal varchar(100),@akhir varchar(100),
@bln1 varchar(2),@bln2 varchar(2),@tgl1 datetime,@tgl2 datetime,@thn varchar(4))
AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sdi') DROP TABLE #sdi
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb') DROP TABLE #seb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pseb')DROP TABLE #pseb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb1')DROP TABLE #seb1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb2')DROP TABLE #seb2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pini')DROP TABLE #pini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini1')DROP TABLE #ini1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini2')DROP TABLE #ini2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#psdi')DROP TABLE #psdi
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sdi1')DROP TABLE #sdi1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sdi2')DROP TABLE #sdi2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra') DROP TABLE #pra
SELECT (case when @ops='S' then s.JmlBayar else (case when @ops='K' then vwopskota
	else (case when vwopsprov + vwopskota = 0 then s.JmlBayar else vwopsprov end)
	end) end) AS JB,s.NoKohir,SubKohir,s.TglBayar AS TB,OwnerSKR,(case when @ops='S'
	then JmlBayarDenda else (case when @ops='K' then vwdendaopskota else (case when
	vwdendaopsprov + vwdendaopskota = 0 then JmlBayarDenda else vwdendaopsprov end)
	end) end) AS JBD INTO #pra FROM SetoranHist s LEFT JOIN vw_penetapanomzet v ON
	s.NoKohir = v.NoKohir AND SubKohir = KohirID WHERE KodeRekening LIKE '4.1%' AND
	year(s.TglBayar) = @thn if @alamat1 <> '' begin DELETE FROM #pra WHERE OwnerSKR
	<> @alamat1 end
DELETE FROM #pra WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pra p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(s.Keterangan,8)='00000000')
DECLARE @b1 int,@b2 int,@b3 int SET @b1=1 SET @b2=2 SET @b3=3
if @bln2 in (4,5,6) begin SET @b1=4 SET @b2=5 SET @b3=6 end else 
if @bln2 in (7,8,9) begin SET @b1=7 SET @b2=8 SET @b3=9 end else
if @bln2 in (10,11,12) begin SET @b1=10 SET @b2=11 SET @b3=12 end
-------------------- SEB
SELECT sum(JB) AS SDSEB,UsahaBadan,'P' AS jns,KodeRekening AS REK INTO #pseb FROM ((#pra
	s LEFT JOIN PenetapanByOmzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID)
	LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID = v.ObyekBadanID) WHERE KodeRekening
	LIKE '4.1%' AND month(TB) = @b1 GROUP BY UsahaBadan,KodeRekening union
SELECT sum(JBD),RekeningDenda,'D',(select d.KodeRekening from MsJenisPendapatan d where
	d.JenisPendapatanID = j.RekeningDenda) FROM (((#pra s LEFT JOIN PenetapanByOmzet o
	ON s.NoKohir = o.NoKohir AND SubKohir = KohirID) LEFT JOIN vw_obyekbadan v ON
	o.ObyekBadanID = v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON JenisPendapatanID
	= UsahaBadan) WHERE v.KodeRekening LIKE '4.1%' AND month(TB) = @b1
	GROUP BY j.RekeningDenda
SELECT KodeRekening AS REK,v.WPID INTO #seb1 FROM ((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND SubKohir = KohirID) LEFT JOIN vw_obyekbadan v ON
	o.ObyekBadanID = v.ObyekBadanID) WHERE KodeRekening LIKE '4.1%' AND month(TB) = @b1
union SELECT (select d.KodeRekening from MsJenisPendapatan d where d.JenisPendapatanID
	= j.RekeningDenda),v.WPID FROM (((#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir
	= o.NoKohir AND SubKohir = KohirID) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID
	= v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON JenisPendapatanID = UsahaBadan)
	WHERE v.KodeRekening LIKE '4.1%' AND month(TB) = @b1
SELECT count(WPID) AS JK,REK INTO #seb2 FROM #seb1 GROUP BY REK
SELECT p.*,JK INTO #seb FROM #pseb p LEFT JOIN #seb2 s ON p.REK = s.REK
-------------------- INI
SELECT sum(JB) AS INI,UsahaBadan,'P' AS jns,KodeRekening AS REK INTO #pini FROM ((#pra
	s LEFT JOIN PenetapanByOmzet o ON s.NoKohir = o.NoKohir AND SubKohir = KohirID)
	LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID = v.ObyekBadanID) WHERE KodeRekening
	LIKE '4.1%' AND month(TB) = @b2 GROUP BY UsahaBadan,KodeRekening union
SELECT sum(JBD),RekeningDenda,'D',(select d.KodeRekening from MsJenisPendapatan d where
	d.JenisPendapatanID = j.RekeningDenda) FROM (((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND SubKohir = KohirID) LEFT JOIN vw_obyekbadan v ON
o.ObyekBadanID = v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID
	= v.UsahaBadan) WHERE v.KodeRekening LIKE '4.1%' AND month(TB) = @b2
	GROUP BY j.RekeningDenda
SELECT KodeRekening AS REK,v.WPID INTO #ini1 FROM ((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND SubKohir = KohirID) LEFT JOIN vw_obyekbadan v ON
o.ObyekBadanID = v.ObyekBadanID) WHERE KodeRekening LIKE '4.1%' AND month(TB) = @b2
union SELECT (select d.KodeRekening from MsJenisPendapatan d where d.JenisPendapatanID
	= j.RekeningDenda),v.WPID FROM (((#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir
	= o.NoKohir AND SubKohir = KohirID) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID =
	v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID = v.UsahaBadan)
	WHERE v.KodeRekening LIKE '4.1%' AND month(TB) = @b2
SELECT count(WPID) AS JK,REK INTO #ini2 FROM #ini1 GROUP BY REK
SELECT p.*,JK INTO #ini FROM #pini p LEFT JOIN #ini2 s ON p.REK = s.REK
-------------------- S/D
SELECT sum(JB) AS SDINI,UsahaBadan,'P' AS jns,KodeRekening AS REK INTO #psdi FROM ((#pra
	s LEFT JOIN PenetapanByOmzet o ON s.NoKohir = o.NoKohir AND SubKohir = KohirID)
	LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID = v.ObyekBadanID) WHERE KodeRekening
	LIKE '4.1%' AND month(TB) = @b3 GROUP BY UsahaBadan,KodeRekening union
SELECT sum(JBD),RekeningDenda,'D',(select d.KodeRekening from MsJenisPendapatan d where
	d.JenisPendapatanID = j.RekeningDenda) FROM (((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND SubKohir = KohirID) LEFT JOIN vw_obyekbadan v ON
o.ObyekBadanID = v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID
	= v.UsahaBadan) WHERE v.KodeRekening LIKE '4.1%' AND month(TB) = @b3
	GROUP BY j.RekeningDenda
SELECT KodeRekening AS REK,v.WPID INTO #sdi1 FROM ((#pra s LEFT JOIN PenetapanByOmzet
	o ON s.NoKohir = o.NoKohir AND SubKohir = KohirID) LEFT JOIN vw_obyekbadan v ON
o.ObyekBadanID = v.ObyekBadanID) WHERE KodeRekening LIKE '4.1%' AND month(TB) = @b3
union SELECT (select d.KodeRekening from MsJenisPendapatan d where d.JenisPendapatanID
	= j.RekeningDenda),v.WPID FROM (((#pra s LEFT JOIN PenetapanByOmzet o ON s.NoKohir
	= o.NoKohir AND SubKohir = KohirID) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID =
v.ObyekBadanID) LEFT JOIN MsJenisPendapatan j ON j.JenisPendapatanID = v.UsahaBadan)
	WHERE v.KodeRekening LIKE '4.1%' AND month(TB) = @b3
SELECT count(WPID) AS JK,REK INTO #sdi2 FROM #sdi1 GROUP BY REK
SELECT p.*,JK INTO #sdi FROM #psdi p LEFT JOIN #sdi2 s ON p.REK = s.REK
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra') DROP TABLE #pra
exec SP_LDBH_END @idtahu,@idbuat,@thn,@alamat1 commit tran;

CREATE PROCEDURE [dbo].[SP_LDBH_END]
(@idtahu varchar(3),@idbuat varchar(3),@thn varchar(4),@upt varchar(100)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab') DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin') DROP TABLE #fin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#urut')DROP TABLE #urut
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#oke') DROP TABLE #oke
DECLARE @jb varchar(100),@nm varchar(50),@np varchar(50),@pk varchar(50),@ibu varchar(50),
@kt varchar(50) SELECT @jb=isnull(Jabatan,''),@nm=isnull(Nama,''),@pk=isnull(Pangkat,''),
	@np=isnull(NIP,'') FROM MsPegawai WHERE PegawaiID=@idtahu SET @ibu = '' SET @kt = ''
if @upt <> '' begin SELECT @kt = Kota,@ibu = IbuKotaKab FROM MsKotaProp
	WHERE KotaPropID IN (select SS1 from MsUPT where UPTID = @upt) end
SELECT (case when len(PrefixNumber)=2 then '44' else (case when len(PrefixNumber)=6 then
	'46' else '45' end) end) AS PREFIX,(case when ParentID='' then 'H' else 'D' end) AS
	HEAD,KodeRekening AS REK,NamaJenisPendapatan AS NMREK,sum(isnull(SDINI,0)) AS SDINI,
sum(isnull(SDSEB,0)) AS SDSEB,sum(isnull(INI,0)) AS INI,isnull((CASE WHEN @upt='' THEN
(select top 1 TargetPendapatan from MsTargetPendapatan t left join MsJenisPendapatan a
	on t.JenisPendapatanID = a.JenisPendapatanID where a.KodeRekening = j.KodeRekening
	and t.TahunPendapatan=@thn) ELSE (select top 1 Nilai from ((MsTargetPendapatan t
left join MsJenisPendapatan a on t.JenisPendapatanID = a.JenisPendapatanID) left join
	MsTargetWilayah w on t.JenisPendapatanID = w.JPID and t.TahunPendapatan = w.Tahun)
	where a.KodeRekening = j.KodeRekening and t.TahunPendapatan=@thn and KPID in (select
	SS1 from MsUPT where UPTID = @upt)) end),0) AS TRG,j.JenisPendapatanID AS JPID,
	isnull((select JK from #seb2 s where s.REK = j.KodeRekening),0) AS JSEB,
	isnull((select JK from #ini2 i where i.REK = j.KodeRekening),0) AS JINI,
	isnull((select JK from #sdi2 d where d.REK = j.KodeRekening),0) AS JSDI
	INTO #gab FROM (((MsJenisPendapatan j
	LEFT JOIN #sdi sdi ON j.JenisPendapatanID = sdi.UsahaBadan AND sdi.jns='P')
	LEFT JOIN #seb seb ON j.JenisPendapatanID = seb.UsahaBadan AND seb.jns='P')
	LEFT JOIN #ini ini ON j.JenisPendapatanID = ini.UsahaBadan AND ini.jns='P')
	WHERE [Status]='1' AND j.FlagBendaBerharga='N' AND KodeRekening NOT LIKE '4.9%'
	GROUP BY KodeRekening,FlagJenisPendapatan,NamaJenisPendapatan,
	ParentID,PrefixNumber,j.JenisPendapatanID union
SELECT (case when len(PrefixNumber)=2 then '44' else (case when len(PrefixNumber)=6 then
	'46' else '45' end) end),(case when ParentID='' then 'H' else 'D' end),KodeRekening,
NamaJenisPendapatan,sum(isnull(sdi.SDINI,0)),sum(isnull(seb.SDSEB,0)),sum(isnull(ini.INI,
0)),isnull((CASE WHEN @upt='' THEN (select top 1 TargetPendapatan from MsTargetPendapatan
	t left join MsJenisPendapatan a on t.JenisPendapatanID = a.JenisPendapatanID where
	a.KodeRekening = j.KodeRekening and t.TahunPendapatan = @thn) ELSE (select top 1
Nilai from ((MsTargetPendapatan t left join MsJenisPendapatan a on t.JenisPendapatanID
	= a.JenisPendapatanID) left join MsTargetWilayah w on t.JenisPendapatanID = w.JPID
	and t.TahunPendapatan = w.Tahun) where a.KodeRekening = j.KodeRekening and
	t.TahunPendapatan = @thn and KPID in (select SS1 from MsUPT where UPTID = @upt))
	END),0) AS TRG,j.JenisPendapatanID,
	isnull((select JK from #seb2 s where s.REK = j.KodeRekening),0) AS JSEB,
	isnull((select JK from #ini2 i where i.REK = j.KodeRekening),0) AS JINI,
	isnull((select JK from #sdi2 d where d.REK = j.KodeRekening),0) AS JSDI
	FROM (((MsJenisPendapatan j
	LEFT JOIN #sdi sdi ON j.JenisPendapatanID = sdi.UsahaBadan AND sdi.jns='D')
	LEFT JOIN #seb seb ON j.JenisPendapatanID = seb.UsahaBadan AND seb.jns='D')
	LEFT JOIN #ini ini ON j.JenisPendapatanID = ini.UsahaBadan AND ini.jns='D')
	WHERE [Status]='1' AND j.FlagBendaBerharga = 'S' AND KodeRekening LIKE '4.1.4%'
	AND KodeRekening NOT LIKE '4.1.4.07.9%' GROUP BY KodeRekening,FlagJenisPendapatan,
	NamaJenisPendapatan,ParentID,PrefixNumber,j.JenisPendapatanID ORDER BY REK
SELECT PREFIX,HEAD,left(REK,5) AS FLAG,REK,NMREK,SDINI,SDSEB,INI,(CASE WHEN PREFIX='44'
	THEN left(REK,6) ELSE (CASE WHEN PREFIX='45' THEN left(REK,9) + (case when REK in
	(select top 1 KodeRekening from MsJenisPendapatan where len(PrefixNumber)=4 and
		PrefixNumber in (select distinct left(PrefixNumber,4) from MsJenisPendapatan
		where len(PrefixNumber)=6)) then 'X' else '' end) ELSE left(REK,12) END) END)
	AS PARENT,TRG,JPID,JSEB,JINI,JSDI INTO #fin FROM #gab g union SELECT MTGLEVEL,'M',
	left(ltrim(rtrim(KDPER)),5),ltrim(rtrim(KDPER)),upper(ltrim(rtrim(NMPER))),0,0,0,
	(case when MTGLEVEL='42' then '' else left(ltrim(rtrim(KDPER)),4) end),0,'',0,0,0
	FROM MATANGD WHERE KDPER NOT LIKE '4.9%' AND MTGLEVEL in ('42','43') ORDER BY g.REK
CREATE TABLE #urut(PREFIX int IDENTITY(1,1),REK varchar(30)) INSERT INTO #urut(REK)
	SELECT REK FROM #fin WHERE PREFIX='44' ORDER BY REK SELECT f.REK,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(INI) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE INI END) else (CASE WHEN HEAD='H' THEN
	(select sum(INI) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(INI) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(INI) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS INI,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(SDSEB) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE SDSEB END) else (CASE WHEN HEAD='H' THEN
	(select sum(SDSEB) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(SDSEB) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(SDSEB) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS SDSEB,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(SDINI) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE SDINI END) else (CASE WHEN HEAD='H' THEN
	(select sum(SDINI) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(SDINI) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(SDINI) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS SDINI,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(TRG) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE TRG END) else (CASE WHEN HEAD='H' THEN
	(select sum(TRG) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(TRG) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(TRG) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS TRG,NMREK,
	HEAD,FLAG,PARENT,isnull(convert(varchar,u.PREFIX),'') AS PREFIX,JPID,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(JSEB) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE JSEB END) else (CASE WHEN HEAD='H' THEN
	(select sum(JSEB) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(JSEB) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(JSEB) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS JSEB,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(JINI) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE JINI END) else (CASE WHEN HEAD='H' THEN
	(select sum(JINI) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(JINI) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(JINI) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS JINI,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(JSDI) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE JSDI END) else (CASE WHEN HEAD='H' THEN
	(select sum(JSDI) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(JSDI) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(JSDI) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS JSDI
	INTO #oke FROM #fin f LEFT JOIN #urut u ON f.REK = u.REK ORDER BY f.REK
SELECT REK,NMREK,INI,SDSEB,SDINI,TRG,JSEB,JINI,JSDI,HEAD,FLAG,PARENT,PREFIX,@jb AS JAB,
	@nm AS NAMA,@np AS NIP,@pk AS PKT,@kt AS KOTA,@ibu AS IBU FROM #oke o union
SELECT 'X','JUMLAH TOTAL',(select sum(INI) from #fin),
	(select sum(SDSEB)from #fin),(select sum(SDINI)from #fin),
	(select sum(TRG)  from #fin),(select sum(JSEB) from #fin),
	(select sum(JINI) from #fin),(select sum(JSDI) from #fin),'D','4.X.X',
	'','',@jb,@nm,@np,@pk,@kt,@ibu union SELECT '4.1.4.X','JUMLAH',
	(select sum(INI)  from #fin where left(REK,5)='4.1.4'),
	(select sum(SDSEB)from #fin where left(REK,5)='4.1.4'),
	(select sum(SDINI)from #fin where left(REK,5)='4.1.4'),
	(select sum(TRG)  from #fin where left(REK,5)='4.1.4'),
	(select sum(JSEB) from #fin where left(REK,5)='4.1.4'),
	(select sum(JINI) from #fin where left(REK,5)='4.1.4'),
	(select sum(JSDI) from #fin where left(REK,5)='4.1.4'),'D','4.1.4',
	'','',@jb,@nm,@np,@pk,@kt,@ibu union SELECT DISTINCT left(REK,12),
	(select top 1 NMPER from MATANGD m where m.KDPER = left(o.REK,12)),
	(select sum(INI)  from #fin f where left(f.REK,12) = left(o.REK,12)),
	(select sum(SDSEB)from #fin f where left(f.REK,12) = left(o.REK,12)),
	(select sum(SDINI)from #fin f where left(f.REK,12) = left(o.REK,12)),
	(select sum(TRG)  from #fin f where left(f.REK,12) = left(o.REK,12)),
	(select sum(JSEB) from #fin f where left(f.REK,12) = left(o.REK,12)),
	(select sum(JINI) from #fin f where left(f.REK,12) = left(o.REK,12)),
	(select sum(JSDI) from #fin f where left(f.REK,12) = left(o.REK,12)),
'S',left(REK,5),left(REK,9),'',@jb,@nm,@np,@pk,@kt,@ibu FROM #oke o WHERE HEAD='D'
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sdi') DROP TABLE #sdi
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb') DROP TABLE #seb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pseb')DROP TABLE #pseb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb1')DROP TABLE #seb1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb2')DROP TABLE #seb2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pini')DROP TABLE #pini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini1')DROP TABLE #ini1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini2')DROP TABLE #ini2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#psdi')DROP TABLE #psdi
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sdi1')DROP TABLE #sdi1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sdi2')DROP TABLE #sdi2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab') DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin') DROP TABLE #fin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#urut')DROP TABLE #urut
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#oke') DROP TABLE #oke
commit tran;

CREATE PROCEDURE [dbo].[SP_LH_PBKP]
(@idtahu varchar(4),@idbend varchar(4),@badan1 varchar(50),@pemda1 varchar(50),
@alamat1 varchar(50),@telepon1 varchar(50),@kota1 varchar(50),@harini datetime,
@cek char(1)) AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pk')  DROP TABLE #pk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#dn')  DROP TABLE #dn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bn')  DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pa')  DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#iw')  DROP TABLE #iw
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fiw') DROP TABLE #fiw
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd')  DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tpa') DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tda') DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tp')  DROP TABLE #tp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pnb') DROP TABLE #pnb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#jml') DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#gab') DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ht')  DROP TABLE #ht
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#his') DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#sah') DROP TABLE #sah
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#freg')DROP TABLE #freg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#oreg')DROP TABLE #oreg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#non') DROP TABLE #non
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#end') DROP TABLE #end
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),
@dn dec(18,2),@jbn varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),
@pid char(1),@fpd int,@cu char(10),@tyl datetime,@pk dec(18,2),@up dec(18,2),
@ud dec(18,2),@iw dec(18,2),@fpp int,@jiw dec(18,2),@jrl dec(18,2),@out dec(18,2),
@reg dec(18,2),@fb1p int,@fb1d int,@fsp int,@fb2p int,@fiw int,@wil char(2),
@fnp int,@fnd int,@fsd int,@fb2d int,@fout int,@freg int,@fini int
SELECT @pk=0,@dn=0,@UP=0,@UD=0,@jrl=0,@jiw=0 SET @wil = (select right(SS1,2) from
	MsUPT where UPTID = (select UPTID from MsPegawai where PegawaiID = @idbend))
SET @tyl = isnull((select top 1 TglBayar from SetoranHist where TglBayar < @harini
	and year(TglBayar) = year(@harini) order by TglBayar desc),@harini)
SET @pid = (SELECT (case when (select KodeUPT from MsUPT where
	UPTID = (select UPTID from MsPegawai where PegawaiID=@idbend))
	= (select kode_badan from vw_header) then 'A' else 'U' end))
SELECT BendaharaID INTO #bn FROM MsBendahara b LEFT JOIN MsPegawai p ON b.PegawaiID =
	p.PegawaiID WHERE UPTID IN (select UPTID from MsPegawai where PegawaiID = @idbend)
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idbend
if @tyl < @harini begin
	SELECT (case when @ops='S' then s.JmlBayar else (case when @ops='K' then
		vwopskota else (case when vwopsprov + vwopskota = 0 then s.JmlBayar
		else vwopsprov end) end) end) AS JmlBayar,h.NamaJenisPendapatan AS JP,
		s.NoKohir,SubKohir,s.TglBayar INTO #pk FROM (((SetoranHist s LEFT JOIN
		vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID)
		LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening)
		LEFT JOIN MsJenisPendapatan h ON j.ParentID = h.JenisPendapatanID)
		WHERE s.TglBayar <= @tyl AND j.FlagBendaBerharga='S' AND BendaharaID
		IN (select * from #bn) AND year(s.TglBayar) = year(@harini)
	DELETE FROM #pk WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pk p LEFT JOIN
	NomorKohir n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID
		= s.SubKohir) WHERE NTPD is null AND right(Keterangan,8)='00000000')
	SET @pk = isnull((select sum(JmlBayar) from #pk),0)
	SET @up = isnull((select sum(JmlBayar) from #pk where
		JP not like '%SWDK%' and JP not like '%PNBP%'),0)
	SELECT (case when @ops='S' then JmlBayarDenda else (case when @ops='K' then
		vwdendaopskota else (case when vwdendaopsprov + vwdendaopskota = 0 then
		JmlBayarDenda else vwdendaopsprov end) end) end) AS JBD,
		d.NamaJenisPendapatan AS JP,s.NoKohir,SubKohir,s.TglBayar INTO #dn FROM
		((((SetoranHist s LEFT JOIN vw_penetapanomzet o ON s.NoKohir = o.NoKohir
		AND s.SubKohir = o.KohirID) LEFT JOIN MsJenisPendapatan j ON o.UsahaBadan
		= j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan d ON j.RekeningDenda
		= d.JenisPendapatanID) LEFT JOIN MsJenisPendapatan h ON d.ParentID =
		h.JenisPendapatanID) WHERE s.TglBayar <= @tyl AND JmlBayarDenda IS NOT NULL
		AND year(s.TglBayar) = year(@harini) AND BendaharaID IN (select * from #bn)
		AND JmlBayarDenda > 0 AND d.JenisPendapatanID IS NOT NULL
	DELETE FROM #dn WHERE NoKohir IN (SELECT p.NoKohir FROM ((#dn p LEFT JOIN
	NomorKohir n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID
		= s.SubKohir) WHERE NTPD is null AND right(Keterangan,8)='00000000')
	SET @dn = isnull((select sum(JBD) from #dn),0)
	SET @ud = isnull((select sum(JBD) from #dn where
		JP not like'%SWDK%' and JP not like'%PNBP%'),0)
	SET @jiw = isnull((SELECT sum(JKenaikan) FROM SetoranHist s LEFT JOIN
		vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID
	WHERE BendaharaID IN (select * from #bn) AND month(s.TglBayar) = month(@harini)
		AND year(s.TglBayar) = year(@harini) AND day(s.TglBayar) <= day(@harini)),0)
	SET @jrl = isnull((select sum(JmlBayar) from #pk where JP
		like '%SWDK%' and month(TglBayar) = month(@harini)),0)
	SET @jrl = @jrl + isnull((select sum(JBD) from #dn where
		JP like '%SWDK%' and month(TglBayar) = month(@harini)),0) end
SELECT * INTO #pd FROM PendataanByOmzetDtl d WHERE NoKohir IN
	(select NoKohir from SetoranHist where TglBayar = @harini)
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,isnull(sum(sp.JmlBayar),0) AS INI,Keterangan
	AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,LokasiKend,left(TransID,1) + '1.'
	+ jh.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1) else ''
	end) AS JPH,NamaBadan,vwau,OBN,vwplat,TransID,sp.NoKohir,(select top 1 (case when NTPD
	is null then null else KohirKet end) from NomorKohir n where n.KohirID = sp.SubKohir)
	AS JNT,(select top 1 KohirKet from NomorKohir n where n.KohirID = sp.SubKohir) AS JKB,
(case when right(Keterangan,8)='00000000' then null else Keterangan end) AS JNC INTO #pa
	FROM ((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir = op.NoKohir
	AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening =
	op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID)
LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) WHERE j.KodeRekening NOT LIKE '4.1.4%' AND
	j.FlagBendaBerharga='S' AND sp.TglBayar=@harini AND BendaharaID IN (select * from #bn)
	GROUP BY TransID,j.KodeRekening,Keterangan,vwplat,vwau,WPID,j.NamaJenisPendapatan,OBN,
	jh.NamaJenisPendapatan,SubKohir,NamaBadan,sp.NoKohir,LokasiKend
DECLARE @jn int,@jk int,@js int,@jb int,@jt int,@ji int,@jl int,@LK char(2)
select @LK = right(SS1,2) from vw_bend b left join MsUPT u on b.UPTID =
	u.UPTID where PegawaiID = @idbend CREATE TABLE #ht (ht varchar(50))
insert into #ht select distinct JNC from #pa select @jn=count(ht)from #ht delete from #ht
insert into #ht select distinct OBN from #pa select @jk=count(ht)from #ht delete from #ht
insert into #ht select distinct SKP from #pa select @js=count(ht)from #ht delete from #ht
insert into #ht select distinct JKB from #pa select @jb=count(ht)from #ht delete from #ht
insert into #ht select distinct JNT from #pa select @jt=count(ht)from #ht delete from #ht
insert into #ht select distinct OBN from #pa where left(LokasiKend,2) = @LK
	select @ji=count(ht)from #ht delete from #ht
insert into #ht select distinct OBN from #pa where left(LokasiKend,2) <> @LK
	select @jl=count(ht)from #ht delete from #ht
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pa p LEFT JOIN NomorKohir
	n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
SELECT JKenaikan,p.NoKohir,SKP,p.Notice INTO #iw FROM #pa p LEFT JOIN vw_penetapanomzet o
ON p.NoKohir = o.NoKohir AND p.SKP = o.KohirID WHERE JPH = '31.SWDKLLJ' AND JKenaikan > 0
SET @iw = isnull((select sum(JKenaikan) from #iw),0) SELECT DISTINCT Notice INTO #fiw
	FROM #iw SET @fiw = isnull((select distinct count(Notice) from #fiw),0)
UPDATE #pa SET INI = INI - JKenaikan FROM #pa p LEFT JOIN #iw i ON p.SKP
	= i.SKP AND p.NoKohir = i.NoKohir WHERE JKenaikan IS NOT NULL
SELECT WPID,jd.KodeRekening AS REK,'D' AS JNS,isnull(sum(sp.JmlBayarDenda),0) AS INI,
	Keterangan AS Notice,jd.NamaJenisPendapatan AS JP,SubKohir AS SKP,left(TransID,1) +
	'2.' + jd.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1)
	else '' end) AS JPH,NamaBadan,vwau,OBN,vwplat,TransID,sp.NoKohir,WPID AS IDWP
	INTO #tda FROM (((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
	= op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j
	ON op.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda = jd.JenisPendapatanID) LEFT JOIN
MsJenisPendapatan jh ON jd.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd d ON sp.NoKohir
= d.NoKohir) WHERE sp.TglBayar=@harini AND JmlBayarDenda > 0 AND jd.JenisPendapatanID is
not null AND JmlBayarDenda is not null AND jd.KodeRekening LIKE '4.1.4%' AND BendaharaID
	IN (select * from #bn) GROUP BY TransID,jd.KodeRekening,Keterangan,vwplat,vwau,WPID,
	jd.NamaJenisPendapatan,OBN,jh.NamaJenisPendapatan,SubKohir,NamaBadan,sp.NoKohir
DELETE FROM #tda WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n ON p.SKP
	= n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD is null
	AND right(Keterangan,8)='00000000')
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,NamaBadan,TransID,NoKohir,(case when
	OBN = convert(varchar,WPID) then isnull((select top 1 vw_al_usaha from vw_history h
	where h.WPID = v.WPID order by DateUpdHist desc),'') else vwau end) AS vwau,(case when
	OBN = convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo+space(10)+'lama'
	from MsHistory h where h.WPID = v.WPID order by DateUpdHist desc),'') else isnull(
	(select top 1 ObyekBadanNo+space(10)+'lama' from ((MsHistory h left join SetoranHist a
		on h.LastSKP = a.SubKohir) left join SetoranHist b on a.Keterangan = b.Keterangan)
		where DateUpdHist > @harini and h.WPID = v.WPID and SKP = b.SubKohir and
		ObyekBadanNo <> OBN),OBN) end) AS OBN,vwplat,WPID AS IDWP,
(case when OBN <> convert(varchar,WPID) then (select (case when left(KecamatanBadan,2) <>
	KlasifikasiID then left(LokasiKend,2) else isnull((select top 1 left(KecamatanBadan,2)
	from vw_history h where h.WPID = v.WPID order by DateUpdHist desc),'') end) from
	MsWPData m where m.WPID = v.WPID) else isnull((select top 1 left(KecamatanBadan,2)
	from vw_history h where h.WPID = v.WPID order by DateUpdHist desc),'') end) AS IDLOK
	INTO #tpa FROM #pa v union
SELECT REK,JNS,isnull((select top 1 JKenaikan from #iw i where i.NoKohir = v.NoKohir),0)
	AS INI,Notice,SKP,JP + ' IWKBU' AS JP,JPH,NamaBadan,TransID,NoKohir,(case when OBN =
	convert(varchar,WPID) then isnull((select top 1 vw_al_usaha from vw_history h where
	h.WPID = v.WPID order by DateUpdHist desc),'') else vwau end) AS vwau,(case when OBN
	= convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo + space(10) + 'lama'
	from MsHistory h where h.WPID = v.WPID order by DateUpdHist desc),'') else isnull(
	(select top 1 ObyekBadanNo+space(10)+'lama' from ((MsHistory h left join SetoranHist a
		on h.LastSKP = a.SubKohir) left join SetoranHist b on a.Keterangan = b.Keterangan)
		where DateUpdHist > @harini and h.WPID = v.WPID and SKP = b.SubKohir and
		ObyekBadanNo <> OBN),OBN) end) AS OBN,vwplat,WPID,
(case when OBN <> convert(varchar,WPID) then (select (case when left(KecamatanBadan,2) <>
	KlasifikasiID then left(LokasiKend,2) else isnull((select top 1 left(KecamatanBadan,2)
	from vw_history h where h.WPID = v.WPID order by DateUpdHist desc),'') end) from
	MsWPData m where m.WPID = v.WPID) else isnull((select top 1 left(KecamatanBadan,2)
	from vw_history h where h.WPID = v.WPID order by DateUpdHist desc),'') end) FROM #pa v
	WHERE NoKohir IN (select NoKohir from #iw) AND JPH = '31.SWDKLLJ' UPDATE #tpa
	SET OBN = dbo.VNP(OBN) + (case when OBN like '%lama' then ' nopol lama' else '' end)
SELECT DISTINCT REK,JNS,INI,Notice,SKP,JP,JPH INTO #pnb FROM #tpa
	union SELECT DISTINCT REK,JNS,INI,Notice,SKP,JP,JPH FROM #tda
SELECT DISTINCT replace(OBN,' ','') AS OBN INTO #freg FROM #tpa WHERE left(JPH,1) IN
	('1','2') AND IDLOK <> @wil union SELECT DISTINCT OBN FROM #tda WHERE left(JPH,1)
	IN ('1','2') AND IDWP IN (select IDWP from #tpa where left(JPH,1) in ('1','2')
	and IDLOK <> @wil)
SELECT SKP,JNS,isnull(INI,0) AS INI,(case when left(JPH,1)='1' then 'PKB' else 'BBN'
	end) AS JPH,replace(OBN,' ','') AS OBN INTO #oreg FROM #tpa WHERE left(JPH,1) IN
	('1','2') AND replace(OBN,' ','') IN (select OBN from #freg) union
SELECT SKP,JNS,isnull(INI,0),(case when left(JPH,1)='1' then 'PKB' else 'BBN' end),
	OBN FROM #tda WHERE left(JPH,1) IN ('1','2') AND OBN IN (select OBN from #freg)
SELECT *,isnull((select sum(ini) from #tpa where JPH='11.PKB'),0)AS P11,
	isnull((select sum(ini)from #tpa where JPH='21.BBN-KB1'),0) AS P211,
	isnull((select sum(ini)from #tpa where JPH='21.BBN-KB2'),0) AS P212,
	isnull((select sum(ini)from #tpa where JPH='31.SWDKLLJ'
		and JP not like '% IWKBU'),0) AS P31,
	isnull((select sum(ini)from #pnb where JPH='41.PNBP'),0) AS P41,
	isnull((select sum(ini)from #tda where JPH='12.Denda PKB'),0) AS D12,
	isnull((select sum(ini)from #tda where JPH='22.Denda BBN-KB1'),0)AS D221,
	isnull((select sum(ini)from #tda where JPH='22.Denda BBN-KB2'),0)AS D222,
	isnull((select sum(ini)from #tda where JPH='32.Denda SWDKLLJ'),0)AS D32,
	isnull((select sum(ini)from #pnb where JPH='42.Denda PNBP'),0) AS D42,
	isnull((select sum(ini)from #tpa where JPH='33.IWKBU'),0) AS P33 INTO #tp FROM #tpa
SELECT p.*,isnull(d.INI,0) AS DENDA INTO #ini FROM #tp p LEFT JOIN #tda d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) ORDER BY REK
CREATE TABLE #jml (URUT int IDENTITY(1,1),REK varchar(100))
INSERT INTO #jml SELECT DISTINCT REK FROM #ini ORDER BY REK
SELECT URUT,i.* INTO #gab FROM #jml j LEFT JOIN #ini i ON j.REK = i.REK
SET @fini=isnull((select count(distinct OBN) from #gab where left(JPH,1) in ('1','2')),0)
SET @fpp =isnull((select count(distinct OBN) from #gab where JPH='11.PKB' and INI > 0),0)
SET @fpd =isnull((select count(distinct OBN) from #gab where JPH='11.PKB' and DENDA > 0),0)
SET @fb1p=isnull((select count(distinct OBN) from #gab where JPH='21.BBN-KB1' and INI > 0),0)
SET @fb1d=isnull((select count(distinct OBN) from #gab where JPH='21.BBN-KB1' and DENDA > 0),0)
SET @fb2p=isnull((select count(distinct OBN) from #gab where JPH='21.BBN-KB2' and INI > 0),0)
SET @fb2d=isnull((select count(distinct OBN) from #gab where JPH='21.BBN-KB2' and DENDA > 0),0)
SET @fsp =isnull((select count(distinct OBN) from #gab where JPH='31.SWDKLLJ' and INI > 0),0)
SET @fsd =isnull((select count(distinct OBN) from #gab where JPH='31.SWDKLLJ' and DENDA > 0),0)
SET @fnp =isnull((select count(distinct OBN) from #gab where JPH='41.PNBP' and INI > 0),0)
SET @fnd =isnull((select count(distinct OBN) from #gab where JPH='41.PNBP' and DENDA > 0),0)
SELECT DISTINCT NamaBadan,ObyekBadanNo,LastSKP,vw_al_usaha INTO #his FROM vw_history
	WHERE vw_histid IN ('hw1','jb1') AND LastSKP + ObyekBadanNo IN (select distinct
	SKP + replace(OBN,' ','') from #gab) AND replace((replace((replace(NamaBadan,',',
	'')),'.','')),' ','') NOT IN (select distinct replace((replace((replace(NamaBadan,
	',','')),'.','')),' ','') from #gab)
UPDATE #gab SET NamaBadan = h.NamaBadan,vwau = h.vw_al_usaha FROM #his h LEFT
	JOIN #gab g ON h.ObyekBadanNo = replace(g.OBN,' ','') AND h.LastSKP = g.SKP
UPDATE #gab SET INI = TarifPajak FROM #gab g LEFT JOIN #pd p ON g.NoKohir
	= p.NoKohir AND g.TransID = p.TransID WHERE JPH LIKE '4%'
UPDATE #gab SET DENDA = (case when INI=0 or g.TransID<>'43' or p.TransID<>'43'
	then 0 else (TarifPajak / INI * DENDA) end) FROM #gab g LEFT JOIN #pd p ON
	g.NoKohir = p.NoKohir AND g.TransID = p.TransID WHERE JPH LIKE '4%'
UPDATE #gab SET JP = (select top 1 JP from #gab b where b.SKP = g.SKP
	and JPH like '1%') FROM #gab g WHERE JPH NOT LIKE '3%'
UPDATE #gab SET JPH = (case when g.TransID='42' then '42' else '41' end) +
	'.PNBP - Biaya ' + t.Trans FROM #gab g LEFT JOIN MsTrans t ON g.TransID
	= t.TransID WHERE JPH LIKE '4%'
UPDATE #gab SET JPH = '33.IWKBU',DENDA = 0 WHERE JP LIKE '% IWKBU'
SELECT TOP 1 isnull((case when TglSah1 = @harini then NoSah1 else '' end),'') AS
	NoSah,ObyekBadanNo AS OBN INTO #sah FROM msobyekbadan WHERE ObyekBadanNo IN
	(select distinct replace(OBN,' ','') from #gab) AND TglSah1 = @harini union
SELECT TOP 1 isnull((case when TglSah2 = @harini then NoSah2 else '' end),''),
	ObyekBadanNo FROM msobyekbadan WHERE ObyekBadanNo IN (select distinct
	replace(OBN,' ','') from #gab) AND TglSah2 = @harini union
SELECT TOP 1 isnull((case when TglSah3 = @harini then NoSah3 else '' end),''),
	ObyekBadanNo FROM msobyekbadan WHERE ObyekBadanNo IN (select distinct
	replace(OBN,' ','') from #gab) AND TglSah3 = @harini union
SELECT TOP 1 isnull((case when TglSah4 = @harini then NoSah4 else '' end),''),
	ObyekBadanNo FROM msobyekbadan WHERE ObyekBadanNo IN (select distinct
	replace(OBN,' ','') from #gab) AND TglSah4 = @harini
DECLARE @D12 dec(18,2),@D221 dec(18,2),@D222 dec(18,2)
SET @D12  = isnull((select sum(DENDA) from #gab where JPH='11.PKB'),0)
SET @D221 = isnull((select sum(DENDA) from #gab where JPH='21.BBN-KB1'),0)
SET @D222 = isnull((select sum(DENDA) from #gab where JPH='21.BBN-KB2'),0)
if @ops <> 'S' begin UPDATE #oreg SET INI = isnull(
	(case when @ops='P' then (case when vwopsprov + vwopskota = 0
		then INI else vwopsprov end) else vwopskota end),0)
	FROM #oreg LEFT JOIN vw_penetapanomzet ON SKP = KohirID
	AND JPH = left(Jenis,3) WHERE JNS='P' UPDATE #oreg SET INI = isnull(
	(case when @ops='P' then (case when vwdendaopsprov + vwdendaopskota = 0
		then INI else vwdendaopsprov end) else vwdendaopskota end),0)
	FROM #oreg LEFT JOIN vw_penetapanomzet ON SKP = KohirID
	AND JPH = left(Jenis,3) WHERE JNS='D' end
SET @reg = isnull((select sum(INI) from #oreg),0)
SET @freg= isnull((select count(distinct OBN) FROM #oreg where INI > 0),0)
exec SP_LH_PBKP_LUAR @idbend,@harini,@ops,@out output,@fout output
IF (select count(URUT) from #gab) = 0 BEGIN
SELECT 1 AS URUT,''AS REK,''AS JNS,0 AS INI,''AS Notice,''AS SKP,''AS JP,''AS JPH,
	''AS NamaBadan,''AS vwau,''AS OBN,''AS vwplat,0 AS P11,0 AS P211,0 AS P212,
	0 AS P31,0 AS P41,@D12 AS D12,@D221 AS D221,@D222 AS D222,0 AS D32,0 AS D42,
	0 AS DENDA,@jth AS JTAHU,@nmth AS NMTAHU,@npth AS NPTAHU,@pth AS PTAHU,@jbn
	AS JBEND,@nmbn AS NMBEND,@npbn AS NPBEND,@pbn AS PBEND,@pk AS PYL,@dn AS DYL,
	@up AS UPL,@ud AS UDL,@tyl AS TYL,@jrl AS JRL,@jiw AS JIW,@jk AS JK,@ji AS JI,
	@jl AS JL,@js AS JS,@jn AS JN,@jb AS JB,@jt AS JT,@fpp AS FPP,@fpd AS FPD,
	@fb1p AS FB1P,@fb1d AS FB1D,@fb2p AS FB2P,@fb2d AS FB2D,@fsp AS FSP,@fsd AS
	FSD,@iw AS IW,@fiw AS FIW,@fnp AS FNP,@fnd AS FND,@out AS LUAR,@reg AS REG,
	@fini AS FINI,@fout AS FLUAR,@freg AS FREG END ELSE BEGIN
SELECT DISTINCT SKP,KodeBank,char(13) + (case when KodeBank='000' then 'Signal'
	else 'Espay' end) AS CNL INTO #non FROM #gab g LEFT JOIN NomorKohir n ON g.SKP =
	n.KohirID WHERE KohirID IN (select distinct SKP from #gab) AND KodeBank <> '131'
	IF @alamat1 <> '' BEGIN if @alamat1 = '0' begin DECLARE @P11 dec(18,2),
		@P211 dec(18,2),@P212 dec(18,2),@P31 dec(18,2),@D32 dec(18,2)
	DELETE FROM #gab WHERE SKP IN (select SKP from #non) end else begin
	DELETE FROM #gab WHERE SKP NOT IN (select SKP from #non) end
	SET @P11 = isnull((select sum(INI) from #gab where JPH='11.PKB'),0)
	SET @D12 = isnull((select sum(DENDA)from #gab where JPH='11.PKB'),0)
	SET @P211= isnull((select sum(INI) from #gab where JPH='21.BBN-KB1'),0)
	SET @D221= isnull((select sum(DENDA)from #gab where JPH='21.BBN-KB1'),0)
	SET @P212= isnull((select sum(INI) from #gab where JPH='21.BBN-KB2'),0)
	SET @D222= isnull((select sum(DENDA)from #gab where JPH='21.BBN-KB2'),0)
	SET @D32 = isnull((select sum(DENDA)from #gab where JPH='31.SWDKLLJ'),0)
	SET @P31 = isnull((select sum(INI) from #gab where JPH='31.SWDKLLJ'),0)
	SET @iw  = isnull((select sum(INI) from #gab where JPH='33.IWKBU'),0)
	UPDATE #gab SET P11=@P11, P211=@P211, P212=@P212, P31=@P31, D32=@D32
	DELETE FROM #gab WHERE left(JPH,1)='4' SELECT @fpp=null,@fpd=null,@fb1p=null,
	@fb1d=null,@fb2p=null,@fb2d=null,@fini=null,@fsp=null,@fsd=null,@fiw=null END
SELECT DISTINCT URUT,REK,JNS,INI,Notice,SKP + isnull((select CNL from #non n where n.SKP
	= g.SKP),'') AS SKP,JP,JPH,NamaBadan,vwau,OBN+(case when JPH like '%sah%STNK%' then
isnull((select top 1 '---'+NoSah from #sah s where s.OBN = replace(g.OBN,' ','')),'') else
'' end) AS OBN,vwplat,P11,P211,P212,P31,P41,@D12 AS D12,@D221 AS D221,@D222 AS D222,D32,D42,
	DENDA,@jth AS JTAHU,@nmth AS NMTAHU,@npth AS NPTAHU,@pth AS PTAHU,@jbn AS JBEND,@nmbn AS
	NMBEND,@npbn AS NPBEND,@pbn AS PBEND,@pk AS PYL,@dn AS DYL,@up AS UPL,@ud AS UDL,@tyl AS
	TYL,@jrl AS JRL,@jiw AS JIW,@jk AS JK,@ji AS JI,@jl AS JL,@js AS JS,@jn AS JN,@jb AS JB,
@jt AS JT,@fpp AS FPP,@fpd AS FPD,@fb1p AS FB1P,@fb1d AS FB1D,@fb2p AS FB2P,@fb2d AS FB2D,
	@fsp AS FSP,@fsd AS FSD,@iw AS IW,@fiw AS FIW,@fnp AS FNP,@fnd AS FND,@out AS LUAR,@reg
	AS REG,@fini AS FINI,@fout AS FLUAR,@freg AS FREG,NoKohir AS NK INTO #end FROM #gab g
	if @ops <> 'S' begin
		DELETE FROM #end WHERE left(JPH,1) NOT IN ('1','2') UPDATE #end
		SET INI = (case when @ops='P' then (case when vwopsprov + vwopskota
			= 0 then JBayar else vwopsprov end) else vwopskota end),
		DENDA=(case when @ops='P' then (case when vwdendaopsprov + vwdendaopskota
			= 0 then JDenda else vwdendaopsprov end) else vwdendaopskota end)
			FROM #end LEFT JOIN vw_penetapanomzet ON NK = NoKohir
			WHERE left(JPH,1)='1' AND left(Jenis,3)='PKB' UPDATE #end
		SET INI = (case when @ops='P' then (case when vwopsprov + vwopskota
			= 0 then JBayar else vwopsprov end) else vwopskota end),
		DENDA=(case when @ops='P' then (case when vwdendaopsprov + vwdendaopskota
			= 0 then JDenda else vwdendaopsprov end) else vwdendaopskota end)
			FROM #end LEFT JOIN vw_penetapanomzet ON NK = NoKohir
			WHERE left(JPH,1)='2' AND left(Jenis,3)='BBN'
	DELETE FROM #end WHERE INI + DENDA = 0 UPDATE #end SET
		P11 = isnull((select sum(INI) from #end where JPH='11.PKB'),0),
		D12 = isnull((select sum(DENDA) from #end where JPH='11.PKB'),0),
FINI=isnull((select count(distinct OBN) from #end where left(JPH,1) in ('1','2')),0),
FPP =isnull((select count(distinct OBN) from #end where JPH='11.PKB' and INI > 0),0),
FPD =isnull((select count(distinct OBN) from #end where JPH='11.PKB' and DENDA > 0),0),
FB1P=isnull((select count(distinct OBN) from #end where JPH='21.BBN-KB1' and INI > 0),0),
FB1D=isnull((select count(distinct OBN) from #end where JPH='21.BBN-KB1' and DENDA > 0),0),
FB2P=isnull((select count(distinct OBN) from #end where JPH='21.BBN-KB2' and INI > 0),0),
FB2D=isnull((select count(distinct OBN) from #end where JPH='21.BBN-KB2' and DENDA > 0),0),
		P211=isnull((select sum(INI)  from #end where JPH='21.BBN-KB1'),0),
		D221=isnull((select sum(DENDA)from #end where JPH='21.BBN-KB1'),0),
		P212=isnull((select sum(INI)  from #end where JPH='21.BBN-KB2'),0),
		D222=isnull((select sum(DENDA)from #end where JPH='21.BBN-KB2'),0) end
	SELECT * FROM #end ORDER BY JPH,OBN,SKP END
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pk')  DROP TABLE #pk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#dn')  DROP TABLE #dn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bn')  DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pa')  DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#iw')  DROP TABLE #iw
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fiw') DROP TABLE #fiw
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd')  DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tpa') DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tda') DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tp')  DROP TABLE #tp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pnb') DROP TABLE #pnb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#jml') DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#gab') DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ht')  DROP TABLE #ht
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#his') DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#sah') DROP TABLE #sah
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#freg')DROP TABLE #freg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#oreg')DROP TABLE #oreg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#non') DROP TABLE #non
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#end') DROP TABLE #end
commit tran;

CREATE PROCEDURE [dbo].[SP_LH_PBKP_LUAR]
@bend varchar(4),@tgl datetime,@ops char(1),
@out dec(18,2) output,@fout int output AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lvw') DROP TABLE #lvw
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lsh') DROP TABLE #lsh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lppa')DROP TABLE #lppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lpda')DROP TABLE #lpda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lpa') DROP TABLE #lpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lda') DROP TABLE #lda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lpd') DROP TABLE #lpd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ltpa')DROP TABLE #ltpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ltda')DROP TABLE #ltda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lpkb')DROP TABLE #lpkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lbbn')DROP TABLE #lbbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#out') DROP TABLE #out
DECLARE @upt varchar(5) SELECT @upt = UPTID FROM MsPegawai WHERE PegawaiID = @bend
SELECT * INTO #lpd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir from
SetoranHist where TglBayar=@tgl) DELETE FROM #lpd WHERE NoKohir IN (select NoKohir
	from vw_penetapanomzet where OwnerSKR <> @upt)
SELECT * INTO #lvw FROM vw_penetapanomzet WHERE NoKohir IN (select NoKohir from #lpd)
	AND OwnerSKR = @upt SELECT * INTO #lsh FROM SetoranHist WHERE TglBayar=@tgl AND
	NoKohir IN (select NoKohir from #lpd)
SELECT s.* INTO #lppa FROM (((#lsh s LEFT JOIN #lvw v ON s.NoKohir = v.NoKohir AND
SubKohir = KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = v.KodeRekening)
	LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID) WHERE
	j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND
	j.FlagBendaBerharga='S' AND s.NoKohir NOT IN (select p.NoKohir from #lvw p
	left join NomorKohir n on p.KohirID = n.KohirID where NTPD is null and
	right(Keterangan,8)='00000000')
DELETE FROM #lpd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#lppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN #lsh s ON n.KohirID = s.SubKohir) WHERE NTPD
	is null AND right(s.Keterangan,8)='00000000')
SELECT op.WPID,j.KodeRekening AS REK,'P' AS JNS,sum(sp.JmlBayar) AS INI,
	Keterangan AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,left(TransID,1) +
	'1.' + jh.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1)
	else '' end) AS JPH,OBN,vwplat INTO #lpa FROM ((((#lppa
	sp LEFT JOIN #lvw op ON sp.NoKohir = op.NoKohir AND SubKohir = KohirID) LEFT JOIN
MsJenisPendapatan j ON j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh
	ON j.ParentID = jh.JenisPendapatanID) LEFT JOIN #lpd d ON sp.NoKohir = d.NoKohir)
	WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND
	j.FlagBendaBerharga='S' GROUP BY j.KodeRekening,Keterangan,op.WPID,OBN,TransID,
	j.NamaJenisPendapatan,jh.NamaJenisPendapatan,SubKohir,vwplat
DELETE FROM #lpa WHERE SKP IN (SELECT SKP FROM ((#lpa p LEFT JOIN NomorKohir n ON
	SKP = KohirID) LEFT JOIN #lsh s ON n.KohirID = s.SubKohir) WHERE NTPD is null
	AND right(Keterangan,8)='00000000')
SELECT sp.* INTO #lpda FROM (((((#lsh sp LEFT JOIN #lvw op ON sp.NoKohir = op.NoKohir AND
SubKohir = KohirID) LEFT JOIN MsJenisPendapatan j ON op.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda = jd.JenisPendapatanID) LEFT JOIN
	MsJenisPendapatan jh ON jd.ParentID = jh.JenisPendapatanID) LEFT JOIN #lpd dtl
	ON sp.NoKohir = dtl.NoKohir) WHERE jd.KodeRekening NOT LIKE '4.1.4.07.9%' AND
jd.KodeRekening LIKE '4.1.4%' AND jd.JenisPendapatanID is not null AND JmlBayarDenda
	is not null AND JmlBayarDenda > 0 AND sp.NoKohir NOT IN (select p.NoKohir from
	((#lvw p left join NomorKohir n on p.KohirID = n.KohirID) left join #lsh s on
	p.NoKohir = s.NoKohir) where right(Keterangan,8)='00000000' and NTPD is null)
SELECT op.WPID,jd.KodeRekening AS REK,'D' AS JNS,sum(JmlBayarDenda) AS INI,Keterangan
	AS Notice,SubKohir AS SKP,jd.NamaJenisPendapatan AS JP,left(TransID,1) + '2.' +
	jd.NamaJenisPendapatan + (case when left(TransID,1) = '2' then right(TransID,1)
	else '' end) AS JPH,OBN,vwplat,sp.TglBayar,op.TglPenetapan INTO #lda
	FROM (((((#lpda sp LEFT JOIN #lvw op ON sp.NoKohir = op.NoKohir AND SubKohir =
	KohirID) LEFT JOIN MsJenisPendapatan j ON op.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda = jd.JenisPendapatanID) LEFT JOIN
	MsJenisPendapatan jh ON jd.ParentID = jh.JenisPendapatanID) LEFT JOIN #lpd dtl ON
	sp.NoKohir = dtl.NoKohir) WHERE jd.KodeRekening LIKE '4.1.4%' AND jd.KodeRekening
	NOT LIKE '4.1.4.07.9%' AND jd.JenisPendapatanID is not null AND JmlBayarDenda is
	not null AND OwnerSKR = @upt AND JmlBayarDenda > 0 GROUP BY sp.TglBayar,op.WPID,
	Keterangan,SubKohir,OBN,jd.KodeRekening,jd.NamaJenisPendapatan,TransID,vwplat,
	jh.NamaJenisPendapatan,op.TglPenetapan
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,isnull((select top 1 (select top 1
	(select Singkat from MsKotaProp k where k.KotaPropID = u.SS1) from MsUPT u where
	u.UPTID = b.UPTID) from SetoranHist s left join vw_bend b on s.BendaharaID =
	b.BendaharaID where s.SubKohir = v.SKP),'') AS JP,JPH,vwplat,
	(case when OBN = convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo +
	space(10) + 'lama' from MsHistory h where h.WPID = v.WPID order by DateUpdHist
	desc),'') else OBN end) AS OBN INTO #ltpa FROM #lpa v
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,isnull((select top 1 (select top 1
	(select Singkat from MsKotaProp k where k.KotaPropID = u.SS1) from MsUPT u where
	u.UPTID = b.UPTID) from SetoranHist s left join vw_bend b on s.BendaharaID =
	b.BendaharaID where s.SubKohir = v.SKP),'') AS JP,JPH,TglBayar,TglPenetapan,
	vwplat,OBN INTO #ltda FROM #lda v
DELETE FROM #ltda WHERE SKP IN (SELECT SKP FROM ((#lpa p LEFT JOIN NomorKohir n ON
	p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD
	is null AND right(Keterangan,8)='00000000') UPDATE #ltpa SET OBN = dbo.VNP(OBN)
	+ (case when OBN like '%lama' then ' nopol lama' else '' end)
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #lpkb FROM #ltpa p LEFT JOIN #ltda d
	ON p.Notice + p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1)
	WHERE left(p.JPH,1)='1'
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #lbbn FROM #ltpa p LEFT JOIN #ltda d
	ON p.Notice + p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1)
	WHERE left(p.JPH,1)='2'
DECLARE @kt varchar(50) SELECT @kt = Singkat FROM MsKotaProp WHERE KotaPropID =
	(select SS1 from MsUPT where UPTID = @upt) DELETE FROM #lpkb WHERE JP = @kt
	DELETE FROM #lbbn WHERE JP=@kt
CREATE TABLE #out (BBN dec(18,2),BBNDND dec(18,2),DND dec(18,2),
PKB dec(18,2),OBN varchar(50),SKP varchar(50)) INSERT INTO #out
SELECT isnull(b.INI,0) AS BBN,isnull(b.DENDA,0) AS BBNDND,isnull(p.DENDA,0) AS DND,
isnull(p.INI,0) AS PKB,isnull(p.OBN,'') AS OBN,isnull(p.SKP,'') AS SKP FROM #lpkb p
	LEFT JOIN #lbbn b ON p.Notice + p.SKP = b.Notice + b.SKP
if @ops <> 'S' begin UPDATE #out SET PKB = (case when @ops='P' then
(case when vwopsprov + vwopskota = 0 then PKB else vwopsprov end) else vwopskota end),
	DND = (case when @ops='P' then (case when vwdendaopsprov + vwdendaopskota = 0 then
	DND else vwdendaopsprov end) else vwdendaopskota end) FROM #out LEFT JOIN #lvw ON
	SKP = KohirID WHERE left(Jenis,3)='PKB' UPDATE #out SET BBN = (case when @ops='P' then
(case when vwopsprov + vwopskota = 0 then BBN else vwopsprov end) else vwopskota end),
	BBNDND = (case when @ops='P' then (case when vwdendaopsprov + vwdendaopskota = 0 then
	BBNDND else vwdendaopsprov end) else vwdendaopskota end) FROM #out LEFT JOIN #lvw ON
	SKP = KohirID WHERE left(Jenis,3)='BBN' end
SET @out = isnull((select sum(PKB) + sum(DND) + sum(BBN) + sum(BBNDND) from #out),0)
if @out = 0 begin SET @fout = 0 end else begin
SET @fout = isnull((select count(distinct OBN) from #out),0) end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lvw') DROP TABLE #lvw
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lsh') DROP TABLE #lsh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lppa')DROP TABLE #lppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lpda')DROP TABLE #lpda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lpa') DROP TABLE #lpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lda') DROP TABLE #lda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lpd') DROP TABLE #lpd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ltpa')DROP TABLE #ltpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ltda')DROP TABLE #ltda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lpkb')DROP TABLE #lpkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#lbbn')DROP TABLE #lbbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#out') DROP TABLE #out
commit tran;

---------------------- Maluku dan Malut

CREATE PROCEDURE [dbo].[SP_LH_PBKP_TGK]
(@idtahu varchar(4),@idbend varchar(4),@badan1 varchar(50),@pemda1 varchar(50),
@alamat1 varchar(50),@telepon1 varchar(50),@kota1 varchar(50),@harini datetime,
@cek char(1)) AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tp') DROP TABLE #tp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#td') DROP TABLE #td
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#end')DROP TABLE #end
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),
@jbn varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),@pid char(1),
@cu char(10),@fpp int,@fpd int SET @pid = (select (case when (select KodeUPT from
	MsUPT where UPTID = (select UPTID from MsPegawai where PegawaiID = @idbend))
	= (select kode_badan from vw_header) then 'A' else 'U' end))
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idbend
SELECT DISTINCT BendaharaID INTO #bn FROM MsBendahara b LEFT JOIN MsPegawai p
	ON b.PegawaiID = p.PegawaiID WHERE UPTID = (select UPTID from MsPegawai
	where PegawaiID = @idbend)
SELECT * INTO #pd FROM PendataanByOmzetDtl d WHERE NoKohir IN
	(select NoKohir from SetoranHist where TglBayar=@harini)
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,(case when @ops='S' then
	sum(sp.JmlBayar) else (case when @ops='K' then sum(vwopskota) else
	(case when sum(vwopsprov) + sum(vwopskota) = 0 then sum(sp.JmlBayar)
	else sum(vwopsprov) end) end) end) AS INI,Keterangan AS Notice,
	SubKohir AS SKP,j.NamaJenisPendapatan AS JP,left(TransID,1) +
	'1.' + jh.NamaJenisPendapatan + (case when left(TransID,1) = '2'
	then right(TransID,1) else '' end) AS JPH,NamaBadan,vwau,OBN,vwplat
	INTO #pa FROM ((((SetoranHist sp LEFT JOIN vw_penetapanomzet op
	ON sp.NoKohir = op.NoKohir and sp.SubKohir = op.KohirID)
	LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = op.KodeRekening)
	LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) WHERE j.KodeRekening
	LIKE '4.1.1.01%' AND op.TglJatuhTempo < sp.TglBayar AND op.MasaAkhir
	< sp.TglBayar AND j.FlagBendaBerharga='S' AND sp.TglBayar = @harini
	AND BendaharaID IN (select * from #bn) GROUP BY j.KodeRekening,OBN,
	Keterangan,vwplat,vwau,WPID,j.NamaJenisPendapatan,
	jh.NamaJenisPendapatan,SubKohir,TransID,NamaBadan
DELETE FROM #pd WHERE NoKohir IN (SELECT s.NoKohir FROM ((#pa p LEFT JOIN
	NomorKohir n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID
	= s.SubKohir) WHERE NTPD is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
SELECT WPID,jd.KodeRekening AS REK,'D' AS JNS,(case when @ops='S' then
	sum(JmlBayarDenda) else (case when @ops='K' then sum(vwdendaopskota)
	else (case when sum(vwdendaopsprov) + sum(vwdendaopskota) = 0 then
	sum(JmlBayarDenda) else sum(vwdendaopsprov) end) end) end) AS INI,
	Keterangan AS Notice,SubKohir AS SKP,jd.NamaJenisPendapatan AS JP,
left(TransID,1) +'2.'+ jd.NamaJenisPendapatan + (case when left(TransID,1)='2'
	then right(TransID,1) else '' end) AS JPH,NamaBadan,vwau,OBN,vwplat
	INTO #da FROM (((((SetoranHist sp LEFT JOIN vw_penetapanomzet op
	ON sp.NoKohir = op.NoKohir and sp.SubKohir = op.KohirID)
	LEFT JOIN MsJenisPendapatan j ON op.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda = jd.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jh ON jd.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) WHERE sp.TglBayar=@harini
	AND JmlBayarDenda > 0 AND JmlBayarDenda is not null AND jd.KodeRekening
	LIKE '4.1.4%' AND jd.JenisPendapatanID is not null AND BendaharaID IN
	(select * from #bn) AND op.MasaAkhir < sp.TglBayar AND op.TglJatuhTempo
	< sp.TglBayar GROUP BY WPID,Keterangan,SubKohir,jd.KodeRekening,TransID,
	OBN,vwplat,jd.NamaJenisPendapatan,NamaBadan,vwau,jh.NamaJenisPendapatan
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,NamaBadan,(case when OBN =
	convert(varchar,WPID) then isnull((select top 1 vw_al_usaha from vw_history h
	where h.WPID = v.WPID order by DateUpdHist desc),'') else vwau end) AS vwau,
	(case when OBN = convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo +
	space(10) + 'lama' from MsHistory h where h.WPID = v.WPID order by DateUpdHist
	desc),'') else OBN end) AS OBN,vwplat INTO #tpa FROM #pa v
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,
	NamaBadan,vwau,OBN,vwplat INTO #tda FROM #da v
DELETE FROM #tda WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000') UPDATE #tpa SET OBN =
	dbo.VNP(OBN) + (case when OBN like '%lama' then ' nopol lama' else '' end)
SELECT *,isnull((select sum(ini) from #tpa where JPH='11.PKB'),0) AS P11,0 AS P211,
	0 AS P212,0 AS P31,isnull((select sum(ini) from #tda where JPH='12.Denda PKB'),0)
	AS D12,0 AS D221,0 AS D222,0 AS D32 INTO #tp FROM #tpa
SELECT *,isnull((select sum(ini) from #tpa where JPH='11.PKB'),0) AS P11,0 AS P211,
	0 AS P212,0 AS P31,isnull((select sum(ini) from #tda where JPH='12.Denda PKB'),0)
	AS D12,0 AS D221,0 AS D222,0 AS D32 INTO #td FROM #tda
SELECT p.*,isnull(d.INI,0) AS DENDA INTO #ini FROM #tp p LEFT JOIN #td d ON p.Notice
	+ p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1) ORDER BY REK
CREATE TABLE #jml (URUT int IDENTITY(1,1),REK varchar(100)) INSERT INTO #jml (REK)
SELECT DISTINCT REK FROM #ini ORDER BY REK SELECT URUT,i.* INTO #gab FROM #jml j
	LEFT JOIN #ini i ON j.REK = i.REK
SET @fpp=isnull((select count(distinct OBN)from #gab where JPH='11.PKB'and INI > 0),0)
SET @fpd=isnull((select count(distinct OBN)from #gab where JPH='11.PKB'and DENDA > 0),0)
SELECT DISTINCT NamaBadan,ObyekBadanNo,LastSKP,vw_al_usaha INTO #his FROM vw_history
	WHERE vw_histid IN ('hw1','jb1') AND LastSKP+ObyekBadanNo IN (select distinct SKP
	+ replace(OBN,' ','') from #gab) AND replace((replace((replace(NamaBadan,',','')),
	'.','')),' ','') NOT IN (select distinct replace((replace((replace(NamaBadan,',',
	'')),'.','')),' ','') from #gab)
UPDATE #gab SET NamaBadan = h.NamaBadan,vwau = h.vw_al_usaha FROM #his h LEFT
	JOIN #gab g ON h.ObyekBadanNo = replace(g.OBN,' ','') AND h.LastSKP = g.SKP
SELECT *,@jth AS JAB_TAHU,@nmth AS NM_TAHU,@npth AS NIP_TAHU,@pth AS PKT_TAHU,
	@jbn AS JAB_BEND,@nmbn AS NM_BEND,@npbn AS NIP_BEND,@pbn AS PKT_BEND,0 AS
	PYL,0 AS DYL,0 AS UPL,0 AS UDL,0 AS TYL,0 AS JK,0 AS JS,0 AS JN,@fpp AS FPP,
	@fpd AS FPD,0 AS FB1P,0 AS FB1D,0 AS FB2P,0 AS FB2D,0 AS FSP,0 AS FSD
	INTO #end FROM #gab if @ops <> 'S' begin DELETE FROM #end
	WHERE INI + DENDA = 0 end SELECT * FROM #end ORDER BY JPH
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tp') DROP TABLE #tp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#td') DROP TABLE #td
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#end')DROP TABLE #end
commit tran;

CREATE PROCEDURE [dbo].[SP_LH_SDYL]
(@awal datetime,@akhir datetime) AS
SELECT (select distinct ObyekBadanID from vw_penetapanomzet o where o.NoKohir + o.KohirID
	= s.NoKohir + s.SubKohir) AS OBID,'o' + NoKohir + SubKohir AS KOHIR,TglBayar AS TGL,
	isnull(JmlBayar,0) AS TRM, (select distinct KodeRekening from vw_penetapanomzet o
	where o.NoKohir + o.KohirID = s.NoKohir + s.SubKohir) AS KDPER,
(select distinct Jenis from vw_penetapanomzet o where o.NoKohir + o.KohirID = s.NoKohir +
	s.SubKohir) AS NMPER, substring(s.SubKohir,3,2) + '.' + right(s.SubKohir,4) AS REF
	FROM SetoranHist s WHERE (TglBayar between @awal and @akhir) AND (isnull(JmlBayar,0) > 0)
	AND (select distinct ObyekBadanID from vw_penetapanomzet o where o.NoKohir + o.KohirID
	= s.NoKohir + s.SubKohir) is not null union
SELECT (select distinct ObyekBadanID from vw_penetapanomzet o where o.NoKohir + o.KohirID
	= s.NoKohir + s.SubKohir) AS OBID,'o' + NoKohir + SubKohir AS KOHIR,TglBayar AS TGL,
	isnull(JmlBayarDenda,0) AS TRM,
(select distinct KodeRekening from MsJenisPendapatan where JenisPendapatanID =
	(select distinct RekeningDenda from MsJenisPendapatan where JenisPendapatanID =
	(select distinct UsahaBadan from vw_penetapanomzet o where o.NoKohir + o.KohirID
	= s.NoKohir + s.SubKohir))) AS KDPER,
(select distinct NamaJenisPendapatan from MsJenisPendapatan where JenisPendapatanID =
	(select distinct RekeningDenda from MsJenisPendapatan where JenisPendapatanID =
	(select distinct UsahaBadan from vw_penetapanomzet o where o.NoKohir + o.KohirID =
	s.NoKohir + s.SubKohir))) AS NMPER,substring(s.SubKohir,3,2) + '.' + right(s.SubKohir,4)
	AS REF FROM SetoranHist s WHERE (TglBayar between @awal and @akhir) AND
	(isnull(JmlBayarDenda,0) > 0) AND (select distinct ObyekBadanID from vw_penetapanomzet
	o where o.NoKohir + o.KohirID = s.NoKohir + s.SubKohir) is not null;

CREATE PROCEDURE [dbo].[SP_LRP_END]
(@idtahu varchar(3),@idbuat varchar(3),@thn varchar(4),@upt varchar(100)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab') DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin') DROP TABLE #fin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#urut')DROP TABLE #urut
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#oke') DROP TABLE #oke
DECLARE @jbt varchar(100),@nmt varchar(50),@npt varchar(50),@pkt varchar(50),@ibu
	varchar(50),@kota varchar(50) SELECT @jbt=isnull(Jabatan,''),@nmt=isnull(Nama,''),
	@pkt=isnull(Pangkat,''),@npt=isnull(NIP,'') FROM MsPegawai WHERE PegawaiID=@idtahu
SET @ibu = '' SET @kota = '' if @upt <> '' begin SELECT @kota = Kota,@ibu = IbuKotaKab
	FROM MsKotaProp WHERE KotaPropID IN (select SS1 from MsUPT where UPTID = @upt) end
SELECT (case when len(PrefixNumber)=2 then '44' else (case when len(PrefixNumber)=6 then
	'46' else '45' end) end) AS PREFIX,(case when ParentID='' then 'H' else 'D' end) AS
	HEAD,KodeRekening AS REK,NamaJenisPendapatan AS NMREK,sum(isnull(SDINI,0)) AS SDINI,
	sum(isnull(SDSEB,0)) AS SDSEB,sum(isnull(INI,0)) AS INI,isnull((CASE WHEN @upt='' THEN
	(select top 1 TargetPendapatan from MsTargetPendapatan t left join MsJenisPendapatan a
	on t.JenisPendapatanID = a.JenisPendapatanID where a.KodeRekening = j.KodeRekening
	and t.TahunPendapatan=@thn) ELSE (select top 1 Nilai from ((MsTargetPendapatan t
	left join MsJenisPendapatan a on t.JenisPendapatanID = a.JenisPendapatanID) left join
	MsTargetWilayah w on t.JenisPendapatanID = w.JPID and t.TahunPendapatan = w.Tahun)
where a.KodeRekening = j.KodeRekening and t.TahunPendapatan=@thn and KPID in (select SS1
from MsUPT where UPTID = @upt)) end),0) AS TRG,j.JenisPendapatanID AS JPID,isnull((select
	JK from #seb2 s where s.REK = j.KodeRekening),0) AS JSEB,isnull((select JK from #ini2
	i where i.REK = j.KodeRekening),0) AS JINI INTO #gab FROM (((MsJenisPendapatan j
	LEFT JOIN #sdi sdi ON j.JenisPendapatanID = sdi.UsahaBadan AND sdi.jns='P')
	LEFT JOIN #seb seb ON j.JenisPendapatanID = seb.UsahaBadan AND seb.jns='P')
	LEFT JOIN #ini ini ON j.JenisPendapatanID = ini.UsahaBadan AND ini.jns='P')
	WHERE [Status]='1' AND j.FlagBendaBerharga='N' AND KodeRekening NOT LIKE '4.9%'
	GROUP BY KodeRekening,FlagJenisPendapatan,NamaJenisPendapatan,
	ParentID,PrefixNumber,j.JenisPendapatanID union
SELECT (case when len(PrefixNumber)=2 then '44' else (case when len(PrefixNumber)=6 then
	'46' else '45' end) end),(case when ParentID='' then 'H' else 'D' end),KodeRekening,
NamaJenisPendapatan,sum(isnull(sdi.SDINI,0)),sum(isnull(seb.SDSEB,0)),sum(isnull(ini.INI,
0)),isnull((CASE WHEN @upt='' THEN (select top 1 TargetPendapatan from MsTargetPendapatan
	t left join MsJenisPendapatan a on t.JenisPendapatanID = a.JenisPendapatanID where
	a.KodeRekening = j.KodeRekening and t.TahunPendapatan = @thn) ELSE (select top 1 Nilai
	from ((MsTargetPendapatan t left join MsJenisPendapatan a on t.JenisPendapatanID =
	a.JenisPendapatanID) left join MsTargetWilayah w on t.JenisPendapatanID = w.JPID
	and t.TahunPendapatan = w.Tahun) where a.KodeRekening = j.KodeRekening and
	t.TahunPendapatan = @thn and KPID in (select SS1 from MsUPT where UPTID = @upt))
	END),0) AS TRG,j.JenisPendapatanID,isnull((select JK from #seb2 s where s.REK =
	j.KodeRekening),0) AS JSEB,isnull((select JK from #ini2 i where i.REK =
	j.KodeRekening),0) AS JINI FROM (((MsJenisPendapatan j
	LEFT JOIN #sdi sdi ON j.JenisPendapatanID = sdi.UsahaBadan AND sdi.jns='D')
	LEFT JOIN #seb seb ON j.JenisPendapatanID = seb.UsahaBadan AND seb.jns='D')
	LEFT JOIN #ini ini ON j.JenisPendapatanID = ini.UsahaBadan AND ini.jns='D')
	WHERE [Status]='1' AND j.FlagBendaBerharga = 'S' AND KodeRekening LIKE '4.1.4%'
	AND KodeRekening NOT LIKE '4.1.4.07.9%' GROUP BY KodeRekening,FlagJenisPendapatan,
	NamaJenisPendapatan,ParentID,PrefixNumber,j.JenisPendapatanID ORDER BY REK
SELECT PREFIX,HEAD,left(REK,5) AS FLAG,REK,NMREK,SDINI,SDSEB,INI,(CASE WHEN PREFIX='44'
	THEN left(REK,6) ELSE (CASE WHEN PREFIX='45' THEN left(REK,9) + (case when REK in
	(select top 1 KodeRekening from MsJenisPendapatan where len(PrefixNumber)=4 and
		PrefixNumber in (select distinct left(PrefixNumber,4) from MsJenisPendapatan
		where len(PrefixNumber)=6)) then 'X' else '' end) ELSE left(REK,12) END) END)
	AS PARENT,TRG,JPID,JSEB,JINI INTO #fin FROM #gab g union SELECT MTGLEVEL,'M',
	left(ltrim(rtrim(KDPER)),5),ltrim(rtrim(KDPER)),ltrim(rtrim(NMPER)),0,0,0,
	(case when MTGLEVEL='42' then '' else left(ltrim(rtrim(KDPER)),4) end),0,'',0,0
	FROM MATANGD WHERE KDPER NOT LIKE '4.9%' AND MTGLEVEL in ('42','43') ORDER BY g.REK
CREATE TABLE #urut(PREFIX int IDENTITY(1,1),REK varchar(30)) INSERT INTO #urut(REK)
	SELECT REK FROM #fin WHERE PREFIX='44' ORDER BY REK SELECT f.REK,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(INI) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE INI END) else (CASE WHEN HEAD='H' THEN
	(select sum(INI) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(INI) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(INI) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS INI,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(SDSEB) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE SDSEB END) else (CASE WHEN HEAD='H' THEN
	(select sum(SDSEB) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(SDSEB) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(SDSEB) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS SDSEB,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(SDINI) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE SDINI END) else (CASE WHEN HEAD='H' THEN
	(select sum(SDINI) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(SDINI) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(SDINI) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS SDINI,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(TRG) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE TRG END) else (CASE WHEN HEAD='H' THEN
	(select sum(TRG) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(TRG) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(TRG) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS TRG,NMREK,
	HEAD,FLAG,PARENT,isnull(convert(varchar,u.PREFIX),'') AS PREFIX,JPID,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(JSEB) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE JSEB END) else (CASE WHEN HEAD='H' THEN
	(select sum(JSEB) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(JSEB) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(JSEB) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS JSEB,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(JINI) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE JINI END) else (CASE WHEN HEAD='H' THEN
	(select sum(JINI) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(JINI) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(JINI) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS JINI
	INTO #oke FROM #fin f LEFT JOIN #urut u ON f.REK = u.REK ORDER BY f.REK
SELECT (case when HEAD='D' then left(REK,len(REK)-4) else REK end) AS REK,NMREK,INI,SDSEB,
	SDINI,TRG,JSEB,JINI,HEAD,FLAG,PARENT,PREFIX,@jbt AS JAB,@nmt AS NAMA,@npt AS NIP,
	@pkt AS PKT,@kota AS KOTA,@ibu AS IBU FROM #oke o union SELECT 'X','JUMLAH TOTAL',
	(select sum(INI) from #fin),(select sum(SDSEB)from #fin),(select sum(SDINI)from #fin),
	(select sum(TRG) from #fin),(select sum(JSEB) from #fin),(select sum(JINI) from #fin),
	'D','4.X.X','','',@jbt,@nmt,@npt,@pkt,@kota,@ibu union SELECT '4.1.4.X','JUMLAH',
	(select sum(INI)  from #fin where left(REK,5)='4.1.4'),(select sum(SDSEB)from #fin
		where left(REK,5)='4.1.4'),(select sum(SDINI)from #fin where left(REK,5)='4.1.4'),
	(select sum(TRG)  from #fin where left(REK,5)='4.1.4'),(select sum(JSEB) from #fin
		where left(REK,5)='4.1.4'),(select sum(JINI) from #fin where left(REK,5)='4.1.4'),
	'D','4.1.4','','',@jbt,@nmt,@npt,@pkt,@kota,@ibu
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ben') DROP TABLE #ben
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sdi') DROP TABLE #sdi
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb') DROP TABLE #seb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pseb')DROP TABLE #pseb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb1')DROP TABLE #seb1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb2')DROP TABLE #seb2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pini')DROP TABLE #pini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini1')DROP TABLE #ini1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini2')DROP TABLE #ini2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab') DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin') DROP TABLE #fin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#urut')DROP TABLE #urut
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#oke') DROP TABLE #oke
commit tran;

---------------------- Maluku dan Malut

CREATE PROCEDURE [dbo].[SP_LRP_END_DAERAH]
(@idtahu varchar(4),@idbuat varchar(4),@thn char(4),@upt varchar(100)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab') DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin') DROP TABLE #fin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#urut')DROP TABLE #urut
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#oke') DROP TABLE #oke
DECLARE @jb varchar(100),@nm varchar(50),@np varchar(50),@pk varchar(50),@ibu
varchar(50),@kt varchar(50) SELECT @jb=isnull(Jabatan,''),@nm=isnull(Nama,''),
@pk=isnull(Pangkat,''),@np=isnull(NIP,'') FROM MsPegawai WHERE PegawaiID=@idtahu
SET @ibu = '' SET @kt = '' if @upt <> '' begin SELECT @kt = Kota,@ibu = IbuKotaKab
	FROM MsKotaProp WHERE KotaPropID IN (select SS1 from MsUPT where UPTID=@upt) end
SELECT (case when len(PrefixNumber)=2 then '44' else (case when len(PrefixNumber)=6 then
	'46' else '45' end) end) AS PREFIX,(case when ParentID='' then 'H' else 'D' end) AS
	HEAD,KodeRekening AS REK,NamaJenisPendapatan AS NMREK,sum(isnull(SDINI,0)) AS SDINI,
	sum(isnull(SDSEB,0)) AS SDSEB,sum(isnull(INI,0)) AS INI,isnull((CASE WHEN @upt=''
	THEN (select top 1 TargetPendapatan from MsTargetPendapatan t left join
	MsJenisPendapatan a on t.JenisPendapatanID = a.JenisPendapatanID where
	a.KodeRekening = j.KodeRekening and t.TahunPendapatan=@thn) ELSE (select top 1 Nilai
	from ((MsTargetPendapatan t left join MsJenisPendapatan a on t.JenisPendapatanID =
	a.JenisPendapatanID) left join MsTargetWilayah w on t.JenisPendapatanID = w.JPID and
t.TahunPendapatan = w.Tahun) where a.KodeRekening = j.KodeRekening and t.TahunPendapatan
	= @thn and KPID in (select SS1 from MsUPT where UPTID = @upt)) end),0) AS TRG,
	j.JenisPendapatanID AS JPID,isnull((select JK from #seb2 s where s.REK
	= j.KodeRekening),0) AS JSEB,isnull((select JK from #ini2 i where i.REK
	= j.KodeRekening),0) AS JINI INTO #gab FROM (((MsJenisPendapatan j
	LEFT JOIN #sdi sdi ON j.JenisPendapatanID = sdi.UsahaBadan AND sdi.jns='P')
	LEFT JOIN #seb seb ON j.JenisPendapatanID = seb.UsahaBadan AND seb.jns='P')
	LEFT JOIN #ini ini ON j.JenisPendapatanID = ini.UsahaBadan AND ini.jns='P')
	WHERE [Status]='1' AND j.FlagBendaBerharga='N' AND KodeRekening NOT LIKE '4.9%'
	GROUP BY KodeRekening,FlagJenisPendapatan,NamaJenisPendapatan,
	ParentID,PrefixNumber,j.JenisPendapatanID union
SELECT (case when len(PrefixNumber)=2 then '44' else (case when len(PrefixNumber)=6 then
	'46' else '45' end) end),(case when ParentID='' then 'H' else 'D' end),KodeRekening,
	NamaJenisPendapatan,sum(isnull(sdi.SDINI,0)),sum(isnull(seb.SDSEB,0)),sum(isnull(ini.
	INI,0)),isnull((CASE WHEN @upt='' THEN (select top 1 TargetPendapatan from
	MsTargetPendapatan t left join MsJenisPendapatan a on t.JenisPendapatanID =
a.JenisPendapatanID where a.KodeRekening = j.KodeRekening and t.TahunPendapatan = @thn)
	ELSE (select top 1 Nilai from ((MsTargetPendapatan t left join MsJenisPendapatan a
		on t.JenisPendapatanID = a.JenisPendapatanID) left join MsTargetWilayah w
		on t.JenisPendapatanID = w.JPID and t.TahunPendapatan = w.Tahun) where
		a.KodeRekening = j.KodeRekening and t.TahunPendapatan = @thn and KPID in
		(select SS1 from MsUPT where UPTID = @upt)) END),0) AS TRG,j.JenisPendapatanID,
isnull((select JK from #seb2 s where s.REK = j.KodeRekening),0) AS JSEB,isnull((select JK
	from #ini2 i where i.REK = j.KodeRekening),0) AS JINI FROM (((MsJenisPendapatan j
	LEFT JOIN #sdi sdi ON j.JenisPendapatanID = sdi.UsahaBadan AND sdi.jns='D')
	LEFT JOIN #seb seb ON j.JenisPendapatanID = seb.UsahaBadan AND seb.jns='D')
	LEFT JOIN #ini ini ON j.JenisPendapatanID = ini.UsahaBadan AND ini.jns='D')
	WHERE [Status]='1' AND j.FlagBendaBerharga = 'S' AND KodeRekening LIKE '4.1.4%'
	AND KodeRekening NOT LIKE '4.1.4.07.9%' GROUP BY KodeRekening,FlagJenisPendapatan,
	NamaJenisPendapatan,ParentID,PrefixNumber,j.JenisPendapatanID ORDER BY REK
SELECT PREFIX,HEAD,left(REK,5) AS FLAG,REK,NMREK,SDINI,SDSEB,INI,(CASE WHEN PREFIX='44'
	THEN left(REK,6) ELSE (CASE WHEN PREFIX='45' THEN left(REK,9) + (case when REK in
	(select top 1 KodeRekening from MsJenisPendapatan where len(PrefixNumber)=4 and
		PrefixNumber in (select distinct left(PrefixNumber,4) from MsJenisPendapatan
		where len(PrefixNumber)=6)) then 'X' else '' end) ELSE left(REK,12) END) END)
	AS PARENT,TRG,JPID,JSEB,JINI INTO #fin FROM #gab g union SELECT MTGLEVEL,'M',
	left(ltrim(rtrim(KDPER)),5),ltrim(rtrim(KDPER)),ltrim(rtrim(NMPER)),0,0,0,
	(case when MTGLEVEL='42' then '' else left(ltrim(rtrim(KDPER)),4) end),0,'',0,0
	FROM MATANGD WHERE KDPER NOT LIKE '4.9%' AND MTGLEVEL in ('42','43') ORDER BY g.REK
CREATE TABLE #urut(PREFIX int IDENTITY(1,1),REK varchar(30)) INSERT INTO #urut(REK)
	SELECT REK FROM #fin WHERE PREFIX='44' ORDER BY REK SELECT f.REK,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(INI) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE INI END) else (CASE WHEN HEAD='H' THEN
	(select sum(INI) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(INI) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(INI) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS INI,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(SDSEB) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE SDSEB END) else (CASE WHEN HEAD='H' THEN
	(select sum(SDSEB) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(SDSEB) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(SDSEB) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS SDSEB,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(SDINI) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE SDINI END) else (CASE WHEN HEAD='H' THEN
	(select sum(SDINI) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(SDINI) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(SDINI) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS SDINI,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(TRG) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE TRG END) else (CASE WHEN HEAD='H' THEN
	(select sum(TRG) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(TRG) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(TRG) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS TRG,NMREK,
	HEAD,FLAG,PARENT,isnull(convert(varchar,u.PREFIX),'') AS PREFIX,JPID,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(JSEB) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE JSEB END) else (CASE WHEN HEAD='H' THEN
	(select sum(JSEB) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(JSEB) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(JSEB) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS JSEB,
(case when HEAD='D' then (CASE WHEN right(f.PARENT,1)='X' THEN (select sum(JINI) from #fin b where
	left(b.REK,12) = left(f.REK,12) and len(b.REK)=17) ELSE JINI END) else (CASE WHEN HEAD='H' THEN
	(select sum(JINI) from #fin a where left(a.PARENT,9) = left(f.REK,9) and a.HEAD='D') ELSE (case
	when PARENT = '' then (select sum(JINI) from #fin c where left(c.REK,3) = left(f.REK,3)) else
	(select sum(JINI) from #fin c where left(c.REK,6) = left(f.REK,6)) end) END) end) AS JINI
	INTO #oke FROM #fin f LEFT JOIN #urut u ON f.REK = u.REK ORDER BY f.REK
SELECT REK,NMREK,INI,SDSEB,SDINI,TRG,JSEB,JINI,HEAD,FLAG,PARENT,PREFIX,@jb AS JAB,
	@nm AS NAMA,@np AS NIP,@pk AS PKT,@kt AS KOTA,@ibu AS IBU FROM #oke o union
SELECT 'X','JUMLAH TOTAL',(select sum(INI)  from #fin),(select sum(SDSEB)from #fin),
	(select sum(SDINI)from #fin),(select sum(TRG)  from #fin),
	(select sum(JSEB) from #fin),(select sum(JINI) from #fin),'D','4.X.X',
	'','',@jb,@nm,@np,@pk,@kt,@ibu union SELECT '4.1.4.X','JUMLAH',
	(select sum(INI)  from #fin where left(REK,5)='4.1.4'),
	(select sum(SDSEB)from #fin where left(REK,5)='4.1.4'),
	(select sum(SDINI)from #fin where left(REK,5)='4.1.4'),
	(select sum(TRG)  from #fin where left(REK,5)='4.1.4'),
	(select sum(JSEB) from #fin where left(REK,5)='4.1.4'),
	(select sum(JINI) from #fin where left(REK,5)='4.1.4'),'D','4.1.4',
	'','',@jb,@nm,@np,@pk,@kt,@ibu union SELECT DISTINCT left(REK,12),
	(select top 1 NMPER from MATANGD m where m.KDPER = left(o.REK,12)),
	(select sum(INI)  from #fin f where left(f.REK,12) = left(o.REK,12)),
	(select sum(SDSEB)from #fin f where left(f.REK,12) = left(o.REK,12)),
	(select sum(SDINI)from #fin f where left(f.REK,12) = left(o.REK,12)),
	(select sum(TRG)  from #fin f where left(f.REK,12) = left(o.REK,12)),
	(select sum(JSEB) from #fin f where left(f.REK,12) = left(o.REK,12)),
	(select sum(JINI) from #fin f where left(f.REK,12) = left(o.REK,12)),
'S',left(REK,5),left(REK,9),'',@jb,@nm,@np,@pk,@kt,@ibu FROM #oke o WHERE HEAD='D'
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ben') DROP TABLE #ben
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sdi') DROP TABLE #sdi
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb') DROP TABLE #seb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pseb')DROP TABLE #pseb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb1')DROP TABLE #seb1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#seb2')DROP TABLE #seb2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pini')DROP TABLE #pini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini1')DROP TABLE #ini1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini2')DROP TABLE #ini2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab') DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fin') DROP TABLE #fin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#urut')DROP TABLE #urut
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#oke') DROP TABLE #oke
commit tran;

CREATE PROCEDURE [dbo].[SP_LRPPD_DAERAH]
(@idtahu varchar(4),@idbuat varchar(4),@badan1 varchar(100),@pemda1 varchar(100),
@alamat1 varchar(100),@telepon1 varchar(100),@kota1 varchar(100),@tgllap1
varchar(100),@cek char(1),@thang varchar(4),@awal varchar(100),@akhir varchar(100),
@b1 varchar(2),@b2 varchar(2),@tgl1 datetime,@tgl2 datetime,@thn varchar(4))
AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ben') DROP TABLE #ben
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#sdi') DROP TABLE #sdi
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#seb') DROP TABLE #seb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ini') DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pseb')DROP TABLE #pseb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#seb1')DROP TABLE #seb1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#seb2')DROP TABLE #seb2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pini')DROP TABLE #pini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ini1')DROP TABLE #ini1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ini2')DROP TABLE #ini2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pra') DROP TABLE #pra
CREATE TABLE #ben (BID varchar(3)) if @alamat1='' begin insert into #ben
select distinct BendaharaID from vw_bend end else begin insert into #ben
select distinct BendaharaID from vw_bend where UPTID = @alamat1 end
SELECT (case when @ops='S' then s.JmlBayar else (case when @ops='K' then vwopskota
	else (case when vwopsprov + vwopskota = 0 then s.JmlBayar else vwopsprov end)
	end) end) AS JB,(case when @ops='S' then JmlBayarDenda else (case when @ops='K'
	then vwdendaopskota else (case when vwdendaopsprov + vwdendaopskota = 0 then
JmlBayarDenda else vwdendaopsprov end) end) end) AS JBD,UsahaBadan,s.TglBayar AS TB,
	KodeRekening AS REK,WPID,SubKohir,s.NoKohir INTO #pra FROM SetoranHist s LEFT
	JOIN vw_penetapanomzet o ON s.NoKohir = o.NoKohir WHERE year(s.TglBayar) = @thn
	AND left(Jenis,3) IN ('PKB','BBN') AND BendaharaID IN (select * from #ben)
DELETE FROM #pra WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pra p LEFT JOIN
	NomorKohir n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID
	= s.SubKohir) WHERE NTPD is null AND right(s.Keterangan,8)='00000000')
SELECT sum(JB) AS SDSEB,UsahaBadan,'P' AS jns,REK INTO #pseb FROM #pra---------SEB
	WHERE month(TB) between @b1 and @b2-1 GROUP BY UsahaBadan,REK union
SELECT sum(JBD),RekeningDenda,'D',(select d.KodeRekening from MsJenisPendapatan d
where d.JenisPendapatanID = j.RekeningDenda) FROM #pra LEFT JOIN MsJenisPendapatan
	j ON JenisPendapatanID = UsahaBadan WHERE month(TB) between @b1 and @b2-1
	GROUP BY RekeningDenda
SELECT REK,WPID INTO #seb1 FROM #pra WHERE month(TB) between @b1 and @b2-1 union
SELECT (select d.KodeRekening from MsJenisPendapatan d where d.JenisPendapatanID
	= j.RekeningDenda),WPID FROM #pra LEFT JOIN MsJenisPendapatan j ON UsahaBadan
	= JenisPendapatanID WHERE month(TB) between @b1 and @b2-1
SELECT count(WPID) AS JK,REK INTO #seb2 FROM #seb1 GROUP BY REK
SELECT p.*,JK INTO #seb FROM #pseb p LEFT JOIN #seb2 s ON p.REK = s.REK
SELECT sum(JB) AS INI,UsahaBadan,'P' AS jns,REK INTO #pini FROM #pra---------INI
	WHERE month(TB) = @b2 GROUP BY UsahaBadan,REK union
SELECT sum(JBD),RekeningDenda,'D',(select d.KodeRekening from MsJenisPendapatan d
where d.JenisPendapatanID = j.RekeningDenda) FROM #pra LEFT JOIN MsJenisPendapatan
	j ON JenisPendapatanID = UsahaBadan WHERE month(TB)=@b2 GROUP BY RekeningDenda
SELECT REK,WPID INTO #ini1 FROM #pra WHERE month(TB) = @b2 union
SELECT (select d.KodeRekening from MsJenisPendapatan d where d.JenisPendapatanID
	= j.RekeningDenda),WPID FROM #pra LEFT JOIN MsJenisPendapatan j ON UsahaBadan
	= JenisPendapatanID WHERE month(TB) = @b2
SELECT count(WPID) AS JK,REK INTO #ini2 FROM #ini1 GROUP BY REK
SELECT p.*,JK INTO #ini FROM #pini p LEFT JOIN #ini2 s ON p.REK = s.REK
SELECT sum(JB) AS SDINI,UsahaBadan,'P' AS jns,REK INTO #sdi FROM #pra---------S/D
	WHERE month(TB) between @b1 and @b2 GROUP BY UsahaBadan,REK union
SELECT sum(JBD),RekeningDenda,'D',(select d.KodeRekening from MsJenisPendapatan d
where d.JenisPendapatanID = j.RekeningDenda) FROM #pra LEFT JOIN MsJenisPendapatan
	j ON JenisPendapatanID = UsahaBadan WHERE month(TB) between @b1 and @b2
	GROUP BY RekeningDenda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pra') DROP TABLE #pra
exec SP_LRP_END_DAERAH @idtahu,@idtahu,@thn,@alamat1 commit tran;

CREATE PROCEDURE [dbo].[SP_NOPOL]
@obn varchar(30),@nopol varchar(30) OUTPUT
AS SELECT @nopol = dbo.VNP(@obn);

CREATE PROCEDURE [dbo].[SP_NOTICE]
(@skp varchar(30)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml') DROP TABLE #jml
SELECT JBayar,JDenda,Pajak,KohirID,WPID,MasaAwal,MasaAkhir,TglPenetapan,
	(case when left(KodeRekening,8)='4.1.1.01' then 'P' else
	(case when left(KodeRekening,8)='4.1.1.03' then 'B' else
	(case when left(KodeRekening,8)='4.9.9.02' then 'S' else 'T' end) end) end) AS JP,
	vw_flow,TglBayar,(case when left(Jenis,3) = 'PKB' then (case when left(Jenis,5)
	= 'PKB E' then 'E' else substring(Jenis,5,3) end) else '' end) AS KdJns,NoKohir,
	Kenaikan,vwopsprov,vwopskota,vwdendaopsprov,vwdendaopskota INTO #jml
	FROM vw_penetapanomzet v WHERE KohirID = @skp
DECLARE @pSTK dec(18,2),@pTKB dec(18,2),@pSAH dec(18,2),@pNRK dec(18,2)
SET @pTKB = isnull((select sum(TarifPajak) from PendataanByOmzetDtl d where NoKohir in
(select NoKohir from #jml where JP = 'T' and Pajak + JDenda > 0) and TransID = '42'),0)
SET @pSAH = isnull((select sum(TarifPajak) from PendataanByOmzetDtl d where NoKohir in
(select NoKohir from #jml where JP = 'T' and Pajak + JDenda > 0) and TransID = '43'),0)
SET @pSTK = isnull((select sum(TarifPajak) from PendataanByOmzetDtl d where NoKohir in
(select NoKohir from #jml where JP = 'T' and Pajak + JDenda > 0) and TransID in ('41','44')),0)
SET @pNRK = isnull((select sum(TarifPajak) from PendataanByOmzetDtl d where NoKohir in
(select NoKohir from #jml where JP = 'T' and Pajak + JDenda > 0) and TransID = '45'),0)
SELECT DISTINCT KohirID,jm.WPID,MasaAkhir,TglPenetapan,BBM,JenisKendaraan,Merk,w.MerkID,
	vw_flow,t.NamaTarif,TglSah,NoBPKB,Ke,(case when OBN = convert(varchar,jm.WPID) then
	isnull((select top 1 dbo.VNP(h.ObyekBadanNo) from vw_history h where h.WPID = jm.WPID
	order by DateUpdHist desc),'') else dbo.VNP(OBN) end) AS OBN,NamaBadan,TglBayar,NoKTP,
	vw_al_usaha,(select top 1 KdJns from #jml where KdJns <> '') AS Jenis,w.Tipe,Rangka,
	Mesin,w.ThnBuat,w.BBMID,IbuKotaKab,w.Cylinder,dbo.VNP(NopolEks) AS NopolEks,
	isnull((select top 1 Pajak  from #jml where JP='P'),0) AS pPKB,
	isnull((select top 1 JDenda from #jml where JP='P'),0) AS dPKB,
	isnull((select top 1 Pajak  from #jml where JP='B'),0) AS pBBN,
	isnull((select top 1 JDenda from #jml where JP='B'),0) AS dBBN,
isnull((select top 1 (case when vwopsprov + vwopskota + vwdendaopsprov + vwdendaopskota
	= 0 then Pajak else vwopsprov end) from #jml where JP='P'),0) AS pProvPKB,
isnull((select top 1 (case when vwopsprov + vwopskota + vwdendaopsprov + vwdendaopskota
	= 0 then JDenda else vwdendaopsprov end) from #jml where JP='P'),0) AS dProvPKB,
isnull((select top 1 (case when vwopsprov + vwopskota + vwdendaopsprov + vwdendaopskota
	= 0 then Pajak else vwopsprov end) from #jml where JP='B'),0) AS pProvBBN,
isnull((select top 1 (case when vwopsprov + vwopskota + vwdendaopsprov + vwdendaopskota
	= 0 then JDenda else vwdendaopsprov end) from #jml where JP='B'),0) AS dProvBBN,
	isnull((select top 1 vwopskota  from #jml where JP='P'),0) AS pKotaPKB,
	isnull((select top 1 vwdendaopskota from #jml where JP='P'),0) AS dKotaPKB,
	isnull((select top 1 vwopskota  from #jml where JP='B'),0) AS pKotaBBN,
	isnull((select top 1 vwdendaopskota from #jml where JP='B'),0) AS dKotaBBN,
	isnull((select top 1 Pajak  from #jml where JP='S'),0) AS pSWD,
	isnull((select top 1 JDenda from #jml where JP='S'),0) AS dSWD,
	isnull((select top 1 Kenaikan from #jml where JP='S'),0) AS pIW,@pSTK AS pSTK,
	@pSAH AS pSAH,@pTKB AS pTKB,isnull((select top 1 JDenda from #jml where JP='T'),0)
	AS dSTK,0 AS dTKB,@pNRK AS pNRK,0 AS dNRK,Warna,(case when PlatID='H' then
	(case when Putih is null then 'H' else 'P' end) else PlatID end) AS PlatID,
'KE-' + replace((dbo.DSM(Ke) + ' : ' + isnull((select top 1 dbo.DSM(Progresif) from
vw_progresif o where o.WPID = w.WPID),(select dbo.DSM(convert(dec(18,1),OpsNumPKB))
	from MsPlat a where a.PlatID = w.PlatID)) + '%'),'.',',') AS Milik,
	isnull((select top 1 Model from MsModel m where m.ModelID = w.ModelID),'') AS Model,
	isnull((select top 1 Nama from MsPegawai p where p.PegawaiID = u.KepalaUPT),'') AS
KaUPT,isnull((select top 1 Nama from MsPegawai p where p.PegawaiID = u.KoordBenda),'')
	AS KaPenetapan FROM ((((((((#jml jm LEFT JOIN vw_obyekbadan w ON jm.WPID = w.WPID)
	LEFT JOIN MsUPT u ON right(u.SS1,2) = left(w.KecamatanBadan,2) AND left(KodeUPT,4)
	= '1.20') LEFT JOIN MsKotaProp p ON right(p.KotaPropID,2) = left(w.KecamatanBadan,2))
	LEFT JOIN MsMerk m ON w.MerkID = m.MerkID) LEFT JOIN MsBBM b ON w.BBMID = b.BBMID)
	LEFT JOIN MsJenisTarif j ON w.Jenis = j.Jenis) LEFT JOIN MsTarifKompleks t
	ON w.MerkID = t.MerkID AND w.Tipe = t.Tipe AND w.ThnBuat = t.ThnBuat AND
	j.JenisTarif = t.JenisTarif) LEFT JOIN MsJenisKendaraan k ON w.Jenis = k.Jenis)
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml') DROP TABLE #jml
commit tran;

CREATE PROCEDURE [dbo].[SP_NOTICE_ALL]
(@skp varchar(30)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml') DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#urt') DROP TABLE #urt
SELECT JBayar,JDenda,Pajak,KohirID,WPID,MasaAwal,MasaAkhir,TglPenetapan,
	(case when left(KodeRekening,8)='4.1.1.01' then 'P' else
	(case when left(KodeRekening,8)='4.1.1.03' then 'B' else
	(case when left(KodeRekening,8)='4.9.9.02' then 'S' else 'T' end) end) end) AS JP,
	vw_flow,TglBayar,(case when left(Jenis,3) = 'PKB' then (case when left(Jenis,5)
	= 'PKB E' then 'E' else substring(Jenis,5,3) end) else '' end) AS KdJns,NoKohir,
	Kenaikan,vwopsprov,vwopskota,vwdendaopsprov,vwdendaopskota INTO #jml
	FROM vw_penetapanomzet v WHERE KohirID IN (select distinct SubKohir
	from SetoranHist where Keterangan = @skp)
DECLARE @pSTK dec(18,2),@pTKB dec(18,2),@pSAH dec(18,2),@pNRK dec(18,2)
SET @pTKB = isnull((select sum(TarifPajak) from PendataanByOmzetDtl d where NoKohir in
(select NoKohir from #jml where JP = 'T' and Pajak + JDenda > 0) and TransID = '42'),0)
SET @pSAH = isnull((select sum(TarifPajak) from PendataanByOmzetDtl d where NoKohir in
(select NoKohir from #jml where JP = 'T' and Pajak + JDenda > 0) and TransID = '43'),0)
SET @pSTK = isnull((select sum(TarifPajak) from PendataanByOmzetDtl d where NoKohir in
(select NoKohir from #jml where JP = 'T' and Pajak + JDenda > 0) and TransID in ('41','44')),0)
SET @pNRK = isnull((select sum(TarifPajak) from PendataanByOmzetDtl d where NoKohir in
(select NoKohir from #jml where JP = 'T' and Pajak + JDenda > 0) and TransID = '45'),0)
CREATE TABLE #urt (urut int identity(1,1),nk varchar(8),akhir datetime,tetap datetime,
	bayar datetime,flow varchar(50)) INSERT INTO #urt (nk,akhir,tetap,bayar,flow)
SELECT DISTINCT KohirID,MasaAkhir,TglPenetapan,TglBayar,vw_flow
	FROM #jml ORDER BY MasaAkhir DESC
SELECT DISTINCT (select nk from #urt where urut=1)+isnull((select ', '+nk from #urt where urut=2),'') +
isnull((select ', '+nk from #urt where urut=3),'')+isnull((select ', '+nk from #urt where urut=4),'') +
isnull((select ', '+nk from #urt where urut=5),'')+isnull((select ', '+nk from #urt where urut=6),'') +
isnull((select ', '+nk from #urt where urut=7),'')+isnull((select ', '+nk from #urt where urut=8),'') AS
KohirID,jm.WPID,(select akhir from #urt where urut=1) AS MasaAkhir,(select tetap from #urt where urut=1)
	AS TglPenetapan,BBM,JenisKendaraan,Merk,w.MerkID,(select flow  from #urt where urut = 1) AS vw_flow,
	t.NamaTarif,TglSah,NoBPKB,Ke,(case when OBN = convert(varchar,jm.WPID) then isnull((select top 1
	dbo.VNP(h.ObyekBadanNo) from vw_history h where h.WPID = jm.WPID order by DateUpdHist desc),'')
	else dbo.VNP(OBN) end) AS OBN,NamaBadan,(select bayar from #urt where urut=1) AS TglBayar,NoKTP,
	vw_al_usaha,(select top 1 KdJns from #jml where KdJns <> '') AS Jenis,w.Tipe,Rangka,Mesin,w.ThnBuat,
	w.BBMID,IbuKotaKab,w.Cylinder,dbo.VNP(NopolEks) AS NopolEks,
	isnull((select sum(Pajak) from #jml where JP='P'),0) AS pPKB,
	isnull((select sum(JDenda)from #jml where JP='P'),0) AS dPKB,
	isnull((select sum(Pajak) from #jml where JP='B'),0) AS pBBN,
	isnull((select sum(JDenda)from #jml where JP='B'),0) AS dBBN,
	isnull((select (case when sum(vwopsprov) + sum(vwopskota) + sum(vwdendaopsprov)
		+ sum(vwdendaopskota) = 0 then sum(Pajak) else sum(vwopsprov) end)
		from #jml where JP='P'),0) AS pProvPKB,
	isnull((select (case when sum(vwopsprov) + sum(vwopskota) + sum(vwdendaopsprov)
		+ sum(vwdendaopskota) = 0 then sum(JDenda) else sum(vwdendaopsprov) end)
		from #jml where JP='P'),0) AS dProvPKB,
	isnull((select (case when sum(vwopsprov) + sum(vwopskota) + sum(vwdendaopsprov)
		+ sum(vwdendaopskota) = 0 then sum(Pajak) else sum(vwopsprov) end)
		from #jml where JP='B'),0) AS pProvBBN,
	isnull((select (case when sum(vwopsprov) + sum(vwopskota) + sum(vwdendaopsprov)
		+ sum(vwdendaopskota) = 0 then sum(JDenda) else sum(vwdendaopsprov) end)
		from #jml where JP='B'),0) AS dProvBBN,
	isnull((select sum(vwopskota) from #jml where JP='P'),0) AS pKotaPKB,
	isnull((select sum(vwdendaopskota) from #jml where JP='P'),0) AS dKotaPKB,
	isnull((select sum(vwopskota) from #jml where JP='B'),0) AS pKotaBBN,
	isnull((select sum(vwdendaopskota) from #jml where JP='B'),0) AS dKotaBBN,
	isnull((select sum(Pajak) from #jml where JP='S'),0) AS pSWD,
	isnull((select sum(JDenda)from #jml where JP='S'),0) AS dSWD,
	isnull((select sum(Kenaikan) from #jml where JP='S'),0) AS pIW,@pSTK AS pSTK,
	@pSAH AS pSAH,@pTKB AS pTKB,isnull((select sum(JDenda) from #jml where JP='T'),0)
	AS dSTK,0 AS dTKB,@pNRK AS pNRK,0 AS dNRK,Warna,(case when PlatID='H' then
	(case when Putih is null then 'H' else 'P' end) else PlatID end) AS PlatID,
'KE-' + replace((dbo.DSM(Ke) + ' : ' + isnull((select top 1 dbo.DSM(Progresif) from
vw_progresif o where o.WPID = w.WPID),(select dbo.DSM(convert(dec(18,1),OpsNumPKB))
	from MsPlat a where a.PlatID = w.PlatID)) + '%'),'.',',') AS Milik,
	isnull((select top 1 Model from MsModel m where m.ModelID = w.ModelID),'') AS Model,
isnull((select top 1 Nama from MsPegawai p where p.PegawaiID = u.KepalaUPT),'') AS KaUPT,
isnull((select top 1 Nama from MsPegawai p where p.PegawaiID = u.KoordBenda),'') AS KaPenetapan
	FROM ((((((((#jml jm LEFT JOIN vw_obyekbadan w ON jm.WPID = w.WPID) LEFT JOIN MsUPT u
	ON right(u.SS1,2) = left(w.KecamatanBadan,2) AND left(KodeUPT,4) = '1.20') LEFT JOIN
MsKotaProp p ON right(p.KotaPropID,2) = left(w.KecamatanBadan,2)) LEFT JOIN MsMerk m ON
	w.MerkID = m.MerkID) LEFT JOIN MsBBM b ON w.BBMID = b.BBMID) LEFT JOIN MsJenisTarif j
	ON w.Jenis = j.Jenis) LEFT JOIN MsTarifKompleks t ON w.MerkID = t.MerkID AND w.Tipe
	= t.Tipe AND w.ThnBuat = t.ThnBuat AND j.JenisTarif = t.JenisTarif) LEFT JOIN
	MsJenisKendaraan k ON w.Jenis = k.Jenis)
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml') DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#urt') DROP TABLE #urt
commit tran;

CREATE PROCEDURE [dbo].[SP_NOTICE_ETBPKP]
(@np varchar(30),@nr varchar(30)) AS begin tran DECLARE @wp int,@nt varchar(30)
SET @wp = (select isnull((select WPID from MsWPData where ObyekBadanNo=@np and
	Insidentil='N' and right(Rangka,5)=@nr),0)) if @wp = 0 begin
SELECT '' AS KohirID,null AS WPID,null AS MasaAkhir,null AS TglPenetapan,null AS BBM,
null AS JenisKendaraan,null AS Merk,null AS MerkID,null AS vw_flow,null AS NamaTarif,
	null AS TglSah,null AS NoBPKB,null AS Ke,null AS OBN,null AS NamaBadan,null AS
	TglBayar,null AS NoKTP,null AS vw_al_usaha,null AS Jenis,null AS Tipe,null AS
	Rangka,null AS Mesin,null AS ThnBuat,null AS BBMID,null AS IbuKotaKab,null AS
	Cylinder,null AS NopolEks,null AS pPKB, null AS dPKB,null AS pBBN,null AS dBBN,
	null AS pSWD,null AS dSWD,null AS pIW,null AS pSTK,null AS pSAH,null AS pTKB,
	null AS dSTK,null AS dTKB,null AS pNRK,null AS dNRK,null AS Warna,null AS PlatID,
	null AS Milik,null AS Model, null AS KaUPT, null AS KaPenetapan end else begin
SET @nt = (select isnull((select top 1 NTPD from NomorKohir where
	WPID=@wp and NTPD is not null order by MasaAkhir desc),'')) if @nt = '' begin
SELECT '' AS KohirID,null AS WPID,null AS MasaAkhir,null AS TglPenetapan,null AS BBM,
null AS JenisKendaraan,null AS Merk,null AS MerkID,null AS vw_flow,null AS NamaTarif,
	null AS TglSah,null AS NoBPKB,null AS Ke,null AS OBN,null AS NamaBadan,null AS
	TglBayar,null AS NoKTP,null AS vw_al_usaha,null AS Jenis,null AS Tipe,null AS
	Rangka,null AS Mesin,null AS ThnBuat,null AS BBMID,null AS IbuKotaKab,null AS
	Cylinder,null AS NopolEks,null AS pPKB, null AS dPKB,null AS pBBN,null AS dBBN,
	null AS pSWD,null AS dSWD,null AS pIW,null AS pSTK,null AS pSAH,null AS pTKB,
	null AS dSTK,null AS dTKB,null AS pNRK,null AS dNRK,null AS Warna,null AS PlatID,
	null AS Milik,null AS Model, null AS KaUPT, null AS KaPenetapan end else begin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml') DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#urt') DROP TABLE #urt
SELECT JBayar,JDenda,Pajak,KohirID,WPID,MasaAwal,MasaAkhir,TglPenetapan,
	(case when left(KodeRekening,8)='4.1.1.01' then 'P' else
	(case when left(KodeRekening,8)='4.1.1.03' then 'B' else
	(case when left(KodeRekening,8)='4.9.9.02' then 'S' else 'T' end) end) end) AS JP,
	vw_flow,TglBayar,(case when left(Jenis,3) = 'PKB' then (case when left(Jenis,5)
	= 'PKB E' then 'E' else substring(Jenis,5,3) end) else '' end) AS KdJns,NoKohir,
	Kenaikan INTO #jml FROM vw_penetapanomzet v WHERE KohirID IN (select KohirID
	from NomorKohir where NTPD is not null and WPID=@wp and convert(date,TglNTPD)
	in (select top 1 convert(date,TglNTPD) from NomorKohir where NTPD=@nt))
DECLARE @pSTK dec(18,2),@pTKB dec(18,2),@pSAH dec(18,2),@pNRK dec(18,2)
SET @pTKB = isnull((select sum(TarifPajak) from PendataanByOmzetDtl d where NoKohir in
	(select NoKohir from #jml where JP = 'T' and Pajak + JDenda > 0) and TransID = '42'),0)
SET @pSAH = isnull((select sum(TarifPajak) from PendataanByOmzetDtl d where NoKohir in
	(select NoKohir from #jml where JP = 'T' and Pajak + JDenda > 0) and TransID = '43'),0)
SET @pSTK = isnull((select sum(TarifPajak) from PendataanByOmzetDtl d where NoKohir in
(select NoKohir from #jml where JP = 'T' and Pajak + JDenda > 0) and TransID in ('41','44')),0)
SET @pNRK = isnull((select sum(TarifPajak) from PendataanByOmzetDtl d where NoKohir in
	(select NoKohir from #jml where JP = 'T' and Pajak + JDenda > 0) and TransID = '45'),0)
CREATE TABLE #urt (urut int identity(1,1),nk varchar(8),akhir datetime,tetap datetime,
	bayar datetime,flow varchar(50)) INSERT INTO #urt (nk,akhir,tetap,bayar,flow)
SELECT DISTINCT KohirID,MasaAkhir,TglPenetapan,TglBayar,vw_flow FROM #jml ORDER BY MasaAkhir DESC
SELECT DISTINCT (select nk from #urt where urut=1)+isnull((select ', '+nk from #urt where urut=2),'') +
isnull((select ', '+nk from #urt where urut=3),'')+isnull((select ', '+nk from #urt where urut=4),'') +
isnull((select ', '+nk from #urt where urut=5),'')+isnull((select ', '+nk from #urt where urut=6),'') +
isnull((select ', '+nk from #urt where urut=7),'')+isnull((select ', '+nk from #urt where urut=8),'')
AS KohirID,jm.WPID,(select akhir from #urt where urut=1) AS MasaAkhir,(select tetap from #urt
where urut=1) AS TglPenetapan,BBM,JenisKendaraan,Merk,w.MerkID,(select flow  from #urt where
	urut=1) AS vw_flow,t.NamaTarif,TglSah,NoBPKB,Ke,(case when OBN = convert(varchar,jm.WPID)
	then isnull((select top 1 dbo.VNP(h.ObyekBadanNo) from vw_history h where h.WPID = jm.WPID
	order by DateUpdHist desc),'') else dbo.VNP(OBN) end) AS OBN,NamaBadan,(select bayar
	from #urt where urut=1) AS TglBayar,NoKTP,vw_al_usaha,(select top 1 KdJns from #jml
	where KdJns <> '') AS Jenis,w.Tipe,Rangka,Mesin,w.ThnBuat,w.BBMID,
	right('0'+(select top 1 (select top 1 (select top 1
	convert(varchar,(case when right(SS1,2)='72' then 11 else (case when right(SS1,2)='71'
		then 1 else (case when right(SS1,2)='01' then (case when vb.Jabatan like '%banda%'
		then 6 else 1 end) else
	(case when convert(int,right(SS1,2)) in (4,7) then convert(int,right(SS1,2)) else
	(case when convert(int,right(SS1,2)) in (2,9) then convert(int,right(SS1,2))+1 else
	(case when convert(int,right(SS1,2)) in (3,6) then convert(int,right(SS1,2))+2 else
	(case when convert(int,right(SS1,2)) in (5,8) then convert(int,right(SS1,2))+4 else
		'' end) end) end) end) end) end) end)) from MsUPT mu where mu.UPTID = vb.UPTID)
		from vw_bend vb where vb.BendaharaID = s.BendaharaID) from SetoranHist s where
		s.SubKohir = jm.KohirID),2) + right(convert(varchar,year(jm.TglBayar)),2)
		+ IbuKotaKab AS IbuKotaKab,w.Cylinder,dbo.VNP(NopolEks) AS NopolEks,
	isnull((select sum(Pajak) from #jml where JP='P'),0) AS pPKB,
	isnull((select sum(JDenda)from #jml where JP='P'),0) AS dPKB,
	isnull((select sum(Pajak) from #jml where JP='B'),0) AS pBBN,
	isnull((select sum(JDenda)from #jml where JP='B'),0) AS dBBN,
	isnull((select sum(Pajak) from #jml where JP='S'),0) AS pSWD,
	isnull((select sum(JDenda)from #jml where JP='S'),0) AS dSWD,
	--isnull((select sum(Kenaikan) from #jml where JP='S'),0)
	0 AS pIW,@pSTK AS pSTK,@pSAH AS pSAH,@pTKB AS pTKB,
	isnull((select sum(JDenda) from #jml where JP='T'),0) AS dSTK,
	0 AS dTKB,@pNRK AS pNRK,0 AS dNRK,Warna,(case when PlatID='H' then (case
		when Putih is null then 'H' else 'P' end) else PlatID end) AS PlatID,
	'KE-' + replace((dbo.DSM(Ke) + ' : ' + isnull((select top 1 dbo.DSM(Progresif) from
	vw_progresif o where o.WPID = w.WPID),(select dbo.DSM(convert(dec(18,1),OpsNumPKB))
		from MsPlat a where a.PlatID = w.PlatID)) + '%'),'.',',') AS Milik,
isnull((select top 1 Model from MsModel m where m.ModelID = w.ModelID),'') AS Model,
isnull((select top 1 Nama from MsPegawai p where p.PegawaiID = u.KepalaUPT),'') AS KaUPT,
isnull((select top 1 Nama from MsPegawai p where p.PegawaiID = u.KoordBenda),'') AS KaPenetapan
	FROM ((((((((#jml jm LEFT JOIN vw_obyekbadan w ON jm.WPID = w.WPID) LEFT JOIN MsUPT u
	ON right(u.SS1,2) = left(w.KecamatanBadan,2) AND left(KodeUPT,4) = '1.20') LEFT JOIN
	MsKotaProp p ON right(p.KotaPropID,2) = left(w.KecamatanBadan,2)) LEFT JOIN MsMerk m
	ON w.MerkID = m.MerkID) LEFT JOIN MsBBM b ON w.BBMID = b.BBMID) LEFT JOIN MsJenisTarif j
	ON w.Jenis = j.Jenis) LEFT JOIN MsTarifKompleks t ON w.MerkID = t.MerkID AND
	w.Tipe = t.Tipe AND w.ThnBuat = t.ThnBuat AND j.JenisTarif = t.JenisTarif)
	LEFT JOIN MsJenisKendaraan k ON w.Jenis = k.Jenis)
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml') DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#urt') DROP TABLE #urt
end end commit tran;

CREATE PROCEDURE [dbo].[SP_NOUPT]
@uptid varchar(5),@NoUPT varchar(20) OUTPUT AS DECLARE @Last int
SET @Last = (SELECT isnull((select max(SKNo)+1 FROM MsUPT where UPTID=@uptid),1))
SET @NoUPT = right('0000000' + convert(varchar,(@Last)),8)
UPDATE MsUPT SET SKNo=@Last,DateUpd=getdate() WHERE UPTID=@uptid;

CREATE PROCEDURE [dbo].[SP_NTPD]
(@qry varchar(90),@bank varchar(90),@no varchar(90),@user varchar(90)) AS begin tran
if @no = '0' and @user = '0' begin DECLARE @tip int,@t1 datetime,@pk dec(18,2),@bn dec(18,2),
	@sw dec(18,2),@pjg dec(18,2),@sah dec(18,2),@tnkb dec(18,2),@dpk dec(18,2),@dbn dec(18,2),
	@dsw dec(18,2),@dpo dec(18,2),@np varchar(30),@jns varchar(10) SET @np = @qry SET @pjg=0
	SET @sah=0 SET @tnkb=0 SET @jns=@bank SET @pk=0 SET @bn=0 SET @sw=0 SET @dpk=0 SET @dbn=0
	SET @dsw=0 SET @dpo=0
SET @np = replace((replace((replace((replace((replace((replace((replace((replace((replace((replace
	(@np,' ','')),'.','')),'-','')),'_','')),'=','')),'+','')),'/','')),'*','')),',','')),';','')
IF isnull((select WPID from MsWPData where ObyekBadanNo = @np),0) = 0 BEGIN
	if @jns = '1' begin---------------Tahunan
		SELECT 'NOPOL TIDAK TERDAFTAR' AS STAT,'0' AS NOPOL,'0' AS MODEL,'0' AS MERK,'0' AS TIPE,
			'0' AS TAHUN,'0' AS PKB,'0' AS PKBDENDA,'0' AS SWDK,'0' AS SWDKDENDA,'0' AS SAHSTNK,
			'0' AS RODA end else if @jns = '2' begin---------------5 Tahun
		SELECT 'NOPOL TIDAK TERDAFTAR' AS STAT,'0' AS NOPOL,'0' AS MODEL,'0' AS MERK,'0' AS TIPE,
			'0' AS TAHUN,'0' AS PKB,'0' AS PKBDENDA,'0' AS SWDK,'0' AS SWDKDENDA,'0' AS BEASTNK,
			'0' AS BEATNKB,'0' AS RODA end else if @jns = '3' begin---------------BBN
		SELECT 'NOPOL TIDAK TERDAFTAR' AS STAT,'0' AS NOPOL,'0' AS MODEL,'0' AS MERK,'0' AS TIPE,
			'0' AS TAHUN,'0' AS PKB,'0' AS PKBDENDA,'0' AS SWDK,'0' AS SWDKDENDA,'0' AS BBN,
			'0' AS BEASTNK,'0' AS BEATNKB,'0' AS RODA end
END ELSE BEGIN
	SET @tip = isnull((SELECT TOP 1 TarifID FROM ((MsWPData w LEFT JOIN MsJenisTarif j ON w.Jenis
		= j.Jenis) LEFT JOIN MsTarifKompleks t ON w.MerkID = t.MerkID AND w.Tipe = t.Tipe AND
		w.ThnBuat = t.ThnBuat AND j.JenisTarif = t.JenisTarif) WHERE ObyekBadanNo = @np),0)
	if @tip = 0 begin
		if @jns = '1' begin SELECT 'DATA KENDARAAN TIDAK LENGKAP'AS STAT,@np AS NOPOL,'0'AS MODEL,
			'0'AS MERK,'0'AS TIPE,'0'AS TAHUN,'0'AS PKB,'0'AS PKBDENDA,'0'AS SWDK,'0'AS SWDKDENDA,
			'0'AS SAHSTNK,'0'AS RODA end else
		if @jns = '2' begin SELECT 'DATA KENDARAAN TIDAK LENGKAP'AS STAT,@np AS NOPOL,'0'AS MODEL,
			'0'AS MERK,'0'AS TIPE,'0'AS TAHUN,'0'AS PKB,'0'AS PKBDENDA,'0'AS SWDK,'0'AS SWDKDENDA,
			'0'AS BEASTNK,'0'AS BEATNKB,'0'AS RODA end else
		if @jns = '3' begin SELECT 'DATA KENDARAAN TIDAK LENGKAP'AS STAT,@np AS NOPOL,'0'AS MODEL,
			'0'AS MERK,'0'AS TIPE,'0'AS TAHUN,'0'AS PKB,'0'AS PKBDENDA,'0'AS SWDK,'0'AS SWDKDENDA,
			'0'AS BBN,'0'AS BEASTNK,'0'AS BEATNKB,'0'AS RODA end
	end else begin
		IF isnull((select top 1 v.WPID from vw_penetapanomzet v left join NomorKohir n on v.KohirID =
			n.KohirID where OBN=@np and (IsPaid='N' or (IsPaid='Y' and isnull(NTPD,'')='' and v.KohirID
			in (select SubKohir from SetoranHist where right(Keterangan,8)='00000000')))),0) > 0 BEGIN
		IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t') DROP TABLE #t
		SELECT upper(NamaBadan) AS nama,sum(Pajak + JKenaikan) AS Pajak,sum(JDenda) AS Denda,KodeRekening
			AS Rek,FlowID,(select top 1 d.TarifPajak from PendataanByOmzetDtl d where d.NoKohir = v.NoKohir)
			AS Pol INTO #t FROM vw_penetapanomzet v left join NomorKohir n on v.KohirID = n.KohirID where
			OBN = @np and (IsPaid = 'N' or (IsPaid = 'Y' and isnull(NTPD,'') = '' and v.KohirID in (select
			SubKohir from SetoranHist where right(Keterangan,8)='00000000'))) GROUP BY Jenis,KodeRekening,
			NamaBadan,FlowID,v.NoKohir
		if @jns = '1' begin
		SELECT DISTINCT 'TAGIHAN EKSISTING' AS STAT,@np AS NOPOL,
			isnull((SELECT TOP 1 upper(JenisKendaraan) FROM MsWPData a LEFT JOIN
				MsJenisKendaraan b ON a.Jenis = b.Jenis WHERE ObyekBadanNo = @np),'0') AS MODEL,
			isnull((SELECT TOP 1 upper(Merk) FROM MsWPData a LEFT JOIN MsMerk b
				ON a.MerkID = b.MerkID WHERE ObyekBadanNo = @np),'0') AS MERK,
			isnull((SELECT (select top 1 upper(t.NamaTarif) from ((MsWPData w left join MsJenisTarif j
				on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.ThnBuat
				= t.ThnBuat and w.Tipe = t.Tipe and j.JenisTarif = t.JenisTarif) where w.WPID = o.WPID)
				FROM vw_obyekbadan o WHERE OBN = @np AND KodeRekening LIKE '4.1.1.01%'),'0') AS TIPE,
			(SELECT top 1 convert(varchar,(isnull(ThnBuat,0))) FROM MsWPData WHERE ObyekBadanNo = @np)
				AS TAHUN,dbo.DSM((select isnull(sum(Pajak),0) from #t where Rek like '4.1.1.01%')) AS PKB,
				dbo.DSM((select isnull(sum(Denda),0) from #t where Rek like '4.1.1.01%')) AS PKBDENDA,
				dbo.DSM((select isnull(sum(Pajak),0) from #t where Rek like '4.9.9.02.01%')) AS SWDK,
				dbo.DSM((select isnull(sum(Denda),0) from #t where Rek like '4.9.9.02.01%')) AS SWDKDENDA,
				(case when FlowID = '21' then '0'
					--dbo.DSM((select isnull(sum(Pajak),0) from #t where Rek like '4.9.9.01.01%'))
				else '0' end) AS SAHSTNK,
			(SELECT top 1 convert(varchar,(isnull(RodaKend,0))) FROM vw_obyekbadan WHERE
				OBN = @np AND KodeRekening LIKE '4.1.1.01%') AS RODA FROM #t x end else
		if @jns = '2' begin
		SELECT DISTINCT 'TAGIHAN EKSISTING' AS STAT,@np AS NOPOL,
			isnull((SELECT TOP 1 upper(JenisKendaraan) FROM MsWPData a LEFT JOIN
				MsJenisKendaraan b ON a.Jenis = b.Jenis WHERE ObyekBadanNo = @np),'0')
			AS MODEL,isnull((SELECT TOP 1 upper(Merk) FROM MsWPData a LEFT JOIN MsMerk b
				ON a.MerkID = b.MerkID WHERE ObyekBadanNo = @np),'0') AS MERK,
			isnull((SELECT (select top 1 upper(t.NamaTarif) from ((MsWPData w left join MsJenisTarif j
				on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.ThnBuat
				= t.ThnBuat and w.Tipe = t.Tipe and j.JenisTarif = t.JenisTarif) where w.WPID = o.WPID)
				FROM vw_obyekbadan o WHERE OBN = @np AND KodeRekening LIKE '4.1.1.01%'),'0') AS TIPE,
			(SELECT top 1 convert(varchar,(isnull(ThnBuat,0))) FROM MsWPData WHERE ObyekBadanNo = @np)
				AS TAHUN,dbo.DSM((select isnull(sum(Pajak),0) from #t where Rek like '4.1.1.01%')) AS PKB,
				dbo.DSM((select isnull(sum(Denda),0) from #t where Rek like '4.1.1.01%')) AS PKBDENDA,
				dbo.DSM((select isnull(sum(Pajak),0) from #t where Rek like '4.9.9.02.01%')) AS SWDK,
				dbo.DSM((select isnull(sum(Denda),0) from #t where Rek like '4.9.9.02.01%')) AS SWDKDENDA,
				(case when FlowID = '22' then dbo.DSM(isnull((select NilaiTarif from MsTarifKompleks
					where TarifID in (case when (select top 1 RodaKend from vw_obyekbadan where
					KodeRekening like '4.1.1.01%' and OBN = @np) = 2 then 18630 else 18631 end)),0))
					else '0' end) AS BEASTNK,-----PJGSTNK
				(case when FlowID = '22' then dbo.DSM(isnull((select NilaiTarif from MsTarifKompleks
					where TarifID in (case when (select top 1 RodaKend from vw_obyekbadan where
					KodeRekening like '4.1.1.01%' and OBN = @np) = 2 then 18634 else 18635 end)),0))
					else '0' end) AS BEATNKB,-----TNKB
			(SELECT top 1 convert(varchar,(isnull(RodaKend,0))) FROM vw_obyekbadan WHERE
				OBN = @np AND KodeRekening LIKE '4.1.1.01%') AS RODA FROM #t x end else
		if @jns = '3' begin
		SELECT DISTINCT 'TAGIHAN EKSISTING' AS STAT,@np AS NOPOL,
			isnull((SELECT TOP 1 upper(JenisKendaraan) FROM MsWPData a LEFT JOIN
				MsJenisKendaraan b ON a.Jenis = b.Jenis WHERE ObyekBadanNo = @np),'0')
			AS MODEL,isnull((SELECT TOP 1 upper(Merk) FROM MsWPData a LEFT JOIN MsMerk b
				ON a.MerkID = b.MerkID WHERE ObyekBadanNo = @np),'0') AS MERK,
			isnull((SELECT (select top 1 upper(t.NamaTarif) from ((MsWPData w left join
				MsJenisTarif j on w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID
				= t.MerkID and w.ThnBuat = t.ThnBuat and w.Tipe = t.Tipe and j.JenisTarif
				= t.JenisTarif) where w.WPID = o.WPID) FROM vw_obyekbadan o WHERE OBN = @np
				AND KodeRekening LIKE '4.1.1.01%'),'0') AS TIPE,
			(SELECT top 1 convert(varchar,(isnull(ThnBuat,0))) FROM MsWPData WHERE ObyekBadanNo = @np)
				AS TAHUN,dbo.DSM((select isnull(sum(Pajak),0) from #t where Rek like '4.1.1.01%')) AS PKB,
				dbo.DSM((select isnull(sum(Denda),0) from #t where Rek like '4.1.1.01%')) AS PKBDENDA,
				dbo.DSM((select isnull(sum(Pajak),0) from #t where Rek like '4.9.9.02.01%')) AS SWDK,
				dbo.DSM((select isnull(sum(Denda),0) from #t where Rek like '4.9.9.02.01%')) AS SWDKDENDA,
				dbo.DSM((select isnull(sum(Pajak),0) from #t where Rek like '4.1.1.03%')) AS BBN,
				(case when FlowID = '41' then dbo.DSM(isnull((select NilaiTarif from MsTarifKompleks
					where TarifID in (case when (select top 1 RodaKend from vw_obyekbadan where
					KodeRekening like '4.1.1.01%' and OBN = @np) = 2 then 18630 else 18631 end)),0))
					else '0' end) AS BEASTNK,-----PJGSTNK
				(case when FlowID = '41' then dbo.DSM(isnull((select NilaiTarif from MsTarifKompleks
					where TarifID in (case when (select top 1 RodaKend from vw_obyekbadan where
					KodeRekening like '4.1.1.01%' and OBN = @np) = 2 then 18634 else 18635 end)),0))
					else '0' end) AS BEATNKB,-----TNKB
			(SELECT top 1 convert(varchar,(isnull(RodaKend,0))) FROM vw_obyekbadan WHERE
				OBN = @np AND KodeRekening LIKE '4.1.1.01%') AS RODA FROM #t x end
		IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t') DROP TABLE #t END ELSE BEGIN
	DECLARE @ap varchar(11),@au varchar(11),@p varchar(2),@um varchar(2),@ab varchar(11),@t datetime,
		@t2 datetime,@tcek datetime,@jta dec(18,2),@bln dec(18,2) SET @t = convert(date,getdate())
	if @t1 < @t begin SET @t2=dateadd(year,1,@t1) end if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end
	if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end
	if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end
	if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end
	if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end if @t2 < @t begin SET @t2=dateadd(year,1,@t2) end
	SELECT @p = PlatID,@um = isnull(GunaID,'02') FROM MsWPData WHERE ObyekBadanNo=@np
	SELECT @ap = rekp_abpkb FROM vw_header SELECT @au = reku_abpkb FROM vw_header
--------------------------------------------------------------Pokok PKB
	SELECT @pk = isnull((select top 1 NilaiTarif from ((MsWPData w left join MsJenisTarif j on
		w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.Tipe = t.Tipe
		and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif) where ObyekBadanNo = @np),0)
	SELECT @ab = (case when left(KodeRekening,11) in (@ap,@au) then 'Y' else '' end)
		FROM vw_obyekbadan WHERE KodeRekening LIKE '4.1.1.01%' AND OBN = @np
	if @p = 'K' begin SET @pk = @pk * isnull((select (case when @ab='' then NumPKB else AbPKB
		end) * (case when @um <> '01' then 100 else (case when isnull((select top 1 Umum from
		MsTarifKompleks t left join MsUmum u on t.UmumID = u.UmumID where TarifID=@tip),'UmOrg')
		= 'UmOrg' then UmOrg else UmBrg end) end) / 10000 from MsPlat where PlatID='K'),0) end
	else if @p = 'M' begin SET @pk = @pk / 100 end else begin SET @pk = @pk * (case when @ab=''
		then 1.5 else 0.2 end) / 100 end SET @pk = @pk * isnull(datediff(year,@t1,@t2),1)
--------------------------------------------------------------Pokok BBN
IF @jns = '3' BEGIN
	SELECT @bn = isnull((select top 1 NilaiJual/100 from ((MsWPData w left join MsJenisTarif j on
		w.Jenis = j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.Tipe = t.Tipe
		and w.ThnBuat = t.ThnBuat and j.JenisTarif = t.JenisTarif) where ObyekBadanNo = @np),0)
	if @p = 'K' begin SET @bn = @bn * isnull((select (case when @ab='' then NumBBN2 else AbBBN2
		end) * (case when @um <> '01' then 100 else (case when isnull((select top 1 Umum from
		MsTarifKompleks t left join MsUmum u on t.UmumID = u.UmumID where TarifID=@tip),'UmOrg')
		= 'UmOrg' then UmOrg else UmBrg end) end) / 100 from MsPlat where PlatID='K'),0) end
	else begin SET @bn = @bn * (case when @ab='' then 1 else 0.075 end) end END
--------------------------------------------------------------Pokok SWDKLLJ
	SET @sw = isnull((select top 1 t.NilaiTarif from MsTarifKompleks t left join MsJenisTarif j
		on t.JenisTarif = j.JenisTarif where t.NamaTarif = '12 Bulan' and j.NamaTarif in (select
		top 1 NamaJenisPendapatan from vw_obyekbadan where KodeRekening like '4.9.9.02.01%' and
		OBN = @np)),0) * isnull(datediff(year,@t1,@t2),1)
--------------------------------------------------------------Pengesahan STNK
if @jns = '1' begin SET @sah = isnull((select NilaiTarif from MsTarifKompleks where TarifID
	in (case when (select top 1 RodaKend from vw_obyekbadan where KodeRekening like '4.1.1.01%'
	and OBN = @np) = 2 then 18633 else 18632 end)),0) end
SET @jta = datediff(day,@t1,getdate()) SET @bln = datediff(month,@t1,@t2)
IF @jta > 0 BEGIN declare @dtJR datetime,@tglJR datetime,@decJR dec(18,2),
	@decDJR dec(18,2),@icek int,@iplus int,@tlast datetime
--------------------------------------------------------------Denda SWDKLLJ
	IF @bln <= 12 BEGIN SET @dsw = (@sw / (@bln/12)) - 3000
		if @jta <= 90 begin SET @dsw = @dsw * 25/100 end else
		if @jta <= 180 begin SET @dsw = @dsw * 50/100 end else
		if @jta <= 270 begin SET @dsw = @dsw * 75/100 end
		if @dsw > 100000 begin SET @dsw = 100000 end END ELSE BEGIN
		SET @dtJR = @t1 SET @tglJR = @t1 SET @decJR = 0 SET @decDJR = 0
	while @dtJR < @t2 begin IF @tglJR < getdate() BEGIN SET @tglJR = @tglJR
		SET @decJR = datediff(day,@tglJR,getdate()) SET @dsw = (@sw/(@bln/12)) - 3000
		if @decJR <= 90 begin SET @dsw = @dsw * 25/100 end else
		if @decJR <= 180 begin SET @dsw = @dsw * 50/100 end else
		if @decJR <= 270 begin SET @dsw = @dsw * 75/100 end
		if @dsw > 100000 begin SET @dsw = 100000 end
		SET @decDJR = @decDJR + @dsw END SET @dtJR = dateadd(year,1,@dtJR)
		SET @tglJR = dateadd(year,1,@tglJR) end SET @dsw = @decDJR END
--------------------------------------------------------------Denda Lainnya
	if @jta <= 30 begin SET @jta = 1 end else begin
		SET @jta = datediff(month,@t1,getdate()) if @jta > 12 begin SET @jta = 12 end end
	SET @dpo = 0 SET @dpk = @pk * 2/100 SET @dbn = @bn * 2/100
	IF @bln <= 12 BEGIN SET @dpk = @dpk * @jta SET @dbn = @dbn * @jta END
	ELSE BEGIN SET @dbn = @dbn * 12 SET @dpk = @dpk / (@bln/12)
		SET @tcek = dateadd(year,1,@t1) SET @icek = 1 SET @iplus = 0
		while @tcek < getdate() begin SET @tcek = dateadd(year,1,@tcek) SET @icek = @icek+1 end
		if @tcek > getdate() begin SET @icek = @icek - 1 SET @tlast = dateadd(year,@icek,@t1)
			SET @iplus = datediff(day,@tlast,getdate())
			if @iplus > 31 begin SET @iplus = datediff(month,@tlast,getdate()) end else begin
			SET @iplus = 1 end SET @dpk = (@dpk * @icek * 12) + (@dpk * @iplus) end END END
--------------------------------------------------------------Pokok/Denda PNBP-BBN
if @jns <> '1' begin SET @dpo = 0
	SET @tnkb = isnull((select NilaiTarif from MsTarifKompleks where TarifID in
		(case when (select top 1 RodaKend from vw_obyekbadan where KodeRekening
		like '4.1.1.01%' and OBN = @np) = 2 then 18634 else 18635 end)),0)
	SET @pjg = isnull((select NilaiTarif from MsTarifKompleks where TarifID in
		(case when (select top 1 RodaKend from vw_obyekbadan where KodeRekening
		like '4.1.1.01%' and OBN = @np) = 2 then 18630 else 18631 end)),0) end
--------------------------------------------------------------View Data
if @jns = '1' begin
	SELECT 'TAGIHAN BERIKUTNYA' AS STAT,ObyekBadanNo AS NOPOL,
		isnull((select top 1 upper(JenisKendaraan) from MsJenisKendaraan m where m.Jenis = o.Jenis),'-')
		AS MODEL,isnull((select top 1 upper(Merk) from MsMerk m where m.MerkID = o.MerkID),'-') AS MERK,
		isnull((select top 1 upper(t.NamaTarif) from ((MsWPData w left join MsJenisTarif j on w.Jenis
			= j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.ThnBuat = t.ThnBuat
			and w.Tipe = t.Tipe and j.JenisTarif = t.JenisTarif) where w.WPID = o.WPID),'-') AS TIPE,
		convert(varchar,(isnull(ThnBuat,0))) AS TAHUN,dbo.DSM(@pk) AS PKB,dbo.DSM(@dpk) AS PKBDENDA,
		dbo.DSM(@sw) AS SWDK,dbo.DSM(@dsw) AS SWDKDENDA,/*dbo.DSM(@sah + @dpo)*/ '0' AS SAHSTNK,
		convert(varchar,(isnull(RodaKend,0))) AS RODA FROM vw_obyekbadan o WHERE KodeRekening LIKE
		'4.1.1.01%' AND OBN = @np end else
if @jns = '2' begin
	SELECT 'TAGIHAN BERIKUTNYA' AS STAT,ObyekBadanNo AS NOPOL,
		isnull((select top 1 upper(JenisKendaraan) from MsJenisKendaraan m where m.Jenis = o.Jenis),'-')
		AS MODEL,isnull((select top 1 upper(Merk) from MsMerk m where m.MerkID = o.MerkID),'-') AS MERK,
		isnull((select top 1 upper(t.NamaTarif) from ((MsWPData w left join MsJenisTarif j on w.Jenis
			= j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.ThnBuat = t.ThnBuat
			and w.Tipe = t.Tipe and j.JenisTarif = t.JenisTarif) where w.WPID = o.WPID),'-') AS TIPE,
		convert(varchar,(isnull(ThnBuat,0))) AS TAHUN,dbo.DSM(@pk) AS PKB,dbo.DSM(@dpk) AS PKBDENDA,
		dbo.DSM(@sw) AS SWDK,dbo.DSM(@dsw) AS SWDKDENDA,dbo.DSM(@pjg + @dpo) AS BEASTNK,
		dbo.DSM(@tnkb + @dpo) AS BEATNKB,convert(varchar,(isnull(RodaKend,0))) AS RODA
		FROM vw_obyekbadan o WHERE KodeRekening LIKE '4.1.1.01%' AND OBN = @np end else
if @jns = '3' begin
	SELECT 'TAGIHAN BERIKUTNYA' AS STAT,ObyekBadanNo AS NOPOL,
		isnull((select top 1 upper(JenisKendaraan) from MsJenisKendaraan m where m.Jenis = o.Jenis),'-')
		AS MODEL,isnull((select top 1 upper(Merk) from MsMerk m where m.MerkID = o.MerkID),'-') AS MERK,
		isnull((select top 1 upper(t.NamaTarif) from ((MsWPData w left join MsJenisTarif j on w.Jenis
			= j.Jenis) left join MsTarifKompleks t on w.MerkID = t.MerkID and w.ThnBuat = t.ThnBuat
			and w.Tipe = t.Tipe and j.JenisTarif = t.JenisTarif) where w.WPID = o.WPID),'-') AS TIPE,
		convert(varchar,(isnull(ThnBuat,0))) AS TAHUN,dbo.DSM(@pk) AS PKB,dbo.DSM(@dpk) AS PKBDENDA,
		dbo.DSM(@sw) AS SWDK,dbo.DSM(@dsw) AS SWDKDENDA,dbo.DSM(@bn+@dbn) AS BBN,dbo.DSM(@pjg + @dpo)
		AS BEASTNK,dbo.DSM(@tnkb + @dpo) AS BEATNKB,convert(varchar,(isnull(RodaKend,0))) AS RODA
		FROM vw_obyekbadan o WHERE KodeRekening LIKE '4.1.1.01%' AND OBN = @np end END end END end
else if @qry = '0' and @bank = '0' and @no ='0' begin DECLARE @row int SET @row = 0 BEGIN TRY
	INSERT INTO MsHistory (WPID,ObyekBadanNo,NamaBadan,GrupUsahaID,KlasifikasiID,LokasiID,AlamatBadan,
		KotaBadan,KecamatanBadan,KelurahanBadan,RWBadan,RTBadan,NoTelpBadan,NoFaxBadan,NamaPemilik,
		NoKTP,Pekerjaan,AlamatPemilik,KotaPemilik,KecamatanPemilik,KelurahanPemilik,RWPemilik,RTPemilik,
		TglPendaftaran,TglPengesahan,KeteranganBlokir,TglPenghapusan,GroupBlokir,Insidentil,UserUpd,
		DateUpd,NopolEks,LastSKP,Jenis,MerkID,Tipe,ThnBuat,BBMID,Cylinder,Rangka,Mesin,NoBPKB,MilikID,
		GunaID,Ke,Warna,PlatID,NoSTNKB,DaftarSTNK,TglCetakSTNK,TglSTNK,SdSTNK,TglSKP,AwalSKP,AkhirSKP,
		TglMutasi,TglJualBeli,KodeLokasi,NomorDaftar,ModelID,NoSah1,TglSah1,NoSah2,TglSah2,NoSah3,
		TglSah3,NoSah4,TglSah4,HistID,UserUpdHist,DateUpdHist)
	SELECT *,'002','BPKB',getdate() FROM MsWPData WHERE ObyekBadanNo = @user SET @row = @@rowcount
	END TRY BEGIN CATCH SELECT '9' AS RC,'GAGAL' AS MSG END CATCH if @row = 1 begin SELECT '0' AS RC,
	'OK' AS MSG end else begin SELECT '9' AS RC,'GAGAL' AS MSG end end commit tran;

CREATE PROCEDURE [dbo].[SP_PG_ALL]
(@sc char(2),@sd varchar(50),@npd varchar(10)) AS begin tran
SELECT @sc AS STATUSCODE,@sd AS STATUSDESC,''AS KDBAYAR,''AS NOPOL,''AS NIK,''AS NORANGKA,
	''AS NOMESIN,''AS MERKKEND,''AS NAMAWP,''AS ALAMATWP,''AS KDWILAYAH,''AS JNSKEND,''AS THNRAKIT,
	''AS WARNAKEND,''AS TIPEKEND,@npd AS NTPD,''AS TGLNTPD,''AS TGLAWAL,''AS TGLAKHIR,0 AS PKBPOK,
	0 AS PKBTGK,0 AS PKBDEN,0 AS BBNPOK,0 AS BBNDEN,0 AS SWDKLLJPOK,0 AS SWDKLLJDEN,0 AS PNBPPOK,
	0 AS PNBPDEN,0 AS TOTAL commit tran;

CREATE PROCEDURE [dbo].[SP_PG_HAPUS]
@kb varchar(16),@ntpd varchar(10),@tgl date,@ret varchar(30) OUTPUT AS
begin tran if isnull((select top 1 NTPD from NomorKohir where NTPD=@ntpd
	and KohirKet=@kb and convert(date,TglNTPD)=@tgl),'') <> @ntpd begin
	SET @ret='Data NTPD tidak ditemukan' end else begin UPDATE NomorKohir
SET NTPD=null,TglNTPD=null,KodeBank=null WHERE convert(date,TglNTPD)=@tgl
AND KohirKet=@kb AND NTPD=@ntpd SET @ret='Data NTPD berhasil dihapus' end
commit tran;

CREATE PROCEDURE [dbo].[SP_PG_INQ]
(@uid varchar(10),@pin varchar(10),@trxId varchar(20),@kodeBilling
varchar(16),@channelId varchar(1),@terminalId varchar(20)) AS
begin tran if len(@kodeBilling) <> 16 begin
	SELECT * FROM dbo.PG('70','INVALID MESSAGE','') end
else begin DECLARE @ckb varchar(20),@ctgl date,@cnt varchar(20)
	SELECT TOP 1 @ckb = KohirKet,@cnt = NTPD,@ctgl = s.TglBayar
		FROM NomorKohir k LEFT JOIN SetoranHist s ON k.KohirID
		= s.SubKohir WHERE left(KohirKet,16) = @kodeBilling
	IF @ckb is null BEGIN
		SELECT * FROM dbo.PG('01','KODE BAYAR TIDAK DITEMUKAN','') END
	ELSE BEGIN if @ctgl <> convert(date,getdate()) begin
		SELECT * FROM dbo.PG('02','KODE BAYAR SUDAH EXPIRED','') end
		else begin IF isnull(@cnt,'') <> '' BEGIN
			SELECT * FROM dbo.PG('03','TAGIHAN SUDAH DILUNASI',@cnt) END ELSE BEGIN
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#iq') DROP TABLE #iq
SELECT TOP 50 v.*,KohirKet,KodeRekening AS RK,v.TglJatuhTempo AS JT,TglBayar AS TB
	INTO #iq FROM vw_penetapanomzet v LEFT JOIN NomorKohir k ON v.KohirID = k.KohirID
	WHERE left(KohirKet,16) = @kodeBilling AND convert(date,TglBayar) = convert(date,
	getdate()) AND KodeRekening NOT LIKE '4.9.9.01%' DECLARE @cop varchar(4)
if (select count(distinct ObyekBadanNo) from #iq) > 1 begin SET @cop = '1' end
if @cop is null begin SET @cop = (SELECT TOP 1 vwopsid FROM #iq WHERE (vwopsid not in
	(select KotaPropID from MsKotaProp union select kotaid from vw_header)) OR (vwopsid
	in (select KotaPropID from MsKotaProp) and KodeRekening not like '4.1.1%')) end
if @cop is null begin if ((select sum(Pajak) - sum(vwopskota) - sum(vwopsprov)
	from #iq where KodeRekening like '4.1.1%') <> 0) OR ((select sum(JDenda) -
	sum(vwdendaopskota) - sum(vwdendaopsprov) from #iq where KodeRekening like
	'4.1.1%') <> 0) begin SET @cop = '2' end end
if @cop is null begin if (select sum(vwopskota)+sum(vwdendaopskota) from #iq where
	vwopsid in (select kotaid from vw_header)) > 0 begin SET @cop = '3' end end
if @cop is null begin if (select sum(vwopskota) + sum(vwdendaopskota) + sum(vwopsprov)
	+ sum(vwdendaopsprov) from #iq where KodeRekening not like '4.1.1%') > 0 begin
	SET @cop = '4' end end
if @cop is null begin if (select count(distinct vwopsid) from #iq where vwopsid
	in (select KotaPropID from MsKotaProp)) > 1 begin SET @cop = '5' end end
if @cop is not null begin
	SELECT * FROM dbo.PG('04','DATA TAGIHAN INVALID','') end else begin
if @terminalId = '12345678' begin
SELECT TOP 1 '00' AS STATUSCODE,'SUKSES' AS STATUSDESC,'0000000000' + @kodeBilling
	AS KDBAYAR,dbo.VNP(OBN) AS NOPOL,NoKTP AS NIK,left(isnull(upper(Rangka),'') +
	space(20),20) AS NORANGKA,left(isnull(upper(Mesin),'') + space(20),20) AS NOMESIN,
	left(isnull((select top 1 upper(Merk) from MsMerk m where m.MerkID = w.MerkID),'')
		+ space(20),20) AS MERKKEND,left(upper(v.NamaBadan) + space(30),30) AS NAMAWP,
	left(left(NoKTP + space(16),16) + right('000' + convert(varchar,Ke),3) +
	left(convert(varchar,Cylinder) + '     ',5) +
	replace(dbo.TGL((select top 1 MasaAkhir from #iq order by MasaAkhir desc),'8'),'-','')
	+ replace(dbo.TGL((select top 1 MasaAwal from #iq order by MasaAwal),'8'),'-','')
	+ replace(dbo.TGL(w.SdSTNK,'8'),'-','') + upper(vwau) + space(50),50) AS ALAMATWP,
	substring(@kodeBilling,3,4) AS KDWILAYAH,
	isnull((select top 1 '0'+convert(varchar,x.RodaKend) from vw_obyekbadan
		x where x.RodaKend is not null and x.WPID = w.WPID),'') + space(16) +
	isnull((select top 1 '0'+convert(varchar,x.RodaKend) from vw_obyekbadan
		x where x.RodaKend is not null and x.WPID = w.WPID),'') AS JNSKEND,
	isnull(convert(varchar,ThnBuat),'0000') AS THNRAKIT,left(isnull(upper(Warna),'')
		+ space(10),10) AS WARNAKEND,left(isnull(
	(select top 1 upper(k.NamaTarif) from MsTarifKompleks k left join MsJenisTarif j
		on k.JenisTarif = j.JenisTarif where k.MerkID = w.MerkID and k.Tipe = w.Tipe
		and k.ThnBuat = w.ThnBuat and j.Jenis = w.Jenis),'')+space(20),20) AS TIPEKEND,
	'0000000000' AS NTPD,'' AS TGLNTPD,replace(dbo.TGL((select top 1 MasaAwal from #iq
	order by MasaAwal),'9'),'-','') AS TGLAWAL,replace(dbo.TGL((select top 1 MasaAkhir
	from #iq order by MasaAkhir desc),'9'),'-','') AS TGLAKHIR,
	convert(int,isnull((select sum(Pajak) from #iq where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOK,
	convert(int,isnull((select sum(Pajak) from #iq where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0))AS PKBTGK,
convert(int,isnull((select sum(JDenda)from #iq where RK like '4.1.1.01%'),0)) AS PKBDEN,
convert(int,isnull((select sum(Pajak) from #iq where RK like '4.1.1.03%'),0)) AS BBNPOK,
convert(int,isnull((select sum(JDenda)from #iq where RK like '4.1.1.03%'),0)) AS BBNDEN,
convert(int,isnull((select sum(Pajak) + sum(JKenaikan)
	from #iq where RK like '4.9.9.02%'),0)) AS SWDKLLJPOK,
convert(int,isnull((select sum(JDenda)from #iq where RK like '4.9.9.02%'),0)) AS SWDKLLJDEN,
convert(int,isnull((select sum(Pajak) from #iq where RK like '4.9.9.01%'),0)) AS PNBPPOK,
convert(int,isnull((select sum(JDenda)from #iq where RK like '4.9.9.01%'),0)) AS PNBPDEN,
convert(int,isnull((select sum(Pajak)+sum(JKenaikan)+sum(JDenda)from #iq),0)) AS TOTAL,
	isnull((select top 1 vwopsid from #iq where right(vwopsid,2) <> '00'),
		(select top 1 vwopsid from #iq)) AS PELIMPAHAN,
	convert(int,isnull((select sum(vwopsprov) from #iq where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOKPROV,
	convert(int,isnull((select sum(vwopsprov) from #iq where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0)) AS PKBTGKPROV,
	convert(int,isnull((select sum(vwdendaopsprov) from #iq
		where RK like '4.1.1.01%'),0)) AS PKBDENPROV,
	convert(int,isnull((select sum(vwopsprov) from #iq
		where RK like '4.1.1.03%'),0)) AS BBNPOKPROV,
	convert(int,isnull((select sum(vwdendaopsprov) from #iq
		where RK like '4.1.1.03%'),0)) AS BBNDENPROV,
	convert(int,isnull((select sum(vwopskota) from #iq where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOKKAB,
	convert(int,isnull((select sum(vwopskota) from #iq where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0)) AS PKBTGKKAB,
	convert(int,isnull((select sum(vwdendaopskota) from #iq
		where RK like '4.1.1.01%'),0)) AS PKBDENKAB,
	convert(int,isnull((select sum(vwopskota) from #iq
		where RK like '4.1.1.03%'),0)) AS BBNPOKKAB,
	convert(int,isnull((select sum(vwdendaopskota) from #iq
		where RK like '4.1.1.03%'),0)) AS BBNDENKAB
	FROM #iq v LEFT JOIN MsWPData w ON v.WPID = w.WPID GROUP BY OBN,
	NoKTP,vwau,Mesin,Rangka,MerkID,Tipe,v.NamaBadan,KecamatanBadan,w.WPID,Ke,
	w.Jenis,w.WPID,ThnBuat,Warna,KotaBadan,Cylinder,SdSTNK end else begin
SELECT TOP 1 '00' AS STATUSCODE,'SUKSES' AS STATUSDESC,'0000000000' + @kodeBilling
	AS KDBAYAR,dbo.VNP(OBN) AS NOPOL,NoKTP AS NIK,left(isnull(upper(Rangka),'') +
	space(20),20) AS NORANGKA,left(isnull(upper(Mesin),'') + space(20),20) AS NOMESIN,
	left(isnull((select top 1 upper(Merk) from MsMerk m where m.MerkID = w.MerkID),'')
		+ space(20),20) AS MERKKEND,left(upper(v.NamaBadan) + space(30),30) AS NAMAWP,
left(upper(vwau) + space(50),50) AS ALAMATWP,substring(@kodeBilling,3,4) AS KDWILAYAH,
left(isnull((select top 1 upper(JenisKendaraan) from MsJenisKendaraan j where j.Jenis
	= w.Jenis),'') + space(20),20) AS JNSKEND,isnull(convert(varchar,ThnBuat),'0000')
	AS THNRAKIT,left(isnull(upper(Warna),'') + space(10),10) AS WARNAKEND,left(isnull(
	(select top 1 upper(k.NamaTarif) from MsTarifKompleks k left join MsJenisTarif j
		on k.JenisTarif = j.JenisTarif where k.MerkID = w.MerkID and k.Tipe = w.Tipe
		and k.ThnBuat = w.ThnBuat and j.Jenis = w.Jenis),'')+space(20),20) AS TIPEKEND,
	'0000000000' AS NTPD,'' AS TGLNTPD,replace(dbo.TGL((select top 1 MasaAwal from #iq
	order by MasaAwal),'9'),'-','') AS TGLAWAL,replace(dbo.TGL((select top 1 MasaAkhir
	from #iq order by MasaAkhir desc),'9'),'-','') AS TGLAKHIR,
	convert(int,isnull((select sum(Pajak) from #iq where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOK,
	convert(int,isnull((select sum(Pajak) from #iq where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0))AS PKBTGK,
convert(int,isnull((select sum(JDenda)from #iq where RK like '4.1.1.01%'),0)) AS PKBDEN,
convert(int,isnull((select sum(Pajak) from #iq where RK like '4.1.1.03%'),0)) AS BBNPOK,
convert(int,isnull((select sum(JDenda)from #iq where RK like '4.1.1.03%'),0)) AS BBNDEN,
convert(int,isnull((select sum(Pajak) + sum(JKenaikan)
	from #iq where RK like '4.9.9.02%'),0)) AS SWDKLLJPOK,
convert(int,isnull((select sum(JDenda)from #iq where RK like '4.9.9.02%'),0)) AS SWDKLLJDEN,
convert(int,isnull((select sum(Pajak) from #iq where RK like '4.9.9.01%'),0)) AS PNBPPOK,
convert(int,isnull((select sum(JDenda)from #iq where RK like '4.9.9.01%'),0)) AS PNBPDEN,
convert(int,isnull((select sum(Pajak)+sum(JKenaikan)+sum(JDenda)from #iq),0)) AS TOTAL,
	isnull((select top 1 vwopsid from #iq where right(vwopsid,2) <> '00'),
		(select top 1 vwopsid from #iq)) AS PELIMPAHAN,
	convert(int,isnull((select sum(vwopsprov) from #iq where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOKPROV,
	convert(int,isnull((select sum(vwopsprov) from #iq where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0)) AS PKBTGKPROV,
	convert(int,isnull((select sum(vwdendaopsprov) from #iq
		where RK like '4.1.1.01%'),0)) AS PKBDENPROV,
	convert(int,isnull((select sum(vwopsprov) from #iq
		where RK like '4.1.1.03%'),0)) AS BBNPOKPROV,
	convert(int,isnull((select sum(vwdendaopsprov) from #iq
		where RK like '4.1.1.03%'),0)) AS BBNDENPROV,
	convert(int,isnull((select sum(vwopskota) from #iq where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOKKAB,
	convert(int,isnull((select sum(vwopskota) from #iq where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0)) AS PKBTGKKAB,
	convert(int,isnull((select sum(vwdendaopskota) from #iq
		where RK like '4.1.1.01%'),0)) AS PKBDENKAB,
	convert(int,isnull((select sum(vwopskota) from #iq
		where RK like '4.1.1.03%'),0)) AS BBNPOKKAB,
	convert(int,isnull((select sum(vwdendaopskota) from #iq
		where RK like '4.1.1.03%'),0)) AS BBNDENKAB
	FROM #iq v LEFT JOIN MsWPData w ON v.WPID = w.WPID GROUP BY OBN,
	NoKTP,vwau,Mesin,Rangka,MerkID,Tipe,v.NamaBadan,KecamatanBadan,
	w.Jenis,ThnBuat,Warna,KotaBadan end end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#iq') DROP TABLE #iq
END end END end commit tran;

CREATE PROCEDURE [dbo].[SP_PG_INQCANCEL]
(@uid varchar(10),@pin varchar(10),@trxId varchar(20),@kodeBilling varchar(16),
@ntpd varchar(10),@channelId varchar(10),@terminalId varchar(25)) AS begin tran
if len(@kodeBilling) <> 16 or len(@ntpd) <> 10 begin
	SELECT * FROM dbo.PG('70','INVALID MESSAGE','') end
else begin DECLARE @ckb varchar(16),@ctn date,@csk varchar(10)
	SELECT TOP 1 @ctn = TglNTPD,@csk = Keterangan,@ckb = KohirKet
		FROM NomorKohir k LEFT JOIN SetoranHist s ON k.KohirID =
		s.SubKohir WHERE NTPD = @ntpd AND KohirKet = @kodeBilling
	IF isnull(@ckb,'') <> @kodeBilling BEGIN
		SELECT * FROM dbo.PG('41','NOMOR REFERENSI BAYAR TIDAK DITEMUKAN','') END
	ELSE BEGIN if @ctn <> convert(date,getdate()) begin
		SELECT * FROM dbo.PG('42','TANGGAL BAYAR TIDAK SAMA TANGGAL PEMBATALAN','') end
		else begin IF right(isnull(@csk,''),8) <> '00000000' BEGIN
		SELECT * FROM dbo.PG('43','BUKTI BAYAR / SKPD SUDAH DICETAK','') END ELSE BEGIN
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ic') DROP TABLE #ic
SELECT TOP 50 v.*,KohirKet,KodeRekening AS RK,v.TglJatuhTempo AS JT,TglBayar AS TB,TglNTPD,
	NTPD INTO #ic FROM vw_penetapanomzet v LEFT JOIN NomorKohir k ON v.KohirID = k.KohirID
	WHERE NTPD = @ntpd AND convert(date,TglNTPD) = @ctn AND KohirKet = @kodeBilling AND
	convert(date,TglBayar) = convert(date,getdate()) AND KodeRekening NOT LIKE '4.9.9.01%'
SELECT TOP 1 '00' AS STATUSCODE,'SUKSES' AS STATUSDESC,@kodeBilling + @ntpd AS KDBAYAR,
dbo.VNP(OBN) AS NOPOL,NoKTP AS NIK,left(isnull(upper(Rangka),'')+space(20),20) AS NORANGKA,
	left(isnull(upper(Mesin),'') + space(20),20) AS NOMESIN,left(isnull((select top 1
	upper(Merk) from MsMerk m where m.MerkID = w.MerkID),'')+space(20),20) AS MERKKEND,
	left(upper(v.NamaBadan) + space(30),30) AS NAMAWP,left(upper(vwau) + space(50),50)
	AS ALAMATWP,isnull(left(KotaBadan,2) + left(KecamatanBadan,2),
		(select kotaid from vw_header)) AS KDWILAYAH,
	left(isnull((select top 1 upper(JenisKendaraan) from MsJenisKendaraan j where j.Jenis
		= w.Jenis),'')+space(20),20) AS JNSKEND,isnull(convert(varchar,ThnBuat),'0000')
		AS THNRAKIT,left(isnull(upper(Warna),'') + space(10),10) AS WARNAKEND,
left(isnull((select top 1 upper(k.NamaTarif) from MsTarifKompleks k left join MsJenisTarif j
on k.JenisTarif = j.JenisTarif where k.MerkID = w.MerkID and k.Tipe = w.Tipe and k.ThnBuat =
	w.ThnBuat and j.Jenis = w.Jenis),'') + space(20),20) AS TIPEKEND,
	NTPD,replace(dbo.TGL(TglNTPD,'9'),'-','') AS TGLNTPD,
replace(dbo.TGL((select top 1 MasaAwal from #ic order by MasaAwal),'9'),'-','') AS TGLAWAL,
replace(dbo.TGL((select top 1 MasaAkhir from #ic order by MasaAkhir desc),'9'),'-','')
	AS TGLAKHIR,convert(int,isnull((select sum(Pajak) from #ic where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOK,
	convert(int,isnull((select sum(Pajak) from #ic where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0))AS PKBTGK,
	convert(int,isnull((select sum(JDenda)from #ic where RK like '4.1.1.01%'),0)) AS PKBDEN,
	convert(int,isnull((select sum(Pajak) from #ic where RK like '4.1.1.03%'),0)) AS BBNPOK,
	convert(int,isnull((select sum(JDenda)from #ic where RK like '4.1.1.03%'),0)) AS BBNDEN,
	convert(int,isnull((select sum(Pajak) + sum(JKenaikan) from #ic
		where RK like '4.9.9.02%'),0)) AS SWDKLLJPOK,
	convert(int,isnull((select sum(JDenda)from #ic where RK like '4.9.9.02%'),0)) AS SWDKLLJDEN,
	convert(int,isnull((select sum(Pajak) from #ic where RK like '4.9.9.01%'),0)) AS PNBPPOK,
	convert(int,isnull((select sum(JDenda)from #ic where RK like '4.9.9.01%'),0)) AS PNBPDEN,
	convert(int,isnull((select sum(Pajak)+sum(JKenaikan)+sum(JDenda)from #ic),0)) AS TOTAL,
	isnull((select top 1 vwopsid from #ic where right(vwopsid,2) <> '00'),
		(select top 1 vwopsid from #ic)) AS PELIMPAHAN,
	convert(int,isnull((select sum(vwopsprov) from #ic where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOKPROV,
	convert(int,isnull((select sum(vwopsprov) from #ic where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0)) AS PKBTGKPROV,
	convert(int,isnull((select sum(vwdendaopsprov) from #ic
		where RK like '4.1.1.01%'),0)) AS PKBDENPROV,
	convert(int,isnull((select sum(vwopsprov) from #ic
		where RK like '4.1.1.03%'),0)) AS BBNPOKPROV,
	convert(int,isnull((select sum(vwdendaopsprov) from #ic
		where RK like '4.1.1.03%'),0)) AS BBNDENPROV,
	convert(int,isnull((select sum(vwopskota) from #ic where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOKKAB,
	convert(int,isnull((select sum(vwopskota) from #ic where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0)) AS PKBTGKKAB,
	convert(int,isnull((select sum(vwdendaopskota) from #ic
		where RK like '4.1.1.01%'),0)) AS PKBDENKAB,
	convert(int,isnull((select sum(vwopskota) from #ic
		where RK like '4.1.1.03%'),0)) AS BBNPOKKAB,
	convert(int,isnull((select sum(vwdendaopskota) from #ic
		where RK like '4.1.1.03%'),0)) AS BBNDENKAB
	FROM #ic v LEFT JOIN MsWPData w ON v.WPID = w.WPID
	GROUP BY OBN,NoKTP,vwau,Mesin,Rangka,MerkID,Tipe,v.NamaBadan,
	KecamatanBadan,w.Jenis,ThnBuat,Warna,KotaBadan,NTPD,TGLNTPD
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ic') DROP TABLE #ic
END end END end commit tran;

---------------------- Maluku Utara

CREATE PROCEDURE [dbo].[SP_PG_INQESP]
(@kb varchar(100),@by varchar(50)) AS begin tran declare @nu varchar(16),
@id varchar(100) SET @nu = left(@kb,16) SET @id = substring(@kb,17,99)
if (select isnull((select top 1 ReqKB+ReqID from RequestKB where ReqKB=@nu
and ReqBy = @by and ReqID = @id and convert(date,DateUpd) = convert(date,
	getdate())),'')) = '' begin SELECT 'XX' end else begin
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#p')DROP TABLE #p
	create table #p (rc char(2),a varchar(99),b varchar(99),c varchar(99),
	d varchar(99),e varchar(99),f varchar(99),g varchar(99),h varchar(99),
	i varchar(99),j varchar(99),k varchar(99),l varchar(99),m varchar(99),
	n varchar(99),o varchar(99),p varchar(99),q varchar(99),r varchar(99),
	s varchar(99),t varchar(99),u varchar(99),v varchar(99),w varchar(99),
	x varchar(99),y varchar(99),z varchar(99),aa varchar(99),jm varchar(99),
op varchar(99),p1 varchar(99),p2 varchar(99),p3 varchar(99),p4 varchar(99),
p5 varchar(99),k1 varchar(99),k2 varchar(99),k3 varchar(99),k4 varchar(99),
k5 varchar(99)) insert into #p exec SP_PG_INQ'','','',@nu,'','' SELECT *,
isnull((select propid from vw_header) + (select top 1 left(LokasiKend,2) +
	'UPTD SAMSAT ' + NmLokasiKend from vw_penetapanomzet where KohirID in
	(select KohirID from NomorKohir where KohirKet=@nu)),'') AS LOK FROM #p
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#p')DROP TABLE #p
end commit tran;

CREATE PROCEDURE [dbo].[SP_PG_INQESP_COLL]
(@kb varchar(100),@by varchar(50)) AS begin tran DECLARE @nu char(16),
@ck varchar(20),@ct date,@nt varchar(20) SET @nu=left(@kb,16)
SELECT TOP 1 @ck=KohirKet,@nt=isnull(NTPD,''),@ct=(select top 1 TglBayar
from SetoranHist s where s.SubKohir = k.KohirID) FROM NomorKohir k WHERE
left(KohirKet,16)=@nu if @ck=@nu and @ct=convert(date,getdate()) and @nt=''
begin INSERT INTO RequestKB SELECT substring(@kb,17,99),@by,@nu,getdate()
exec SP_PG_INQ'','','',@nu,'',''end else begin SELECT'XX' end commit tran;

CREATE PROCEDURE [dbo].[SP_PG_KDBYR]
@bend varchar(3),@nopol varchar(20),@tgl datetime,@lok
varchar(4),@kdbyr varchar(20) output AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#byr') DROP TABLE #byr
SELECT DISTINCT k.KohirID,s.TglBayar,isnull(KohirKet,'') AS KohirKet INTO #byr
	FROM ((PenetapanByOmzet v LEFT JOIN NomorKohir k ON v.KohirID = k.KohirID)
	LEFT JOIN SetoranHist s ON v.NoKohir = s.NoKohir and v.KohirID = s.SubKohir)
WHERE ValidPol is not null AND ValidJR is not null AND TglNTPD is null AND WPID
IN (select WPID from MsWPData where ObyekBadanNo=@nopol) AND NTPD is null AND
	right(Keterangan,8)='00000000' AND BendaharaID IN (select BendaharaID from
	vw_bend where UPTID in (select UPTID from vw_bend where BendaharaID=@bend))
SET @kdbyr = isnull((select top 1 KohirKet from #byr
	where KohirKet <> '' and TglBayar = @tgl),'')
if @kdbyr <> '' begin UPDATE NomorKohir SET KohirKet = @kdbyr WHERE KohirID
	IN (select KohirID from #byr where KohirKet='' and TglBayar = @tgl) end
else begin DECLARE @wp int,@getkb int,@kdb varchar(20) SET @kdb = ''
	exec @getkb = SP_KDB @nopol,@kdb = @kdb OUTPUT SET @kdbyr = @kdb
	UPDATE NomorKohir SET KohirKet = @kdbyr WHERE KohirID IN (select
		KohirID from #byr where KohirKet = '' and TglBayar = @tgl)
SET @wp = isnull((select top 1 p.WPID from Pengajuan p left join MsWPData m
	on p.WPID = m.WPID where KotaPropID = @lok and ObyekBadanNo = @nopol),0)
if @wp > 0 begin DELETE FROM Pengajuan WHERE WPID=@wp AND KotaPropID=@lok end end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#byr') DROP TABLE #byr
commit tran;

CREATE PROCEDURE [dbo].[SP_PG_PAY]
(@uid varchar(10),@pin varchar(10),@trxId varchar(20),@kdBayar varchar(26),
@noPolisi varchar(10),@amount int,@channelId varchar(10),@terminalId
varchar(25)) AS begin tran if len(@kdBayar) <> 26 begin
	SELECT * FROM dbo.PG('70','INVALID MESSAGE','') end
else begin DECLARE @ckb varchar(20),@ctb date,@cnt varchar(20),@cjml dec(18,2),
	@cupd varchar(50) SELECT TOP 1 @cjml = sum(JmlBayar) + sum(JmlBayarDenda),
	@ctb = s.TglBayar,@cnt = NTPD,@ckb = KohirKet FROM NomorKohir k LEFT JOIN
	SetoranHist s ON k.KohirID = s.SubKohir WHERE KohirKet = right(@kdBayar,16)
	AND NoKohir IN (select NoKohir from vw_penetapanomzet where KodeRekening
	not like '4.9.9.01%') GROUP BY KohirKet,s.TglBayar,NTPD
	IF @ckb is null BEGIN
		SELECT * FROM dbo.PG('21','KODE BAYAR TIDAK DITEMUKAN','') END
	ELSE BEGIN if @ctb <> convert(date,getdate()) begin
		SELECT * FROM dbo.PG('22','KODE BAYAR SUDAH EXPIRED','') end
		else begin IF isnull(@cnt,'') <> '' BEGIN
			SELECT * FROM dbo.PG('23','TAGIHAN SUDAH DILUNASI',@cnt) END
		ELSE BEGIN if @cjml <> isnull(@amount,0) begin
			SELECT * FROM dbo.PG('24','TOTAL TAGIHAN TIDAK SESUAI','') end
		else begin DECLARE @no int,@ntpd varchar(30),@tgl datetime,@cb char(3)
			SET @tgl=getdate() SELECT @no = LastNum + 1 FROM TransactionControl
			WHERE JenisPendapatanID='NTPD'
			SELECT @cb = (case when @terminalId = '12345678' then '000' else
				(case when @terminalId='ESPAY' then '359' else '131' end) end)
UPDATE TransactionControl SET LastNum=@no,LastDate=@tgl WHERE JenisPendapatanID='NTPD'
SET @ntpd = right(convert(varchar,year(@tgl)),2) + right('00000000' +
	convert(varchar,(@no + convert(int,substring(@kdBayar,17,6)))),8)
UPDATE NomorKohir SET NTPD = @ntpd,TglNTPD = @tgl,
	KodeBank = @cb WHERE KohirKet = right(@kdBayar,16)
SET @cupd = isnull((select top 1 NTPD from NomorKohir where KodeBank=@cb
	and TglNTPD=@tgl and NTPD=@ntpd and KohirKet=right(@kdBayar,16)),'')
IF @cupd = '' BEGIN
	SELECT * FROM dbo.PG('21','KODE BAYAR TIDAK DITEMUKAN','') END ELSE BEGIN
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#py') DROP TABLE #py
SELECT TOP 50 v.*,KohirKet,KodeRekening AS RK,v.TglJatuhTempo AS JT,TglBayar AS TB,
	TglNTPD,NTPD INTO #py FROM vw_penetapanomzet v LEFT JOIN NomorKohir k ON v.KohirID
	= k.KohirID WHERE convert(date,TglBayar) = convert(date,getdate()) AND
	NTPD = @ntpd AND TglNTPD = @tgl AND KodeRekening NOT LIKE '4.9.9.01%'
SELECT TOP 1 '00' AS STATUSCODE,'SUKSES' AS STATUSDESC,@kdBayar AS KDBAYAR,dbo.VNP(OBN)
	AS NOPOL,NoKTP AS NIK,left(isnull(upper(Rangka),'') + space(20),20) AS NORANGKA,
	left(isnull(upper(Mesin),'') + space(20),20) AS NOMESIN,left(isnull((select top 1
	upper(Merk) from MsMerk m where m.MerkID = w.MerkID),'') + space(20),20) AS MERKKEND,
	left(upper(v.NamaBadan) + space(30),30) AS NAMAWP,left(upper(vwau) + space(50),50)
		AS ALAMATWP,substring(right(@kdBayar,16),3,4) AS KDWILAYAH,
left(isnull((select top 1 upper(JenisKendaraan) from MsJenisKendaraan j where j.Jenis =
w.Jenis),'')+space(20),20) AS JNSKEND,isnull(convert(varchar,ThnBuat),'0000') AS THNRAKIT,
	left(isnull(upper(Warna),'') + space(10),10) AS WARNAKEND,left(isnull((select top 1
	upper(k.NamaTarif) from MsTarifKompleks k left join MsJenisTarif j on k.JenisTarif =
	j.JenisTarif where k.MerkID = w.MerkID and k.Tipe = w.Tipe and k.ThnBuat = w.ThnBuat
	and j.Jenis = w.Jenis),'') + space(20),20) AS TIPEKEND,NTPD,
	replace(dbo.TGL(TglNTPD,'9'),'-','') AS TGLNTPD,
replace(dbo.TGL((select top 1 MasaAwal from #py order by MasaAwal),'9'),'-','') AS TGLAWAL,
replace(dbo.TGL((select top 1 MasaAkhir from #py order by MasaAkhir desc),'9'),'-','')
	AS TGLAKHIR,convert(int,isnull((select sum(Pajak) from #py where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOK,
	convert(int,isnull((select sum(Pajak) from #py where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0))AS PKBTGK,
	convert(int,isnull((select sum(JDenda)from #py where RK like '4.1.1.01%'),0)) AS PKBDEN,
	convert(int,isnull((select sum(Pajak) from #py where RK like '4.1.1.03%'),0)) AS BBNPOK,
	convert(int,isnull((select sum(JDenda)from #py where RK like '4.1.1.03%'),0)) AS BBNDEN,
	convert(int,isnull((select sum(Pajak) + sum(JKenaikan) from #py
		where RK like '4.9.9.02%'),0)) AS SWDKLLJPOK,
	convert(int,isnull((select sum(JDenda)from #py where RK like '4.9.9.02%'),0)) AS SWDKLLJDEN,
	convert(int,isnull((select sum(Pajak) from #py where RK like '4.9.9.01%'),0)) AS PNBPPOK,
	convert(int,isnull((select sum(JDenda)from #py where RK like '4.9.9.01%'),0)) AS PNBPDEN,
	convert(int,isnull((select sum(Pajak)+sum(JKenaikan)+sum(JDenda)from #py),0)) AS TOTAL,
	isnull((select top 1 vwopsid from #py where right(vwopsid,2) <> '00'),
		(select top 1 vwopsid from #py)) AS PELIMPAHAN,
	convert(int,isnull((select sum(vwopsprov) from #py where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOKPROV,
	convert(int,isnull((select sum(vwopsprov) from #py where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0)) AS PKBTGKPROV,
	convert(int,isnull((select sum(vwdendaopsprov) from #py
		where RK like '4.1.1.01%'),0)) AS PKBDENPROV,
	convert(int,isnull((select sum(vwopsprov) from #py
		where RK like '4.1.1.03%'),0)) AS BBNPOKPROV,
	convert(int,isnull((select sum(vwdendaopsprov) from #py
		where RK like '4.1.1.03%'),0)) AS BBNDENPROV,
	convert(int,isnull((select sum(vwopskota) from #py where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOKKAB,
	convert(int,isnull((select sum(vwopskota) from #py where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0)) AS PKBTGKKAB,
	convert(int,isnull((select sum(vwdendaopskota) from #py
		where RK like '4.1.1.01%'),0)) AS PKBDENKAB,
	convert(int,isnull((select sum(vwopskota) from #py
		where RK like '4.1.1.03%'),0)) AS BBNPOKKAB,
	convert(int,isnull((select sum(vwdendaopskota) from #py
		where RK like '4.1.1.03%'),0)) AS BBNDENKAB
	FROM #py v LEFT JOIN MsWPData w ON v.WPID = w.WPID
	GROUP BY OBN,NoKTP,vwau,Mesin,Rangka,MerkID,Tipe,v.NamaBadan,
	KecamatanBadan,w.Jenis,ThnBuat,Warna,KotaBadan,NTPD,TGLNTPD
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#py') DROP TABLE #py END
end END end END end commit tran;

CREATE PROCEDURE [dbo].[SP_PG_PAYCANCEL]
(@uid varchar(10),@pin varchar(10),@trxId varchar(20),@kdBayar varchar(26),
@noPolisi varchar(10),@amount int,@channelId varchar(10),@terminalId
varchar(25)) AS begin tran if len(@kdBayar) <> 26 begin
	SELECT * FROM dbo.PG('70','INVALID MESSAGE','') end else begin
DECLARE @ckb varchar(16),@cnp varchar(30),@ctn date,@csk varchar(10),@cjml dec(18,2)
SELECT TOP 1 @ctn = TglNTPD,@ckb=KohirKet,@csk = Keterangan,@cnp = dbo.vnp(ObyekBadanNo),
	@cjml = sum(JmlBayar)+sum(JmlBayarDenda) FROM ((NomorKohir k LEFT JOIN SetoranHist s
	ON k.KohirID = s.SubKohir) LEFT JOIN MsWPData d ON k.WPID = d.WPID) WHERE NTPD =
	right(@kdBayar,10) AND KohirKet = left(@kdBayar,16) AND NoKohir IN (select NoKohir
	from vw_penetapanomzet where KodeRekening not like '4.9.9.01%') GROUP BY KohirKet,
	TglNTPD,Keterangan,ObyekBadanNo
IF isnull(@ckb,'') <> left(@kdBayar,16) OR isnull(@cnp,'') <> @noPolisi BEGIN
	SELECT * FROM dbo.PG('41','NOMOR REFERENSI BAYAR / NOPOL TIDAK SESUAI','') END
ELSE BEGIN if @ctn <> convert(date,getdate()) begin
	SELECT * FROM dbo.PG('42','TANGGAL BAYAR TIDAK SAMA TANGGAL PEMBATALAN','') end
	else begin IF right(isnull(@csk,''),8) <> '00000000' BEGIN
		SELECT * FROM dbo.PG('43','BUKTI BAYAR / SKPD SUDAH DICETAK','') END
		ELSE BEGIN if @cjml <> isnull(@amount,0) begin
		SELECT * FROM dbo.PG('44','TOTAL PEMBATALAN TIDAK SESUAI','') end
		else begin UPDATE NomorKohir SET NTPD = null,TglNTPD = null,KodeBank = null
			WHERE NTPD = right(@kdBayar,10) AND convert(date,TglNTPD) = @ctn AND
			KohirKet = left(@kdBayar,16)
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pc') DROP TABLE #pc
SELECT TOP 50 v.*,KohirKet,KodeRekening AS RK,v.TglJatuhTempo AS JT,TglBayar AS TB
INTO #pc FROM vw_penetapanomzet v LEFT JOIN NomorKohir k ON v.KohirID = k.KohirID
	WHERE KohirKet = left(@kdBayar,16) AND convert(date,TglBayar)
	= convert(date,getdate()) AND KodeRekening NOT LIKE '4.9.9.01%'
SELECT TOP 1 '00' AS STATUSCODE,'SUKSES' AS STATUSDESC,@kdBayar AS KDBAYAR,dbo.VNP(OBN)
	AS NOPOL,NoKTP AS NIK,left(isnull(upper(Rangka),'') + space(20),20) AS NORANGKA,	
	left(isnull(upper(Mesin),'') + space(20),20) AS NOMESIN,left(isnull((select top 1
	upper(Merk) from MsMerk m where m.MerkID = w.MerkID),'') + space(20),20) AS MERKKEND,
	left(upper(v.NamaBadan) + space(30),30) AS NAMAWP,left(upper(vwau) + space(50),50)
	AS ALAMATWP,isnull(left(KotaBadan,2) + left(KecamatanBadan,2),(select kotaid from
	vw_header)) AS KDWILAYAH,
left(isnull((select top 1 upper(JenisKendaraan) from MsJenisKendaraan j where j.Jenis =
w.Jenis),'')+space(20),20) AS JNSKEND,isnull(convert(varchar,ThnBuat),'0000') AS THNRAKIT,
	left(isnull(upper(Warna),'') + space(10),10) AS WARNAKEND,left(isnull((select top 1
	upper(k.NamaTarif) from MsTarifKompleks k left join MsJenisTarif j on k.JenisTarif =
	j.JenisTarif where k.MerkID = w.MerkID and k.Tipe = w.Tipe and k.ThnBuat = w.ThnBuat
	and j.Jenis = w.Jenis),'') + space(20),20) AS TIPEKEND,right(@kdBayar,10) AS NTPD,
	replace(dbo.TGL(@ctn,'9'),'-','') AS TGLNTPD,
replace(dbo.TGL((select top 1 MasaAwal from #pc order by MasaAwal),'9'),'-','') AS TGLAWAL,
replace(dbo.TGL((select top 1 MasaAkhir from #pc order by MasaAkhir desc),'9'),'-','')
	AS TGLAKHIR,convert(int,isnull((select sum(Pajak) from #pc where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOK,
	convert(int,isnull((select sum(Pajak) from #pc where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0))AS PKBTGK,
	convert(int,isnull((select sum(JDenda)from #pc where RK like '4.1.1.01%'),0)) AS PKBDEN,
	convert(int,isnull((select sum(Pajak) from #pc where RK like '4.1.1.03%'),0)) AS BBNPOK,
	convert(int,isnull((select sum(JDenda)from #pc where RK like '4.1.1.03%'),0)) AS BBNDEN,
	convert(int,isnull((select sum(Pajak) + sum(JKenaikan) from #pc
		where RK like '4.9.9.02%'),0)) AS SWDKLLJPOK,
	convert(int,isnull((select sum(JDenda)from #pc where RK like '4.9.9.02%'),0)) AS SWDKLLJDEN,
	convert(int,isnull((select sum(Pajak) from #pc where RK like '4.9.9.01%'),0)) AS PNBPPOK,
	convert(int,isnull((select sum(JDenda)from #pc where RK like '4.9.9.01%'),0)) AS PNBPDEN,
	convert(int,isnull((select sum(Pajak)+sum(JKenaikan)+sum(JDenda)from #pc),0)) AS TOTAL,
	isnull((select top 1 vwopsid from #pc where right(vwopsid,2) <> '00'),
		(select top 1 vwopsid from #pc)) AS PELIMPAHAN,
	convert(int,isnull((select sum(vwopsprov) from #pc where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOKPROV,
	convert(int,isnull((select sum(vwopsprov) from #pc where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0)) AS PKBTGKPROV,
	convert(int,isnull((select sum(vwdendaopsprov) from #pc
		where RK like '4.1.1.01%'),0)) AS PKBDENPROV,
	convert(int,isnull((select sum(vwopsprov) from #pc
		where RK like '4.1.1.03%'),0)) AS BBNPOKPROV,
	convert(int,isnull((select sum(vwdendaopsprov) from #pc
		where RK like '4.1.1.03%'),0)) AS BBNDENPROV,
	convert(int,isnull((select sum(vwopskota) from #pc where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOKKAB,
	convert(int,isnull((select sum(vwopskota) from #pc where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0)) AS PKBTGKKAB,
	convert(int,isnull((select sum(vwdendaopskota) from #pc
		where RK like '4.1.1.01%'),0)) AS PKBDENKAB,
	convert(int,isnull((select sum(vwopskota) from #pc
		where RK like '4.1.1.03%'),0)) AS BBNPOKKAB,
	convert(int,isnull((select sum(vwdendaopskota) from #pc
		where RK like '4.1.1.03%'),0)) AS BBNDENKAB
	FROM #pc v LEFT JOIN MsWPData w ON v.WPID = w.WPID
	GROUP BY OBN,NoKTP,vwau,Mesin,Rangka,MerkID,Tipe,v.NamaBadan,
	KecamatanBadan,w.Jenis,ThnBuat,Warna,KotaBadan
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pc') DROP TABLE #pc
end END end END end commit tran;

CREATE PROCEDURE [dbo].[SP_PG_PAYESP]
(@kb varchar(100),@by varchar(50),@jml varchar(20)) AS begin tran
if (select isnull((select top 1 ReqKB+ReqID from RequestKB where ReqBy=@by
and convert(date,DateUpd) = convert(date,getdate()) and ReqKB=left(@kb,16)
and ReqID = substring(@kb,17,99)),'')) = '' begin SELECT 'XX' end
else begin declare @id varchar(26) SET @id='0000000000'+left(@kb,16)
if right(@jml,3) = '.00' begin SET @jml = replace(@jml,'.00','') end
exec SP_PG_PAY '','','',@id,'',@jml,'','ESPAY' end commit tran;

CREATE PROCEDURE [dbo].[SP_PG_PAYESP_COLL]
(@ret varchar(1),@by varchar(50),@rp dec(18,0),
@k0 varchar(99),@r0 dec(18,0),@k1 varchar(99),@r1 dec(18,0),@k2 varchar(99),@r2 dec(18,0),
@k3 varchar(99),@r3 dec(18,0),@k4 varchar(99),@r4 dec(18,0),@k5 varchar(99),@r5 dec(18,0),
@k6 varchar(99),@r6 dec(18,0),@k7 varchar(99),@r7 dec(18,0),@k8 varchar(99),@r8 dec(18,0),
@k9 varchar(99),@r9 dec(18,0)) AS begin tran DECLARE @c varchar(99),@k varchar(99),
@j dec(18,0),@p dec(18,0) SELECT @j = 0,@p = 0,@c = (case when
dbo.REQKB(@k0,@by)=''or dbo.REQKB(@k1,@by)=''or dbo.REQKB(@k2,@by)=''or dbo.REQKB(@k3,@by)=''or
dbo.REQKB(@k4,@by)=''or dbo.REQKB(@k5,@by)=''or dbo.REQKB(@k6,@by)=''or dbo.REQKB(@k7,@by)=''or
dbo.REQKB(@k8,@by)=''or dbo.REQKB(@k9,@by)='' then '9003' else '' end)
IF @c = '9003' BEGIN SELECT @c END ELSE BEGIN
SELECT @j=J,@p=P FROM dbo.REQPAY(@k0,@r0,@j,@p) SELECT @j=J,@p=P FROM dbo.REQPAY(@k1,@r1,@j,@p)
SELECT @j=J,@p=P FROM dbo.REQPAY(@k2,@r2,@j,@p) SELECT @j=J,@p=P FROM dbo.REQPAY(@k3,@r3,@j,@p)
SELECT @j=J,@p=P FROM dbo.REQPAY(@k4,@r4,@j,@p) SELECT @j=J,@p=P FROM dbo.REQPAY(@k5,@r5,@j,@p)
SELECT @j=J,@p=P FROM dbo.REQPAY(@k6,@r6,@j,@p) SELECT @j=J,@p=P FROM dbo.REQPAY(@k7,@r7,@j,@p)
SELECT @j=J,@p=P FROM dbo.REQPAY(@k8,@r8,@j,@p) SELECT @j=J,@p=P FROM dbo.REQPAY(@k9,@r9,@j,@p)
IF @ret = 'Y' BEGIN if @j = 0 and @rp = @p begin SELECT '0000',dbo.REQKB(@k0,'359'),
dbo.REQKB(@k1,'359'),dbo.REQKB(@k2,'359'),dbo.REQKB(@k3,'359'),dbo.REQKB(@k4,'359'),
dbo.REQKB(@k5,'359'),dbo.REQKB(@k6,'359'),dbo.REQKB(@k7,'359'),dbo.REQKB(@k8,'359'),
dbo.REQKB(@k9,'359') end else begin SELECT (case when @rp <> @j then '2400' else (case
when @p = 0 then '9005' else '9003' end) end) end END ELSE BEGIN
IF @rp <> @j BEGIN select (case when @j = 0 then (case when @rp = @p then '2300'
else '2400' end) else (case when @p > 0 then '2300' else '2400' end) end) END
ELSE BEGIN declare @0 char(10),@n0 varchar(10),@n1 varchar(10),@n2 varchar(10),@n3 varchar(10),
@n4 varchar(10),@n5 varchar(10),@n6 varchar(10),@n7 varchar(10),@n8 varchar(10),@n9 varchar(10)
SELECT @0='0000000000',@n0='',@n1='',@n2='',@n3='',@n4='',@n5='',@n6='',@n7='',@n8='',@n9=''
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#p')DROP TABLE #p
CREATE TABLE #p (rc char(2),st char(99),c char(99),d char(99),e char(99),f char(99),g char(99),
h char(99),i char(99),j char(99),k char(99),l char(99),m char(99),n char(99),o char(99),
nt varchar(10),q char(99),r char(99),s char(99),t char(99),u char(99),v char(99),w char(99),
x char(99),y char(99),z char(99),a char(99),b char(99),jm varchar(99))
if @k0 <> '' begin delete from #p set @k=@0+left(@k0,16) insert into #p
exec SP_PG_PAY'','','',@k,'',@r0,'','ESPAY'select @n0=nt from #p end
if @k1 <> '' begin delete from #p set @k=@0+left(@k1,16) insert into #p
exec SP_PG_PAY'','','',@k,'',@r1,'','ESPAY'select @n1=nt from #p end
if @k2 <> '' begin delete from #p set @k=@0+left(@k2,16) insert into #p
exec SP_PG_PAY'','','',@k,'',@r2,'','ESPAY'select @n2=nt from #p end
if @k3 <> '' begin delete from #p set @k=@0+left(@k3,16) insert into #p
exec SP_PG_PAY'','','',@k,'',@r3,'','ESPAY'select @n3=nt from #p end
if @k4 <> '' begin delete from #p set @k=@0+left(@k4,16) insert into #p
exec SP_PG_PAY'','','',@k,'',@r4,'','ESPAY'select @n4=nt from #p end
if @k5 <> '' begin delete from #p set @k=@0+left(@k5,16) insert into #p
exec SP_PG_PAY'','','',@k,'',@r5,'','ESPAY'select @n5=nt from #p end
if @k6 <> '' begin delete from #p set @k=@0+left(@k6,16) insert into #p
exec SP_PG_PAY'','','',@k,'',@r6,'','ESPAY'select @n6=nt from #p end
if @k7 <> '' begin delete from #p set @k=@0+left(@k7,16) insert into #p
exec SP_PG_PAY'','','',@k,'',@r7,'','ESPAY'select @n7=nt from #p end
if @k8 <> '' begin delete from #p set @k=@0+left(@k8,16) insert into #p
exec SP_PG_PAY'','','',@k,'',@r8,'','ESPAY'select @n8=nt from #p end
if @k9 <> '' begin delete from #p set @k=@0+left(@k9,16) insert into #p
exec SP_PG_PAY'','','',@k,'',@r9,'','ESPAY'select @n9=nt from #p end
SELECT '0000',@n0,@n1,@n2,@n3,@n4,@n5,@n6,@n7,@n8,@n9 END END
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#p')DROP TABLE #p
END commit tran;

CREATE PROCEDURE [dbo].[SP_PG_REV]
(@uid varchar(10),@pin varchar(10),@trxId varchar(20),@kdBayar varchar(20),
@noPolisi varchar(10),@amount int,@channelId varchar(10),@terminalId
varchar(25)) AS begin tran if len(@kdBayar) <> 20 begin
	SELECT * FROM dbo.PG('70','INVALID MESSAGE','') end
else begin DECLARE @ckb varchar(10),@ctn date,@csk varchar(10),
	@cjml dec(18,2),@cnt varchar(50),@cbn varchar(3)
SELECT TOP 1 @cjml = sum(JmlBayar) + sum(JmlBayarDenda),@ctn = TglNTPD,
	@csk = Keterangan,@cbn=isnull(KodeBank,''),@cnt=isnull(NTPD,'0000000000'),
	@ckb=KohirKet FROM NomorKohir k LEFT JOIN SetoranHist s ON k.KohirID
	= s.SubKohir WHERE KohirKet=right(@kdBayar,10) AND NoKohir IN (select
	NoKohir from vw_penetapanomzet where KodeRekening not like '4.9.9%')
	GROUP BY KohirKet,TglNTPD,Keterangan,NTPD,KodeBank
	IF isnull(@ckb,'') <> right(@kdBayar,10) BEGIN
		SELECT * FROM dbo.PG('31','KODE BAYAR TIDAK DITEMUKAN','') END
	ELSE BEGIN if @ctn <> convert(date,getdate()) begin
		SELECT * FROM dbo.PG('00','PAYMENT GAGAL','') end
		else begin IF right(isnull(@csk,''),8) <> '00000000' BEGIN
			SELECT * FROM dbo.PG('00','PAYMENT GAGAL','') END
			ELSE BEGIN if @cjml <> isnull(@amount,0) begin
			SELECT * FROM dbo.PG('00','PAYMENT GAGAL','') end else begin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#rv') DROP TABLE #rv
SELECT TOP 50 v.*,KohirKet,KodeRekening AS RK,v.TglJatuhTempo AS JT,TglBayar AS TB
	INTO #rv FROM vw_penetapanomzet v LEFT JOIN NomorKohir k ON v.KohirID = k.KohirID
	WHERE KohirKet = right(@kdBayar,10) AND KodeRekening NOT LIKE '4.9.9%'
SELECT TOP 1 (case when @cnt <> '0000000000' and len(@cnt) = 10 and @cbn = '131' then '30'
	else '00' end) AS STATUSCODE,'PAYMENT ' + (case when @cnt <> '0000000000' and
	len(@cnt) = 10 and @cbn = '131' then 'BERHASIL' else 'GAGAL' end) AS STATUSDESC,
	@kdBayar AS KDBAYAR,dbo.VNP(OBN) AS NOPOL,NoKTP AS NIK,left(isnull(upper(Rangka),'')
	+ space(20),20) AS NORANGKA,left(isnull(upper(Mesin),'') + space(20),20) AS NOMESIN,
	left(isnull((select top 1 upper(Merk) from MsMerk m where m.MerkID = w.MerkID),'')
	+ space(20),20) AS MERKKEND,left(upper(v.NamaBadan) + space(30),30) AS NAMAWP,
	left(upper(vwau) + space(50),50) AS ALAMATWP,isnull(left(KotaBadan,2) +
	left(KecamatanBadan,2),(select kotaid from vw_header)) AS KDWILAYAH,
	left(isnull((select top 1 upper(JenisKendaraan) from MsJenisKendaraan j
		where j.Jenis = w.Jenis),'') + space(20),20) AS JNSKEND,
	isnull(convert(varchar,ThnBuat),'0000') AS THNRAKIT,left(isnull(upper(Warna),'')
	+ space(10),10) AS WARNAKEND,left(isnull((select top 1 upper(k.NamaTarif) from
	MsTarifKompleks k left join MsJenisTarif j on k.JenisTarif = j.JenisTarif where
	k.MerkID = w.MerkID and k.Tipe = w.Tipe and k.ThnBuat = w.ThnBuat and j.Jenis
	= w.Jenis),'') + space(20),20) AS TIPEKEND,@cnt AS NTPD,
	isnull(replace(dbo.TGL(@ctn,'9'),'-',''),'') AS TGLNTPD,
replace(dbo.TGL((select top 1 MasaAwal from #rv order by MasaAwal),'9'),'-','') AS TGLAWAL,
replace(dbo.TGL((select top 1 MasaAkhir from #rv order by MasaAkhir desc),'9'),'-','')
	AS TGLAKHIR,convert(int,isnull((select sum(Pajak) from #rv where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOK,
	convert(int,isnull((select sum(Pajak) + sum(JDenda) from #rv where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0))AS PKBTGK,
	convert(int,isnull((select sum(JDenda)from #rv where RK like '4.1.1.01%'),0)) AS PKBDEN,
	convert(int,isnull((select sum(Pajak) from #rv where RK like '4.1.1.03%'),0)) AS BBNPOK,
	convert(int,isnull((select sum(JDenda)from #rv where RK like '4.1.1.03%'),0)) AS BBNDEN,
	convert(int,isnull((select sum(Pajak) + sum(JKenaikan) from #rv
		where RK like '4.9.9.02%'),0)) AS SWDKLLJPOK,
	convert(int,isnull((select sum(JDenda)from #rv where RK like '4.9.9.02%'),0)) AS SWDKLLJDEN,
	convert(int,isnull((select sum(Pajak) from #rv where RK like '4.9.9.01%'),0)) AS PNBPPOK,
	convert(int,isnull((select sum(JDenda)from #rv where RK like '4.9.9.01%'),0)) AS PNBPDEN,
	convert(int,isnull((select sum(Pajak)+sum(JKenaikan)+sum(JDenda)from #rv),0)) AS TOTAL,
	isnull((select top 1 vwopsid from #rv where right(vwopsid,2) <> '00'),
		(select top 1 vwopsid from #rv)) AS PELIMPAHAN,
	convert(int,isnull((select sum(vwopsprov) from #rv where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOKPROV,
	convert(int,isnull((select sum(vwopsprov) from #rv where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0)) AS PKBTGKPROV,
	convert(int,isnull((select sum(vwdendaopsprov) from #rv
		where RK like '4.1.1.01%'),0)) AS PKBDENPROV,
	convert(int,isnull((select sum(vwopsprov) from #rv
		where RK like '4.1.1.03%'),0)) AS BBNPOKPROV,
	convert(int,isnull((select sum(vwdendaopsprov) from #rv
		where RK like '4.1.1.03%'),0)) AS BBNDENPROV,
	convert(int,isnull((select sum(vwopskota) from #rv where RK like '4.1.1.01%'
		and year(MasaAwal) >= year(getdate())),0))AS PKBPOKKAB,
	convert(int,isnull((select sum(vwopskota) from #rv where RK like '4.1.1.01%'
		and year(MasaAwal) < year(getdate())),0)) AS PKBTGKKAB,
	convert(int,isnull((select sum(vwdendaopskota) from #rv
		where RK like '4.1.1.01%'),0)) AS PKBDENKAB,
	convert(int,isnull((select sum(vwopskota) from #rv
		where RK like '4.1.1.03%'),0)) AS BBNPOKKAB,
	convert(int,isnull((select sum(vwdendaopskota) from #rv
		where RK like '4.1.1.03%'),0)) AS BBNDENKAB
	FROM #rv v LEFT JOIN MsWPData w ON v.WPID = w.WPID
	GROUP BY OBN,NoKTP,vwau,Mesin,Rangka,MerkID,Tipe,v.NamaBadan,
	KecamatanBadan,w.Jenis,ThnBuat,Warna,KotaBadan
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#rv') DROP TABLE #rv
end END end END end commit tran;

CREATE PROCEDURE [dbo].[SP_PIUTANG]
(@tgl datetime,@kota varchar(2),@kend varchar(1),@jns char(1)) AS
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t1') DROP TABLE #t1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t2') DROP TABLE #t2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t3') DROP TABLE #t3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t4') DROP TABLE #t4
declare @pmd varchar(100) SELECT @pmd = jenis_pemda + ' ' + namaprop FROM vw_header
SELECT Kecamatan,Kota,JenisKendaraan,convert(dec(18,1),convert(dec,datediff(day,dateadd(year,-1,AkhirSKP),@tgl))/365) AS Umur,
	(select top 1 Kendaraan from MsKendaraan a where a.KendaraanID = j.KendaraanID) AS Kendaraan,Singkat,j.KendaraanID,@pmd AS
	Pemda,p.* INTO #t1 FROM (((MsPiutang p LEFT JOIN MsKecamatan c ON p.KecID = c.KecamatanID) LEFT JOIN MsKotaProp k ON
	c.KotaPropID = k.KotaPropID) LEFT JOIN MsJenisKendaraan j ON p.Jenis = j.Jenis) WHERE dateadd(year,-1,AkhirSKP) <= @tgl
if @kota <> '' begin DELETE FROM #t1 WHERE left(KecID,2) <> @kota end
if @kend <> '' begin DELETE FROM #t1 WHERE KendaraanID <> @kend end
if @jns = '1' begin SELECT Kecamatan,Kota,JenisKendaraan,Umur,Kendaraan,Singkat,Pemda,PiutangID,WPID,Nopol AS ObyekBadanNo,KecID
	AS KecamatanBadan,Jenis,dateadd(year,-1,AkhirSKP) AS TglSKP,AkhirSKP,Pokok,(case when Umur < 1 then Pokok else 0 end) AS Th1,
	(case when Umur >= 1 and Umur <= 2 then Pokok else 0 end) AS Th2,(case when Umur > 2 and Umur <= 5 then Pokok else 0 end) AS
	Th5,(case when Umur > 5 then Pokok else 0 end) AS Th6 FROM #t1 end else
if @jns = '2' begin SELECT Kecamatan,Kota,JenisKendaraan,Umur,Kendaraan,Singkat,Pemda,PiutangID,WPID,Nopol AS ObyekBadanNo,KecID
	AS KecamatanBadan,Jenis,dateadd(year,-1,AkhirSKP) AS TglSKP,AkhirSKP,Pokok,(case when Umur < 1 then Pokok else 0 end) AS Th1,
	(case when Umur >= 1 and Umur <= 2 then Pokok else 0 end) AS Th2,(case when Umur > 2 and Umur <= 5 then Pokok else 0 end) AS
	Th5,(case when Umur > 5 then Pokok else 0 end) AS Th6 INTO #t2 FROM #t1
	UPDATE #t2 SET Umur = (case when Umur < 1 then 1 else (case when Umur >= 1 and Umur <= 2
		then 2 else (case when Umur > 2 and Umur <= 5 then 5 else 6 end) end) end)
	SELECT DISTINCT Singkat,Pemda,Jenis,sum(Pokok) AS Pokok,
		isnull((select sum(Th1) from #t2 a where a.Kota = t.Kota and Umur=1 and a.JenisKendaraan = t.JenisKendaraan),0) AS Th1,
		isnull((select sum(Th2) from #t2 a where a.Kota = t.Kota and Umur=2 and a.JenisKendaraan = t.JenisKendaraan),0) AS Th2,
		isnull((select sum(Th5) from #t2 a where a.Kota = t.Kota and Umur=5 and a.JenisKendaraan = t.JenisKendaraan),0) AS Th5,
		isnull((select sum(Th6) from #t2 a where a.Kota = t.Kota and Umur=6 and a.JenisKendaraan = t.JenisKendaraan),0) AS Th6,
		Kota,JenisKendaraan,Kendaraan INTO #t3 FROM #t2 t GROUP BY Kota,JenisKendaraan,Umur,Kendaraan,Pemda,Jenis,Singkat
	SELECT Kota,JenisKendaraan,Kendaraan,Singkat,Pemda,Jenis,sum(Pokok) AS Pokok INTO #t4
		FROM #t3 t GROUP BY Singkat,JenisKendaraan,Kendaraan,Kota,Pemda,Jenis
	SELECT '' AS Kecamatan,Kota,JenisKendaraan,0 AS Umur,Kendaraan,Singkat,Pemda,0 AS PiutangID,0 AS WPID,
		'' AS ObyekBadanNo,'' AS KecamatanBadan,Jenis,null AS TglSKP,null AS AkhirSKP,0 AS Dasar,Pokok,
		isnull((select sum(Th1) from #t3 a where a.Jenis = t.Jenis and a.Kota = t.Kota),0) AS Th1,
		isnull((select sum(Th2) from #t3 a where a.Jenis = t.Jenis and a.Kota = t.Kota),0) AS Th2,
		isnull((select sum(Th5) from #t3 a where a.Jenis = t.Jenis and a.Kota = t.Kota),0) AS Th5,
		isnull((select sum(Th6) from #t3 a where a.Jenis = t.Jenis and a.Kota = t.Kota),0) AS Th6 FROM #t4 t end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t1') DROP TABLE #t1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t2') DROP TABLE #t2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t3') DROP TABLE #t3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#t4') DROP TABLE #t4;

CREATE PROCEDURE [dbo].[SP_PROGRESIF]
@id int,@ke int OUTPUT AS begin tran
DECLARE @pi int,@rd int,@m int,@pj int,@rj int
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#p')DROP TABLE #p
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#j')DROP TABLE #j
CREATE TABLE #p (Urut int identity(1,1),WP int) INSERT INTO #p SELECT WPID
	FROM vw_cekprogresif WHERE RodaKend IN (select substring(Progresif,2,1)
	from vw_cekprogresif where ProgresifID=@id) AND NoKTP IN (select NoKTP
	from vw_cekprogresif where ProgresifID=@id) AND LaporJual IS NULL
	ORDER BY Progresif
if (select top 1 Urut from #p) = 1 begin SET @m = (select count(WP) from #p)
	declare cu cursor for SELECT WP FROM #p
	open cu fetch next from cu into @pi while @@fetch_status = 0 begin UPDATE
	MsWPData SET Ke = Urut FROM MsWPData m LEFT JOIN #p p ON m.WPID = p.WP
	WHERE WPID = @pi if @id = @pi begin SELECT @rd = Urut FROM MsWPData m
	LEFT JOIN #p p ON m.WPID = p.WP WHERE WPID = @pi end fetch next from cu
	into @pi end close cu deallocate cu SET @ke = @rd end
CREATE TABLE #j (Urut int identity(1,1),WP int) INSERT INTO #j SELECT WPID
	FROM vw_cekprogresif WHERE RodaKend IN (select substring(Progresif,2,1)
	from vw_cekprogresif where ProgresifID=@id) AND NoKTP IN (select NoKTP
	from vw_cekprogresif where ProgresifID=@id) AND LaporJual IS NOT NULL
	ORDER BY Progresif
if (select top 1 Urut from #j) = 1 begin declare cj cursor for SELECT WP FROM #j
	open cj fetch next from cj into @pj while @@fetch_status = 0 begin UPDATE
	MsWPData SET Ke = Urut+@m FROM MsWPData m LEFT JOIN #j p ON m.WPID = p.WP
	WHERE WPID = @pj if @id = @pj begin SELECT @rj = Urut+@m FROM MsWPData m
	LEFT JOIN #j p ON m.WPID = p.WP WHERE WPID = @pj end fetch next from cj
into @pj end close cj deallocate cj if @ke is null begin SET @ke = @rj end end
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#p')DROP TABLE #p
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#j')DROP TABLE #j
commit tran;

CREATE PROCEDURE [dbo].[SP_PROGRESIF_URUT]
@id int,@ke int OUTPUT AS begin tran
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#p')DROP TABLE #p
SET @ke = 1 DECLARE @pi int CREATE TABLE #p (Urut int identity(1,1),WP int)
INSERT INTO #p SELECT WPID FROM vw_cekprogresif WHERE NoKTP IN (select NoKTP
	from vw_cekprogresif where ProgresifID = @id) ORDER BY Progresif
declare cu cursor for SELECT WP FROM #p open cu fetch next from cu into @pi
while @@fetch_status = 0 begin UPDATE MsWPData SET Ke=Urut FROM MsWPData m
	LEFT JOIN #p p ON m.WPID = p.WP WHERE WPID=@pi if @id = @pi begin
	SELECT @ke = Urut FROM MsWPData m LEFT JOIN #p p ON m.WPID = p.WP WHERE
		WPID=@pi end fetch next from cu into @pi end close cu deallocate cu
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#p')DROP TABLE #p
commit tran;

CREATE PROCEDURE [dbo].[SP_PROYEKSI]
(@upt varchar(5),@t1 datetime,@t2 datetime,@p1 char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tg') DROP TABLE #tg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bd') DROP TABLE #bd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ru') DROP TABLE #ru
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e1') DROP TABLE #e1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e2') DROP TABLE #e2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e3') DROP TABLE #e3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fj') DROP TABLE #fj
DECLARE @a char(4),@b char(6),@y char(4) SET @y = convert(varchar,year(@t1)+1)
SELECT @a = SS1,@b = right(SS1,2) + '0000' FROM MsUPT WHERE UPTID = @upt
CREATE TABLE #tg (OBID int,JENIS varchar(500),KI varchar(500),OBN varchar(500),
POK int,DND int) if @upt<>'' begin INSERT INTO #tg exec SP_JNS_PAJAK '','','0',
'','@','','','0','',@a,@b,'12',@y end
SELECT convert(dec(18,0),(select sum(POK) + sum(DND) from #tg g where g.OBID =
	t.ObyekBadanID)) AS DND,NamaBadan AS WP,(select SingkatUPT from MsUPT u where
	ParentID <> '' and [Status]='1' and KodeUPT like (select kode_badan from
vw_header) + '%' and LevelUPT='3' and right(SS1,2) = left(KecamatanBadan,2)) AS UPT,
AkhirSKP AS Tgl,dbo.VNP(OBN) AS OBN,(select UPTID from MsUPT u where ParentID <> ''
	and [Status]='1' and KodeUPT like (select kode_badan from vw_header) + '%' and
	LevelUPT='3' and right(SS1,2)=left(KecamatanBadan,2)) AS OwnerSKR,'' AS KohirID,
left(Jenis,1) AS Jns,NamaJenisPendapatan AS REK,Jenis INTO #bd FROM vw_obyekbadan t
	WHERE ObyekBadanID IN (select OBID from #tg)
if @p1 <> '' begin SELECT DISTINCT OBN,UPT,Tgl INTO #fj FROM #bd
SELECT 3 AS Urut,'' AS Notice,'' AS REK,'' AS Jenis,UPT,'' AS OBN,UPT AS WP,isnull(
	(select sum(DND) from #bd a where a.Tgl=d.Tgl and a.UPT=d.UPT),0)AS JML,isnull(
	(select count(OBN) from #fj a where a.Tgl=d.Tgl and a.UPT=d.UPT),0) AS FJML,''
	AS LokBayar,Tgl,UPT AS uUPT,Tgl AS uTgl INTO #ru FROM #bd d GROUP BY Tgl,UPT
	union SELECT 1,'','','','Jumlah Proyeksi','','',isnull((select sum(DND) from
		#bd),0),isnull((select count(OBN) from #fj),0),'',null,'',null union
	SELECT 2,'','','','Tunggakan > 5 Tahun','','',isnull((select sum(DND) from
		#bd where year(Tgl)+5 < year(getdate())),0),isnull((select count(OBN)
		from #fj where year(Tgl)+5 < year(getdate())),0),'',null,'',null union
	SELECT 2,'','','','Tunggakan 1-5 Tahun','','',isnull((select sum(DND) from
		#bd where year(Tgl)+5 >= year(getdate())),0),isnull((select count(OBN)
		from #fj where year(Tgl)+5 >= year(getdate())),0),'',null,'',null
	IF @p1 = 'R' BEGIN
		SELECT Urut,JML,Notice,REK,Jenis,UPT,OBN,WP,LokBayar,(case when UPT =
			(select top 1 UPT from #ru t where t.Tgl=u.Tgl order by UPT) then
			Tgl else null end) AS Tgl,uTgl,FJML INTO #e1 FROM #ru u
		SELECT Urut,dbo.DSM(JML) AS JML,Notice,REK,Jenis,UPT,OBN,WP,LokBayar,
			Tgl,uTgl,dbo.DSM(FJML)AS FJML FROM #e1 union SELECT Urut,dbo.RED(
			dbo.DSM((select sum(JML)from #e1 t where t.uTgl=e.uTgl))),'','','',
		dbo.RED('<div align="center">Jumlah &nbsp; ' + dbo.EPEND_TGL(Tgl,'1') +
			'</div>'),'','X','',null,uTgl,dbo.RED(dbo.DSM((select sum(FJML) from
			#e1 t where t.uTgl=e.uTgl))) FROM #e1 e WHERE(select count(WP) from
			#e1 t where t.uTgl=e.uTgl) > 1 AND Urut = 2 AND Tgl IS NOT NULL
			ORDER BY Urut,uTgl,WP END ELSE BEGIN
		SELECT Urut,JML,Notice,REK,Jenis,(case when Urut = 2 then (case when Tgl =
			(select top 1 Tgl from #ru t where t.UPT=d.UPT order by Tgl) then UPT
			else '' end) else UPT end) AS UPT,OBN,WP,LokBayar,Tgl,uUPT,uTgl,FJML
			INTO #e2 FROM #ru d
		if @upt <> '' begin SELECT Urut,dbo.DSM(JML) AS JML,Notice,REK,Jenis,UPT,
			OBN,WP,LokBayar,Tgl,uUPT,uTgl,dbo.DSM(FJML) AS FJML FROM #e2 ORDER BY
			Urut,uUPT,uTgl end else begin SELECT Urut,dbo.DSM(JML) AS JML,Notice,
			REK,Jenis,UPT,OBN,WP,LokBayar,Tgl,uUPT,uTgl,dbo.DSM(FJML) AS FJML
			FROM #e2 union SELECT Urut,dbo.RED(dbo.DSM((select sum(JML) from #e2 t
			where t.uUPT=e.uUPT))),'','','',dbo.RED('<div align="center">Jumlah '
			+uUPT+ '</div>'),OBN,'X',LokBayar,null,uUPT,
			(select max(Tgl) from #e2 t where t.uUPT=e.uUPT),dbo.RED(dbo.DSM(
			(select sum(FJML) from #e2 t where t.uUPT=e.uUPT))) FROM #e2 e WHERE
			(select count(Tgl) from #e2 t where t.uUPT=e.uUPT) > 1 AND Urut = 2
			AND Tgl IS NOT NULL ORDER BY Urut,uUPT,uTgl,Tgl DESC end END end
else begin
SELECT TOP 1000 2 AS Urut,UPT,Tgl,Tgl AS uTgl,UPT AS uUPT,substring(replace((
	replace((replace((replace((replace((replace(REK,'Pemerintah ','')),'Sepeda ',
	'')),'Kendaraan','')),'Roda Dua','R2')),'Roda Tiga','R3')),' (Pribadi)',''),
	(case when substring(REK,5,1)='E' then 7 else 9 end),50) AS REK,OBN,isnull(
	(select sum(DND) from #bd d where d.OBN=b.OBN),0) AS JML,OBN AS Notice,Jenis,
	WP INTO #e3 FROM #bd b union SELECT 1,'',null,null,'','','',
	isnull((select sum(DND) from #bd),0),'','','Jumlah Proyeksi'
SELECT Urut,'' AS Notice,REK,OBN,WP,'' AS FPK,'' AS FB1,'' AS FB2,'' AS FJML,
	dbo.DSM(JML) AS JML,replace((replace(REK,'BBN-KB ','')),'PKB ','') AS Jenis,
	replace((case when (select count(UPT) from #e3 e where e.Tgl=u.Tgl)=1 then
		UPT else (case when Urut=2 and Notice = (select top 1 Notice from #e3 t
		where t.Tgl=u.Tgl and t.UPT=u.UPT order by uUPT,Jenis,Notice) then UPT
		else '' end) end),'UPTDS ','') AS UPT,(case when (select count(Tgl) from
	#e3 e where e.Tgl=u.Tgl) = 1 then Tgl else (case when Urut=2 and Notice =
	(select top 1 Notice from #e3 t where t.Tgl=u.Tgl and t.UPT=u.UPT order by
	uUPT,Jenis,Notice) then Tgl else null end) end) AS Tgl,uUPT,uTgl FROM #e3 u
	ORDER BY Urut,uTgl,uUPT,Jenis,Notice end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tg') DROP TABLE #tg
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bd') DROP TABLE #bd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ru') DROP TABLE #ru
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e1') DROP TABLE #e1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e2') DROP TABLE #e2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e3') DROP TABLE #e3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fj') DROP TABLE #fj
commit tran;

CREATE PROCEDURE [dbo].[SP_PROYEKSI_JR]
(@upt varchar(5),@t1 datetime,@t2 datetime,@p1 char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bd') DROP TABLE #bd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ru') DROP TABLE #ru
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e1') DROP TABLE #e1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e2') DROP TABLE #e2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e3') DROP TABLE #e3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fj') DROP TABLE #fj
SELECT dbo.NTID(WPID,'nts') AS DND,left(KodeRekening,11) AS REK,t.Jenis,
	(select (case when @p1 <> '' then replace(UPT,'UPTB Samsat ','') else replace(
	upper(SingkatUPT),'UPTBS ','') end) from MsUPT u where ParentID <> '' and
	[Status]='1' and KodeUPT like (select kode_badan from vw_header) + '%' and
LevelUPT='3' and right(u.SS1,2) = left(t.KecamatanBadan,2)) AS UPT,AwalSKP AS Tgl,
	dbo.VNP(OBN) AS OBN,'' AS KohirID,left(t.Jenis,1) AS Jns,t.NamaBadan AS WP,
(select UPTID from MsUPT u where ParentID <> '' and [Status]='1' and KodeUPT like
	(select kode_badan from vw_header) + '%' and LevelUPT='3' and right(u.SS1,2)
	= left(t.KecamatanBadan,2)) AS OwnerSKR INTO #bd FROM vw_obyekbadan t
	WHERE Jenis <> '' AND (AwalSKP between @t1 and @t2) AND Insidentil='N'
	AND KodeRekening LIKE '4.9.9.02%'
if @upt<>'' begin DELETE FROM #bd WHERE OwnerSKR<>@upt end
IF @p1 <> '' BEGIN SELECT DISTINCT OBN,UPT,Tgl INTO #fj FROM #bd
	SELECT 2 AS Urut,UPT,'' AS OBN,UPT AS WP,
	isnull((select sum(DND) from #bd a where a.Tgl=d.Tgl and a.UPT=d.UPT),0) AS JML,
	isnull((select count(OBN) from #fj a where a.Tgl=d.Tgl and a.UPT=d.UPT),0) AS FJML,
		'' AS LokBayar,Tgl,UPT AS uUPT,Tgl AS uTgl INTO #ru FROM #bd d GROUP BY Tgl,UPT
	union SELECT 1,'Jumlah Proyeksi','','',isnull((select sum(DND) from #bd),0),
		isnull((select count(OBN) from #fj),0),'',null,'',null
	if @p1 = 'R' begin
		SELECT Urut,JML,UPT,OBN,WP,LokBayar,(case when UPT = (select top 1 UPT
			from #ru t where t.Tgl=u.Tgl order by UPT) then Tgl else null end)
			AS Tgl,uTgl,FJML INTO #e1 FROM #ru u
		SELECT Urut,dbo.DSM(JML) AS JML,'' AS Notice,'' AS REK,'' AS Jenis,UPT,
			OBN,WP,LokBayar,Tgl,uTgl,dbo.DSM(FJML) AS FJML FROM #e1 union
		SELECT Urut,dbo.RED(dbo.DSM((select sum(JML)from #e1 t where t.uTgl=e.uTgl))),'',
			'','',dbo.RED('<div align="center">Jumlah &nbsp; ' + dbo.EPEND_TGL(Tgl,'1')
			+ '</div>'),'','X','',null,uTgl,dbo.RED(dbo.DSM((select sum(FJML)from #e1 t
			where t.uTgl=e.uTgl))) FROM #e1 e WHERE(select count(WP)from #e1 t where
			t.uTgl=e.uTgl) > 1 AND Urut=2 AND Tgl IS NOT NULL ORDER BY Urut,uTgl,WP end
	else begin
		SELECT Urut,JML,'' AS Notice,'' AS REK,'' AS Jenis,(case when Urut = 2 then (case
			when Tgl = (select top 1 Tgl from #ru t where t.UPT=d.UPT order by Tgl) then
			UPT else '' end) else 'Jumlah Proyeksi' end) AS UPT,OBN,WP,LokBayar,Tgl,uUPT,
			uTgl,FJML INTO #e2 FROM #ru d
		if @upt <> '' begin
			SELECT Urut,dbo.DSM(JML) AS JML,Notice,REK,Jenis,UPT,OBN,WP,LokBayar,Tgl,
				uUPT,uTgl,dbo.DSM(FJML) AS FJML FROM #e2 ORDER BY Urut,uUPT,uTgl end
		else begin
			SELECT Urut,dbo.DSM(JML) AS JML,Notice,REK,Jenis,UPT,OBN,WP,
				LokBayar,Tgl,uUPT,uTgl,dbo.DSM(FJML) AS FJML FROM #e2 union
			SELECT Urut,dbo.RED(dbo.DSM((select sum(JML)from #e2 t where t.uUPT=e.uUPT))),
				'','','',dbo.RED('<div align="center">Jumlah '+uUPT+'</div>'),OBN,'X',
				LokBayar,null,uUPT,(select max(Tgl) from #e2 t where t.uUPT=e.uUPT),
				dbo.RED(dbo.DSM((select sum(FJML) from #e2 t where t.uUPT=e.uUPT)))
				FROM #e2 e WHERE(select count(Tgl)from #e2 t where t.uUPT=e.uUPT) > 1
				AND Urut = 2 AND Tgl IS NOT NULL ORDER BY Urut,uUPT,uTgl,Tgl DESC end
	end END
ELSE BEGIN
	SELECT 2 AS Urut,UPT,Tgl,Tgl AS uTgl,UPT AS uUPT,'' AS REK,OBN,isnull(
		(select sum(DND) from #bd d where d.OBN=b.OBN),0) AS JML,OBN AS Notice,
		Jenis,WP INTO #e3 FROM #bd b union SELECT 1,'',null,null,'','','',
		isnull((select sum(DND) from #bd),0),'','','Jumlah Proyeksi'
	SELECT Urut,Notice,REK,replace(rtrim(left(Jenis,6)),'Gol ','')
		AS Jenis,OBN,WP,'' AS FJML,dbo.DSM(JML) AS JML,
	(case when (select count(UPT) from #e3 e where e.Tgl=u.Tgl)=1 then UPT else (case
		when Urut=2 and Notice = (select top 1 Notice from #e3 t where t.Tgl=u.Tgl and
		t.UPT=u.UPT order by uUPT,Jenis,Notice) then UPT else '' end) end) AS UPT,
	(case when (select count(Tgl) from #e3 e where e.Tgl=u.Tgl)=1 then Tgl else (case
		when Urut=2 and Notice = (select top 1 Notice from #e3 t where t.Tgl=u.Tgl and
		t.UPT=u.UPT order by uUPT,Jenis,Notice) then Tgl else null end) end) AS Tgl,
		uUPT,uTgl FROM #e3 u ORDER BY Urut,uTgl,uUPT,Jenis,Notice END
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bd') DROP TABLE #bd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ru') DROP TABLE #ru
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e1') DROP TABLE #e1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e2') DROP TABLE #e2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#e3') DROP TABLE #e3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#fj') DROP TABLE #fj
commit tran;

CREATE PROCEDURE [dbo].[SP_REG_RKP]
(@idtahu varchar(4),@idbend varchar(4),@badan1 varchar(50),@pemda1 varchar(50),
@alamat1 varchar(50),@telepon1 varchar(50),@kota1 varchar(50),@harini datetime,
@cek char(1),@jns char(1)) AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#up') DROP TABLE #up
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),
	@jbn varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),@cu
	varchar(10),@ttd varchar(20),@th int SELECT @ttd=IbuKotaKab,@cu=KotaPropID
	FROM MsKotaProp WHERE KotaPropID in (select SS1 from MsUPT where UPTID in
	(select UPTID from MsPegawai where PegawaiID=@idbend)) SET @th = year(@harini)
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idbend
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir
	from SetoranHist where year(TglBayar)=@th) CREATE TABLE #up (UP varchar(5))
	INSERT INTO #up SELECT DISTINCT UPTID FROM vw_bend if @alamat1 = '' begin
	DELETE FROM #up WHERE UP <> (select UPTID from vw_bend where PegawaiID=@idbend)
	DELETE FROM #pd WHERE NoKohir NOT IN (select NoKohir from vw_penetapanomzet
		where OwnerSKR in (select * from #up)) end
SELECT (case when @ops='S' then sum(s.JmlBayar) else (case when @ops='K' then
	sum(vwopskota) else (case when sum(vwopsprov) + sum(vwopskota) = 0 then
	sum(s.JmlBayar) else sum(vwopsprov) end) end) end) AS JmlBayar,FlowID,SubKohir,
	s.NoKohir,s.TglBayar,BendaharaID INTO #ppa FROM ((((SetoranHist s LEFT JOIN
	vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID)
	LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening) LEFT JOIN
	#pd d ON s.NoKohir = d.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID)
	WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%'
	AND j.FlagBendaBerharga='S' AND year(s.TglBayar) = @th AND OwnerSKR IN
	(select * from #up) AND d.NoKohir IS NOT NULL GROUP BY FlowID,SubKohir,
	s.NoKohir,s.TglBayar,BendaharaID
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
DELETE FROM #ppa WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
SELECT j.KodeRekening,j.NamaJenisPendapatan,sum(s.JmlBayar) AS INI,o.OBN,convert(varchar,
	year(s.TglBayar)) + right('0'+convert(varchar,month(s.TglBayar)),2) AS BL,s.FlowID
	INTO #pa FROM ((((#ppa s LEFT JOIN vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND
s.SubKohir = o.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening)
	LEFT JOIN #pd d ON s.NoKohir = d.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID)
	WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND
	d.NoKohir IS NOT NULL AND j.FlagBendaBerharga='S' AND year(s.TglBayar) = @th
	AND OwnerSKR IN (select * from #up) GROUP BY OBN,j.KodeRekening,s.TglBayar,
	j.NamaJenisPendapatan,s.FlowID
SELECT (case when @ops='S' then sum(JmlBayarDenda) else (case when @ops='K' then
	sum(vwdendaopskota) else (case when sum(vwdendaopsprov) + sum(vwdendaopskota)
	= 0 then sum(JmlBayarDenda) else sum(vwdendaopsprov) end) end) end) AS JmlBayarDenda,
	SubKohir,s.NoKohir,s.TglBayar,BendaharaID,FlowID INTO #pda FROM ((((SetoranHist s
	LEFT JOIN vw_penetapanomzet v ON s.SubKohir = v.KohirID AND s.NoKohir = v.NoKohir)
	LEFT JOIN MsJenisPendapatan j ON v.UsahaBadan = j.JenisPendapatanID) LEFT JOIN
	MsJenisPendapatan m ON j.RekeningDenda = m.JenisPendapatanID) LEFT JOIN #pd d ON
s.NoKohir = d.NoKohir) WHERE m.KodeRekening NOT LIKE '4.1.4.07.9%' AND m.KodeRekening
LIKE '4.1.4%' AND m.JenisPendapatanID is not null AND JmlBayarDenda is not null AND
	year(s.TglBayar)=@th AND OwnerSKR IN (select * from #up) AND d.NoKohir IS NOT NULL
	AND JmlBayarDenda > 0 GROUP BY SubKohir,s.NoKohir,s.TglBayar,BendaharaID,FlowID
DELETE FROM #pda WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pda p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
SELECT j.KodeRekening,j.NamaJenisPendapatan,sum(JmlBayarDenda) AS INI,v.OBN,convert(varchar,
	year(s.TglBayar)) + right('0'+convert(varchar,month(s.TglBayar)),2) AS BL,s.FlowID
	INTO #da FROM ((((#pda s LEFT JOIN vw_penetapanomzet v ON s.SubKohir = v.KohirID AND
s.NoKohir = v.NoKohir) LEFT JOIN MsJenisPendapatan j ON v.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan m ON j.RekeningDenda = m.JenisPendapatanID) LEFT JOIN #pd
	d ON s.NoKohir = d.NoKohir) WHERE m.KodeRekening LIKE '4.1.4%' AND m.KodeRekening NOT
	LIKE '4.1.4.07.9%' AND m.JenisPendapatanID is not null AND year(s.TglBayar) = @th AND
JmlBayarDenda is not null AND d.NoKohir is not null AND JmlBayarDenda > 0 AND OwnerSKR IN
(select * from #up) GROUP BY j.KodeRekening,OBN,s.TglBayar,j.NamaJenisPendapatan,s.FlowID
---------------------------------------------------------------------------------
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gb') DROP TABLE #gb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b1') DROP TABLE #b1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b2') DROP TABLE #b2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b3') DROP TABLE #b3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b4') DROP TABLE #b4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b5') DROP TABLE #b5
SELECT left(KodeRekening,11) AS REK,'P' AS JNS,sum(INI) AS INI,OBN,BL,NamaJenisPendapatan
	INTO #gb FROM #pa GROUP BY KodeRekening,OBN,BL,NamaJenisPendapatan union
SELECT left(KodeRekening,11),'D',sum(INI),OBN,BL,NamaJenisPendapatan FROM #da
	GROUP BY OBN,BL,KodeRekening,NamaJenisPendapatan
SELECT DISTINCT REK,OBN,BL INTO #b1 FROM #gb WHERE NamaJenisPendapatan LIKE 'PKB%'
SELECT REK,count(OBN) AS UNIT,BL INTO #b2 FROM #b1 GROUP BY REK,BL
SELECT REK,sum(INI) AS NIL,BL INTO #b3 FROM #gb GROUP BY REK,BL
CREATE TABLE #b4 (BL char(6))
INSERT INTO #b4 SELECT convert(varchar,@th)+'01' INSERT INTO #b4 SELECT convert(varchar,@th)+'02'
INSERT INTO #b4 SELECT convert(varchar,@th)+'03' INSERT INTO #b4 SELECT convert(varchar,@th)+'04'
INSERT INTO #b4 SELECT convert(varchar,@th)+'05' INSERT INTO #b4 SELECT convert(varchar,@th)+'06'
INSERT INTO #b4 SELECT convert(varchar,@th)+'07' INSERT INTO #b4 SELECT convert(varchar,@th)+'08'
INSERT INTO #b4 SELECT convert(varchar,@th)+'09' INSERT INTO #b4 SELECT convert(varchar,@th)+'10'
INSERT INTO #b4 SELECT convert(varchar,@th)+'11' INSERT INTO #b4 SELECT convert(varchar,@th)+'12'
SELECT DISTINCT r.BL,isnull(g.REK,'') AS REK,isnull((select top 1 KendaraanID from
	MsJenisPendapatan p where left(KodeRekening,11) = g.REK and FlagBendaBerharga='N'
	and KendaraanID not in ('K','P')),'') AS KEND,isnull(UNIT,0) AS UNIT,isnull(NIL,0)
	AS NIL INTO #b5 FROM (((#b4 r LEFT JOIN #gb g ON r.BL = g.BL) LEFT JOIN #b2 f ON
	r.BL = f.BL AND g.REK = f.REK) LEFT JOIN #b3 j ON r.BL = j.BL AND g.REK = j.REK)
SELECT DISTINCT BL,(case when right(BL,2) in ('01','02','03') then 1 else (case when
right(BL,2) in ('04','05','06') then 2 else (case when right(BL,2) in ('07','08','09')
	then 3 else 4 end) end) end) AS GRP,@ttd AS TTD,@jth AS JTAHU,@nmth AS NMTAHU,@npth
	AS NPTAHU,@pth AS PTAHU,@jbn AS JBEND,@nmbn AS NMBEND,@npbn AS NPBEND,@pbn AS PBEND,
	isnull((select sum(UNIT)from #b5 a where a.BL = e.BL and a.KEND = 'D'),0) AS U23,
	isnull((select sum(NIL) from #b5 a where a.BL = e.BL and a.KEND = 'D'),0) AS N23,
isnull((select sum(UNIT)from #b5 a where a.BL=e.BL and a.KEND in('A','B','C')),0)AS U46,
isnull((select sum(NIL) from #b5 a where a.BL=e.BL and a.KEND in('A','B','C')),0)AS N46,
	isnull((select sum(UNIT)from #b5 a where a.BL = e.BL and a.KEND = 'E'),0) AS UAB,
	isnull((select sum(NIL) from #b5 a where a.BL = e.BL and a.KEND = 'E'),0) AS NAB,
	@jns AS JNS FROM #b5 e
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gb') DROP TABLE #gb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b1') DROP TABLE #b1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b2') DROP TABLE #b2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b3') DROP TABLE #b3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b4') DROP TABLE #b4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b5') DROP TABLE #b5
---------------------------------------------------------------------------------
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#up') DROP TABLE #up
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
commit tran;

CREATE PROCEDURE [dbo].[SP_REG_RKP_NON]
(@idtahu varchar(4),@idbend varchar(4),@badan1 varchar(50),@pemda1 varchar(50),
@alamat1 varchar(50),@telepon1 varchar(50),@kota1 varchar(50),@harini datetime,
@cek char(1),@jns char(1)) AS begin tran declare @ops char(1),@kota char(4)
SELECT @kota = kotaid,@ops = left(@idtahu,1) FROM vw_header
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#up') DROP TABLE #up
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),
	@jbn varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),@cu
	varchar(10),@ttd varchar(20),@th int SELECT @ttd=IbuKotaKab,@cu=KotaPropID
	FROM MsKotaProp WHERE KotaPropID in (select SS1 from MsUPT where UPTID in
	(select UPTID from MsPegawai where PegawaiID=@idbend)) SET @th = year(@harini)
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idbend
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir
	from SetoranHist where year(TglBayar)=@th) CREATE TABLE #up (UP varchar(5))
	INSERT INTO #up SELECT DISTINCT UPTID FROM vw_bend if @alamat1 = '' begin
	DELETE FROM #up WHERE UP <> (select UPTID from vw_bend where PegawaiID=@idbend)
	DELETE FROM #pd WHERE NoKohir NOT IN (select NoKohir from vw_penetapanomzet
		where OwnerSKR in (select * from #up)) end
SELECT sum(s.JmlBayar) AS JmlBayar,FlowID,SubKohir,
	s.NoKohir,s.TglBayar,BendaharaID INTO #ppa FROM ((((SetoranHist s LEFT JOIN
	vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID)
	LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening) LEFT JOIN
	#pd d ON s.NoKohir = d.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID)
	WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%'
	AND j.FlagBendaBerharga='S' AND year(s.TglBayar) = @th AND OwnerSKR IN
	(select * from #up) AND d.NoKohir IS NOT NULL AND vwopsid = @kota
	GROUP BY FlowID,SubKohir,s.NoKohir,s.TglBayar,BendaharaID,vwopsid
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
DELETE FROM #ppa WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
SELECT j.KodeRekening,j.NamaJenisPendapatan,sum(s.JmlBayar) AS INI,o.OBN,convert(varchar,
	year(s.TglBayar)) + right('0'+convert(varchar,month(s.TglBayar)),2) AS BL,s.FlowID
	INTO #pa FROM ((((#ppa s LEFT JOIN vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND
s.SubKohir = o.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening)
	LEFT JOIN #pd d ON s.NoKohir = d.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID)
	WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND
	d.NoKohir IS NOT NULL AND j.FlagBendaBerharga='S' AND year(s.TglBayar) = @th
	AND OwnerSKR IN (select * from #up) AND vwopsid = @kota GROUP BY OBN,vwopsid,
	j.KodeRekening,s.TglBayar,j.NamaJenisPendapatan,s.FlowID
SELECT sum(JmlBayarDenda) AS JmlBayarDenda,
	SubKohir,s.NoKohir,s.TglBayar,BendaharaID,FlowID INTO #pda FROM ((((SetoranHist s
	LEFT JOIN vw_penetapanomzet v ON s.SubKohir = v.KohirID AND s.NoKohir = v.NoKohir)
	LEFT JOIN MsJenisPendapatan j ON v.UsahaBadan = j.JenisPendapatanID) LEFT JOIN
	MsJenisPendapatan m ON j.RekeningDenda = m.JenisPendapatanID) LEFT JOIN #pd d ON
s.NoKohir = d.NoKohir) WHERE m.KodeRekening NOT LIKE '4.1.4.07.9%' AND m.KodeRekening
LIKE '4.1.4%' AND m.JenisPendapatanID is not null AND JmlBayarDenda is not null AND
	year(s.TglBayar)=@th AND OwnerSKR IN (select * from #up) AND d.NoKohir IS NOT NULL
	AND JmlBayarDenda > 0 AND vwopsid = @kota GROUP BY SubKohir,s.NoKohir,s.TglBayar,
	BendaharaID,FlowID,vwopsid
DELETE FROM #pda WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pda p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
SELECT j.KodeRekening,j.NamaJenisPendapatan,sum(JmlBayarDenda) AS INI,v.OBN,convert(varchar,
	year(s.TglBayar)) + right('0'+convert(varchar,month(s.TglBayar)),2) AS BL,s.FlowID
	INTO #da FROM ((((#pda s LEFT JOIN vw_penetapanomzet v ON s.SubKohir = v.KohirID AND
s.NoKohir = v.NoKohir) LEFT JOIN MsJenisPendapatan j ON v.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan m ON j.RekeningDenda = m.JenisPendapatanID) LEFT JOIN #pd
	d ON s.NoKohir = d.NoKohir) WHERE m.KodeRekening LIKE '4.1.4%' AND m.KodeRekening NOT
	LIKE '4.1.4.07.9%' AND m.JenisPendapatanID is not null AND year(s.TglBayar) = @th AND
JmlBayarDenda is not null AND d.NoKohir is not null AND JmlBayarDenda > 0 AND OwnerSKR IN
(select * from #up) AND vwopsid = @kota GROUP BY j.KodeRekening,OBN,s.TglBayar,vwopsid,
	j.NamaJenisPendapatan,s.FlowID
---------------------------------------------------------------------------------
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gb') DROP TABLE #gb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b1') DROP TABLE #b1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b2') DROP TABLE #b2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b3') DROP TABLE #b3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b4') DROP TABLE #b4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b5') DROP TABLE #b5
SELECT left(KodeRekening,11) AS REK,'P' AS JNS,sum(INI) AS INI,OBN,BL,NamaJenisPendapatan
	INTO #gb FROM #pa GROUP BY KodeRekening,OBN,BL,NamaJenisPendapatan union
SELECT left(KodeRekening,11),'D',sum(INI),OBN,BL,NamaJenisPendapatan FROM #da
	GROUP BY OBN,BL,KodeRekening,NamaJenisPendapatan
SELECT DISTINCT REK,OBN,BL INTO #b1 FROM #gb WHERE NamaJenisPendapatan LIKE 'PKB%'
SELECT REK,count(OBN) AS UNIT,BL INTO #b2 FROM #b1 GROUP BY REK,BL
SELECT REK,sum(INI) AS NIL,BL INTO #b3 FROM #gb GROUP BY REK,BL
CREATE TABLE #b4 (BL char(6))
INSERT INTO #b4 SELECT convert(varchar,@th)+'01' INSERT INTO #b4 SELECT convert(varchar,@th)+'02'
INSERT INTO #b4 SELECT convert(varchar,@th)+'03' INSERT INTO #b4 SELECT convert(varchar,@th)+'04'
INSERT INTO #b4 SELECT convert(varchar,@th)+'05' INSERT INTO #b4 SELECT convert(varchar,@th)+'06'
INSERT INTO #b4 SELECT convert(varchar,@th)+'07' INSERT INTO #b4 SELECT convert(varchar,@th)+'08'
INSERT INTO #b4 SELECT convert(varchar,@th)+'09' INSERT INTO #b4 SELECT convert(varchar,@th)+'10'
INSERT INTO #b4 SELECT convert(varchar,@th)+'11' INSERT INTO #b4 SELECT convert(varchar,@th)+'12'
SELECT DISTINCT r.BL,isnull(g.REK,'') AS REK,isnull((select top 1 KendaraanID from
	MsJenisPendapatan p where left(KodeRekening,11) = g.REK and FlagBendaBerharga='N'
	and KendaraanID not in ('K','P')),'') AS KEND,isnull(UNIT,0) AS UNIT,isnull(NIL,0)
	AS NIL INTO #b5 FROM (((#b4 r LEFT JOIN #gb g ON r.BL = g.BL) LEFT JOIN #b2 f ON
	r.BL = f.BL AND g.REK = f.REK) LEFT JOIN #b3 j ON r.BL = j.BL AND g.REK = j.REK)
SELECT DISTINCT BL,(case when right(BL,2) in ('01','02','03') then 1 else (case when
right(BL,2) in ('04','05','06') then 2 else (case when right(BL,2) in ('07','08','09')
	then 3 else 4 end) end) end) AS GRP,@ttd AS TTD,@jth AS JTAHU,@nmth AS NMTAHU,@npth
	AS NPTAHU,@pth AS PTAHU,@jbn AS JBEND,@nmbn AS NMBEND,@npbn AS NPBEND,@pbn AS PBEND,
	isnull((select sum(UNIT)from #b5 a where a.BL = e.BL and a.KEND = 'D'),0) AS U23,
	isnull((select sum(NIL) from #b5 a where a.BL = e.BL and a.KEND = 'D'),0) AS N23,
isnull((select sum(UNIT)from #b5 a where a.BL=e.BL and a.KEND in('A','B','C')),0)AS U46,
isnull((select sum(NIL) from #b5 a where a.BL=e.BL and a.KEND in('A','B','C')),0)AS N46,
	isnull((select sum(UNIT)from #b5 a where a.BL = e.BL and a.KEND = 'E'),0) AS UAB,
	isnull((select sum(NIL) from #b5 a where a.BL = e.BL and a.KEND = 'E'),0) AS NAB,
	@jns AS JNS FROM #b5 e
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gb') DROP TABLE #gb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b1') DROP TABLE #b1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b2') DROP TABLE #b2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b3') DROP TABLE #b3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b4') DROP TABLE #b4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b5') DROP TABLE #b5
---------------------------------------------------------------------------------
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#up') DROP TABLE #up
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
commit tran;

CREATE PROCEDURE [dbo].[SP_REG_RO]
(@idtahu varchar(4),@idbend varchar(4),@badan1 varchar(50),@pemda1 varchar(50),
@alamat1 varchar(50),@telepon1 varchar(50),@kota1 varchar(50),@harini datetime,
@cek char(1),@klp char(1)) AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#up') DROP TABLE #up
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),
	@jbn varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),@cu
	varchar(10),@ttd varchar(20),@th int SELECT @ttd=IbuKotaKab,@cu=KotaPropID
	FROM MsKotaProp WHERE KotaPropID in (select SS1 from MsUPT where UPTID in
	(select UPTID from MsPegawai where PegawaiID=@idbend)) SET @th = year(@harini)
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idbend
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir
	from SetoranHist where year(TglBayar)=@th) CREATE TABLE #up (UP varchar(5))
	INSERT INTO #up SELECT DISTINCT UPTID FROM vw_bend if @alamat1 = '' begin
	DELETE FROM #up WHERE UP <> (select UPTID from vw_bend where PegawaiID=@idbend)
	DELETE FROM #pd WHERE NoKohir NOT IN (select NoKohir from vw_penetapanomzet
		where OwnerSKR in (select * from #up)) end
SELECT (case when @ops='S' then sum(s.JmlBayar) else (case when @ops='K' then
	sum(vwopskota) else (case when sum(vwopsprov) + sum(vwopskota) = 0 then
	sum(s.JmlBayar) else sum(vwopsprov) end) end) end) AS JmlBayar,FlowID,SubKohir,
	s.NoKohir,s.TglBayar,BendaharaID INTO #ppa FROM ((((SetoranHist s LEFT JOIN
	vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID)
	LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening) LEFT JOIN
	#pd d ON s.NoKohir = d.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID)
	WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%'
	AND j.FlagBendaBerharga='S' AND year(s.TglBayar) = @th AND OwnerSKR IN
	(select * from #up) AND d.NoKohir IS NOT NULL GROUP BY FlowID,SubKohir,
	s.NoKohir,s.TglBayar,BendaharaID
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
DELETE FROM #ppa WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
SELECT j.KodeRekening,j.NamaJenisPendapatan,sum(s.JmlBayar) AS INI,o.OBN,convert(varchar,
	year(s.TglBayar)) + right('0'+convert(varchar,month(s.TglBayar)),2) AS BL,s.FlowID
	INTO #pa FROM ((((#ppa s LEFT JOIN vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND
s.SubKohir = o.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening)
	LEFT JOIN #pd d ON s.NoKohir = d.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID)
	WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND
	d.NoKohir IS NOT NULL AND j.FlagBendaBerharga='S' AND year(s.TglBayar) = @th
	AND OwnerSKR IN (select * from #up) GROUP BY OBN,j.KodeRekening,s.TglBayar,
	j.NamaJenisPendapatan,s.FlowID
SELECT (case when @ops='S' then sum(JmlBayarDenda) else (case when @ops='K' then
	sum(vwdendaopskota) else (case when sum(vwdendaopsprov) + sum(vwdendaopskota)
	= 0 then sum(JmlBayarDenda) else sum(vwdendaopsprov) end) end) end) AS JmlBayarDenda,
	SubKohir,s.NoKohir,s.TglBayar,BendaharaID,FlowID INTO #pda FROM ((((SetoranHist s
	LEFT JOIN vw_penetapanomzet v ON s.SubKohir = v.KohirID AND s.NoKohir = v.NoKohir)
	LEFT JOIN MsJenisPendapatan j ON v.UsahaBadan = j.JenisPendapatanID) LEFT JOIN
	MsJenisPendapatan m ON j.RekeningDenda = m.JenisPendapatanID) LEFT JOIN #pd d ON
s.NoKohir = d.NoKohir) WHERE m.KodeRekening NOT LIKE '4.1.4.07.9%' AND m.KodeRekening
LIKE '4.1.4%' AND m.JenisPendapatanID is not null AND JmlBayarDenda is not null AND
	year(s.TglBayar)=@th AND OwnerSKR IN (select * from #up) AND d.NoKohir IS NOT NULL
	AND JmlBayarDenda > 0 GROUP BY SubKohir,s.NoKohir,s.TglBayar,BendaharaID,FlowID
DELETE FROM #pda WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pda p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
SELECT j.KodeRekening,j.NamaJenisPendapatan,sum(JmlBayarDenda) AS INI,v.OBN,convert(varchar,
	year(s.TglBayar)) + right('0'+convert(varchar,month(s.TglBayar)),2) AS BL,s.FlowID
	INTO #da FROM ((((#pda s LEFT JOIN vw_penetapanomzet v ON s.SubKohir = v.KohirID AND
s.NoKohir = v.NoKohir) LEFT JOIN MsJenisPendapatan j ON v.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan m ON j.RekeningDenda = m.JenisPendapatanID) LEFT JOIN #pd
	d ON s.NoKohir = d.NoKohir) WHERE m.KodeRekening LIKE '4.1.4%' AND m.KodeRekening NOT
	LIKE '4.1.4.07.9%' AND m.JenisPendapatanID is not null AND year(s.TglBayar) = @th AND
JmlBayarDenda is not null AND d.NoKohir is not null AND JmlBayarDenda > 0 AND OwnerSKR IN
(select * from #up) GROUP BY j.KodeRekening,OBN,s.TglBayar,j.NamaJenisPendapatan,s.FlowID
---------------------------------------------------------------------------------
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ge') DROP TABLE #ge
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fb') DROP TABLE #fb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nb') DROP TABLE #nb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#kn') DROP TABLE #kn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k0') DROP TABLE #k0
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k1') DROP TABLE #k1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k2') DROP TABLE #k2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k3') DROP TABLE #k3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k4') DROP TABLE #k4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k5') DROP TABLE #k5
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k6') DROP TABLE #k6
SELECT KodeRekening AS REK,'P'AS JNS,sum(INI)AS INI,OBN,BL,FlowID,NamaJenisPendapatan AS
	JP INTO #ge FROM #pa GROUP BY KodeRekening,OBN,BL,FlowID,NamaJenisPendapatan union
SELECT KodeRekening,'D',sum(INI),OBN,BL,FlowID,NamaJenisPendapatan FROM #da
	GROUP BY KodeRekening,OBN,BL,FlowID,NamaJenisPendapatan
SELECT DISTINCT REK,OBN,right(BL,2) AS BL,JP INTO #k1 FROM #ge
SELECT DISTINCT replace(REK,'4.1.1.03','4.1.1.01') AS REK,OBN,right(BL,2) AS BL,replace(JP,
	'BBN-KB ','') AS NM,1 AS BBN INTO #fb FROM #ge WHERE REK LIKE '4.1.1.03%' AND INI > 0
	AND JNS='P' AND FlowID IN (select FlowID from MsFlow where BBN1 is not null) union
SELECT DISTINCT replace(REK,'4.1.1.03','4.1.1.01'),OBN,right(BL,2),replace(JP,
	'BBN-KB ',''),2 FROM #ge WHERE FlowID IN (select FlowID from MsFlow where
	BBN2 is not null) AND JNS='P' AND REK LIKE '4.1.1.03%' AND INI > 0
SELECT replace(REK,'4.1.1.03','4.1.1.01') AS REK,right(BL,2) AS BL,replace(JP,
	'BBN-KB ','') AS NM,(case when BBN1 is not null then 1 else 2 end) AS BBN,sum(INI)
	AS RP INTO #nb FROM #ge g LEFT JOIN MsFlow f ON g.FlowID = f.FlowID WHERE REK LIKE
	'4.1.1.03%' AND (BBN1 is not null or BBN2 is not null) GROUP BY REK,BL,JP,BBN1,BBN2
SELECT REK,OBN,BL,replace(JP,'PKB ','') AS JNS INTO #k2 FROM #k1
SELECT REK,BL,JNS,count(OBN) AS JML INTO #k3 FROM #k2 GROUP BY REK,BL,JNS
SELECT REK,right(BL,2) AS BL,replace((replace(JP,'PKB ','')),'BBN-KB ','') AS JNS,INI
INTO #k0 FROM #ge SELECT REK,BL,JNS,sum(INI) AS RP INTO #kn FROM #k0 GROUP BY REK,BL,JNS
SELECT DISTINCT KodeRekening AS REK,replace((replace(NamaJenisPendapatan,'PKB ','')),
	'BBN-KB ','') AS JNS INTO #k4 FROM MsJenisPendapatan WHERE ParentID <> '' AND
	FlagBendaBerharga='N' AND  KodeRekening LIKE '4.1.1.01%' SELECT
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='01'and s.JNS=j.JNS),0)AS N01,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='02'and s.JNS=j.JNS),0)AS N02,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='03'and s.JNS=j.JNS),0)AS N03,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='04'and s.JNS=j.JNS),0)AS N04,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='05'and s.JNS=j.JNS),0)AS N05,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='06'and s.JNS=j.JNS),0)AS N06,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='07'and s.JNS=j.JNS),0)AS N07,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='08'and s.JNS=j.JNS),0)AS N08,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='09'and s.JNS=j.JNS),0)AS N09,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='10'and s.JNS=j.JNS),0)AS N10,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='11'and s.JNS=j.JNS),0)AS N11,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='12'and s.JNS=j.JNS),0)AS N12,
	isnull((select sum(RP) from #kn s where s.BL='01' and s.JNS=j.JNS),0) AS R01,
	isnull((select sum(RP) from #kn s where s.BL='02' and s.JNS=j.JNS),0) AS R02,
	isnull((select sum(RP) from #kn s where s.BL='03' and s.JNS=j.JNS),0) AS R03,
	isnull((select sum(RP) from #kn s where s.BL='04' and s.JNS=j.JNS),0) AS R04,
	isnull((select sum(RP) from #kn s where s.BL='05' and s.JNS=j.JNS),0) AS R05,
	isnull((select sum(RP) from #kn s where s.BL='06' and s.JNS=j.JNS),0) AS R06,
	isnull((select sum(RP) from #kn s where s.BL='07' and s.JNS=j.JNS),0) AS R07,
	isnull((select sum(RP) from #kn s where s.BL='08' and s.JNS=j.JNS),0) AS R08,
	isnull((select sum(RP) from #kn s where s.BL='09' and s.JNS=j.JNS),0) AS R09,
	isnull((select sum(RP) from #kn s where s.BL='10' and s.JNS=j.JNS),0) AS R10,
	isnull((select sum(RP) from #kn s where s.BL='11' and s.JNS=j.JNS),0) AS R11,
	isnull((select sum(RP) from #kn s where s.BL='12' and s.JNS=j.JNS),0) AS R12,
	@ttd AS TTD,@jth AS JTAHU,@nmth AS NMTAHU,@npth AS NPTAHU,@pth AS PTAHU,@jbn
	AS JBEND,@nmbn AS NMBEND,@npbn AS NPBEND,@pbn AS PBEND,j.* INTO #k5 FROM #k4 j
SELECT *,'' AS GRP INTO #k6 FROM #k5 union SELECT
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='D' and right(BL,2)='01'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='D' and right(BL,2)='02'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='D' and right(BL,2)='03'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='D' and right(BL,2)='04'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='D' and right(BL,2)='05'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='D' and right(BL,2)='06'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='D' and right(BL,2)='07'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='D' and right(BL,2)='08'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='D' and right(BL,2)='09'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='D' and right(BL,2)='10'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='D' and right(BL,2)='11'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='D' and right(BL,2)='12'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='P' and right(BL,2)='01'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='P' and right(BL,2)='02'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='P' and right(BL,2)='03'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='P' and right(BL,2)='04'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='P' and right(BL,2)='05'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='P' and right(BL,2)='06'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='P' and right(BL,2)='07'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='P' and right(BL,2)='08'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='P' and right(BL,2)='09'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='P' and right(BL,2)='10'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='P' and right(BL,2)='11'),0),
isnull((select sum(INI) from #ge g where g.REK=p.REK and JNS='P' and right(BL,2)='12'),0),
	TTD,JTAHU,NMTAHU,NPTAHU,PTAHU,JBEND,NMBEND,NPBEND,
	PBEND,REK,JNS,'PKB' FROM #k5 p union SELECT
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='D'and right(BL,2)='01'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='D'and right(BL,2)='02'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='D'and right(BL,2)='03'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='D'and right(BL,2)='04'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='D'and right(BL,2)='05'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='D'and right(BL,2)='06'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='D'and right(BL,2)='07'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='D'and right(BL,2)='08'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='D'and right(BL,2)='09'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='D'and right(BL,2)='10'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='D'and right(BL,2)='11'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='D'and right(BL,2)='12'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='P'and right(BL,2)='01'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='P'and right(BL,2)='02'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='P'and right(BL,2)='03'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='P'and right(BL,2)='04'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='P'and right(BL,2)='05'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='P'and right(BL,2)='06'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='P'and right(BL,2)='07'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='P'and right(BL,2)='08'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='P'and right(BL,2)='09'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='P'and right(BL,2)='10'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='P'and right(BL,2)='11'),0),
	isnull((select sum(INI)from #ge g where g.REK=replace(p.REK,
	'4.1.1.01','4.1.1.03')and JNS='P'and right(BL,2)='12'),0),
	TTD,JTAHU,NMTAHU,NPTAHU,PTAHU,JBEND,NMBEND,NPBEND,
	PBEND,REK,JNS,'BBN-KB' FROM #k5 p SELECT *,
	isnull((select count(OBN)from #fb h where BL='01' and BBN=1
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B101,
	isnull((select count(OBN)from #fb h where BL='02' and BBN=1
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B102,
	isnull((select count(OBN)from #fb h where BL='03' and BBN=1
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B103,
	isnull((select count(OBN)from #fb h where BL='04' and BBN=1
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B104,
	isnull((select count(OBN)from #fb h where BL='05' and BBN=1
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B105,
	isnull((select count(OBN)from #fb h where BL='06' and BBN=1
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B106,
	isnull((select count(OBN)from #fb h where BL='07' and BBN=1
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B107,
	isnull((select count(OBN)from #fb h where BL='08' and BBN=1
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B108,
	isnull((select count(OBN)from #fb h where BL='09' and BBN=1
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B109,
	isnull((select count(OBN)from #fb h where BL='10' and BBN=1
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B110,
	isnull((select count(OBN)from #fb h where BL='11' and BBN=1
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B111,
	isnull((select count(OBN)from #fb h where BL='12' and BBN=1
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B112,
	isnull((select count(OBN)from #fb h where BL='01' and BBN=2
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B201,
	isnull((select count(OBN)from #fb h where BL='02' and BBN=2
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B202,
	isnull((select count(OBN)from #fb h where BL='03' and BBN=2
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B203,
	isnull((select count(OBN)from #fb h where BL='04' and BBN=2
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B204,
	isnull((select count(OBN)from #fb h where BL='05' and BBN=2
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B205,
	isnull((select count(OBN)from #fb h where BL='06' and BBN=2
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B206,
	isnull((select count(OBN)from #fb h where BL='07' and BBN=2
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B207,
	isnull((select count(OBN)from #fb h where BL='08' and BBN=2
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B208,
	isnull((select count(OBN)from #fb h where BL='09' and BBN=2
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B209,
	isnull((select count(OBN)from #fb h where BL='10' and BBN=2
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B210,
	isnull((select count(OBN)from #fb h where BL='11' and BBN=2
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B211,
	isnull((select count(OBN)from #fb h where BL='12' and BBN=2
		and NM=JNS and h.REK=k.REK and GRP='BBN-KB'),0)AS B212,
	isnull((select sum(RP) from #nb n where BL='01' and BBN=1
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N101,
	isnull((select sum(RP) from #nb n where BL='02' and BBN=1
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N102,
	isnull((select sum(RP) from #nb n where BL='03' and BBN=1
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N103,
	isnull((select sum(RP) from #nb n where BL='04' and BBN=1
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N104,
	isnull((select sum(RP) from #nb n where BL='05' and BBN=1
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N105,
	isnull((select sum(RP) from #nb n where BL='06' and BBN=1
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N106,
	isnull((select sum(RP) from #nb n where BL='07' and BBN=1
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N107,
	isnull((select sum(RP) from #nb n where BL='08' and BBN=1
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N108,
	isnull((select sum(RP) from #nb n where BL='09' and BBN=1
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N109,
	isnull((select sum(RP) from #nb n where BL='10' and BBN=1
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N110,
	isnull((select sum(RP) from #nb n where BL='11' and BBN=1
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N111,
	isnull((select sum(RP) from #nb n where BL='12' and BBN=1
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N112,
	isnull((select sum(RP) from #nb n where BL='01' and BBN=2
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N201,
	isnull((select sum(RP) from #nb n where BL='02' and BBN=2
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N202,
	isnull((select sum(RP) from #nb n where BL='03' and BBN=2
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N203,
	isnull((select sum(RP) from #nb n where BL='04' and BBN=2
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N204,
	isnull((select sum(RP) from #nb n where BL='05' and BBN=2
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N205,
	isnull((select sum(RP) from #nb n where BL='06' and BBN=2
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N206,
	isnull((select sum(RP) from #nb n where BL='07' and BBN=2
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N207,
	isnull((select sum(RP) from #nb n where BL='08' and BBN=2
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N208,
	isnull((select sum(RP) from #nb n where BL='09' and BBN=2
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N209,
	isnull((select sum(RP) from #nb n where BL='10' and BBN=2
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N210,
	isnull((select sum(RP) from #nb n where BL='11' and BBN=2
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N211,
	isnull((select sum(RP) from #nb n where BL='12' and BBN=2
		and NM=JNS and n.REK=k.REK and GRP='BBN-KB'),0) AS N212,
	@klp AS KLP FROM #k6 k
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ge') DROP TABLE #ge
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fb') DROP TABLE #fb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nb') DROP TABLE #nb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#kn') DROP TABLE #kn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k0') DROP TABLE #k0
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k1') DROP TABLE #k1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k2') DROP TABLE #k2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k3') DROP TABLE #k3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k4') DROP TABLE #k4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k5') DROP TABLE #k5
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k6') DROP TABLE #k6
---------------------------------------------------------------------------------
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#up') DROP TABLE #up
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
commit tran;

CREATE PROCEDURE [dbo].[SP_REG_RO_NON]
(@idtahu varchar(4),@idbend varchar(4),@badan1 varchar(50),@pemda1 varchar(50),
@alamat1 varchar(50),@telepon1 varchar(50),@kota1 varchar(50),@harini datetime,
@cek char(1),@klp char(1)) AS begin tran declare @ops char(1),@kota char(4)
SELECT @kota = kotaid,@ops = left(@idtahu,1) FROM vw_header
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#up') DROP TABLE #up
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),
	@jbn varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),@cu
	varchar(10),@ttd varchar(20),@th int SELECT @ttd=IbuKotaKab,@cu=KotaPropID
	FROM MsKotaProp WHERE KotaPropID in (select SS1 from MsUPT where UPTID in
	(select UPTID from MsPegawai where PegawaiID=@idbend)) SET @th = year(@harini)
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idbend
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir
	from SetoranHist where year(TglBayar)=@th) CREATE TABLE #up (UP varchar(5))
	INSERT INTO #up SELECT DISTINCT UPTID FROM vw_bend if @alamat1 = '' begin
	DELETE FROM #up WHERE UP <> (select UPTID from vw_bend where PegawaiID=@idbend)
	DELETE FROM #pd WHERE NoKohir NOT IN (select NoKohir from vw_penetapanomzet
		where OwnerSKR in (select * from #up)) end
SELECT sum(s.JmlBayar) AS JmlBayar,FlowID,SubKohir,
	s.NoKohir,s.TglBayar,BendaharaID INTO #ppa FROM ((((SetoranHist s LEFT JOIN
	vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID)
	LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening) LEFT JOIN
	#pd d ON s.NoKohir = d.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID)
	WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%'
	AND j.FlagBendaBerharga='S' AND year(s.TglBayar) = @th AND OwnerSKR IN
	(select * from #up) AND d.NoKohir IS NOT NULL AND vwopsid = @kota
	GROUP BY FlowID,SubKohir,s.NoKohir,s.TglBayar,BendaharaID,vwopsid
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
DELETE FROM #ppa WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
SELECT j.KodeRekening,j.NamaJenisPendapatan,sum(s.JmlBayar) AS INI,o.OBN,convert(varchar,
	year(s.TglBayar)) + right('0'+convert(varchar,month(s.TglBayar)),2) AS BL,s.FlowID
	INTO #pa FROM ((((#ppa s LEFT JOIN vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND
s.SubKohir = o.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening)
	LEFT JOIN #pd d ON s.NoKohir = d.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID)
	WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND
	d.NoKohir IS NOT NULL AND j.FlagBendaBerharga='S' AND year(s.TglBayar) = @th
	AND OwnerSKR IN (select * from #up) AND vwopsid = @kota GROUP BY OBN,vwopsid,
	j.KodeRekening,s.TglBayar,j.NamaJenisPendapatan,s.FlowID
SELECT sum(JmlBayarDenda) AS JmlBayarDenda,SubKohir,s.NoKohir,
	s.TglBayar,BendaharaID,FlowID INTO #pda FROM ((((SetoranHist s
	LEFT JOIN vw_penetapanomzet v ON s.SubKohir = v.KohirID AND s.NoKohir = v.NoKohir)
	LEFT JOIN MsJenisPendapatan j ON v.UsahaBadan = j.JenisPendapatanID) LEFT JOIN
	MsJenisPendapatan m ON j.RekeningDenda = m.JenisPendapatanID) LEFT JOIN #pd d ON
s.NoKohir = d.NoKohir) WHERE m.KodeRekening NOT LIKE '4.1.4.07.9%' AND m.KodeRekening
LIKE '4.1.4%' AND m.JenisPendapatanID is not null AND JmlBayarDenda is not null AND
	year(s.TglBayar)=@th AND OwnerSKR IN (select * from #up) AND d.NoKohir IS NOT NULL
	AND JmlBayarDenda > 0 AND vwopsid = @kota GROUP BY SubKohir,s.NoKohir,s.TglBayar,
	BendaharaID,FlowID,vwopsid
DELETE FROM #pda WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pda p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
SELECT j.KodeRekening,j.NamaJenisPendapatan,sum(JmlBayarDenda) AS INI,v.OBN,convert(varchar,
	year(s.TglBayar)) + right('0'+convert(varchar,month(s.TglBayar)),2) AS BL,s.FlowID
INTO #da FROM ((((#pda s LEFT JOIN vw_penetapanomzet v ON SubKohir = KohirID AND s.NoKohir
	= v.NoKohir) LEFT JOIN MsJenisPendapatan j ON v.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan m ON j.RekeningDenda = m.JenisPendapatanID) LEFT JOIN #pd
	d ON s.NoKohir = d.NoKohir) WHERE m.KodeRekening LIKE '4.1.4%' AND m.KodeRekening NOT
	LIKE '4.1.4.07.9%' AND m.JenisPendapatanID is not null AND year(s.TglBayar) = @th AND
	JmlBayarDenda is not null AND d.NoKohir is not null AND JmlBayarDenda > 0 AND OwnerSKR
	IN (select * from #up) AND vwopsid = @kota GROUP BY j.KodeRekening,OBN,s.TglBayar,
	j.NamaJenisPendapatan,s.FlowID,vwopsid
---------------------------------------------------------------------------------
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ge') DROP TABLE #ge
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fb') DROP TABLE #fb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nb') DROP TABLE #nb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#kn') DROP TABLE #kn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k0') DROP TABLE #k0
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k1') DROP TABLE #k1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k2') DROP TABLE #k2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k3') DROP TABLE #k3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k4') DROP TABLE #k4
SELECT KodeRekening AS REK,'P'AS JNS,sum(INI)AS INI,OBN,BL,FlowID,NamaJenisPendapatan AS
	JP INTO #ge FROM #pa GROUP BY KodeRekening,OBN,BL,FlowID,NamaJenisPendapatan union
SELECT KodeRekening,'D',sum(INI),OBN,BL,FlowID,NamaJenisPendapatan FROM #da
	GROUP BY KodeRekening,OBN,BL,FlowID,NamaJenisPendapatan
SELECT DISTINCT REK,OBN,right(BL,2) AS BL,JP INTO #k1 FROM #ge
SELECT DISTINCT replace(REK,'4.1.1.03','4.1.1.01') AS REK,OBN,right(BL,2) AS BL,replace(JP,
	'BBN-KB ','') AS NM,1 AS BBN INTO #fb FROM #ge WHERE REK LIKE '4.1.1.03%' AND INI > 0
	AND JNS='P' AND FlowID IN (select FlowID from MsFlow where BBN1 is not null) union
SELECT DISTINCT replace(REK,'4.1.1.03','4.1.1.01'),OBN,right(BL,2),replace(JP,
	'BBN-KB ',''),2 FROM #ge WHERE FlowID IN (select FlowID from MsFlow where
	BBN2 is not null) AND JNS='P' AND REK LIKE '4.1.1.03%' AND INI > 0
SELECT replace(REK,'4.1.1.03','4.1.1.01') AS REK,right(BL,2) AS BL,replace(JP,
	'BBN-KB ','') AS NM,(case when BBN1 is not null then 1 else 2 end) AS BBN,sum(INI)
	AS RP INTO #nb FROM #ge g LEFT JOIN MsFlow f ON g.FlowID = f.FlowID WHERE REK LIKE
	'4.1.1.03%' AND (BBN1 is not null or BBN2 is not null) GROUP BY REK,BL,JP,BBN1,BBN2
SELECT REK,OBN,BL,replace(JP,'PKB ','') AS JNS INTO #k2 FROM #k1
SELECT REK,BL,JNS,count(OBN) AS JML INTO #k3 FROM #k2 GROUP BY REK,BL,JNS
SELECT REK,right(BL,2) AS BL,replace((replace(JP,'PKB ','')),'BBN-KB ','') AS JNS,INI
INTO #k0 FROM #ge SELECT REK,BL,JNS,sum(INI) AS RP INTO #kn FROM #k0 GROUP BY REK,BL,JNS
SELECT DISTINCT KodeRekening AS REK,replace((replace(NamaJenisPendapatan,'PKB ','')),
	'BBN-KB ','') AS JNS INTO #k4 FROM MsJenisPendapatan WHERE ParentID <> '' AND
	FlagBendaBerharga='N' AND  KodeRekening LIKE '4.1.1.01%' SELECT
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='01'and s.JNS=j.JNS),0)AS N01,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='02'and s.JNS=j.JNS),0)AS N02,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='03'and s.JNS=j.JNS),0)AS N03,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='04'and s.JNS=j.JNS),0)AS N04,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='05'and s.JNS=j.JNS),0)AS N05,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='06'and s.JNS=j.JNS),0)AS N06,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='07'and s.JNS=j.JNS),0)AS N07,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='08'and s.JNS=j.JNS),0)AS N08,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='09'and s.JNS=j.JNS),0)AS N09,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='10'and s.JNS=j.JNS),0)AS N10,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='11'and s.JNS=j.JNS),0)AS N11,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='12'and s.JNS=j.JNS),0)AS N12,
	isnull((select sum(RP) from #kn s where s.BL='01' and s.JNS=j.JNS),0) AS R01,
	isnull((select sum(RP) from #kn s where s.BL='02' and s.JNS=j.JNS),0) AS R02,
	isnull((select sum(RP) from #kn s where s.BL='03' and s.JNS=j.JNS),0) AS R03,
	isnull((select sum(RP) from #kn s where s.BL='04' and s.JNS=j.JNS),0) AS R04,
	isnull((select sum(RP) from #kn s where s.BL='05' and s.JNS=j.JNS),0) AS R05,
	isnull((select sum(RP) from #kn s where s.BL='06' and s.JNS=j.JNS),0) AS R06,
	isnull((select sum(RP) from #kn s where s.BL='07' and s.JNS=j.JNS),0) AS R07,
	isnull((select sum(RP) from #kn s where s.BL='08' and s.JNS=j.JNS),0) AS R08,
	isnull((select sum(RP) from #kn s where s.BL='09' and s.JNS=j.JNS),0) AS R09,
	isnull((select sum(RP) from #kn s where s.BL='10' and s.JNS=j.JNS),0) AS R10,
	isnull((select sum(RP) from #kn s where s.BL='11' and s.JNS=j.JNS),0) AS R11,
	isnull((select sum(RP) from #kn s where s.BL='12' and s.JNS=j.JNS),0) AS R12,
	@ttd AS TTD,@jth AS JTAHU,@nmth AS NMTAHU,@npth AS NPTAHU,@pth AS PTAHU,@jbn
	AS JBEND,@nmbn AS NMBEND,@npbn AS NPBEND,@pbn AS PBEND,j.*,'AAA' AS GRP,
	0 AS B101,0 AS B102,0 AS B103,0 AS B104,0 AS B105,0 AS B106,0 AS B107,0 AS B108,
	0 AS B109,0 AS B110,0 AS B111,0 AS B112,0 AS B201,0 AS B202,0 AS B203,0 AS B204,
	0 AS B205,0 AS B206,0 AS B207,0 AS B208,0 AS B209,0 AS B210,0 AS B211,0 AS B212,
	0 AS N101,0 AS N102,0 AS N103,0 AS N104,0 AS N105,0 AS N106,0 AS N107,0 AS N108,
	0 AS N109,0 AS N110,0 AS N111,0 AS N112,0 AS N201,0 AS N202,0 AS N203,0 AS N204,
	0 AS N205,0 AS N206,0 AS N207,0 AS N208,0 AS N209,0 AS N210,0 AS N211,0 AS N212,
	@klp AS KLP FROM #k4 j
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ge') DROP TABLE #ge
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fb') DROP TABLE #fb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nb') DROP TABLE #nb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#kn') DROP TABLE #kn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k0') DROP TABLE #k0
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k1') DROP TABLE #k1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k2') DROP TABLE #k2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k3') DROP TABLE #k3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k4') DROP TABLE #k4
---------------------------------------------------------------------------------
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#up') DROP TABLE #up
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
commit tran;

CREATE PROCEDURE [dbo].[SP_REG_STS]
(@badan varchar(50),@pemda varchar(50),@alamat varchar(50),@telp varchar(50),@kota
varchar(50),@idbuat varchar(5),@idtahu varchar(5),@tglaw datetime,@tglak datetime) AS
DECLARE @jbuat varchar(50),@nmbuat varchar(50),@npbuat varchar(50),@pbuat varchar(50),@jtahu
	varchar(50),@nmtahu varchar(50),@nptahu varchar(50),@ptahu varchar(50),@cbid varchar(5)
SET @jtahu = isnull((SELECT Jabatan FROM MsPegawai WHERE PegawaiID = @idtahu),'')
SET @nmtahu = isnull((SELECT Nama FROM MsPegawai WHERE PegawaiID = @idtahu),'')
SET @nptahu = isnull((SELECT NIP FROM MsPegawai WHERE PegawaiID = @idtahu),'')
SET @ptahu = isnull((SELECT Pangkat FROM MsPegawai WHERE PegawaiID = @idtahu),'')
SET @cbid = isnull((SELECT BendaharaID FROM MsBendahara WHERE BendaharaID = @idbuat AND KoordBend = BendaharaID),'')
SET @jbuat = isnull((SELECT Jabatan FROM MsPegawai WHERE PegawaiID IN
	(select PegawaiID from MsBendahara where BendaharaID = @idbuat)),'')
SET @nmbuat = isnull((SELECT Nama FROM MsPegawai WHERE PegawaiID IN
	(select PegawaiID from MsBendahara where BendaharaID = @idbuat)),'')
SET @npbuat = isnull((SELECT NIP FROM MsPegawai WHERE PegawaiID IN
	(select PegawaiID from MsBendahara where BendaharaID = @idbuat)),'')
SET @pbuat = isnull((SELECT Pangkat FROM MsPegawai WHERE PegawaiID IN
	(select PegawaiID from MsBendahara where BendaharaID = @idbuat)),'')
SELECT v.HeaderID,NoSTS,TglSetoran,d.JmlSetoran,NamaJenisPendapatan AS Uraian,'' AS Penyetor,KodeRekening,@jbuat AS JAB_BUAT,
	@nmbuat AS NM_BUAT,@npbuat AS NIP_BUAT,@pbuat AS PKT_BUAT,@jtahu AS JAB_TAHU,@nmtahu AS NM_TAHU,@nptahu AS NIP_TAHU,@ptahu
	AS PKT_TAHU FROM (((vw_setoranupt v LEFT JOIN SetoranUPTDtl d ON v.HeaderID = d.HeaderID) LEFT JOIN MsJenisPendapatan p
	ON d.JenisPendapatanID = p.JenisPendapatanID) LEFT JOIN MsBendahara a ON v.BendaharaID = a.BendaharaID) WHERE (TglSetoran
	between @tglaw and @tglak) AND (v.BendaharaID IN (select distinct BendaharaID from MsBendahara where BendaharaID = @idbuat)
	OR KoordBend = @cbid) ORDER BY TglSetoran,KodeRekening;

---------------------- Maluku Utara

CREATE PROCEDURE [dbo].[SP_REKAP_BARU]
(@idtahu varchar(4),@idbend varchar(4),@badan varchar(50),@pemda varchar(50),
@alamat1 varchar(50),@telp varchar(50),@kota varchar(50),@harini datetime,
@cek char(1)) AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#b') DROP TABLE #b
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),
	@jbn varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),
	@cu varchar(10),@ttd varchar(20),@ini int,@yl int SET @ini = year(@harini)
	SET @yl = @ini-1 SELECT @ttd = IbuKotaKab,@cu = KotaPropID FROM MsKotaProp
	WHERE KotaPropID in (select SS1 from MsUPT where UPTID in (select UPTID
	from MsPegawai where PegawaiID = @idbend))
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idbend
CREATE TABLE #b (JN dec(18,2),JR dec(18,2),REK varchar(50),JNS varchar(8000),
	THN int) INSERT INTO #b exec SP_REKAP_BARU_SUB @ops,@idbend,@alamat1,@ini
INSERT INTO #b exec SP_REKAP_BARU_SUB @ops,@idbend,@alamat1,@yl SELECT DISTINCT
	isnull((select JN from #b i where i.REK=b.REK and i.THN=@ini),0)AS JNINI,
	isnull((select JR from #b i where i.REK=b.REK and i.THN=@ini),0)AS JRINI,
	isnull((select JN from #b i where i.REK=b.REK and i.THN=@yl),0) AS JNLALU,
	isnull((select JR from #b i where i.REK=b.REK and i.THN=@yl),0) AS JRLALU,
	@ttd AS TTD,@jth AS JTAHU,@nmth AS NMTAHU,@npth AS NPTAHU,@pth AS PTAHU,
	@jbn AS JBEND,@nmbn AS NMBEND,@npbn AS NPBEND,@pbn AS PBEND,left(JNS,1)
	AS JK,(case when len(REK)=1 then REK else left(JNS,1)+REK end) AS REK,JNS
	FROM #b b ORDER BY left(JNS,1),REK
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#b') DROP TABLE #b
commit tran;

---------------------- Maluku Utara

CREATE PROCEDURE [dbo].[SP_REKAP_BARU_SUB]
(@ops char(1),@id varchar(4),@upt varchar(50),@th int) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#up') DROP TABLE #up
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ge') DROP TABLE #ge
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fb') DROP TABLE #fb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nb') DROP TABLE #nb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#kn') DROP TABLE #kn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k0') DROP TABLE #k0
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k1') DROP TABLE #k1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k2') DROP TABLE #k2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k3') DROP TABLE #k3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k4') DROP TABLE #k4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k5') DROP TABLE #k5
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k6') DROP TABLE #k6
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir
	from SetoranHist where year(TglBayar)=@th) AND SPT IN (select SPT from
	PendataanByOmzet where FlowID = '11') CREATE TABLE #up (UP varchar(5))
INSERT INTO #up SELECT DISTINCT UPTID FROM vw_bend if @upt = '' begin
	DELETE FROM #up WHERE UP <> (select UPTID from vw_bend where PegawaiID=@id)
	DELETE FROM #pd WHERE NoKohir NOT IN (select NoKohir from vw_penetapanomzet
		where OwnerSKR in (select * from #up)) end
SELECT (case when @ops='S' then sum(s.JmlBayar) else (case when @ops='K' then
	sum(vwopskota) else (case when sum(vwopsprov) + sum(vwopskota) = 0 then
	sum(s.JmlBayar) else sum(vwopsprov) end) end) end) AS JmlBayar,FlowID,SubKohir,
	s.NoKohir,s.TglBayar,BendaharaID INTO #ppa FROM ((((SetoranHist s LEFT JOIN
	vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID)
	LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening) LEFT JOIN
	#pd d ON s.NoKohir = d.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID)
	WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%'
	AND j.FlagBendaBerharga='S' AND year(s.TglBayar) = @th AND OwnerSKR IN
	(select * from #up) AND d.NoKohir IS NOT NULL
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
DELETE FROM #ppa WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND s.NoKohir IN (select NoKohir from #pd)
	AND right(s.Keterangan,8)='00000000')
SELECT j.KodeRekening,j.NamaJenisPendapatan,sum(s.JmlBayar) AS INI,o.OBN,convert(varchar,
	year(s.TglBayar)) + right('0'+convert(varchar,month(s.TglBayar)),2) AS BL,s.FlowID
	INTO #pa FROM ((((#ppa s LEFT JOIN vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND
	s.SubKohir = o.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening)
	LEFT JOIN #pd d ON s.NoKohir = d.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID) WHERE
j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND d.NoKohir IS NOT NULL
	AND j.FlagBendaBerharga='S' AND year(s.TglBayar)=@th AND OwnerSKR IN (select * from #up)
	GROUP BY OBN,j.KodeRekening,s.TglBayar,j.NamaJenisPendapatan,s.FlowID
SELECT (case when @ops='S' then sum(JmlBayarDenda) else (case when @ops='K' then
	sum(vwdendaopskota) else (case when sum(vwdendaopsprov) + sum(vwdendaopskota)
	= 0 then sum(JmlBayarDenda) else sum(vwdendaopsprov) end) end) end) AS JmlBayarDenda,
	SubKohir,s.NoKohir,s.TglBayar,BendaharaID,FlowID INTO #pda FROM ((((SetoranHist s
	LEFT JOIN vw_penetapanomzet v ON s.SubKohir = v.KohirID AND s.NoKohir = v.NoKohir)
	LEFT JOIN MsJenisPendapatan j ON v.UsahaBadan =
j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan m ON j.RekeningDenda = m.JenisPendapatanID)
	LEFT JOIN #pd d ON s.NoKohir = d.NoKohir) WHERE m.KodeRekening NOT LIKE '4.1.4.07.9%'
	AND m.KodeRekening LIKE '4.1.4%' AND m.JenisPendapatanID is not null AND JmlBayarDenda
	is not null AND year(s.TglBayar)=@th AND OwnerSKR IN (select * from #up) AND d.NoKohir
	IS NOT NULL AND JmlBayarDenda > 0
DELETE FROM #pda WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pda p LEFT JOIN NomorKohir n ON
	p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD
	is null AND s.NoKohir IN (select NoKohir from #pd) AND right(s.Keterangan,8)='00000000')
SELECT j.KodeRekening,j.NamaJenisPendapatan,sum(JmlBayarDenda) AS INI,v.OBN,convert(varchar,
	year(s.TglBayar)) + right('0'+convert(varchar,month(s.TglBayar)),2) AS BL,s.FlowID
	INTO #da FROM ((((#pda s LEFT JOIN vw_penetapanomzet v ON s.SubKohir = v.KohirID AND
s.NoKohir = v.NoKohir) LEFT JOIN MsJenisPendapatan j ON v.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan m ON j.RekeningDenda = m.JenisPendapatanID) LEFT JOIN #pd
	d ON s.NoKohir = d.NoKohir) WHERE m.KodeRekening LIKE '4.1.4%' AND m.KodeRekening NOT
	LIKE '4.1.4.07.9%' AND m.JenisPendapatanID is not null AND year(s.TglBayar) = @th AND
JmlBayarDenda is not null AND d.NoKohir is not null AND JmlBayarDenda > 0 AND OwnerSKR IN
(select * from #up) GROUP BY j.KodeRekening,OBN,s.TglBayar,j.NamaJenisPendapatan,s.FlowID
if @ops <> 'S' begin DELETE FROM #pa WHERE INI = 0 DELETE FROM #da WHERE INI = 0 end
SELECT KodeRekening AS REK,'P'AS JNS,sum(INI)AS INI,OBN,BL,FlowID,NamaJenisPendapatan
AS JP INTO #ge FROM #pa GROUP BY KodeRekening,OBN,BL,FlowID,NamaJenisPendapatan union
SELECT KodeRekening,'D',sum(INI),OBN,BL,FlowID,NamaJenisPendapatan FROM #da
	GROUP BY KodeRekening,OBN,BL,FlowID,NamaJenisPendapatan
SELECT DISTINCT REK,OBN,right(BL,2) AS BL,JP INTO #k1 FROM #ge
SELECT DISTINCT replace(REK,'4.1.1.03','4.1.1.01') AS REK,OBN,right(BL,2) AS BL,replace(JP,
	'BBN-KB ','') AS NM,1 AS BBN INTO #fb FROM #ge WHERE REK LIKE '4.1.1.03%' AND INI > 0
	AND JNS='P' AND FlowID IN (select FlowID from MsFlow where BBN1 is not null) union
SELECT DISTINCT replace(REK,'4.1.1.03','4.1.1.01'),OBN,right(BL,2),replace(JP,
	'BBN-KB ',''),2 FROM #ge WHERE FlowID IN (select FlowID from MsFlow where
	BBN2 is not null) AND JNS='P' AND REK LIKE '4.1.1.03%' AND INI > 0
SELECT replace(REK,'4.1.1.03','4.1.1.01') AS REK,right(BL,2) AS BL,replace(JP,
	'BBN-KB ','') AS NM,(case when BBN1 is not null then 1 else 2 end) AS BBN,sum(INI)
	AS RP INTO #nb FROM #ge g LEFT JOIN MsFlow f ON g.FlowID = f.FlowID WHERE REK LIKE
	'4.1.1.03%' AND (BBN1 is not null or BBN2 is not null) GROUP BY REK,BL,JP,BBN1,BBN2
SELECT REK,OBN,BL,replace(JP,'PKB ','') AS JNS INTO #k2 FROM #k1
SELECT REK,BL,JNS,count(OBN) AS JML INTO #k3 FROM #k2 GROUP BY REK,BL,JNS
SELECT REK,right(BL,2) AS BL,replace((replace(JP,'PKB ','')),'BBN-KB ','') AS JNS,INI
INTO #k0 FROM #ge SELECT REK,BL,JNS,sum(INI) AS RP INTO #kn FROM #k0 GROUP BY REK,BL,JNS
SELECT DISTINCT KodeRekening AS REK,replace((replace(NamaJenisPendapatan,'PKB ','')),
	'BBN-KB ','') AS JNS INTO #k4 FROM MsJenisPendapatan WHERE ParentID <> '' AND
	FlagBendaBerharga='N' AND  KodeRekening LIKE '4.1.1.01%' SELECT
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='01'and s.JNS=j.JNS),0)AS N01,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='02'and s.JNS=j.JNS),0)AS N02,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='03'and s.JNS=j.JNS),0)AS N03,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='04'and s.JNS=j.JNS),0)AS N04,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='05'and s.JNS=j.JNS),0)AS N05,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='06'and s.JNS=j.JNS),0)AS N06,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='07'and s.JNS=j.JNS),0)AS N07,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='08'and s.JNS=j.JNS),0)AS N08,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='09'and s.JNS=j.JNS),0)AS N09,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='10'and s.JNS=j.JNS),0)AS N10,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='11'and s.JNS=j.JNS),0)AS N11,
isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='12'and s.JNS=j.JNS),0)AS N12,
	isnull((select sum(RP) from #kn s where s.BL='01' and s.JNS=j.JNS),0) AS R01,
	isnull((select sum(RP) from #kn s where s.BL='02' and s.JNS=j.JNS),0) AS R02,
	isnull((select sum(RP) from #kn s where s.BL='03' and s.JNS=j.JNS),0) AS R03,
	isnull((select sum(RP) from #kn s where s.BL='04' and s.JNS=j.JNS),0) AS R04,
	isnull((select sum(RP) from #kn s where s.BL='05' and s.JNS=j.JNS),0) AS R05,
	isnull((select sum(RP) from #kn s where s.BL='06' and s.JNS=j.JNS),0) AS R06,
	isnull((select sum(RP) from #kn s where s.BL='07' and s.JNS=j.JNS),0) AS R07,
	isnull((select sum(RP) from #kn s where s.BL='08' and s.JNS=j.JNS),0) AS R08,
	isnull((select sum(RP) from #kn s where s.BL='09' and s.JNS=j.JNS),0) AS R09,
	isnull((select sum(RP) from #kn s where s.BL='10' and s.JNS=j.JNS),0) AS R10,
	isnull((select sum(RP) from #kn s where s.BL='11' and s.JNS=j.JNS),0) AS R11,
	isnull((select sum(RP) from #kn s where s.BL='12' and s.JNS=j.JNS),0) AS R12,
	j.* INTO #k5 FROM #k4 j
SELECT N01+N02+N03+N04+N05+N06+N07+N08+N09+N10+N11+N12 AS JN,
	R01+R02+R03+R04+R05+R06+R07+R08+R09+R10+R11+R12 AS JR,REK,JNS,
	@th AS THN FROM #k5 WHERE REK NOT LIKE '4.1.1.01.13%' union
SELECT TOP 4 0,0,replace(KendaraanID,'D','E'),replace(KendaraanID,'D','E')
	+' '+ Kendaraan,@th FROM MsKendaraan
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#up') DROP TABLE #up
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ge') DROP TABLE #ge
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#fb') DROP TABLE #fb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nb') DROP TABLE #nb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#kn') DROP TABLE #kn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k0') DROP TABLE #k0
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k1') DROP TABLE #k1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k2') DROP TABLE #k2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k3') DROP TABLE #k3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k4') DROP TABLE #k4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k5') DROP TABLE #k5
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k6') DROP TABLE #k6
commit tran;

CREATE PROCEDURE [dbo].[SP_REKAP_BLN]
(@idtahu varchar(4),@idbend varchar(4),@badan1 varchar(50),@pemda1 varchar(50),
@alamat1 varchar(50),@telepon1 varchar(50),@kota1 varchar(50),@harini datetime,
@cek char(1)) AS begin tran if @cek in ('W','O') begin exec SP_BLN_WIL @idtahu,
@idbend,@harini,@cek,@alamat1 end else begin exec SP_BLN_BYR @idtahu,@idbend,
@harini,@cek,@alamat1 end commit tran;

CREATE PROCEDURE [dbo].[SP_REKAP_FISIK]
(@idtahu varchar(4),@idbend varchar(4),@badan1 varchar(50),@pemda1 varchar(50),
@alamat1 varchar(50),@telepon1 varchar(50),@kota1 varchar(50),@harini datetime,
@cek char(1)) AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),
	@jbn varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),@pid
	char(1),@cu varchar(10),@ttd varchar(20),@th int SET @th = year(@harini)
SET @pid = (select (case when (select KodeUPT from MsUPT where UPTID
	in (select top 1 UPTID from MsPegawai where PegawaiID = @idbend))
	= (select kode_badan from vw_header) then 'A' else 'U' end))
SELECT @ttd=IbuKotaKab,@cu=KotaPropID FROM MsKotaProp WHERE KotaPropID = (select SS1
	from MsUPT where UPTID = (select UPTID from MsPegawai where PegawaiID = @idbend))
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idbend
CREATE TABLE #bn (BendaharaID varchar(3)) if @alamat1 = '' begin INSERT INTO #bn
	SELECT DISTINCT BendaharaID FROM MsBendahara b LEFT JOIN MsPegawai p ON b.PegawaiID
	= p.PegawaiID WHERE UPTID IN (select UPTID from MsPegawai where PegawaiID = @idbend)
	end else begin INSERT INTO #bn SELECT DISTINCT BendaharaID FROM MsBendahara end
SELECT * INTO #pd FROM PendataanByOmzetDtl d WHERE NoKohir IN (select distinct NoKohir
	from SetoranHist where year(TglBayar)=@th and BendaharaID in (select * from #bn))
SELECT (case when @ops='S' then sum(s.JmlBayar) else (case when @ops='K' then
	sum(vwopskota) else (case when sum(vwopsprov) + sum(vwopskota) = 0 then
	sum(s.JmlBayar) else sum(vwopsprov) end) end) end) AS JmlBayar,SubKohir,
	s.NoKohir,s.TglBayar,BendaharaID INTO #ppa FROM ((((SetoranHist s LEFT JOIN
	vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir = o.KohirID)
	LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening) LEFT JOIN
	#pd d ON s.NoKohir = d.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID)
WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND
	j.FlagBendaBerharga = 'S' AND year(s.TglBayar) = @th AND BendaharaID IN
	(select * from #bn) AND d.NoKohir IS NOT NULL GROUP BY SubKohir,s.NoKohir,
	s.TglBayar,BendaharaID
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(s.Keterangan,8)='00000000')
DELETE FROM #ppa WHERE NoKohir IN (SELECT p.NoKohir FROM ((#ppa p LEFT JOIN NomorKohir
	n ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(s.Keterangan,8)='00000000')
SELECT j.KodeRekening,j.NamaJenisPendapatan,sum(s.JmlBayar) AS INI,o.OBN,convert(varchar,
	year(s.TglBayar)) + right('0'+convert(varchar,month(s.TglBayar)),2) AS BL INTO #pa
	FROM ((((#ppa s LEFT JOIN vw_penetapanomzet o ON s.NoKohir = o.NoKohir AND s.SubKohir
	= o.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = o.KodeRekening) LEFT
	JOIN #pd d ON s.NoKohir = d.NoKohir) LEFT JOIN MsWPData w ON o.WPID = w.WPID) WHERE
	j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND d.NoKohir IS
	NOT NULL AND j.FlagBendaBerharga = 'S' AND year(s.TglBayar) = @th AND BendaharaID IN
	(select * from #bn) GROUP BY OBN,j.KodeRekening,s.TglBayar,j.NamaJenisPendapatan
SELECT (case when @ops='S' then sum(JmlBayarDenda) else (case when @ops='K' then
	sum(vwdendaopskota) else (case when sum(vwdendaopsprov) + sum(vwdendaopskota)
	= 0 then sum(JmlBayarDenda) else sum(vwdendaopsprov) end) end) end) AS JmlBayarDenda,
	SubKohir,s.NoKohir,s.TglBayar,BendaharaID INTO #pda FROM ((((SetoranHist s LEFT JOIN
	vw_penetapanomzet v ON s.SubKohir = v.KohirID AND s.NoKohir = v.NoKohir) LEFT JOIN
 MsJenisPendapatan j ON v.UsahaBadan = j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan m
	ON j.RekeningDenda = m.JenisPendapatanID) LEFT JOIN #pd d ON s.NoKohir = d.NoKohir)
	WHERE m.KodeRekening NOT LIKE '4.1.4.07.9%' AND m.KodeRekening LIKE '4.1.4%' AND
m.JenisPendapatanID is not null AND JmlBayarDenda is not null AND year(s.TglBayar) = @th
AND BendaharaID IN (select * from #bn) AND d.NoKohir IS NOT NULL AND JmlBayarDenda > 0
GROUP BY SubKohir,s.NoKohir,s.TglBayar,BendaharaID

DELETE FROM #pda WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pda p LEFT JOIN NomorKohir n
	ON p.SubKohir = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(s.Keterangan,8)='00000000')
SELECT j.KodeRekening,j.NamaJenisPendapatan,sum(JmlBayarDenda) AS INI,v.OBN,convert(varchar,
	year(s.TglBayar)) + right('0'+convert(varchar,month(s.TglBayar)),2) AS BL INTO #da
	FROM ((((#pda s LEFT JOIN vw_penetapanomzet v ON s.SubKohir = v.KohirID AND s.NoKohir
	= v.NoKohir) LEFT JOIN MsJenisPendapatan j ON v.UsahaBadan = j.JenisPendapatanID) LEFT
	JOIN MsJenisPendapatan m ON j.RekeningDenda = m.JenisPendapatanID) LEFT JOIN #pd d ON
	s.NoKohir = d.NoKohir) WHERE m.KodeRekening LIKE '4.1.4%' AND m.KodeRekening NOT LIKE
	'4.1.4.07.9%' AND m.JenisPendapatanID is not null AND year(s.TglBayar)=@th AND
JmlBayarDenda is not null AND BendaharaID IN (select * from #bn) AND d.NoKohir is not null
	AND JmlBayarDenda > 0 GROUP BY j.KodeRekening,OBN,s.TglBayar,j.NamaJenisPendapatan
SELECT left(KodeRekening,11) AS REK,'P' AS JNS,sum(INI) AS INI,OBN,BL,NamaJenisPendapatan
	INTO #gab FROM #pa GROUP BY KodeRekening,OBN,BL,NamaJenisPendapatan union
SELECT left(KodeRekening,11),'D',sum(INI),OBN,BL,NamaJenisPendapatan FROM #da
	GROUP BY OBN,BL,KodeRekening,NamaJenisPendapatan
if @cek = 'B' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b1') DROP TABLE #b1
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b2') DROP TABLE #b2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b3') DROP TABLE #b3
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b4') DROP TABLE #b4
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b5') DROP TABLE #b5
	SELECT DISTINCT REK,OBN,BL INTO #b1 FROM #gab WHERE NamaJenisPendapatan LIKE 'PKB%'
	SELECT REK,count(OBN) AS UNIT,BL INTO #b2 FROM #b1 GROUP BY REK,BL
	SELECT REK,sum(INI) AS NIL,BL INTO #b3 FROM #gab GROUP BY REK,BL CREATE TABLE #b4 (BL char(6))
	INSERT INTO #b4 SELECT convert(varchar,@th)+'01' INSERT INTO #b4 SELECT convert(varchar,@th)+'02'
	INSERT INTO #b4 SELECT convert(varchar,@th)+'03' INSERT INTO #b4 SELECT convert(varchar,@th)+'04'
	INSERT INTO #b4 SELECT convert(varchar,@th)+'05' INSERT INTO #b4 SELECT convert(varchar,@th)+'06'
	INSERT INTO #b4 SELECT convert(varchar,@th)+'07' INSERT INTO #b4 SELECT convert(varchar,@th)+'08'
	INSERT INTO #b4 SELECT convert(varchar,@th)+'09' INSERT INTO #b4 SELECT convert(varchar,@th)+'10'
	INSERT INTO #b4 SELECT convert(varchar,@th)+'11' INSERT INTO #b4 SELECT convert(varchar,@th)+'12'
	SELECT DISTINCT r.BL,isnull(g.REK,'') AS REK,isnull((select top 1 KendaraanID from
		MsJenisPendapatan p where left(KodeRekening,11) = g.REK and FlagBendaBerharga='N'
		and KendaraanID not in ('K','P')),'') AS KEND,isnull(UNIT,0) AS UNIT,isnull(NIL,0)
		AS NIL INTO #b5 FROM (((#b4 r LEFT JOIN #gab g ON r.BL = g.BL) LEFT JOIN #b2 f
		ON r.BL = f.BL AND g.REK = f.REK) LEFT JOIN #b3 j ON r.BL = j.BL AND g.REK = j.REK)
	SELECT DISTINCT BL,(case when right(BL,2) in ('01','02','03') then 1 else (case when
		right(BL,2) in ('04','05','06') then 2 else (case when right(BL,2) in ('07','08','09')
		then 3 else 4 end) end) end) AS GRP,@ttd AS TTD,@jth AS JTAHU,@nmth AS NMTAHU,@npth
		AS NPTAHU,@pth AS PTAHU,@jbn AS JBEND,@nmbn AS NMBEND,@npbn AS NPBEND,@pbn AS PBEND,
		isnull((select sum(UNIT)from #b5 a where a.BL = e.BL and a.KEND = 'D'),0) AS U23,
		isnull((select sum(NIL) from #b5 a where a.BL = e.BL and a.KEND = 'D'),0) AS N23,
		isnull((select sum(UNIT)from #b5 a where a.BL=e.BL and a.KEND in('A','B','C')),0)AS U46,
		isnull((select sum(NIL) from #b5 a where a.BL=e.BL and a.KEND in('A','B','C')),0)AS N46,
		isnull((select sum(UNIT)from #b5 a where a.BL = e.BL and a.KEND = 'E'),0) AS UAB,isnull(
		(select sum(NIL) from #b5 a where a.BL = e.BL and a.KEND = 'E'),0) AS NAB FROM #b5 e
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b1') DROP TABLE #b1
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b2') DROP TABLE #b2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b3') DROP TABLE #b3
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b4') DROP TABLE #b4
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#b5') DROP TABLE #b5 end
else if @cek = 'K' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#kn') DROP TABLE #kn
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k0') DROP TABLE #k0
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k1') DROP TABLE #k1
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k2') DROP TABLE #k2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k3') DROP TABLE #k3
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k4') DROP TABLE #k4
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k5') DROP TABLE #k5
	SELECT DISTINCT REK,OBN,right(BL,2) AS BL,NamaJenisPendapatan INTO #k1 FROM #gab
	SELECT REK,OBN,BL,replace(NamaJenisPendapatan,'PKB ','') AS JNS INTO #k2 FROM #k1
	SELECT REK,BL,JNS,count(OBN) AS JML INTO #k3 FROM #k2 GROUP BY REK,BL,JNS
	SELECT REK,right(BL,2) AS BL,replace((replace(NamaJenisPendapatan,
		'PKB ','')),'BBN-KB ','') AS JNS,INI INTO #k0 FROM #gab
	SELECT REK,BL,JNS,sum(INI) AS RP INTO #kn FROM #k0 GROUP BY REK,BL,JNS
	SELECT DISTINCT KodeRekening AS REK,replace((replace(NamaJenisPendapatan,'PKB ','')),
		'BBN-KB ','') AS JNS INTO #k4 FROM MsJenisPendapatan WHERE ParentID <> '' AND
		FlagBendaBerharga = 'N' AND KodeRekening LIKE '4.1.1.01%' SELECT
		isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='01'and s.JNS=j.JNS),0)AS N01,
		isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='02'and s.JNS=j.JNS),0)AS N02,
		isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='03'and s.JNS=j.JNS),0)AS N03,
		isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='04'and s.JNS=j.JNS),0)AS N04,
		isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='05'and s.JNS=j.JNS),0)AS N05,
		isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='06'and s.JNS=j.JNS),0)AS N06,
		isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='07'and s.JNS=j.JNS),0)AS N07,
		isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='08'and s.JNS=j.JNS),0)AS N08,
		isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='09'and s.JNS=j.JNS),0)AS N09,
		isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='10'and s.JNS=j.JNS),0)AS N10,
		isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='11'and s.JNS=j.JNS),0)AS N11,
		isnull((select sum(JML)from #k3 s where s.REK=j.REK and s.BL='12'and s.JNS=j.JNS),0)AS N12,
		isnull((select sum(RP) from #kn s where s.BL='01' and s.JNS=j.JNS),0) AS R01,
		isnull((select sum(RP) from #kn s where s.BL='02' and s.JNS=j.JNS),0) AS R02,
		isnull((select sum(RP) from #kn s where s.BL='03' and s.JNS=j.JNS),0) AS R03,
		isnull((select sum(RP) from #kn s where s.BL='04' and s.JNS=j.JNS),0) AS R04,
		isnull((select sum(RP) from #kn s where s.BL='05' and s.JNS=j.JNS),0) AS R05,
		isnull((select sum(RP) from #kn s where s.BL='06' and s.JNS=j.JNS),0) AS R06,
		isnull((select sum(RP) from #kn s where s.BL='07' and s.JNS=j.JNS),0) AS R07,
		isnull((select sum(RP) from #kn s where s.BL='08' and s.JNS=j.JNS),0) AS R08,
		isnull((select sum(RP) from #kn s where s.BL='09' and s.JNS=j.JNS),0) AS R09,
		isnull((select sum(RP) from #kn s where s.BL='10' and s.JNS=j.JNS),0) AS R10,
		isnull((select sum(RP) from #kn s where s.BL='11' and s.JNS=j.JNS),0) AS R11,
		isnull((select sum(RP) from #kn s where s.BL='12' and s.JNS=j.JNS),0) AS R12,
		@ttd AS TTD,@jth AS JTAHU,@nmth AS NMTAHU,@npth AS NPTAHU,@pth AS PTAHU,@jbn
		AS JBEND,@nmbn AS NMBEND,@npbn AS NPBEND,@pbn AS PBEND,j.* INTO #k5 FROM #k4 j
	SELECT *,'' AS GRP FROM #k5 union SELECT
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='D' and right(BL,2)='01'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='D' and right(BL,2)='02'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='D' and right(BL,2)='03'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='D' and right(BL,2)='04'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='D' and right(BL,2)='05'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='D' and right(BL,2)='06'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='D' and right(BL,2)='07'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='D' and right(BL,2)='08'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='D' and right(BL,2)='09'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='D' and right(BL,2)='10'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='D' and right(BL,2)='11'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='D' and right(BL,2)='12'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='P' and right(BL,2)='01'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='P' and right(BL,2)='02'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='P' and right(BL,2)='03'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='P' and right(BL,2)='04'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='P' and right(BL,2)='05'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='P' and right(BL,2)='06'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='P' and right(BL,2)='07'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='P' and right(BL,2)='08'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='P' and right(BL,2)='09'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='P' and right(BL,2)='10'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='P' and right(BL,2)='11'),0),
		isnull((select sum(INI) from #gab g where g.REK=p.REK and JNS='P' and right(BL,2)='12'),0),
		TTD,JTAHU,NMTAHU,NPTAHU,PTAHU,JBEND,NMBEND,NPBEND,PBEND,REK,JNS,'PKB' FROM #k5 p union SELECT
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='D' and right(BL,2)='01'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='D' and right(BL,2)='02'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='D' and right(BL,2)='03'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='D' and right(BL,2)='04'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='D' and right(BL,2)='05'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='D' and right(BL,2)='06'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='D' and right(BL,2)='07'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='D' and right(BL,2)='08'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='D' and right(BL,2)='09'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='D' and right(BL,2)='10'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='D' and right(BL,2)='11'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='D' and right(BL,2)='12'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='P' and right(BL,2)='01'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='P' and right(BL,2)='02'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='P' and right(BL,2)='03'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='P' and right(BL,2)='04'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='P' and right(BL,2)='05'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='P' and right(BL,2)='06'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='P' and right(BL,2)='07'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='P' and right(BL,2)='08'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='P' and right(BL,2)='09'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='P' and right(BL,2)='10'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='P' and right(BL,2)='11'),0),
		isnull((select sum(INI) from #gab g where g.REK=replace(p.REK,'4.1.1.01','4.1.1.03') and JNS='P' and right(BL,2)='12'),0),
		TTD,JTAHU,NMTAHU,NPTAHU,PTAHU,JBEND,NMBEND,NPBEND,PBEND,REK,JNS,'BBN-KB' FROM #k5 p
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#kn') DROP TABLE #kn
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k0') DROP TABLE #k0
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k1') DROP TABLE #k1
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k2') DROP TABLE #k2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k3') DROP TABLE #k3
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k4') DROP TABLE #k4
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k5') DROP TABLE #k5 end
else if @cek = 'M' begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#mn') DROP TABLE #mn
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m9') DROP TABLE #m9
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m0') DROP TABLE #m0
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m1') DROP TABLE #m1
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m2') DROP TABLE #m2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m3') DROP TABLE #m3
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m4') DROP TABLE #m4
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m5') DROP TABLE #m5
	SELECT *,(select (select (case when right(ModelID,2)='99' then (select Ranmor+' Lainnya'
		from MsRanmor r where r.RanmorID = left(o.ModelID,1)) else Model end) from MsModel o
		where o.ModelID = m.ModelID) from MsWPData m where m.ObyekBadanNo = g.OBN) AS Model,
		(select (select ModelID from MsModel o where o.ModelID = m.ModelID) from MsWPData m
		where m.ObyekBadanNo = g.OBN) AS MID INTO #m0 FROM #gab g
	SELECT DISTINCT MID,OBN,right(BL,2) AS BL,Model INTO #m1 FROM #m0
	SELECT MID,OBN,BL,Model AS JNS INTO #m2 FROM #m1
	SELECT MID,BL,JNS,count(OBN) AS JML INTO #m3 FROM #m2 GROUP BY MID,BL,JNS
	SELECT MID,right(BL,2) AS BL,Model AS JNS,INI INTO #m9 FROM #m0
	SELECT MID,BL,JNS,sum(INI) AS RP INTO #mn FROM #m9 GROUP BY MID,BL,JNS
	SELECT ModelID AS MID,(case when right(ModelID,2)='99' then (select Ranmor
		+ ' Lainnya' from MsRanmor r where r.RanmorID = left(o.ModelID,1)) else
		Model end) AS JNS INTO #m4 FROM MsModel o SELECT
		isnull((select sum(JML)from #m3 s where s.MID=j.MID and s.BL='01'and s.JNS=j.JNS),0)AS N01,
		isnull((select sum(JML)from #m3 s where s.MID=j.MID and s.BL='02'and s.JNS=j.JNS),0)AS N02,
		isnull((select sum(JML)from #m3 s where s.MID=j.MID and s.BL='03'and s.JNS=j.JNS),0)AS N03,
		isnull((select sum(JML)from #m3 s where s.MID=j.MID and s.BL='04'and s.JNS=j.JNS),0)AS N04,
		isnull((select sum(JML)from #m3 s where s.MID=j.MID and s.BL='05'and s.JNS=j.JNS),0)AS N05,
		isnull((select sum(JML)from #m3 s where s.MID=j.MID and s.BL='06'and s.JNS=j.JNS),0)AS N06,
		isnull((select sum(JML)from #m3 s where s.MID=j.MID and s.BL='07'and s.JNS=j.JNS),0)AS N07,
		isnull((select sum(JML)from #m3 s where s.MID=j.MID and s.BL='08'and s.JNS=j.JNS),0)AS N08,
		isnull((select sum(JML)from #m3 s where s.MID=j.MID and s.BL='09'and s.JNS=j.JNS),0)AS N09,
		isnull((select sum(JML)from #m3 s where s.MID=j.MID and s.BL='10'and s.JNS=j.JNS),0)AS N10,
		isnull((select sum(JML)from #m3 s where s.MID=j.MID and s.BL='11'and s.JNS=j.JNS),0)AS N11,
		isnull((select sum(JML)from #m3 s where s.MID=j.MID and s.BL='12'and s.JNS=j.JNS),0)AS N12,
		isnull((select sum(RP) from #mn s where s.BL='01' and s.JNS=j.JNS),0) AS R01,
		isnull((select sum(RP) from #mn s where s.BL='02' and s.JNS=j.JNS),0) AS R02,
		isnull((select sum(RP) from #mn s where s.BL='03' and s.JNS=j.JNS),0) AS R03,
		isnull((select sum(RP) from #mn s where s.BL='04' and s.JNS=j.JNS),0) AS R04,
		isnull((select sum(RP) from #mn s where s.BL='05' and s.JNS=j.JNS),0) AS R05,
		isnull((select sum(RP) from #mn s where s.BL='06' and s.JNS=j.JNS),0) AS R06,
		isnull((select sum(RP) from #mn s where s.BL='07' and s.JNS=j.JNS),0) AS R07,
		isnull((select sum(RP) from #mn s where s.BL='08' and s.JNS=j.JNS),0) AS R08,
		isnull((select sum(RP) from #mn s where s.BL='09' and s.JNS=j.JNS),0) AS R09,
		isnull((select sum(RP) from #mn s where s.BL='10' and s.JNS=j.JNS),0) AS R10,
		isnull((select sum(RP) from #mn s where s.BL='11' and s.JNS=j.JNS),0) AS R11,
		isnull((select sum(RP) from #mn s where s.BL='12' and s.JNS=j.JNS),0) AS R12,
		MID,JNS,@cek AS GRP INTO #m5 FROM #m4 j
	DELETE FROM #m5 WHERE N01+N02+N03+N04+N05+N06+N07+N08+N09+N10+N11+N12 = 0
	SELECT N01,N02,N03,N04,N05,N06,N07,N08,N09,N10,N11,N12,R01,R02,R03,R04,R05,R06,
		R07,R08,R09,R10,R11,R12,@ttd AS TTD,@jth AS JTAHU,@nmth AS NMTAHU,@npth AS
		NPTAHU,@pth AS PTAHU,@jbn AS JBEND,@nmbn AS NMBEND,@npbn AS NPBEND,@pbn AS
		PBEND,MID AS REK,MID + ' ' + JNS AS JNS,GRP FROM #m5
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#mn') DROP TABLE #mn
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m9') DROP TABLE #m9
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m0') DROP TABLE #m0
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m1') DROP TABLE #m1
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m2') DROP TABLE #m2
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m3') DROP TABLE #m3
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m4') DROP TABLE #m4
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#m5') DROP TABLE #m5 end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ppa')DROP TABLE #ppa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pda')DROP TABLE #pda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
commit tran;

---------------------- Maluku Utara

CREATE PROCEDURE [dbo].[SP_REKAP_HARI]
(@idtahu varchar(4),@idbend varchar(4),@badan1 varchar(50),@pemda1 varchar(50),
@alamat1 varchar(50),@telepon1 varchar(50),@kota1 varchar(50),@harini datetime,
@cek char(1)) AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#end')DROP TABLE #end
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),
	@jbn varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),
	@pid char(1),@cu char(10),@ttd varchar(20) SELECT @pid = (case when (select
	KodeUPT from MsUPT where UPTID = (select UPTID from MsPegawai where PegawaiID
	= @idbend)) = (select kode_badan from vw_header) then 'A' else 'U' end)
SET @ttd = isnull((select IbuKotaKab from MsKotaProp where KotaPropID
	= (select SS1 from MsUPT where UPTID = (select UPTID from MsPegawai
	where PegawaiID = @idbend))),'')
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idbend
SELECT DISTINCT BendaharaID INTO #bn FROM MsBendahara b LEFT JOIN MsPegawai
	p ON b.PegawaiID = p.PegawaiID WHERE UPTID = (select UPTID from MsPegawai
	where PegawaiID = @idbend)
SELECT * INTO #pd FROM PendataanByOmzetDtl d WHERE NoKohir IN
	(select NoKohir from SetoranHist where TglBayar = @harini)
SELECT op.WPID,j.KodeRekening AS REK,'P' AS JNS,(case when @ops='S' then
	sum(sp.JmlBayar) else (case when @ops='K' then sum(vwopskota) else
	(case when sum(vwopsprov) + sum(vwopskota) = 0 then sum(sp.JmlBayar)
	else sum(vwopsprov) end) end) end) AS INI,Keterangan AS Notice,
	SubKohir AS SKP,j.NamaJenisPendapatan AS JP,left(TransID,1) + '1.'
	+ jh.NamaJenisPendapatan + (case when left(TransID,1) = '2' then
	right(TransID,1) else '' end) AS JPH,vwau,op.NamaBadan,OBN,vwplat,
	sp.TglBayar,TglPenetapan,NoBPKB,Rangka,Mesin,ThnBuat,isnull(
	(select top 1 NamaTarif from MsTarifKompleks tk where tk.MerkID
		= w.MerkID and tk.Tipe = w.Tipe and tk.ThnBuat = w.ThnBuat
		and tk.JenisTarif = dbo.REP(w.Jenis)),'') AS TIPE,MasaAkhir,
	isnull((select top 1 Merk from MsMerk mr where mr.MerkID = w.MerkID),'')
		AS Merk,isnull((select top 1 Model from MsModel md where md.ModelID
	= w.ModelID),'') AS Model INTO #pa FROM (((((SetoranHist sp LEFT JOIN
	vw_penetapanomzet op ON sp.NoKohir = op.NoKohir AND sp.SubKohir
	= op.KohirID) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening =
op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) LEFT JOIN MsWPData w ON op.WPID
	= w.WPID) WHERE j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE
	'4.9%' AND j.FlagBendaBerharga='S' AND sp.TglBayar=@harini AND BendaharaID IN
(select * from #bn) AND sp.NoKohir NOT IN (select p.NoKohir from ((PenetapanByOmzet
	p left join NomorKohir n on p.KohirID = n.KohirID) left join SetoranHist s on
	p.NoKohir = s.NoKohir) where NTPD is null and right(Keterangan,8)='00000000')
	GROUP BY sp.TglBayar,j.KodeRekening,Keterangan,vwplat,vwau,op.WPID,MasaAkhir,
	j.NamaJenisPendapatan,jh.NamaJenisPendapatan,SubKohir,OBN,TransID,op.NamaBadan,
	TglPenetapan,NoBPKB,Rangka,Mesin,ThnBuat,w.MerkID,w.Tipe,w.Jenis,w.ModelID
SELECT op.WPID,jd.KodeRekening AS REK,'D' AS JNS,(case when @ops='S' then
	sum(JmlBayarDenda) else (case when @ops='K' then sum(vwdendaopskota)
	else (case when sum(vwdendaopsprov) + sum(vwdendaopskota) = 0 then
	sum(JmlBayarDenda) else sum(vwdendaopsprov) end) end) end) AS INI,
	Keterangan AS Notice,SubKohir AS SKP,jd.NamaJenisPendapatan AS JP,
left(TransID,1) + '2.' + jd.NamaJenisPendapatan + (case when left(TransID,1)
	= '2' then right(TransID,1) else '' end) AS JPH,vwau,op.NamaBadan,OBN,
	vwplat,sp.TglBayar,TglPenetapan,NoBPKB,Rangka,Mesin,ThnBuat,isnull(
	(select top 1 NamaTarif from MsTarifKompleks tk where tk.MerkID =
		w.MerkID and tk.Tipe = w.Tipe and tk.ThnBuat = w.ThnBuat and
		tk.JenisTarif = dbo.REP(w.Jenis)),'') AS TIPE,MasaAkhir,
	isnull((select top 1 Merk from MsMerk mr where mr.MerkID = w.MerkID),'')
		AS Merk,isnull((select top 1 Model from MsModel md where md.ModelID
	= w.ModelID),'') AS Model INTO #da FROM ((((((SetoranHist sp LEFT JOIN
	vw_penetapanomzet op ON sp.NoKohir = op.NoKohir AND sp.SubKohir = op.KohirID)
	LEFT JOIN MsJenisPendapatan j ON op.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda = jd.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jh ON jd.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) LEFT JOIN MsWPData w
	ON op.WPID = w.WPID) WHERE sp.TglBayar = @harini AND jd.KodeRekening
	NOT LIKE '4.1.4.07.9%' AND jd.KodeRekening
	LIKE '4.1.4%' AND jd.JenisPendapatanID is not null AND JmlBayarDenda is
	not null AND BendaharaID IN (select * from #bn) AND JmlBayarDenda > 0 AND
	sp.NoKohir NOT IN (select p.NoKohir from ((PenetapanByOmzet p left join
	NomorKohir n on p.KohirID = n.KohirID) left join SetoranHist s on p.NoKohir =
	s.NoKohir) where NTPD is null and right(Keterangan,8)='00000000') GROUP BY OBN,
	sp.TglBayar,op.WPID,Keterangan,SubKohir,jd.KodeRekening,jd.NamaJenisPendapatan,
	TransID,w.ModelID,jh.NamaJenisPendapatan,vwau,op.NamaBadan,TglPenetapan,vwplat,
	NoBPKB,Rangka,Mesin,ThnBuat,w.MerkID,w.Tipe,w.Jenis,MasaAkhir
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,NamaBadan,TIPE,Model,Merk,
	NoBPKB,Rangka,Mesin,ThnBuat,(case when OBN=convert(varchar,WPID) then isnull(
	(select top 1 vw_al_usaha from vw_history h where h.WPID = v.WPID order by
	DateUpdHist desc),'') else vwau end) AS vwau,TglBayar,TglPenetapan,MasaAkhir,
	vwplat,(case when OBN = convert(varchar,WPID) then isnull((select top 1
	ObyekBadanNo + space(10) + 'lama' from MsHistory h where h.WPID = v.WPID
	order by DateUpdHist desc),'') else OBN end) AS OBN INTO #tpa FROM #pa v
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,NamaBadan,TIPE,Model,
	Merk,NoBPKB,Rangka,Mesin,ThnBuat,vwau,TglBayar,TglPenetapan,MasaAkhir,
	vwplat,OBN INTO #tda FROM #da v UPDATE #tpa SET OBN = dbo.VNP(OBN)
	+ (case when OBN like '%lama' then ' nopol lama' else '' end)
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #pkb FROM #tpa p LEFT JOIN #tda d
	ON p.Notice + p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1)
	WHERE left(p.JPH,1)='1'
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #bbn FROM #tpa p LEFT JOIN #tda d
	ON p.Notice + p.SKP + left(p.JPH,1) = d.Notice + d.SKP + left(d.JPH,1)
	WHERE left(p.JPH,1)='2'
SELECT isnull(b.INI,0) AS BBN,isnull(b.DENDA,0) AS BBNDENDA,p.*,@jth AS JTAHU,
	@nmth AS NMTAHU,@npth AS NPTAHU,@pth AS PTAHU,@jbn AS JBEND,@nmbn AS NMBEND,
	@npbn AS NPBEND,@pbn AS PBEND,@ttd AS TTD INTO #end FROM #pkb p LEFT JOIN
	#bbn b ON p.SKP = b.SKP AND p.Notice = b.Notice if @ops <> 'S' begin
DELETE FROM #end WHERE INI + DENDA + BBN + BBNDENDA = 0 end SELECT * FROM #end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#end')DROP TABLE #end
commit tran;

CREATE PROCEDURE [dbo].[SP_REKAP_REG]
(@idtahu varchar(4),@idbend varchar(4),@badan1 varchar(50),@pemda1 varchar(50),
@alamat1 varchar(50),@telepon1 varchar(50),@kota1 varchar(50),@harini datetime,
@cek char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#re') DROP TABLE #re
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#rb') DROP TABLE #rb
if @cek = 'E' begin create table #re
	(N01 dec(18,2),N02 dec(18,2),N03 dec(18,2),N04 dec(18,2),N05 dec(18,2),
	N06 dec(18,2),N07 dec(18,2),N08 dec(18,2),N09 dec(18,2),N10 dec(18,2),
	N11 dec(18,2),N12 dec(18,2),R01 dec(18,2),R02 dec(18,2),R03 dec(18,2),
	R04 dec(18,2),R05 dec(18,2),R06 dec(18,2),R07 dec(18,2),R08 dec(18,2),
	R09 dec(18,2),R10 dec(18,2),R11 dec(18,2),R12 dec(18,2),TTD varchar(20),
JTAHU varchar(50),NMTAHU varchar(50),NPTAHU varchar(50),PTAHU varchar(50),
JBEND varchar(50),NMBEND varchar(50),NPBEND varchar(50),PBEND varchar(50),
REK varchar(30),JNS varchar(8000),GRP varchar(6),B101 int,B102 int,B103 int,
	B104 int,B105 int,B106 int,B107 int,B108 int,B109 int,B110 int,B111 int,
	B112 int,B201 int,B202 int,B203 int,B204 int,B205 int,B206 int,B207 int,
B208 int,B209 int,B210 int,B211 int,B212 int,N101 dec(18,2),N102 dec(18,2),
N103 dec(18,2),N104 dec(18,2),N105 dec(18,2),N106 dec(18,2),N107 dec(18,2),
N108 dec(18,2),N109 dec(18,2),N110 dec(18,2),N111 dec(18,2),N112 dec(18,2),
N201 dec(18,2),N202 dec(18,2),N203 dec(18,2),N204 dec(18,2),N205 dec(18,2),
	N206 dec(18,2),N207 dec(18,2),N208 dec(18,2),N209 dec(18,2),
	N210 dec(18,2),N211 dec(18,2),N212 dec(18,2),KLP char(1)) insert into #re
	exec SP_REG_RO @idtahu,@idbend,@badan1,@pemda1,@alamat1,@telepon1,@kota1,
		@harini,@cek,'X' if left(@idtahu,1) = 'S' begin insert into #re
	exec SP_REG_RO_NON @idtahu,@idbend,@badan1,@pemda1,@alamat1,@telepon1,
		@kota1,@harini,@cek,'N' end delete from #re where
		R01+R02+R03+R04+R05+R06+R07+R08+R09+R10+R11+R12 +
		N01+N02+N03+N04+N05+N06+N07+N08+N09+N10+N11+N12 +
		B101+B102+B103+B104+B105+B106+B107+B108+B109+B110+B111+B112 +
		B201+B202+B203+B204+B205+B206+B207+B208+B209+B210+B211+B212 +
		N101+N102+N103+N104+N105+N106+N107+N108+N109+N110+N111+N112 +
		N201+N202+N203+N204+N205+N206+N207+N208+N209+N210+N211+N212 = 0
	SELECT * FROM #re ORDER BY JNS,GRP end
else if @cek = 'B' begin create table #rb
	(BL char(6),GRP int,TTD varchar(20),JTAHU varchar(50),NMTAHU varchar(50),
	NPTAHU varchar(50),PTAHU varchar(50),JBEND varchar(50),NMBEND varchar(50),
	NPBEND varchar(50),PBEND varchar(50),U23 int,N23 dec(18,2),U46 int,
	N46 dec(18,2),UAB int,NAB dec(18,2),JNS char(1)) insert into #rb
	exec SP_REG_RKP @idtahu,@idbend,@badan1,@pemda1,@alamat1,@telepon1,@kota1,
		@harini,@cek,'X' if left(@idtahu,1) = 'S' begin insert into #rb
	exec SP_REG_RKP_NON @idtahu,@idbend,@badan1,@pemda1,@alamat1,@telepon1,
		@kota1,@harini,@cek,'N' end SELECT * FROM #rb ORDER BY JNS,GRP,BL end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#re') DROP TABLE #re
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#rb') DROP TABLE #rb
commit tran;

---------------------- Maluku Utara

CREATE PROCEDURE [dbo].[SP_REKAP_SKPD]
(@idtahu varchar(4),@idbend varchar(4),@badan1 varchar(50),@pemda1 varchar(50),
@alamat1 varchar(50),@telepon1 varchar(50),@kota1 varchar(50),@awal varchar(10),
@akhir varchar(10)) AS begin tran declare @ops char(1) SET @ops = left(@idtahu,1)
SET @idtahu = replace((replace((replace(@idtahu,'S','')),'P','')),'K','')
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#end')DROP TABLE #end
DECLARE @jth varchar(50),@nmth varchar(50),@npth varchar(50),@pth varchar(50),
@jbn varchar(50),@nmbn varchar(50),@npbn varchar(50),@pbn varchar(50),@pid char(1),
@cu char(10),@ttd varchar(20) SET @pid = (select (case when (select top 1 KodeUPT
	from MsUPT where UPTID in (select top 1 UPTID from MsPegawai where PegawaiID
	= @idbend)) = (select kode_badan from vw_header) then 'A' else 'U' end))
SET @ttd = isnull((select top 1 IbuKotaKab from MsKotaProp where KotaPropID in
(select top 1 SS1 from MsUPT where UPTID in (select top 1 UPTID from MsPegawai
	where PegawaiID = @idbend))),'')
SELECT @jth=isnull(Jabatan,''),@nmth=isnull(Nama,''),@npth=isnull(NIP,''),
	@pth=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idtahu
SELECT @jbn=isnull(Jabatan,''),@nmbn=isnull(Nama,''),@npbn=isnull(NIP,''),
	@pbn=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idbend
SELECT DISTINCT BendaharaID INTO #bn FROM MsBendahara b LEFT JOIN MsPegawai p ON
	b.PegawaiID = p.PegawaiID WHERE UPTID = (select top 1 UPTID from MsPegawai
	where PegawaiID = @idbend)
SELECT * INTO #pd FROM PendataanByOmzetDtl d WHERE NoKohir IN (select distinct
	NoKohir from SetoranHist where ((right(Keterangan,6) between right(@awal,6)
	and right(@akhir,6)) and left(Keterangan,2)=left(@awal,2)))
SELECT op.WPID,j.KodeRekening AS REK,'P' AS JNS,(case when @ops='S' then
	sum(sp.JmlBayar) else (case when @ops='K' then sum(vwopskota) else
	(case when sum(vwopsprov) + sum(vwopskota) = 0 then sum(sp.JmlBayar)
	else sum(vwopsprov) end) end) end) AS INI,Keterangan AS Notice,
	j.NamaJenisPendapatan AS JP,left(TransID,1) + '1.' + jh.NamaJenisPendapatan
	+ (case when left(TransID,1) = '2' then right(TransID,1) else '' end) AS JPH,
	op.NamaBadan,OBN,vwplat INTO #pa FROM (((((SetoranHist sp LEFT JOIN
	vw_penetapanomzet op ON sp.NoKohir = op.NoKohir and sp.SubKohir = op.KohirID)
	LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = op.KodeRekening) LEFT JOIN
	MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID) LEFT JOIN #pd dtl
	ON sp.NoKohir = dtl.NoKohir) LEFT JOIN MsWPData w ON op.WPID = w.WPID) WHERE
	j.KodeRekening NOT LIKE '4.1.4%' AND j.KodeRekening NOT LIKE '4.9%' AND
	j.FlagBendaBerharga = 'S' AND ((right(Keterangan,6) between right(@awal,6)
	and right(@akhir,6)) and left(Keterangan,2)=left(@awal,2)) AND BendaharaID
	IN (select BendaharaID from #bn) GROUP BY j.KodeRekening,Keterangan,vwplat,
	op.WPID,j.NamaJenisPendapatan,jh.NamaJenisPendapatan,OBN,TransID,op.NamaBadan
SELECT op.WPID,jd.KodeRekening AS REK,'D' AS JNS,(case when @ops='S' then
	sum(JmlBayarDenda) else (case when @ops='K' then sum(vwdendaopskota) else
(case when sum(vwdendaopsprov) + sum(vwdendaopskota) = 0 then sum(JmlBayarDenda)
	else sum(vwdendaopsprov) end) end) end) AS INI,Keterangan AS Notice,
	jd.NamaJenisPendapatan AS JP,left(TransID,1) + '2.' + jd.NamaJenisPendapatan
	+ (case when left(TransID,1) = '2' then right(TransID,1) else '' end) AS JPH,
	op.NamaBadan,OBN,vwplat INTO #da FROM (((((SetoranHist sp LEFT JOIN
	vw_penetapanomzet op ON sp.NoKohir = op.NoKohir and sp.SubKohir = op.KohirID)
	LEFT JOIN MsJenisPendapatan j ON op.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda = jd.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jh ON jd.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) WHERE jd.KodeRekening NOT LIKE
	'4.1.4.07.9%' AND jd.KodeRekening LIKE '4.1.4%' AND jd.JenisPendapatanID is
	not null AND ((right(Keterangan,6) between right(@awal,6) and right(@akhir,6))
	and left(Keterangan,2)=left(@awal,2)) AND JmlBayarDenda is not null AND
	BendaharaID IN (select BendaharaID from #bn) AND JmlBayarDenda > 0
	GROUP BY op.WPID,Keterangan,OBN,jd.KodeRekening,jd.NamaJenisPendapatan,
	TransID,jh.NamaJenisPendapatan,op.NamaBadan,vwplat
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,JP,JPH,NamaBadan,vwplat,(case when OBN
	= convert(varchar,WPID) then isnull((select top 1 ObyekBadanNo + space(10) +
	'lama' from MsHistory h where h.WPID = v.WPID order by DateUpdHist desc),'')
	else OBN end) AS OBN INTO #tpa FROM #pa v
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,JP,JPH,NamaBadan,vwplat,OBN INTO #tda
	FROM #da v UPDATE #tpa SET OBN = dbo.VNP(OBN) + (case when OBN like '%lama'
	then ' nopol lama' else '' end)
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #pkb FROM #tpa p LEFT JOIN #tda d ON
	p.Notice + left(p.JPH,1) = d.Notice + left(d.JPH,1) WHERE left(p.JPH,1)='1'
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #bbn FROM #tpa p LEFT JOIN #tda d ON
	p.Notice + left(p.JPH,1) = d.Notice + left(d.JPH,1) WHERE left(p.JPH,1)='2'
SELECT isnull(b.INI,0) AS BBN,isnull(b.DENDA,0) AS BBNDENDA,p.* INTO #end FROM
	#pkb p LEFT JOIN #bbn b ON p.Notice = b.Notice union SELECT 0,0,0,'','P',0,
left(@awal,2) + substring(@awal,3,2) + right('000000'+convert(varchar,Seri),6),
'','11.PKB','','','' FROM MsSeri WHERE right('000000'+convert(varchar,Seri),6)
	NOT IN (select right(Notice,6) from #pkb) AND (Seri between
	convert(int,right(@awal,6)) and convert(int,right(@akhir,6)))
SELECT *,@jth AS JTAHU,@nmth AS NMTAHU,@npth AS NPTAHU,@pth AS PTAHU,
	@jbn AS JBEND,@nmbn AS NMBEND,@npbn AS NPBEND,@pbn AS PBEND,@ttd
	AS TTD FROM #end ORDER BY right(Notice,6)
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bn') DROP TABLE #bn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#end')DROP TABLE #end
commit tran;

CREATE PROCEDURE [dbo].[SP_REKAP_TV]
(@uptb varchar(4),@harini datetime,@cek int) AS begin tran
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#op') DROP TABLE #op
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#sh') DROP TABLE #sh
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#ben')DROP TABLE #ben
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pa') DROP TABLE #pa
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#iw') DROP TABLE #iw
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#fiw')DROP TABLE #fiw
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pd') DROP TABLE #pd
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#tpa')DROP TABLE #tpa
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#tda')DROP TABLE #tda
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#tp') DROP TABLE #tp
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pnb')DROP TABLE #pnb
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#ini')DROP TABLE #ini
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#jml')DROP TABLE #jml
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#gab')DROP TABLE #gab
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#sh2')DROP TABLE #sh2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pd2')DROP TABLE #pd2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#op2')DROP TABLE #op2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pa2')DROP TABLE #pa2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#td2')DROP TABLE #td2
SELECT BendaharaID INTO #ben FROM vw_bend WHERE UPTID IN (select UPTID from
	MsUPT where SS1 LIKE @uptb+'%') SELECT NoKohir INTO #sh FROM SetoranHist
	WHERE TglBayar = @harini AND BendaharaID IN (select * from #ben)
SELECT * INTO #pd FROM PendataanByOmzetDtl WHERE NoKohir IN (select * from #sh)
SELECT * INTO #op FROM vw_penetapanomzet WHERE NoKohir IN (select NoKohir from #pd)
SELECT WPID,j.KodeRekening AS REK,'P' AS JNS,
	(case when isnull(sum(vwopsprov),0) + isnull(sum(vwopskota),0) = 0 then
		isnull(sum(sp.JmlBayar),0) else isnull(sum(vwopsprov),0) end) AS INI,
	Keterangan AS Notice,SubKohir AS SKP,j.NamaJenisPendapatan AS JP,left(TransID,1)
	+ '1.' + jh.NamaJenisPendapatan + (case when left(TransID,1)='2' then
	right(TransID,1) else '' end) AS JPH,OBN,vwplat,TransID,sp.NoKohir INTO #pa
	FROM ((((SetoranHist sp LEFT JOIN #op op ON sp.NoKohir = op.NoKohir)
	LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = op.KodeRekening)
	LEFT JOIN MsJenisPendapatan jh ON j.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) WHERE j.KodeRekening NOT LIKE
	'4.1.4%' AND j.FlagBendaBerharga='S' AND sp.TglBayar = @harini AND sp.NoKohir
	IN (select NoKohir from #pd) AND sp.BendaharaID IN (select * from #ben) GROUP
	BY TransID,j.KodeRekening,Keterangan,vwplat,WPID,j.NamaJenisPendapatan,OBN,
	jh.NamaJenisPendapatan,SubKohir,sp.NoKohir
DELETE FROM #pd WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pa p LEFT JOIN
	NomorKohir n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID
	= s.SubKohir) WHERE NTPD is null AND right(Keterangan,8)='00000000')
DELETE FROM #pa WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
------------------------------------ BULANAN ------------------------------------
--SELECT NoKohir INTO #sh2 FROM SetoranHist WHERE month(TglBayar) = month(@harini)
--	AND year(TglBayar) = year(@harini) AND BendaharaID IN (select * from #ben)
--SELECT * INTO #pd2 FROM PendataanByOmzetDtl WHERE NoKohir IN (select * from #sh2)
--SELECT * INTO #op2 FROM vw_penetapanomzet WHERE NoKohir IN (select NoKohir from #pd2)
--SELECT isnull(sum(sp.JmlBayar),0) AS INI,SubKohir AS SKP,left(NamaJenisPendapatan,3)
--AS JP,sp.NoKohir INTO #pa2 FROM (((SetoranHist sp LEFT JOIN #op2 op ON sp.NoKohir =
--	op.NoKohir) LEFT JOIN MsJenisPendapatan j ON j.KodeRekening = op.KodeRekening)
--	LEFT JOIN #pd2 dtl ON sp.NoKohir = dtl.NoKohir) WHERE j.KodeRekening NOT LIKE
--	'4.1.4%' AND FlagBendaBerharga='S' AND month(sp.TglBayar) = month(@harini) AND
--	year(sp.TglBayar) = year(@harini) AND sp.NoKohir IN (select NoKohir from #pd2)
--	AND sp.BendaharaID IN (select * from #ben) GROUP BY j.KodeRekening,sp.NoKohir,
--	j.NamaJenisPendapatan,SubKohir
--DELETE FROM #pd2 WHERE NoKohir IN (SELECT p.NoKohir FROM ((#pa2 p LEFT JOIN
--	NomorKohir n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID
--	= s.SubKohir) WHERE NTPD is null AND right(Keterangan,8)='00000000')
--DELETE FROM #pa2 WHERE SKP IN (SELECT SKP FROM ((#pa2 p LEFT JOIN NomorKohir
--	n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
--	WHERE NTPD is null AND right(Keterangan,8)='00000000')
--SELECT isnull(sum(JmlBayarDenda),0) AS INI,SubKohir AS SKP,left(TransID,1) AS JP
--	INTO #td2 FROM ((((SetoranHist s LEFT JOIN vw_penetapanomzet o ON s.NoKohir
--= o.NoKohir) LEFT JOIN MsJenisPendapatan j ON o.UsahaBadan = j.JenisPendapatanID)
--	LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda = jd.JenisPendapatanID)
--	LEFT JOIN #pd2 d ON s.NoKohir = d.NoKohir) WHERE JmlBayarDenda > 0 AND
--	month(s.TglBayar) = month(@harini) AND year(s.TglBayar) = year(@harini)
--	AND jd.JenisPendapatanID is not null AND JmlBayarDenda is not null AND
--	s.BendaharaID IN (select * from #ben) AND jd.KodeRekening LIKE '4.1.4%'
--	GROUP BY TransID,jd.KodeRekening,SubKohir
--DELETE FROM #td2 WHERE SKP IN (SELECT SKP FROM ((#pa2 p LEFT JOIN NomorKohir
--	n ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
--	WHERE NTPD is null AND right(Keterangan,8)='00000000')
------------------------------------ BULANAN ------------------------------------
SELECT JKenaikan,p.NoKohir,SKP,p.Notice INTO #iw FROM #pa p LEFT JOIN
	vw_penetapanomzet o ON p.NoKohir = o.NoKohir WHERE JPH='31.SWDKLLJ'
	AND JKenaikan > 0 DECLARE @cu char(10),@iw dec(18,2),@fiw int
SET @iw = isnull((select sum(JKenaikan) from #iw),0)
SELECT DISTINCT Notice INTO #fiw FROM #iw
SET @fiw = isnull((select distinct count(Notice) from #fiw),0)
UPDATE #pa SET INI = INI - JKenaikan FROM #pa p LEFT JOIN #iw i ON p.SKP
	= i.SKP AND p.NoKohir = i.NoKohir WHERE JKenaikan IS NOT NULL
SELECT WPID,jd.KodeRekening AS REK,'D' AS JNS,(case when
	isnull(sum(vwdendaopsprov),0) + isnull(sum(vwdendaopskota),0) = 0 then
	isnull(sum(sp.JmlBayarDenda),0) else isnull(sum(vwdendaopsprov),0) end)
	AS INI,Keterangan AS Notice,jd.NamaJenisPendapatan AS JP,SubKohir AS SKP,
left(TransID,1)+'2.'+jd.NamaJenisPendapatan + (case when left(TransID,1)='2'
	then right(TransID,1) else '' end) AS JPH,OBN,vwplat,TransID,sp.NoKohir
INTO #tda FROM (((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir =
op.NoKohir) LEFT JOIN MsJenisPendapatan j ON op.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda = jd.JenisPendapatanID)
	LEFT JOIN MsJenisPendapatan jh ON jd.ParentID = jh.JenisPendapatanID)
	LEFT JOIN #pd d ON sp.NoKohir = d.NoKohir) WHERE sp.TglBayar = @harini AND
	JmlBayarDenda > 0 AND jd.JenisPendapatanID is not null AND JmlBayarDenda
	is not null AND sp.BendaharaID IN (select * from #ben) AND jd.KodeRekening
	LIKE '4.1.4%' GROUP BY TransID,jd.KodeRekening,Keterangan,vwplat,WPID,
	jd.NamaJenisPendapatan,OBN,jh.NamaJenisPendapatan,SubKohir,sp.NoKohir
DELETE FROM #tda WHERE SKP IN (SELECT SKP FROM ((#pa p LEFT JOIN NomorKohir n
	ON p.SKP = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir)
	WHERE NTPD is null AND right(Keterangan,8)='00000000')
SELECT REK,JNS,isnull(INI,0) AS INI,Notice,SKP,JP,JPH,TransID,NoKohir,OBN,vwplat
	INTO #tpa FROM #pa v union
SELECT REK,JNS,isnull((select top 1 JKenaikan from #iw i where i.NoKohir =
	v.NoKohir),0) AS INI,Notice,SKP,JP + ' IWKBU' AS JP,JPH,TransID,NoKohir,
	OBN,vwplat FROM #pa v WHERE NoKohir IN (select NoKohir from #iw) AND
	JPH='31.SWDKLLJ'
SELECT DISTINCT REK,JNS,INI,Notice,SKP,JP,JPH INTO #pnb FROM #tpa
	union SELECT DISTINCT REK,JNS,INI,Notice,SKP,JP,JPH FROM #tda
SELECT *,isnull((select sum(ini) from #tpa where JPH='11.PKB'),0) AS P11,
	isnull((select sum(ini) from #tpa where JPH='21.BBN-KB1'),0) AS P211,
	isnull((select sum(ini) from #tpa where JPH='21.BBN-KB2'),0) AS P212,
isnull((select sum(ini) from #tpa where JPH='31.SWDKLLJ' and JP not like '% IWKBU'),
	0) AS P31,isnull((select sum(ini) from #pnb where JPH='41.PNBP'),0) AS P41,
	isnull((select sum(ini) from #tda where JPH like '12.Denda PKB%'),0) AS D12,
isnull((select sum(ini) from #tda where JPH like '22.Denda BBN-KB%1'),0) AS D221,
isnull((select sum(ini) from #tda where JPH like '22.Denda BBN-KB%2'),0) AS D222,
	isnull((select sum(ini) from #tda where JPH='32.Denda SWDKLLJ'),0) AS D32,
	isnull((select sum(ini) from #pnb where JPH='42.Denda PNBP'),0) AS D42,isnull(
	(select sum(ini) from #tpa where JPH='33.IWKBU'),0) AS P33 INTO #tp FROM #tpa
SELECT p.*,isnull(d.INI,0) AS DENDA INTO #ini FROM #tp p LEFT JOIN #tda d ON
p.Notice +p.SKP+ left(p.JPH,1) = d.Notice +d.SKP+ left(d.JPH,1) ORDER BY REK
CREATE TABLE #jml (URUT int IDENTITY(1,1),REK varchar(100))
INSERT INTO #jml (REK) SELECT DISTINCT REK FROM #ini ORDER BY REK
SELECT URUT,i.* INTO #gab FROM #jml j LEFT JOIN #ini i ON j.REK = i.REK
DELETE FROM #gab WHERE INI+DENDA = 0 UPDATE #gab SET INI = TarifPajak,
	DENDA = (case when INI=0 then 0 else (TarifPajak / INI * DENDA) end)
	FROM #gab g LEFT JOIN #pd p ON g.NoKohir = p.NoKohir AND g.TransID
	= p.TransID WHERE JPH LIKE '4%'
UPDATE #gab SET JP = (select top 1 JP from #gab b where b.SKP = g.SKP
	and JPH like '1%') FROM #gab g WHERE JPH NOT LIKE '3%'
UPDATE #gab SET JPH = (case when g.TransID='42' then '42' else '41' end) +
	'.PNBP Biaya ' + t.Trans FROM #gab g LEFT JOIN MsTrans t ON g.TransID
	= t.TransID WHERE JPH LIKE '4%'
UPDATE #gab SET JPH = '33.IWKBU',DENDA = 0 WHERE JP LIKE '% IWKBU'
if @cek = 1 begin SELECT 1 AS Urut,'PKB' AS Judul,dbo.DSM(P11) AS Pokok,
	dbo.DSM(D12) AS Denda,dbo.DSM(P11+D12) AS Jumlah FROM #gab union
SELECT 4,'PKB & BBN-KB',dbo.DSM(P11+P211+P212),dbo.DSM(D12+D221+D222),
	dbo.DSM(P11+P211+P212+D12+D221+D222) FROM #gab union
SELECT 2,'BBN-KB I',dbo.DSM(P211),dbo.DSM(D221),dbo.DSM(P211+D221) FROM #gab union
SELECT 3,'BBN-KB II',dbo.DSM(P212),dbo.DSM(D222),dbo.DSM(P212+D222) FROM #gab union
SELECT 5,'Jasa Raharja',dbo.DSM(P31+@iw),dbo.DSM(D32),dbo.DSM(P31+@iw+D32)FROM #gab
union SELECT 6,'PNBP POLRI',dbo.DSM(P41),dbo.DSM(D42),dbo.DSM(P41+D42) FROM #gab
union SELECT 7,'TOTAL',dbo.DSM(P11+P211+P212+P31+@iw+P41),dbo.DSM(D12+
	D221+D222+D32+D42),dbo.DSM(P11+P211+P212+P31+@iw+P41+D12+D221+D222+
	D32+D42) FROM #gab ORDER BY Urut end else begin
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#jk') DROP TABLE #jk
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#tv') DROP TABLE #tv
SELECT DISTINCT OBN,substring(JP,5,1)AS JP INTO #jk FROM #gab WHERE left(JP,3)='PKB'
SELECT (case when JPH='11.PKB' then JP else (select top 1 JP from #gab a where a.SKP
	= g.SKP and a.JPH='11.PKB') end) AS JP,(case when JPH='11.PKB' then URUT else
	(select top 1 URUT from #gab a where a.SKP = g.SKP and a.JPH='11.PKB') end) AS
	Urut,(case when JPH='11.PKB' then REK else (select top 1 REK from #gab a where
	a.SKP = g.SKP and a.JPH='11.PKB') end) AS R2,INI,DENDA INTO #tv FROM #gab g
UPDATE #tv SET JP = left(replace(JP,'PKB ',''),1) UPDATE #tv SET JP = JP + (case
when JP='A' then 'Sedan, Jeep, Minibus' else (case when JP='D' then 'Alat Berat'
	else (case when JP='C' then 'Truck, Pick Up' else (case when JP='B' then
	'Bus, Microbus' else 'Sepeda Motor' end) end) end) end),Urut = (case when
	JP='A' then 1 else (case when JP='B' then 2 else (case when JP='C' then 3
	else (case when JP='D' then 4 else 5 end) end) end) end)
SELECT DISTINCT Urut,substring(JP,2,50) AS Judul,dbo.DSM((select sum(DENDA) +
	sum(INI) from #tv v where v.JP = t.JP)) AS Jml,dbo.DSM((select count(OBN)
	from #jk j where j.JP = left(t.JP,1))) AS JK FROM #tv t
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#jk') DROP TABLE #jk
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#tv') DROP TABLE #tv end
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#op') DROP TABLE #op
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#sh') DROP TABLE #sh
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#ben')DROP TABLE #ben
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pa') DROP TABLE #pa
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#iw') DROP TABLE #iw
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#fiw')DROP TABLE #fiw
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pd') DROP TABLE #pd
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#tpa')DROP TABLE #tpa
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#tda')DROP TABLE #tda
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#tp') DROP TABLE #tp
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pnb')DROP TABLE #pnb
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#ini')DROP TABLE #ini
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#jml')DROP TABLE #jml
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#gab')DROP TABLE #gab
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#sh2')DROP TABLE #sh2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pd2')DROP TABLE #pd2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#op2')DROP TABLE #op2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#pa2')DROP TABLE #pa2
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#td2')DROP TABLE #td2
commit tran;

CREATE PROCEDURE [dbo].[SP_REKAP_TV_HIT]
(@uptb varchar(4),@T int) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#op') DROP TABLE #op
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sh') DROP TABLE #sh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jp') DROP TABLE #jp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pdh')DROP TABLE #pdh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pah')DROP TABLE #pah
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#dah')DROP TABLE #dah
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gbh')DROP TABLE #gbh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jmh')DROP TABLE #jmh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#edh')DROP TABLE #edh
SELECT NoKohir,JmlBayar,JmlBayarDenda,TglBayar INTO #sh FROM SetoranHist WHERE BendaharaID IN
	(select BendaharaID from vw_bend where UPTID in (select UPTID from MsUPT where SS1 like
	@uptb+'%')) AND year(TglBayar) = @T AND NoKohir IN (select NoKohir from PenetapanByOmzet
	where ObyekBadanID in (select ObyekBadanID from vw_rekwp where KodeRekening like '4.1%'))
SELECT NoKohir INTO #pdh FROM PendataanByOmzetDtl WHERE NoKohir IN (select NoKohir from #sh)
SELECT o.ObyekBadanID,OBN,Jenis,KodeRekening,UsahaBadan,KohirID,NoKohir INTO #op FROM
	PenetapanByOmzet o LEFT JOIN vw_rekwp v ON o.ObyekBadanID = v.ObyekBadanID WHERE
	NoKohir IN (select NoKohir from #pdh) AND KodeRekening LIKE '4.1%'
DELETE FROM #pdh WHERE NoKohir IN (SELECT s.NoKohir FROM ((#pdh p LEFT JOIN SetoranHist s
	ON p.NoKohir = s.NoKohir) LEFT JOIN NomorKohir n ON s.SubKohir = n.KohirID) WHERE NTPD
	is null AND right(Keterangan,8)='00000000')
DELETE FROM #op WHERE KohirID IN (SELECT s.SubKohir FROM ((#op p LEFT JOIN NomorKohir n ON
	p.KohirID = n.KohirID) LEFT JOIN SetoranHist s ON n.KohirID = s.SubKohir) WHERE NTPD
	is null AND right(Keterangan,8)='00000000')
SELECT KodeRekening,Jenis,sum(s.JmlBayar) AS INI,OBN,convert(varchar,year(s.TglBayar)) +
	right('0'+convert(varchar,month(s.TglBayar)),2) AS BL INTO #pah FROM ((#op o LEFT JOIN
	#sh s ON o.NoKohir = s.NoKohir) LEFT JOIN #pdh d ON s.NoKohir = d.NoKohir) GROUP BY
	OBN,KodeRekening,s.TglBayar,Jenis
SELECT j.JenisPendapatanID,j.KodeRekening,j.NamaJenisPendapatan AS JNS,m.KodeRekening AS REK,
	m.JenisPendapatanID AS JPID INTO #jp FROM MsJenisPendapatan j LEFT JOIN MsJenisPendapatan
	m ON j.RekeningDenda = m.JenisPendapatanID WHERE j.KodeRekening LIKE '4.1%'
SELECT j.KodeRekening,JNS,sum(JmlBayarDenda) AS INI,OBN,convert(varchar,year(s.TglBayar)) +
	right('0'+convert(varchar,month(s.TglBayar)),2) AS BL INTO #dah FROM (((#op v LEFT JOIN
	#sh s ON v.NoKohir = s.NoKohir) LEFT JOIN #jp j ON v.UsahaBadan = j.JenisPendapatanID)
	LEFT JOIN #pdh d ON s.NoKohir = d.NoKohir) WHERE REK NOT LIKE '4.1.4.07.9%' AND REK
	LIKE '4.1.4%' AND JPID is not null AND JmlBayarDenda is not null AND JmlBayarDenda > 0
	GROUP BY j.KodeRekening,OBN,s.TglBayar,JNS
SELECT left(KodeRekening,11) AS REK,'P' AS JNS,sum(INI) AS INI,OBN,BL,Jenis INTO #gbh
	FROM #pah GROUP BY KodeRekening,OBN,BL,Jenis union SELECT left(KodeRekening,11),
	'D',sum(INI),OBN,BL,JNS FROM #dah GROUP BY OBN,BL,KodeRekening,JNS
SELECT REK,sum(INI) AS NIL,BL INTO #jmh FROM #gbh GROUP BY REK,BL
CREATE TABLE #rk (BL char(6))  INSERT INTO #rk SELECT convert(varchar,@T)+'01'
	union SELECT convert(varchar,@T)+'02'union SELECT convert(varchar,@T)+'03'
	union SELECT convert(varchar,@T)+'04'union SELECT convert(varchar,@T)+'05'
	union SELECT convert(varchar,@T)+'06'union SELECT convert(varchar,@T)+'07'
	union SELECT convert(varchar,@T)+'08'union SELECT convert(varchar,@T)+'09'
	union SELECT convert(varchar,@T)+'10'union SELECT convert(varchar,@T)+'11'
	union SELECT convert(varchar,@T)+'12'
SELECT DISTINCT r.BL,isnull(g.REK,'') AS REK,isnull(NIL,0) AS NIL INTO #edh FROM ((#rk r
	LEFT JOIN #gbh g ON r.BL = g.BL) LEFT JOIN #jmh j ON r.BL = j.BL AND g.REK = j.REK)
SELECT DISTINCT right(BL,2) AS BL,isnull((select sum(NIL) from #edh a where a.BL = e.BL),0)
	AS JML,left(BL,4) AS TH FROM #edh e union SELECT DISTINCT '',isnull((select sum(NIL)
	from #edh),0),left(BL,4) FROM #edh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#op') DROP TABLE #op
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sh') DROP TABLE #sh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jp') DROP TABLE #jp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pdh')DROP TABLE #pdh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pah')DROP TABLE #pah
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#dah')DROP TABLE #dah
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gbh')DROP TABLE #gbh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jmh')DROP TABLE #jmh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#rk') DROP TABLE #rk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#edh')DROP TABLE #edh
commit tran;

CREATE PROCEDURE [dbo].[SP_REKAP_TV_THN]
(@uptb varchar(4),@cek int,@harini datetime) AS begin tran DECLARE @T int
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ta') DROP TABLE #ta
SET @T = year(@harini) CREATE TABLE #ta (B varchar(2),J dec(18,2),T char(4))
INSERT INTO #ta (B,J,T) exec SP_REKAP_TV_HIT @uptb,@T SET @T = @T-1
INSERT INTO #ta (B,J,T) exec SP_REKAP_TV_HIT @uptb,@T SET @T = @T-1
INSERT INTO #ta (B,J,T) exec SP_REKAP_TV_HIT @uptb,@T
IF @cek = 1 BEGIN SELECT (case when a.B='' then 13 else convert(int,a.B) end) AS Urut,
	(case when a.B='' then '' else upper(left(dbo.TGL(convert(datetime,a.B+'/1/'+a.T),
		'C'),3)) end) AS Bln,(select c.J from #ta c where c.B = a.B and c.T = @T) AS
	Jml1,@T AS T1,(select c.J from #ta c where c.B = a.B and c.T = @T+1) AS Jml2,@T+1
	AS T2,(select c.J from #ta c where c.B = a.B and c.T = @T+2) AS Jml3,@T+2 AS T3,
	(CASE WHEN (case when a.J > 0 then convert(dec(18,2),b.J/a.J * 100) else 0 end)
		>= 100 THEN '' ELSE '<font color="#cd0000">' END) + dbo.DSM((case when a.J
		> 0 then convert(dec(18,2),b.J/a.J * 100) else 0 end)) +
	(CASE WHEN (case when a.J > 0 then convert(dec(18,2),b.J/a.J * 100) else 0 end)
		>= 100 THEN '' ELSE '</font>' END) AS Psn FROM #ta a LEFT JOIN #ta b ON a.B
		= b.B WHERE a.T = @T+1 AND b.T = @T+2 ORDER BY Urut END
ELSE BEGIN DECLARE @q nvarchar(4000)
SET @q = 'SELECT B AS Urut,left(dbo.TGL(convert(datetime,B+''/01/''+T),''C''),3)AS Bln,
(select b.J from #ta b where b.B=a.B and b.T='''+convert(varchar,@T)+''')  AS [TAHUN 2016],
(select b.J from #ta b where b.B=a.B and b.T='''+convert(varchar,@T)+'''+1)AS [TAHUN 2017],
(select b.J from #ta b where b.B=a.B and b.T='''+convert(varchar,@T)+'''+2)AS [TAHUN 2018],
''PKB & BBN-KB ''+'''+convert(varchar,@T)+'''+'' - ''+'''+convert(varchar,@T+2)+''' AS J1,
isnull((select replace(Kota,''Kabupaten '','''') from MsKotaProp where KotaPropID = '''+
@uptb +'''),(select ''Provinsi ''+ namaprop from vw_header)) AS J2 FROM #ta a WHERE T = '
+ convert(varchar,@T)+' AND B NOT IN ('''',''13'')' exec sys.sp_executesql @q END
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#ta') DROP TABLE #ta
commit tran;

CREATE PROCEDURE [dbo].[SP_REKON]
(@pd char(5),@jns char(3),@tgl datetime) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#rkn') DROP TABLE #rkn
create table #rkn (TGL date,WIL varchar(50),RP varchar(50)) declare @pi date
declare cu cursor for select distinct TglBayar from PenetapanByOmzet where
year(TglBayar)=year(@tgl) and month(TglBayar)=month(@tgl) order by TglBayar
open cu fetch next from cu into @pi while @@fetch_status = 0 begin
insert into #rkn exec SP_REKON_TGL @pd,@jns,@pi fetch next from cu into @pi end
close cu deallocate cu select *,@jns AS JNS from #rkn order by TGL
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#rkn') DROP TABLE #rkn
commit tran;

CREATE PROCEDURE [dbo].[SP_REKON_ALL]
(@pd char(5),@tgl datetime) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#rkn') DROP TABLE #rkn
create table #rkn (TGL date,WIL varchar(50),RP varchar(50),JNS char(3)) declare @pi
date declare cu cursor for select distinct TglBayar from PenetapanByOmzet where
year(TglBayar) = year(@tgl) and month(TglBayar) = month(@tgl) order by TglBayar
open cu fetch next from cu into @pi while @@fetch_status = 0 begin insert into #rkn
exec SP_REKON_ALL_TGL @pd,'PKB',@pi insert into #rkn exec SP_REKON_ALL_TGL @pd,'BBN',@pi
fetch next from cu into @pi end close cu deallocate cu select * from #rkn order by TGL
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#rkn') DROP TABLE #rkn
commit tran;

CREATE PROCEDURE [dbo].[SP_REKON_ALL_TGL]
(@pd char(5),@jns char(3),@tgl date) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab') DROP TABLE #tab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#kid') DROP TABLE #kid
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#wil') DROP TABLE #wil
DECLARE @00 dec(18,0),@01 dec(18,0),@02 dec(18,0),@03 dec(18,0),@04 dec(18,0),@05
dec(18,0),@06 dec(18,0),@07 dec(18,0),@08 dec(18,0),@71 dec(18,0),@72 dec(18,0)
SELECT @01=RP FROM dbo.BPD(@tgl,@jns,8201,@pd)SELECT @02=RP FROM dbo.BPD(@tgl,@jns,8202,@pd)
SELECT @03=RP FROM dbo.BPD(@tgl,@jns,8203,@pd)SELECT @04=RP FROM dbo.BPD(@tgl,@jns,8204,@pd)
SELECT @05=RP FROM dbo.BPD(@tgl,@jns,8205,@pd)SELECT @06=RP FROM dbo.BPD(@tgl,@jns,8206,@pd)
SELECT @07=RP FROM dbo.BPD(@tgl,@jns,8207,@pd)SELECT @08=RP FROM dbo.BPD(@tgl,@jns,8208,@pd)
SELECT @71=RP FROM dbo.BPD(@tgl,@jns,8271,@pd)SELECT @72=RP FROM dbo.BPD(@tgl,@jns,8272,@pd)
CREATE TABLE #tab (JENIS varchar(50),RP dec(18,2)) INSERT INTO #tab
SELECT @jns+' '+ vwopsid +' '+@pd AS JENIS,(case when left(@pd,1)='P'
	then sum(vwopsprov) else sum(vwdendaopsprov) end) +
(case when vwopsid=8271 then isnull(@71,0)else(case when vwopsid=8272 then isnull(@72,0)else
(case when vwopsid=8201 then isnull(@01,0)else(case when vwopsid=8202 then isnull(@02,0)else
(case when vwopsid=8203 then isnull(@03,0)else(case when vwopsid=8204 then isnull(@04,0)else
(case when vwopsid=8205 then isnull(@05,0)else(case when vwopsid=8206 then isnull(@06,0)else
(case when vwopsid=8207 then isnull(@07,0)else(case when vwopsid=8208 then isnull(@08,0)else
	0 end) end) end) end) end) end) end) end) end) end) AS RP FROM vw_penetapanomzet
	WHERE vwopsid <> '0000' and TglBayar = @tgl and left(Jenis,3) = @jns and KohirID
	not in (select KohirID from NomorKohir where NTPD is null) and vwopsid <> 8200
	GROUP BY left(Jenis,3),vwopsid ORDER BY left(Jenis,3),vwopsid
create table #kid(id int identity(1,1),KID varchar(10))
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8201,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8202,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8203,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8204,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8205,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8206,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8207,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8208,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8271,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8272,@pd)
SELECT isnull(NmLokasiKend,'---') AS WIL,(case when left(@pd,1)='P' then sum(vwopsprov)
	else sum(vwdendaopsprov) end) AS RP INTO #wil FROM vw_penetapanomzet WHERE vwopsid
	= '8200' and vwopsid <> '0000' and KohirID not in (select KohirID from NomorKohir
	where NTPD is null) and KohirID not in (select KID from #kid) and TglBayar = @tgl
	and left(Jenis,3) = @jns GROUP BY NmLokasiKend SELECT @tgl AS TGL,WIL,dbo.DSM(RP)
	AS RP,@jns AS JNS FROM #wil WHERE RP > 0 ORDER BY TGL,WIL
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab') DROP TABLE #tab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#kid') DROP TABLE #kid
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#wil') DROP TABLE #wil
commit tran;

CREATE PROCEDURE [dbo].[SP_REKON_TGL]
(@pd char(5),@jns char(3),@tgl date) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab') DROP TABLE #tab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#kid') DROP TABLE #kid
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#wil') DROP TABLE #wil
DECLARE @00 dec(18,0),@01 dec(18,0),@02 dec(18,0),@03 dec(18,0),@04 dec(18,0),@05
dec(18,0),@06 dec(18,0),@07 dec(18,0),@08 dec(18,0),@71 dec(18,0),@72 dec(18,0)
SELECT @01=RP FROM dbo.BPD(@tgl,@jns,8201,@pd)SELECT @02=RP FROM dbo.BPD(@tgl,@jns,8202,@pd)
SELECT @03=RP FROM dbo.BPD(@tgl,@jns,8203,@pd)SELECT @04=RP FROM dbo.BPD(@tgl,@jns,8204,@pd)
SELECT @05=RP FROM dbo.BPD(@tgl,@jns,8205,@pd)SELECT @06=RP FROM dbo.BPD(@tgl,@jns,8206,@pd)
SELECT @07=RP FROM dbo.BPD(@tgl,@jns,8207,@pd)SELECT @08=RP FROM dbo.BPD(@tgl,@jns,8208,@pd)
SELECT @71=RP FROM dbo.BPD(@tgl,@jns,8271,@pd)SELECT @72=RP FROM dbo.BPD(@tgl,@jns,8272,@pd)
CREATE TABLE #tab (JENIS varchar(50),RP dec(18,2)) INSERT INTO #tab
SELECT @jns+' '+ vwopsid +' '+@pd AS JENIS,(case when left(@pd,1)='P'
	then sum(vwopsprov) else sum(vwdendaopsprov) end) +
(case when vwopsid=8271 then isnull(@71,0)else(case when vwopsid=8272 then isnull(@72,0)else
(case when vwopsid=8201 then isnull(@01,0)else(case when vwopsid=8202 then isnull(@02,0)else
(case when vwopsid=8203 then isnull(@03,0)else(case when vwopsid=8204 then isnull(@04,0)else
(case when vwopsid=8205 then isnull(@05,0)else(case when vwopsid=8206 then isnull(@06,0)else
(case when vwopsid=8207 then isnull(@07,0)else(case when vwopsid=8208 then isnull(@08,0)else
	0 end) end) end) end) end) end) end) end) end) end) AS RP FROM vw_penetapanomzet
	WHERE vwopsid <> '0000' and TglBayar = @tgl and left(Jenis,3) = @jns and KohirID
	not in (select KohirID from NomorKohir where NTPD is null) and vwopsid <> 8200
	GROUP BY left(Jenis,3),vwopsid ORDER BY left(Jenis,3),vwopsid
create table #kid(id int identity(1,1),KID varchar(10))
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8201,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8202,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8203,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8204,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8205,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8206,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8207,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8208,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8271,@pd)
insert into #kid(KID) SELECT KID FROM dbo.BPDET(@tgl,@jns,8272,@pd)
SELECT isnull(NmLokasiKend,isnull((select top 1 (select top 1 (select top 1 Singkat
	from MsKotaProp u where u.KotaPropID = k.KotaPropID) from MsKecamatan k where
	KecamatanID = KecamatanBadan) from vw_history h where h.WPID = o.WPID order by
	DateUpdHist),'---')) AS WIL,(case when left(@pd,1)='P' then sum(vwopsprov) else
	sum(vwdendaopsprov) end) AS RP INTO #wil FROM vw_penetapanomzet o
	WHERE vwopsid = 8200 and vwopsid <> '0000' and KohirID not in (select KohirID
	from NomorKohir where NTPD is null) and KohirID not in (select KID from #kid)
	and TglBayar = @tgl and left(Jenis,3) = @jns GROUP BY NmLokasiKend
SELECT @tgl AS TGL,WIL,dbo.DSM(RP) AS RP FROM #wil WHERE RP > 0 ORDER BY TGL,WIL
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tab') DROP TABLE #tab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#kid') DROP TABLE #kid
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#wil') DROP TABLE #wil
commit tran;

CREATE PROCEDURE [dbo].[SP_SIMDA]
(@th int,@b2 int,@id varchar(10)) AS DECLARE @nosts varchar(50),
@b1 int SELECT @nosts = NoSTS FROM SetoranUPTHdr WHERE HeaderID = @id
SET @b1 = 1 if @b2=0 begin SET @b2 = 12 end else begin SET @b1 = @b2 end
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sn') DROP TABLE #sn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sh') DROP TABLE #sh
CREATE TABLE #sn (NoSTS varchar(50),REK varchar(30),JML dec(18,2),Tahun int)
if @nosts = '' begin
/*DELETE FROM [SIMDASAM].[db_malut_2020_STS].[dbo].TrxBukti WHERE convert(varchar,Tahun)
	+ convert(varchar,Jns_Bukti) + No_Bukti IN (select convert(varchar,year(TglSetoran))
	+ '3' + NoSTS from SetoranUPTHdr h where (month(TglSetoran) between @b1 and @b2) AND
	year(TglSetoran)=@th AND (select count(DetailID) from SetoranUPTDtl d where d.HeaderID
	= h.HeaderID) > 0) INSERT INTO [SIMDASAM].[db_malut_2020_STS].[dbo].TrxBukti*/
SELECT DISTINCT year(TglSetoran) AS Tahun,3 AS JnsBukti,upper(NoSTS) AS NoBukti,
	(select convert(int,left(KodeSKPD,1)) from MsUPT u where u.UPTID = h.UPTID) AS Urus,
	(select convert(int,substring(KodeSKPD,2,1))from MsUPT u where u.UPTID = h.UPTID) AS Bid,
	(select convert(int,substring(KodeSKPD,3,1))from MsUPT u where u.UPTID = h.UPTID) AS Unit,
	(select convert(int,substring(KodeSKPD,4,2))from MsUPT u where u.UPTID = h.UPTID) AS Sub,
	TglSetoran,(select top 1 (select convert(int,AlamatBank) from MsBank b where b.BankID =
	e.BankID) from MsBendahara e where e.BendaharaID = h.BendaharaID) AS KdBank,(select 'STS '
	+ upper(SingkatUPT) from MsUPT u where u.UPTID = h.UPTID) AS Ket,'' AS Nama,'' AS Almt,
	isnull((select upper(Nama) from vw_bend b where b.BendaharaID = h.BendaharaID),'') AS Nm,
	isnull((select replace((replace((replace(NIP,' ','')),'.','')),'-','') from vw_bend b
		where b.BendaharaID = h.BendaharaID),'') AS Np,isnull((select upper(Jabatan) from
		vw_bend b where b.BendaharaID = h.BendaharaID),'') AS Jb,0 AS Ketetapan,2 AS SKPD,
	(select count(DetailID) from SetoranUPTDtl d where d.HeaderID = h.HeaderID) AS JRin,
	'' AS SP2D FROM SetoranUPTHdr h WHERE (month(TglSetoran) between @b1 and @b2) AND
	(select count(DetailID) from SetoranUPTDtl d where d.HeaderID = h.HeaderID) > 0
	AND year(TglSetoran)=@th ORDER BY TglSetoran
INSERT INTO #sn SELECT NoSTS,KodeRekening,JmlSetoran,year(TglSetoran) FROM ((SetoranUPTHdr
	h LEFT JOIN SetoranUPTDtl d ON h.HeaderID = d.HeaderID) LEFT JOIN MsJenisPendapatan j
	ON d.JenisPendapatanID = j.JenisPendapatanID) WHERE year(TglSetoran)=@th AND
	(month(TglSetoran) between @b1 and @b2) ORDER BY NoSTS,KodeRekening end else begin
DELETE FROM [SIMDASAM].[db_malut_2022_STS].[dbo].[TrxBukti] WHERE No_Bukti=@nosts
INSERT INTO [SIMDASAM].[db_malut_2022_STS].[dbo].[TrxBukti]
SELECT DISTINCT year(TglSetoran) AS Tahun,3 AS JnsBukti,upper(NoSTS) AS NoBukti,
	(select convert(int,left(KodeSKPD,1)) from MsUPT u where u.UPTID = h.UPTID) AS Urus,
	(select convert(int,substring(KodeSKPD,2,1))from MsUPT u where u.UPTID = h.UPTID) AS Bid,
	(select convert(int,substring(KodeSKPD,3,1))from MsUPT u where u.UPTID = h.UPTID) AS Unit,
	(select convert(int,substring(KodeSKPD,4,2))from MsUPT u where u.UPTID = h.UPTID) AS Sub,
	TglSetoran,(select top 1 (select convert(int,AlamatBank) from MsBank b where b.BankID =
	e.BankID) from MsBendahara e where e.BendaharaID = h.BendaharaID) AS KdBank,(select 'STS '
	+ upper(SingkatUPT) from MsUPT u where u.UPTID = h.UPTID) AS Ket,'' AS Nama,'' AS Almt,
	isnull((select upper(Nama) from vw_bend b where b.BendaharaID = h.BendaharaID),'') AS Nm,
	isnull((select replace((replace((replace(NIP,' ','')),'.','')),'-','') from vw_bend b
		where b.BendaharaID = h.BendaharaID),'') AS Np,isnull((select upper(Jabatan) from
		vw_bend b where b.BendaharaID = h.BendaharaID),'') AS Jb,0 AS Ketetapan,2 AS SKPD,
	(select count(DetailID) from SetoranUPTDtl d where d.HeaderID = h.HeaderID) AS JRin,
	'' AS SP2D FROM SetoranUPTHdr h WHERE NoSTS = @nosts
INSERT INTO #sn SELECT NoSTS,KodeRekening,JmlSetoran,year(TglSetoran) FROM ((SetoranUPTHdr
	h LEFT JOIN SetoranUPTDtl d ON h.HeaderID = d.HeaderID) LEFT JOIN MsJenisPendapatan j
	ON d.JenisPendapatanID = j.JenisPendapatanID) WHERE NoSTS = @nosts end
CREATE TABLE #sh (urut int,STS varchar(50),REK varchar(50),RP dec(18,2),Tahun int)
DECLARE @sts varchar(50) DECLARE cst CURSOR FOR select NoSTS from #sn
OPEN cst FETCH NEXT FROM cst INTO @sts while @@fetch_status = 0 begin
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
CREATE TABLE #st (urut int identity(1,1),STS varchar(50),REK varchar(50),RP dec(18,2),
Tahun int) insert into #st (STS,REK,RP,Tahun) select NoSTS,REK,JML,Tahun from #sn s
where NoSTS=@sts insert into #sh (urut,STS,REK,RP,Tahun) select urut,STS,REK,RP,Tahun
from #st DROP TABLE #st FETCH NEXT FROM cst INTO @sts end CLOSE cst DEALLOCATE cst
UPDATE #sh SET REK = REKSIMDA FROM #sh s LEFT JOIN MATANGD m ON s.REK = m.KDPER
INSERT INTO [SIMDASAM].[db_malut_2022_STS].[dbo].[TrxBukti_Rinc]
SELECT DISTINCT Tahun,3 AS Jns,upper(STS) AS NoBukti,urut AS NoID,4 AS R1,1 AS R2,
	convert(int,substring(REK,3,1)) AS R3,(case when substring(REK,3,1)='4' then
convert(int,substring(REK,4,2)) else convert(int,substring(REK,4,len(REK)-4)) end)
	AS R4,(case when substring(REK,3,1)='4' then convert(int,substring(REK,6,2))
	else convert(int,right(REK,1)) end) AS R5,RP,'' AS Ket FROM #sh WHERE REK IS
	NOT NULL ORDER BY NoBukti
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sn') DROP TABLE #sn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#sh') DROP TABLE #sh;

CREATE PROCEDURE [dbo].[SP_SIMDA_SKBP]
(@th int,@b2 int,@jns int) AS
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#un') DROP TABLE #un
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#us') DROP TABLE #us
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#uh') DROP TABLE #uh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ud') DROP TABLE #ud
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra')DROP TABLE #pra
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#uh2')DROP TABLE #uh2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ud2')DROP TABLE #ud2
DECLARE @b1 int,@dp char(11),@db char(11) SET @dp='4.1.4.07.13' SET @db='4.1.4.07.14'
SET @b1 = 1 if @b2=0 begin SET @b2 = 12 end else begin SET @b1 = @b2 end
SELECT * INTO #pd FROM PendataanByOmzetDtl d WHERE NoKohir IN (select NoKohir from
	SetoranHist where (month(TglBayar) between @b1 and @b2) AND year(TglBayar)=@th)
SELECT op.WPID,j.KodeRekening AS REK,'P' AS JNS,sum(sp.JmlBayar) AS INI,Keterangan
	AS NTC,BendaharaID AS BID,OwnerSKR AS OWN,SubKohir AS SKP,left(TransID,1)+'1.'
	+ jh.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1)
	else '' end) AS JPH,vwau,op.NamaBadan,OBN,vwplat,sp.TglBayar,TglPenetapan,MasaAkhir
	INTO #pa FROM (((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
	= op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON
	j.KodeRekening = op.KodeRekening) LEFT JOIN MsJenisPendapatan jh ON j.ParentID
	= jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir) LEFT
	JOIN MsWPData w ON op.WPID = w.WPID) WHERE j.KodeRekening NOT LIKE '4.1.4%'
	AND j.KodeRekening NOT LIKE '4.9%' AND (month(sp.TglBayar) between @b1 and @b2)
	AND year(sp.TglBayar)=@th AND j.FlagBendaBerharga='S' GROUP BY op.WPID,MasaAkhir,
	j.KodeRekening,Keterangan,SubKohir,TransID,j.NamaJenisPendapatan,BendaharaID,vwau,
	vwplat,OwnerSKR,OBN,op.NamaBadan,TglPenetapan,jh.NamaJenisPendapatan,sp.TglBayar
SELECT op.WPID,jd.KodeRekening AS REK,'D' AS JNS,sum(sp.JmlBayarDenda) AS INI,Keterangan
	AS NTC,BendaharaID AS BID,OwnerSKR AS OWN,SubKohir AS SKP,left(TransID,1)+'2.'
	+ jd.NamaJenisPendapatan + (case when left(TransID,1)='2' then right(TransID,1)
	else '' end) AS JPH,vwau,op.NamaBadan,OBN,vwplat,sp.TglBayar,TglPenetapan,MasaAkhir
	INTO #da FROM (((((SetoranHist sp LEFT JOIN vw_penetapanomzet op ON sp.NoKohir
	= op.NoKohir AND sp.SubKohir = op.KohirID) LEFT JOIN MsJenisPendapatan j ON
op.UsahaBadan = j.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jd ON j.RekeningDenda
	= jd.JenisPendapatanID) LEFT JOIN MsJenisPendapatan jh ON jd.ParentID =
	jh.JenisPendapatanID) LEFT JOIN #pd dtl ON sp.NoKohir = dtl.NoKohir)
	WHERE jd.KodeRekening LIKE '4.1.4%' AND jd.KodeRekening NOT LIKE '4.1.4.07.9%'
	AND jd.JenisPendapatanID is not null AND JmlBayarDenda > 0 AND JmlBayarDenda is
	not null AND (month(sp.TglBayar) between @b1 and @b2) AND year(sp.TglBayar)=@th
	GROUP BY sp.TglBayar,op.WPID,vwplat,Keterangan,SubKohir,OBN,jd.KodeRekening,
	jd.NamaJenisPendapatan,TglPenetapan,jh.NamaJenisPendapatan,vwau,op.NamaBadan,
	TransID,MasaAkhir,OwnerSKR,BendaharaID
SELECT REK,JNS,isnull(INI,0) AS INI,NTC,BID,OWN,SKP,JPH,NamaBadan,(case when OBN =
	convert(varchar,WPID) then isnull((select top 1 vw_al_usaha from vw_history h
	where h.WPID = v.WPID order by DateUpdHist desc),'') else vwau end) AS vwau,
	TglBayar,TglPenetapan,MasaAkhir,vwplat,(case when OBN = convert(varchar,WPID)
	then isnull((select top 1 ObyekBadanNo + space(10) + 'lama' from MsHistory h
		where h.WPID = v.WPID order by DateUpdHist desc),'') else OBN end) AS OBN
	INTO #tpa FROM #pa v
SELECT REK,JNS,isnull(INI,0) AS INI,NTC,BID,OWN,SKP,JPH,NamaBadan,vwau,TglBayar,
	TglPenetapan,MasaAkhir,vwplat,OBN INTO #tda FROM #da v UPDATE #tpa SET OBN =
	dbo.VNP(OBN) + (case when OBN like '%lama' then ' nopol lama' else '' end)
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #pkb FROM #tpa p LEFT JOIN #tda d ON p.NTC
	+ p.SKP + left(p.JPH,1) = d.NTC + d.SKP + left(d.JPH,1) WHERE left(p.JPH,1)='1'
SELECT isnull(d.INI,0) AS DENDA,p.* INTO #bbn FROM #tpa p LEFT JOIN #tda d ON p.NTC
	+ p.SKP + left(p.JPH,1) = d.NTC + d.SKP + left(d.JPH,1) WHERE left(p.JPH,1)='2'
SELECT left(REK,11) AS REK,(case when DENDA > 0 then @dp else '' end) AS REKDEN,INI
	AS POKOK,DENDA,NTC + (case when right(NTC,8)='00000000' then '/'+OBN else '' end)
	AS NTC,BID,OWN,SKP,left(NamaBadan,50) AS Nama,left(upper(vwau),255) AS Alamat,
	TglBayar,TglPenetapan AS TglTetap,OBN +' ('+ (case when vwplat='K' then 'Umum'
	else (case when vwplat='H' then 'Pribadi' else 'Pemerintah' end) end) + ')' AS
	Keterangan,'P' AS jns INTO #pra FROM #pkb union
SELECT left(REK,11),(case when isnull(DENDA,0) > 0 then @db else '' end),INI,DENDA,
	NTC + (case when right(NTC,8)='00000000' then '/'+OBN else '' end),BID,OWN,SKP,
	left(NamaBadan,50),left(upper(vwau),255),TglBayar,TglPenetapan,OBN + ' (' +
	(case when vwplat='K' then 'Umum' else (case when vwplat='H' then 'Pribadi'
	else 'Pemerintah' end) end) + ')','B' FROM #bbn
IF @jns = 1 BEGIN
	SELECT DISTINCT NTC,REK,jns,POKOK AS RP,NTC+REK+jns AS GAB,year(TglBayar) AS Tahun
		INTO #un FROM #pra union SELECT DISTINCT NTC,REKDEN,jns,DENDA,NTC+REKDEN+jns,
		year(TglBayar) FROM #pra WHERE REKDEN <> '' ORDER BY NTC,REK
	CREATE TABLE #uh (urut int,NTC varchar(50),REK varchar(50),jns char(1),RP dec(18,2),
		Tahun int) DECLARE @ntc varchar(50) DECLARE cur CURSOR FOR select NTC from #un
		OPEN cur FETCH NEXT FROM cur INTO @ntc while @@fetch_status = 0 begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ut') DROP TABLE #ut
	CREATE TABLE #ut (urut int identity(1,1),NTC varchar(50),REK varchar(50),jns char(1),
		RP dec(18,2),Tahun int) insert into #ut select NTC,REK,jns,RP,Tahun from #un
		where NTC=@ntc insert into #uh select urut,NTC,REK,jns,RP,Tahun from #ut
		DROP TABLE #ut FETCH NEXT FROM cur INTO @ntc end CLOSE cur DEALLOCATE cur
	SELECT DISTINCT Tahun,@jns AS Jns,NTC AS NoBukti,urut AS NoID,4 AS R1,1 AS R2,
		convert(int,substring(REK,5,1)) AS R3,convert(int,(substring(REK,7,2))) AS R4,
		convert(int,(substring(REK,10,2))) AS R5,RP,'' AS Ket INTO #uh2 FROM #uh u
	--INSERT INTO [SIMDASVR].[db_malut_2020_STS].[dbo].TrxBukti
	SELECT DISTINCT year(TglBayar) AS Tahun,@jns AS JnsBukti,upper(NTC) AS NoBukti,
		(select convert(int,left(KodeSKPD,1)) from MsUPT u where u.UPTID = p.OWN) AS Urus,
		(select convert(int,substring(KodeSKPD,2,1))from MsUPT u where u.UPTID = p.OWN)AS Bid,
		(select convert(int,substring(KodeSKPD,3,1))from MsUPT u where u.UPTID = p.OWN)AS Unit,
		(select convert(int,substring(KodeSKPD,4,2))from MsUPT u where u.UPTID = p.OWN)AS Sub,
		TglBayar,(select top 1 (select convert(int,AlamatBank) from MsBank b where b.BankID
			= e.BankID) from MsBendahara e where e.BendaharaID = p.BID) AS KdBank,Keterangan,
	upper(Nama),upper(Alamat),isnull((select upper(Nama) from vw_bend b where b.BendaharaID
	= p.BID),'') AS Nm,isnull((select replace((replace((replace(NIP,' ','')),'.','')),'-',
	'') from vw_bend b where b.BendaharaID = p.BID),'') AS Np,isnull((select upper(Jabatan)
		from vw_bend b where b.BendaharaID = p.BID),'') AS Jb,0 AS Ketetapan,2 AS SKPD,
		(select count(NoBukti) from #uh2 u where u.NoBukti = p.NTC) AS JRin,'' AS SP2D
		FROM #pra p WHERE (select count(NoBukti) from #uh2 u where u.NoBukti = p.NTC) > 0
		ORDER BY NoBukti
	--INSERT INTO [SIMDASVR].[db_malut_2020_STS].[dbo].TrxBukti_Rinc
	SELECT * FROM #uh2 WHERE R5 IS NOT NULL ORDER BY NoBukti END
ELSE BEGIN
	SELECT DISTINCT SKP,REK,jns,POKOK AS RP,SKP+REK+jns AS GAB,year(TglTetap) AS Tahun
		INTO #us FROM #pra union SELECT DISTINCT SKP,REKDEN,jns,DENDA,SKP+REKDEN+jns,
		year(TglTetap) FROM #pra WHERE REKDEN <> '' ORDER BY SKP,REK
	CREATE TABLE #ud (urut int,SKP varchar(50),REK varchar(50),jns char(1),RP dec(18,2),
		Tahun int) DECLARE @skp varchar(50) DECLARE csk CURSOR FOR select SKP from #us
	OPEN csk FETCH NEXT FROM csk INTO @skp while @@fetch_status = 0 begin
	IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#uk') DROP TABLE #uk
	CREATE TABLE #uk (urut int identity(1,1),SKP varchar(50),REK varchar(50),jns char(1),
		RP dec(18,2),Tahun int) insert into #uk select SKP,REK,jns,RP,Tahun from #us
		where SKP=@skp insert into #ud select urut,SKP,REK,jns,RP,Tahun from #uk
		DROP TABLE #uk FETCH NEXT FROM csk INTO @skp end CLOSE csk DEALLOCATE csk
	SELECT DISTINCT Tahun,@jns AS Jns,SKP AS NoBukti,urut AS NoID,4 AS R1,1 AS R2,
		convert(int,substring(REK,5,1)) AS R3,convert(int,(substring(REK,7,2))) AS R4,
		convert(int,(substring(REK,10,2))) AS R5,RP,'' AS Ket INTO #ud2 FROM #ud u
	--INSERT INTO [SIMDASVR].[db_malut_2020_STS].[dbo].TrxBukti
	SELECT DISTINCT year(TglTetap) AS Tahun,@jns AS JnsBukti,SKP AS NoBukti,
		(select convert(int,left(KodeSKPD,1)) from MsUPT u where u.UPTID = p.OWN) AS Urus,
		(select convert(int,substring(KodeSKPD,2,1))from MsUPT u where u.UPTID = p.OWN)AS Bid,
		(select convert(int,substring(KodeSKPD,3,1))from MsUPT u where u.UPTID = p.OWN)AS Unit,
		(select convert(int,substring(KodeSKPD,4,2))from MsUPT u where u.UPTID = p.OWN)AS Sub,
		TglTetap,(select top 1 (select convert(int,AlamatBank) from MsBank b where b.BankID
			= e.BankID) from MsBendahara e where e.BendaharaID = p.BID) AS KdBank,Keterangan,
		upper(Nama),upper(Alamat),isnull((select (select upper(Nama) from MsPegawai w where
		w.PegawaiID = u.KepalaUPT) from MsUPT u where u.UPTID = p.OWN),'') AS Nm,isnull(
		(select (select replace((replace((replace(NIP,' ','')),'.','')),'-','') from MsPegawai
			w where w.PegawaiID = u.KepalaUPT) from MsUPT u where u.UPTID = p.OWN),'') AS Np,
		isnull((select (select upper(Jabatan) from MsPegawai w where w.PegawaiID = u.KepalaUPT)
			from MsUPT u where u.UPTID = p.OWN),'') AS Jb,0 AS Ketetapan,2 AS SKPD,(select
		count(NoBukti) from #ud2 u where u.NoBukti = p.SKP) AS JRin,'' AS SP2D FROM #pra p
		WHERE (select count(NoBukti) from #ud2 u where u.NoBukti = p.SKP) > 0 ORDER BY NoBukti
	--INSERT INTO [SIMDASVR].[db_malut_2020_STS].[dbo].TrxBukti_Rinc
	SELECT * FROM #ud2 WHERE R5 is not null ORDER BY NoBukti END
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#un') DROP TABLE #un
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#us') DROP TABLE #us
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#uh') DROP TABLE #uh
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ud') DROP TABLE #ud
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pa') DROP TABLE #pa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tpa')DROP TABLE #tpa
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tda')DROP TABLE #tda
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pkb')DROP TABLE #pkb
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#bbn')DROP TABLE #bbn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ini')DROP TABLE #ini
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#jml')DROP TABLE #jml
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#gab')DROP TABLE #gab
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#his')DROP TABLE #his
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pra')DROP TABLE #pra
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#uh2')DROP TABLE #uh2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#ud2')DROP TABLE #ud2;

CREATE PROCEDURE [dbo].[SP_SKPD_REKAP]
(@idkep varchar(3),@badan1 varchar(100),@pemda1 varchar(100),@alamat1 varchar(100),@telepon1
varchar(100),@kota1 varchar(100),@daerah1 varchar(100),@id varchar(20),@jns char(1),@blk char(1),
@idkas varchar(3),@penyetor1 varchar(100),@total varchar(1024),@bayar dec(18,2),@tglbyr datetime,
@nosts1 varchar(100),@pokok dec(18,2),@denda dec(18,2)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab1')DROP TABLE #tab1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab2')DROP TABLE #tab2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab3')DROP TABLE #tab3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tabm')DROP TABLE #tabm
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k1')  DROP TABLE #k1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#kt')  DROP TABLE #kt
IF @jns='4' BEGIN exec SP_STRD @id,@tglbyr,@pokok,@denda END ELSE IF @jns IN ('1','3') BEGIN
DECLARE @jkep varchar(100),@nmkep varchar(50),@npkep varchar(50),@awal varchar(256),@tetap
	varchar(50),@tp dec(18,2),@td dec(18,2),@tk dec(18,2),@tb dec(18,2),@per varchar(100),
	@tj varchar(100),@jkas varchar(100),@nmkas varchar(50),@npkas varchar(50),@jt dec(18,2),
	@npokok dec(18,2),@ndenda dec(18,2),@jnspjk varchar(200)
SET @ndenda = (select isnull(sum(JmlBayarDenda),0) from SetoranHist where SubKohir=@id and
	NoSSPD = @nosts1) SET @npokok = (select isnull(sum(JmlBayar),0) from SetoranHist where
	SubKohir = @id and NoSSPD = @nosts1)
if @jns = '1' begin SET @tk = 0
	SET @tp = isnull((select sum(Pajak) from vw_penetapanomzet where KohirID=@id and left(Jenis,3)
		IN ('PKB','BBN')),0) SET @td = isnull((select sum(Denda) from vw_penetapanomzet where
		KohirID = @id and left(Jenis,3) IN ('PKB','BBN')),0) end else begin
	SET @tp = isnull((select sum(tpajak) from vw_nomorkohir where KohirID = @id),0)
	SET @td = isnull((select sum(tdenda) from vw_nomorkohir where KohirID = @id),0)
	SET @tk = isnull((select sum(tkenaikan) from vw_nomorkohir where KohirID = @id),0) end
SET @tetap = (select dbo.TGL(@tglbyr,'A'))
SET @tb = (select sum(tbayar) from vw_nomorkohir where KohirID = @id)
SET @awal = (select upper(dbo.TGL(MasaAwal,'E')) from NomorKohir where KohirID = @id)
SET @per = (select dbo.TGL(MasaAwal,'E') from NomorKohir where KohirID = @id)
select min(tgljatuhtempo) as tj into #tab2 from vw_penetapanomzet where KohirID = @id
SET @tj = (select top 1 dbo.TGL(min(tj),'A') from #tab2) SET @jt = (@tp + @td + @tk)
if @jns = '3' begin
	SELECT @jkas=Jabatan,@nmkas=Nama,@npkas=NIP FROM vw_bend WHERE BendaharaID = @idkas
	SELECT @jkep=Jabatan,@nmkep=Nama,@npkep=NIP FROM MsUPT u LEFT JOIN MsPegawai p ON u.KepalaUPT
		= p.PegawaiID WHERE u.UPTID IN (select UPTID from vw_bend where BendaharaID = @idkas) end
else begin
	SET @jkep = isnull((select Jabatan from MsPegawai where PegawaiID in (select KepalaUPT from
	MsUPT where UPTID in (select top 1 OwnerSKR from vw_penetapanomzet where KohirID = @id))),'')
	SET @nmkep = isnull((select Nama from MsPegawai where PegawaiID in (select KepalaUPT from
	MsUPT where UPTID in (select top 1 OwnerSKR from vw_penetapanomzet where KohirID = @id))),'')
	SET @npkep = isnull((select IbuKotaKab from MsKotaProp where KotaPropID in (select SS1 from
	MsUPT where UPTID in (select top 1 OwnerSKR from vw_penetapanomzet where KohirID = @id))),'')
	SET @jkas = isnull((select Jabatan from MsPegawai where PegawaiID in (select KoordBenda from
	MsUPT where UPTID in (select top 1 OwnerSKR from vw_penetapanomzet where KohirID = @id))),'')
	SET @nmkas = isnull((select Nama from MsPegawai where PegawaiID in (select KepalaUPT from
	MsUPT where UPTID in (select top 1 OwnerSKR from vw_penetapanomzet where KohirID = @id))),'')
	SET @npkas = isnull((select NIP from MsPegawai where PegawaiID in (select KepalaUPT from MsUPT
	where UPTID in (select top 1 OwnerSKR from vw_penetapanomzet where KohirID = @id))),'') end
SELECT '0' AS URUT,ObyekBadanNo AS NPWPD,NamaBadan AS NM_USAHA,NamaPemilik AS NM_PEMILIK,vw_al_usaha
	AS AL_USAHA,vw_al_pemilik AS AL_PEMILIK,FlagJenisPendapatan + KodeRekening AS DET_NOREK,
	NamaJenisPendapatan AS DET_JNSPAJAK,KohirID,TarifPajak AS DET_PAJAK,Kecamatan AS NM_KEC,
	Kelurahan AS NM_KEL,(select top 1 k.JenisKendaraan from MsJenisKendaraan k where k.Jenis
	= b.Jenis) AS JNS_KEND,(select top 1 Merk from MsMerk m where m.MerkID = b.MerkID) AS MERK,
	'Tahun : ' + convert(varchar,b.Thnbuat) + ' / ' + convert(varchar,b.Cylinder) + ' CC' AS
	THN_BUAT,PlatID AS WARNA_TNKB,Warna AS WARNA_KEND INTO #tab1 FROM PenetapanByOmzet o
	LEFT JOIN vw_obyekbadan b ON o.ObyekBadanID = b.ObyekBadanID WHERE KohirID = @id AND
	left(NamaJenisPendapatan,3) IN ('PKB','BBN')
SELECT DISTINCT dbo.DSM(d.NoUrut) AS URUT,NPWPD,NM_USAHA,NM_PEMILIK,AL_USAHA,AL_PEMILIK,DET_NOREK,
	(select top 1 (case when ltrim(rtrim((select top 1 NamaTarif from MsJenisTarif j where
		j.JenisTarif = k.JenisTarif))) = ltrim(rtrim(NamaTarif)) then NamaTarif else NamaTarif
		end) from MsTarifKompleks k where k.TarifID = d.UsahaID) AS DET_JNSPAJAK,h.KohirID,0 AS
	DET_PAJAK,NM_KEC,NM_KEL,JNS_KEND,MERK,THN_BUAT,WARNA_TNKB,WARNA_KEND INTO #k1 FROM (((((
	PendataanByOmzetDtl d LEFT JOIN PendataanByOmzet o ON d.SPT = o.SPT) LEFT JOIN MsObyekBadan
	b ON o.ObyekBadanID = b.ObyekBadanID) LEFT JOIN PenetapanByOmzet h ON d.NoKohir = h.NoKohir)
	LEFT JOIN #tab1 t ON h.KohirID = t.KohirID) LEFT JOIN MsJenisPendapatan j ON b.UsahaBadan
	= j.JenisPendapatanID) WHERE h.KohirID = @id AND d.NoUrut < 50 AND DET_NOREK =
	FlagJenisPendapatan + KodeRekening AND left(NamaJenisPendapatan,3) IN ('PKB','BBN')
SELECT DISTINCT dbo.DSM(d.NoUrut) + '...' AS URUT,NPWPD,NM_USAHA,NM_PEMILIK,AL_USAHA,AL_PEMILIK,
	DET_NOREK,' : '+d.Ket1 AS DET_JNSPAJAK,h.KohirID,0 AS DET_PAJAK,NM_KEC,NM_KEL,JNS_KEND,MERK,
	THN_BUAT,WARNA_TNKB,WARNA_KEND INTO #kt FROM ((((((PendataanByOmzetDtl d LEFT JOIN
PendataanByOmzet o ON d.SPT = o.SPT) LEFT JOIN MsObyekBadan b ON o.ObyekBadanID = b.ObyekBadanID)
	LEFT JOIN PenetapanByOmzet h ON d.NoKohir = h.NoKohir) LEFT JOIN #tab1 t ON h.KohirID
	= t.KohirID) LEFT JOIN MsJenisPendapatan j ON b.UsahaBadan = j.JenisPendapatanID) LEFT
	JOIN MsTarifKompleks k ON d.UsahaID = k.TarifID) WHERE h.KohirID = @id AND DET_NOREK
	= FlagJenisPendapatan + KodeRekening AND d.NoUrut < 50 AND left(NamaJenisPendapatan,3)
	IN ('PKB','BBN')
SELECT * INTO #tab3 FROM #tab1 union SELECT * FROM #k1 union SELECT * FROM #kt ORDER BY
	DET_NOREK,DET_PAJAK DESC,URUT DELETE FROM #tab3 WHERE ltrim(rtrim(DET_JNSPAJAK))=':'
IF @nosts1 = '' BEGIN
	SELECT NPWPD,NM_USAHA,NM_PEMILIK,AL_USAHA,AL_PEMILIK,DET_NOREK,DET_JNSPAJAK,KohirID AS KOHIRID,
	DET_PAJAK,NM_KEC,NM_KEL,JNS_KEND,MERK,THN_BUAT,WARNA_TNKB,WARNA_KEND,@tetap AS TGL_KETETAPAN,
	@awal AS TGL_AWAL,@td AS DET_DENDA,@tk AS DET_NAIK,@per AS TGL_PER,@tj AS TGL_TEMPO,dbo.RP(@jt)
		AS DET_RP,@jt AS DET_TOTAL,@jkep AS JAB_KEP,@nmkep AS NM_KEP,@npkep AS NIP_KEP,@jkas AS
		JAB_KAS,@nmkas AS NM_KAS,@npkas AS NIP_KAS FROM #tab3 b END
ELSE BEGIN
	if @jns = '3' begin SET @awal = (select top 1 keterangan from
		SetoranHist where SubKohir=@id and TglBayar=@tglbyr) end
	SET @jnspjk = (select top 1 NamaJenisPendapatan + ' - ' + Jenis from ((vw_penetapanomzet
		v left join SetoranHist s on v.NoKohir = s.NoKohir) left join MsJenisPendapatan j on
		v.ParentID = j.JenisPendapatanID) where s.NoSSPD = @nosts1)
	SELECT NPWPD,NM_USAHA,NM_PEMILIK,AL_USAHA,AL_PEMILIK,DET_NOREK,@jnspjk AS DET_JNSPAJAK,KohirID
		AS KOHIRID,DET_PAJAK,NM_KEC,NM_KEL,JNS_KEND,MERK,THN_BUAT,WARNA_TNKB,WARNA_KEND,@tetap
		AS TGL_KETETAPAN,@awal AS TGL_AWAL,@td AS DET_DENDA,@tk AS DET_NAIK,@per AS TGL_PER,@tj
		AS TGL_TEMPO,(case when @jns = '3' then dbo.RP(@npokok + @ndenda) else dbo.RP(@jt) end)
		AS DET_RP,(case when @jns = '3' then @npokok + @ndenda else @jt end) AS DET_TOTAL,@jkep
		AS JAB_KEP,@nmkep AS NM_KEP,@npkep AS NIP_KEP,@jkas AS JAB_KAS,@nmkas AS NM_KAS,@npkas
		AS NIP_KAS FROM #tab3 b WHERE DET_PAJAK > 0 END END
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab1')DROP TABLE #tab1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab2')DROP TABLE #tab2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab3')DROP TABLE #tab3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tabm')DROP TABLE #tabm
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#k1')  DROP TABLE #k1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#kt')  DROP TABLE #kt
commit tran;

CREATE PROCEDURE [dbo].[SP_SPT]
@tgl datetime,@mode char(1),@NomorSPT varchar(8) OUTPUT
AS begin tran if @mode = '1' begin DECLARE @LastNum int
SELECT @LastNum = LastNum + 1 FROM TransactionControl
	WHERE JenisPendapatanID = 'NOMORSPT'
SET @NomorSPT = (select right(tahun_db,2) from vw_header)
	+ right('00000'+convert(varchar,@LastNum),6)
UPDATE TransactionControl SET LastNum = @LastNum,LastDate
	= getdate() WHERE JenisPendapatanID = 'NOMORSPT' end
commit tran;

CREATE PROCEDURE [dbo].[SP_SSPD]
@jns char(1),@NoSSPD varchar(50) OUTPUT AS begin tran
DECLARE @LastNum int SELECT @LastNum = LastNum + 1
	FROM TransactionControl WHERE JenisPendapatanID = 'NOSSPD'
SET @NoSSPD = @jns + (select right(tahun_db,2) from vw_header)
	+ right('00000'+convert(varchar,@LastNum),6)
UPDATE TransactionControl SET LastNum = @LastNum,LastDate =
	getdate() WHERE JenisPendapatanID = 'NOSSPD' commit tran;

CREATE PROCEDURE [dbo].[SP_STATBAYAR]
(@np varchar(30)) AS begin tran declare @id varchar(30)
SELECT @id = isnull((select top 1 KohirID from NomorKohir where NTPD is not
null and WPID in (select WPID from MsWPData where ObyekBadanNo=@np) order by
MasaAwal desc),'') IF @id = '' BEGIN
select '0','Nopol ini belum melakukan pembayaran pajak' END ELSE BEGIN
SELECT '1' AS [Status],@np AS NRKB,KohirID AS NoPendaftaran,dbo.TGL(TglNTPD,
	'8') AS TglBayar,KohirID AS NoSKPD,dbo.TGL(MasaAwal,'8') AS TglPkbLalu,
	dbo.TGL(MasaAkhir,'8') AS TglPKBYad,dbo.TGL(TglSTNK,'8') AS TglStnkLalu,
	dbo.TGL(SdSTNK,'8') AS TglSTNKYAD,
isnull((select convert(int,sum(TarifPajak)) from PendataanByOmzetDtl where
	NoKohir in (select NoKohir from PenetapanByOmzet where KohirID=@id) and
	UsahaID in (select TarifID from MsTarifKompleks where NamaTarif like
	'%STNK%')),0) AS STNK,
isnull((select convert(int,sum(TarifPajak)) from PendataanByOmzetDtl where
	NoKohir in (select NoKohir from PenetapanByOmzet where KohirID=@id) and
	UsahaID in (select TarifID from MsTarifKompleks where NamaTarif like
	'%TNKB%')),0) AS TNKB,0 AS Sah,
isnull((select convert(int,sum(TarifPajak)) from PendataanByOmzetDtl where
	NoKohir in (select NoKohir from PenetapanByOmzet where KohirID=@id) and
	UsahaID in (select TarifID from MsTarifKompleks where NamaTarif like
	'%STNK%')),0) +
isnull((select convert(int,sum(TarifPajak)) from PendataanByOmzetDtl where
	NoKohir in (select NoKohir from PenetapanByOmzet where KohirID=@id) and
	UsahaID in (select TarifID from MsTarifKompleks where NamaTarif like
	'%TNKB%')),0) AS Total,Rangka AS NoRangka,
isnull((select top 1 Flow from MsFlow where FlowID in (select top 1 FlowID
	from PenetapanByOmzet where KohirID=@id)),'') AS JenisPendaftaran,
	'Berhasil' AS ket_status FROM NomorKohir n LEFT JOIN MsWPData w ON
	n.WPID = w.WPID WHERE KohirID=@id END commit tran;

CREATE PROCEDURE [dbo].[SP_STATUS]
(@wil char(2)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st1')DROP TABLE #st1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st2')DROP TABLE #st2
SELECT * INTO #st FROM PendataanByOmzet WHERE convert(date,DateUpd) = convert(date,getdate())
CREATE TABLE #st2(Urut int identity(1,1),OBN varchar(30)) CREATE TABLE #st1(Urut int
identity(1,1),OBN varchar(30),Stat varchar(30),Jam datetime,Tahun int,ID varchar(60),
Durasi varchar(8)) INSERT INTO #st1 (OBN,Stat,Jam,Tahun,ID,Durasi)
SELECT (case when OBN = convert(varchar,v.WPID) then isnull((select top 1 dbo.VNP(h.ObyekBadanNo)
	from MsHistory h where h.WPID = v.WPID and h.ObyekBadanNo <> convert(varchar,h.WPID) order by
	DateUpdHist desc),'') else isnull((select top 1 dbo.VNP(h.ObyekBadanNo) from ((MsHistory h
	left join SetoranHist a on h.LastSKP = a.SubKohir) left join SetoranHist b on a.Keterangan
	= b.Keterangan) where DateUpdHist > convert(date,getdate()) and h.WPID = v.WPID and p.KohirID
	= b.SubKohir and ObyekBadanNo <> OBN),dbo.VNP(OBN)) end),(case when p.KohirID is null then
	'Hitung Tarif<sup> 2' else (case when SubKohir is null then (case when ValidJR is null then
	'Penetapan<sup> 3' else 'Validasi<sup> 4' end) else (case when right(Keterangan,8)='00000000'
	then 'Pembayaran<sup> 5' else 'Cetak Notice<sup> 6' end) end) end) + '</sup>',(case when
p.KohirID is null then o.DateUpd else (case when SubKohir is null then p.DateUpd else s.DateUpd
	end) end),year(o.MasaAwal),OBN + convert(varchar,year(o.MasaAwal)),dbo.DUR(datediff(second,
	o.DateUpd,(case when p.KohirID is null then getdate() else (case when SubKohir is null then
getdate() else s.DateUpd end) end))) FROM (((((#st o LEFT JOIN PendataanByOmzetDtl a ON o.SPT
	= a.SPT) LEFT JOIN PenetapanByOmzet p ON a.NoKohir = p.NoKohir) LEFT JOIN SetoranHist s ON
	p.NoKohir = s.NoKohir) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID = v.ObyekBadanID) LEFT
	JOIN NomorKohir n ON p.KohirID = n.KohirID) WHERE left(v.KodeRekening,8)='4.1.1.01' AND
	(((SubKohir is not null and (case when p.KohirID is null then o.DateUpd else (case when
	SubKohir is null then p.DateUpd else s.DateUpd end) end) >= dateadd(hour,-2,getdate())))
	OR SubKohir is null) union
SELECT dbo.VNP(ObyekBadanNo),'Registrasi<sup> 1</sup>',DateUpd,year(DateUpd),ObyekBadanNo
	+ convert(varchar,year(DateUpd)),'' FROM MsWPData a WHERE convert(varchar,WPID) <>
	ObyekBadanNo AND convert(date,a.DateUpd) = convert(date,getdate()) AND WPID NOT IN
	(select distinct WPID from ((((#st o left join PendataanByOmzetDtl d on o.SPT = d.SPT)
	left join PenetapanByOmzet p on d.NoKohir = p.NoKohir) left join SetoranHist s on
	p.NoKohir = s.NoKohir) left join vw_obyekbadan v on o.ObyekBadanID = v.ObyekBadanID)
	where left(v.KodeRekening,8)='4.1.1.01' and convert(date,d.DateUpd) = convert(date,
	getdate())) INSERT INTO #st2 (OBN) SELECT DISTINCT OBN FROM #st1 ORDER BY OBN
SELECT Urut,OBN,Stat,Jam,Tahun,ID,Durasi,(select top 1 t.Urut % 2
from #st2 t where t.OBN = s.OBN) AS Grup FROM #st1 s ORDER BY Urut
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st1')DROP TABLE #st1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st2')DROP TABLE #st2
commit tran;

CREATE PROCEDURE [dbo].[SP_STATUS_ALL]
(@wil char(2)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st1')DROP TABLE #st1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st2')DROP TABLE #st2
SELECT * INTO #st FROM PendataanByOmzet WHERE convert(date,DateUpd) = convert(date,getdate())
CREATE TABLE #st2(Urut int identity(1,1),OBN varchar(30)) CREATE TABLE #st1(Urut int
identity(1,1),OBN varchar(30),Stat varchar(30),Jam datetime,Tahun int,ID varchar(60),
Durasi varchar(8)) INSERT INTO #st1 (OBN,Stat,Jam,Tahun,ID,Durasi)
SELECT (case when OBN = convert(varchar,v.WPID) then isnull((select top 1 dbo.VNP(h.ObyekBadanNo)
	from MsHistory h where h.WPID = v.WPID and h.ObyekBadanNo <> convert(varchar,h.WPID) order by
	DateUpdHist desc),'') else isnull((select top 1 dbo.VNP(h.ObyekBadanNo) from ((MsHistory h
	left join SetoranHist a on h.LastSKP = a.SubKohir) left join SetoranHist b on a.Keterangan
	= b.Keterangan) where DateUpdHist > convert(date,getdate()) and h.WPID = v.WPID and p.KohirID
	= b.SubKohir and ObyekBadanNo <> OBN),dbo.VNP(OBN)) end),(case when p.KohirID is null then
	'Hitung Tarif<sup> 2' else (case when SubKohir is null then (case when ValidJR is null then
	'Penetapan<sup> 3' else 'Validasi<sup> 4' end) else (case when right(Keterangan,8)='00000000'
	then 'Pembayaran<sup> 5' else 'Cetak Notice<sup> 6' end) end) end) + '</sup>',(case when
p.KohirID is null then o.DateUpd else (case when SubKohir is null then p.DateUpd else s.DateUpd
	end) end),year(o.MasaAwal),OBN + convert(varchar,year(o.MasaAwal)),dbo.DUR(datediff(second,
	o.DateUpd,(case when p.KohirID is null then getdate() else (case when SubKohir is null then
getdate() else s.DateUpd end) end))) FROM (((((#st o LEFT JOIN PendataanByOmzetDtl a ON o.SPT
	= a.SPT) LEFT JOIN PenetapanByOmzet p ON a.NoKohir = p.NoKohir) LEFT JOIN SetoranHist s ON
	p.NoKohir = s.NoKohir) LEFT JOIN vw_obyekbadan v ON o.ObyekBadanID = v.ObyekBadanID) LEFT
	JOIN NomorKohir n ON p.KohirID = n.KohirID) WHERE left(v.KodeRekening,8)='4.1.1.01' union
SELECT dbo.VNP(ObyekBadanNo),'Registrasi<sup> 1</sup>',DateUpd,year(DateUpd),ObyekBadanNo
	+ convert(varchar,year(DateUpd)),'' FROM MsWPData a WHERE convert(varchar,WPID) <>
	ObyekBadanNo AND convert(date,a.DateUpd) = convert(date,getdate()) AND WPID NOT IN
	(select distinct WPID from ((((#st o left join PendataanByOmzetDtl d on o.SPT = d.SPT)
	left join PenetapanByOmzet p on d.NoKohir = p.NoKohir) left join SetoranHist s on
	p.NoKohir = s.NoKohir) left join vw_obyekbadan v on o.ObyekBadanID = v.ObyekBadanID)
	where left(v.KodeRekening,8)='4.1.1.01' and convert(date,d.DateUpd) = convert(date,
	getdate())) INSERT INTO #st2 (OBN) SELECT DISTINCT OBN FROM #st1 ORDER BY OBN
SELECT Urut,OBN,Stat,Jam,Tahun,ID,Durasi,(select top 1 t.Urut % 2
from #st2 t where t.OBN = s.OBN) AS Grup FROM #st1 s ORDER BY Urut
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st') DROP TABLE #st
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st1')DROP TABLE #st1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#st2')DROP TABLE #st2
commit tran;

CREATE PROCEDURE [dbo].[SP_STNK]
(@obid int) AS
SELECT ObyekBadanID,ObyekBadanNo,NamaBadan,NamaJenisPendapatan,Kelurahan,KodePos,Kecamatan,
	w.Kota,TglDaftar,TglSah,TglHapus,TglData,KecamatanBadan,AlamatBadan,RWBadan,RTBadan,
	NoTelpBadan,NoFaxBadan,NamaPemilik,NoKTP,Pekerjaan,FlagJenisPendapatan,SelfAssesment,
	MasaPendapatan,KodeRekening,UsahaBadan,ParentID,Mesin,KeteranganBlokir,GroupBlokir,
	NamaLokasi,WPID,vw_alamat_stnk AS vw_al_usaha,LastSKP,w.Jenis,w.ThnBuat,BBM,
	w.Cylinder,w.Tipe,Rangka,Ke,NoBPKB,Warna,
	(case when PlatID='H' then (case when Putih is null then 'H' else 'P' end)
	else PlatID end) AS PlatID,NoSTNKB,DaftarSTNK,SdSTNK,TglSKP,AwalSKP,AkhirSKP,
	Merk,IbuKotaKab,RodaKend,t.NamaTarif,Ranmor AS JenisKendaraan,TglSTNK,TglCetakSTNK,
	KodeLokasi,NomorDaftar,isnull(Model,'-') AS Model,dbo.VNP(NopolEks) AS NopolEks,
	dbo.VNP(OBN) AS OBN,w.BBMID FROM ((((((((vw_obyekbadan w LEFT JOIN MsJenisTarif j
ON w.Jenis = j.Jenis) LEFT JOIN MsTarifKompleks t ON w.MerkID = t.MerkID AND w.Tipe =
t.Tipe AND w.ThnBuat = t.ThnBuat AND j.JenisTarif = t.JenisTarif) LEFT JOIN MsKotaProp
	p ON left(w.KecamatanBadan,2) = right(p.KotaPropID,2)) LEFT JOIN MsMerk m ON
	w.MerkID = m.MerkID) LEFT JOIN MsBBM b ON w.BBMID = b.BBMID) LEFT JOIN MsModel
	d ON w.ModelID = d.ModelID) LEFT JOIN MsJenisKendaraan k ON w.Jenis = k.Jenis)
	LEFT JOIN MsRanmor r ON d.RanmorID = r.RanmorID) WHERE ObyekBadanID = @obid;

CREATE PROCEDURE [dbo].[SP_STPD]
(@tglaw datetime,@tglak datetime,@cet char(20),@wil char(4),@ttd varchar(5)) AS
begin tran DECLARE @jb varchar(50),@nm varchar(50),@np varchar(50),@upt varchar(90)
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#up') DROP TABLE #up
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p0') DROP TABLE #p0
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p1') DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p2') DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p21')DROP TABLE #p21
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p3') DROP TABLE #p3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#dp') DROP TABLE #dp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d0') DROP TABLE #d0
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d1') DROP TABLE #d1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d2') DROP TABLE #d2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d3') DROP TABLE #d3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d4') DROP TABLE #d4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d5') DROP TABLE #d5
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d6') DROP TABLE #d6
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d7') DROP TABLE #d7
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d8') DROP TABLE #d8
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#db') DROP TABLE #db
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#dc') DROP TABLE #dc
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#dd') DROP TABLE #dd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#r2') DROP TABLE #r2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#r4') DROP TABLE #r4
SELECT @jb = isnull(Jabatan,''),@nm = isnull(Nama,''),@np = isnull(NIP,'') FROM
	MsPegawai WHERE PegawaiID = @ttd SELECT SS1 INTO #up FROM MsUPT WHERE SS1 is
	not null AND left(KodeUPT,11) IN (select kode_badan from vw_header)
if @wil = '' begin SELECT @upt = badan_singkat +' '+ jenis_pemda +' '+ namaprop
	FROM vw_header end else begin SET @upt = isnull((SELECT UPT FROM MsUPT WHERE
	SS1 = @wil AND left(KodeUPT,11) IN (select kode_badan from vw_header)),'')
	DELETE FROM #up WHERE SS1 <> @wil end
SELECT ObyekBadanNo AS hOBN,h.WPID AS hWP,Nama,t.* INTO #p0 FROM ((Penagihan t
	LEFT JOIN MsHistory h ON t.HistoryID = h.HistoryID) LEFT JOIN MsPegawai p
	ON t.Petugas = p.PegawaiID) WHERE (TglTeguran between @tglaw and @tglak)
	AND left(KecamatanBadan,2) IN (select right(SS1,2) from #up)
SELECT (case when ObyekBadanNo <> convert(varchar,WPID) then '' else char(13) +
'nopol lama' end) AS NP,* INTO #p1 FROM MsWPData b WHERE WPID IN (select hWP from #p0)
SELECT * INTO #p2 FROM NomorKohir WHERE WPID IN (select hWP from #p0)
SELECT WPID,NopolEks INTO #p3 FROM MsWPData WHERE NopolEks IN (select hOBN from #p0)
SELECT KohirID,n.MasaAwal,n.MasaAkhir,TglPenetapan,Penagih,hWP,TglKurangBayar,KohirKet,
	[Owner],SKRUPT,ValidJR,ValidPol,n.UserUpd,n.DateUpd,NTPD,TglNTPD,KodeBank,NopolEks
	INTO #p21 FROM ((NomorKohir n LEFT JOIN MsWPData m ON n.WPID = m.WPID)
	LEFT JOIN #p0 p ON m.NopolEks = p.hOBN) WHERE hOBN = NopolEks
SELECT PenagihanID AS NoSTP,TglTeguran AS TglSTP,Nama AS Petugas,datediff(year,MasaAwal,
	MasaAkhir) AS ThSTP,PokokPKB+PokokBBN+DendaPKB+DendaBBN AS JTagih,dbo.VNP(hOBN) +
	(select top 1 NP from #p1 b where hWP = b.WPID) AS Nopol,t.WPID,MasaAwal,
	isnull((select top 1 NTPD from #p2 n where NTPD is not null and MasaAkhir >
	getdate() and MasaAkhir in (select max(MasaAkhir) from #p2 a where a.WPID =
		n.WPID) and WPID = t.WPID),
	isnull((select top 1 NTPD from #p2 n where NTPD is not null and MasaAkhir >
	getdate() and MasaAkhir in (select max(MasaAkhir) from #p2 a where a.WPID =
		n.WPID) and WPID in (select WPID from #p3 where NopolEks in (select hOBN
		from #p0 where hWP = t.WPID))),
	isnull((select top 1 NTPD from #p21 n where NTPD is not null and MasaAkhir >
	getdate() and MasaAkhir in (select max(MasaAkhir) from #p21 a where a.hWP =
	n.hWP) and hOBN = NopolEks and WPID = t.WPID),''))) AS NT INTO #dp FROM #p0 t
SELECT DISTINCT NoSTP,TglSTP,Petugas,ThSTP,JTagih,Nopol,d.WPID,d.MasaAwal,NTPD
	INTO #d8 FROM #dp d LEFT JOIN NomorKohir n ON d.WPID = n.WPID AND n.MasaAwal
	>= d.MasaAwal WHERE KohirID is not null AND NT <> NTPD
SELECT * INTO #d0 FROM #dp union SELECT * FROM #d8
DELETE FROM #d0 WHERE NT IN (select NT from ((#d0 d left join NomorKohir n on NT = NTPD)
left join MsWPData m on n.WPID = m.WPID) where Nopol like '%lama' and d.WPID <> n.WPID
	and NopolEks = replace((replace(Nopol,char(13) + 'nopol lama','')),' ','') and Nopol
	in (select Nopol from #d0 d left join NomorKohir n on NT = NTPD where Nopol like
	'%lama' and d.WPID = n.WPID))
SELECT count(KohirID) AS TS,sum(JBayar) AS JB,WPID INTO #d5 FROM vw_penetapanomzet WHERE
	left(KodeRekening,3)='4.1' AND KohirID IN (select KohirID from NomorKohir where NTPD
	in (select NTPD from #d0 d left join NomorKohir n on d.WPID = n.WPID where NT <> ''
	and right(Nopol,4)='lama' and NTPD is not null and MasaAkhir > getdate() and MasaAkhir
	in (select max(MasaAkhir) from NomorKohir a where a.WPID = n.WPID))) GROUP BY WPID
SELECT NoSTP,TglSTP,Petugas,Nopol,ThSTP,JTagih,d.WPID,NT,count(KohirID) AS TS,
(case when NT='' then 0 else isnull((select sum(JBayar) from vw_penetapanomzet where
	left(KodeRekening,3)='4.1' and KohirID in (select KohirID from NomorKohir k where
	k.NTPD = d.NT)),0) end) AS JB,convert(datetime,convert(date,TglNTPD)) AS TglNTPD
	INTO #d6 FROM #d0 d LEFT JOIN NomorKohir n ON d.NT = n.NTPD GROUP BY NoSTP,TglSTP,
	Petugas,Nopol,ThSTP,JTagih,NT,TglNTPD,d.WPID
SELECT TS + isnull((select TS from #d5 a where a.WPID = d.WPID),0) AS T,
	JB + isnull((select JB from #d5 a where a.WPID = d.WPID),0) AS J,NT,
	TglNTPD,NoSTP,TglSTP,Petugas,Nopol,ThSTP,JTagih INTO #d7 FROM #d6 d
SELECT NoSTP,TglSTP,d.Petugas + (CASE WHEN TglPaid is not null THEN ' (' +
	replace(dbo.TGL(TglPaid,'0'),'/','-')+')' ELSE (case when sum(J) > 0
	then isnull((select ' ('+ StatSingkat + (case when TglReward is not
	null then '/Valid' else '' end) + ')' from MsStatPenagihan s where
	s.StatPenagihanID = p.[Status]),' (Dibuat)')
	else isnull((select ' ('+ StatSingkat + (case when TglReward is not
	null then '/Valid' else '' end) + ')' from MsStatPenagihan s where
	s.StatPenagihanID = p.[Status]),'') end) END) AS Petugas,Nopol,ThSTP,
	JTagih,'' AS NT,sum(T) AS ThSKP,sum(J) AS JBayar,TglNTPD,@upt AS UPT,
	isnull(@jb,'') AS JBT,isnull(@nm,'') AS NMT,isnull(@np,'') AS NIP INTO #da
	FROM #d7 d LEFT JOIN Penagihan p ON d.NoSTP = p.PenagihanID GROUP BY NoSTP,
	TglSTP,d.Petugas,Nopol,ThSTP,JTagih,TglNTPD,TglPaid,TglReward,[Status]
IF left(@cet,5) = 'RINCI' BEGIN
	if @cet = 'RINCI' begin SELECT * FROM #da ORDER BY Petugas,NoSTP end
	else begin SELECT * FROM #da WHERE TglNTPD is not null ORDER BY Petugas,
		NoSTP end END ELSE BEGIN declare @R2 dec(18,2),@R4 dec(18,2)
	SELECT @R2 = Reward FROM MsReward WHERE RewardID = 2
	SELECT @R4 = Reward FROM MsReward WHERE RewardID = 4
	SELECT p.Petugas AS PT,NT AS Stat,d.Petugas AS Nama,NoSTP AS PID,d.WPID,TglPaid
		AS TP,TglReward AS TRW,isnull((select GetReward from MsStatPenagihan where
		[Status] = StatPenagihanID),0) AS GR INTO #d1 FROM #d0 d LEFT JOIN Penagihan
		p ON NoSTP = PenagihanID
	SELECT DISTINCT RodaKend AS RK,Nama,PID,d.WPID,PT,TRW,TP,(case when len(Stat)=9
		then '' else Stat end) AS NT,GR INTO #d2 FROM #d1 d LEFT JOIN vw_obyekbadan
		o ON d.WPID = o.WPID WHERE left(KodeRekening,3)='4.1'
	CREATE TABLE #r2 (KID varchar(8),RK tinyint,Nama varchar(50),PID int,
		WPID int,PT varchar(3),TRW datetime,TP datetime,NT varchar(50),GR int)
	CREATE TABLE #r4 (KID varchar(8),RK tinyint,Nama varchar(50),PID int,
		WPID int,PT varchar(3),TRW datetime,TP datetime,NT varchar(50),GR int)
	IF left(@cet,5) = 'REKAP' BEGIN
		INSERT INTO #r2 SELECT isnull(KohirID,''),d.* FROM #d2 d LEFT JOIN NomorKohir n
		ON NT = NTPD WHERE RK=2 AND (KohirID is not null OR (KohirID is null and GR=1))
		INSERT INTO #r4 SELECT isnull(KohirID,''),d.* FROM #d2 d LEFT JOIN NomorKohir n
		ON NT = NTPD WHERE RK=4 AND (KohirID is not null OR (KohirID is null and GR=1))
	END ELSE BEGIN
		if @cet = 'REWARD' begin
		INSERT INTO #r2 SELECT isnull(KohirID,''),d.* FROM #d2 d LEFT JOIN NomorKohir n
		ON NT = NTPD WHERE RK=2 AND (KohirID is not null OR (KohirID is null and GR=1))
			AND TP is null AND TRW is not null
		INSERT INTO #r4 SELECT isnull(KohirID,''),d.* FROM #d2 d LEFT JOIN NomorKohir n
		ON NT = NTPD WHERE RK=4 AND (KohirID is not null OR (KohirID is null and GR=1))
			AND TP is null AND TRW is not null end else begin
		INSERT INTO #r2 SELECT isnull(KohirID,''),d.* FROM #d2 d LEFT JOIN NomorKohir n
		ON NT = NTPD WHERE RK=2 AND (KohirID is not null OR (KohirID is null and GR=1))
			AND TP is not null AND TRW is not null
		INSERT INTO #r4 SELECT isnull(KohirID,''),d.* FROM #d2 d LEFT JOIN NomorKohir n
		ON NT = NTPD WHERE RK=4 AND (KohirID is not null OR (KohirID is null and GR=1))
			AND TP is not null AND TRW is not null end END
	SELECT DISTINCT PT,
		isnull((select count(KID) from #r2 r where r.PT = d.PT and KID <> ''),0) AS SK2,
		isnull((select count(KID) from #r4 r where r.PT = d.PT and KID <> ''),0) AS SK4
		INTO #d3 FROM #d2 d WHERE NT <> ''
	SELECT DISTINCT PT,
	isnull((select count(PID)from #r2 r where r.PT=d.PT and TRW is not null and GR=1),0) AS H2,
	isnull((select count(PID)from #r4 r where r.PT=d.PT and TRW is not null and GR=1),0) AS H4,
	isnull((select count(KID)from #r2 r where r.PT=d.PT and TRW is not null and GR=2),0) AS F2,
	isnull((select count(KID)from #r4 r where r.PT=d.PT and TRW is not null and GR=2),0) AS F4
		INTO #d4 FROM #d2 d WHERE NT <> ''
	SELECT DISTINCT Nama,PT,
		isnull((select count(PID) from #d2 j where RK=2 and j.PT = d.PT and NT<>''),0) AS BY2,
		isnull((select count(PID) from #d2 j where RK=4 and j.PT = d.PT and NT<>''),0) AS BY4,
		isnull((select (sum(H2) + sum(F2)) * @R2 from #d4 s where s.PT = d.PT),0) AS RW2,
		isnull((select (sum(H4) + sum(F4)) * @R4 from #d4 s where s.PT = d.PT),0) AS RW4,
		isnull((select count(PID) from #d2 j where RK=2 and j.PT = d.PT),0) AS ST2,
		isnull((select count(PID) from #d2 j where RK=4 and j.PT = d.PT),0) AS ST4,
		isnull((select sum(SK2) from #d3 s where s.PT = d.PT),0) AS SK2,
		isnull((select sum(SK4) from #d3 s where s.PT = d.PT),0) AS SK4
		INTO #db FROM #d2 d
	SELECT replace((replace((replace((replace((replace(Nama,' ','')),
		'.','')),',','')),'-','')),'/','') AS NS,* INTO #dc FROM #db
	SELECT DISTINCT (select top 1 Nama from #dc a where a.NS = b.NS) AS Nama,
		(select top 1 PT from #dc a where a.NS = b.NS) AS PT,@upt AS UPT,
		isnull(@jb,'') AS JBT,isnull(@nm,'') AS NMT,isnull(@np,'') AS NIP,
		(select sum(ST2) from #dc a where a.NS = b.NS) AS ST2,
		(select sum(ST4) from #dc a where a.NS = b.NS) AS ST4,
		(select sum(SK2) from #dc a where a.NS = b.NS) AS SK2,
		(select sum(SK4) from #dc a where a.NS = b.NS) AS SK4,
		(select sum(RW2) from #dc a where a.NS = b.NS) AS RW2,
		(select sum(RW4) from #dc a where a.NS = b.NS) AS RW4,
		(select sum(BY2) from #dc a where a.NS = b.NS) AS BY2,
		(select sum(BY4) from #dc a where a.NS = b.NS) AS BY4
		INTO #dd FROM #dc b
	IF left(@cet,5) = 'REKAP' BEGIN
		if @cet = 'REKAP' begin SELECT * FROM #dd ORDER BY Nama end
		else begin SELECT * FROM #dd WHERE BY2 + BY4 > 0 ORDER BY Nama end
	END ELSE BEGIN SELECT * FROM #dd WHERE BY2 + BY4 > 0 ORDER BY Nama END END
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#up') DROP TABLE #up
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p0') DROP TABLE #p0
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p1') DROP TABLE #p1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p2') DROP TABLE #p2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p21')DROP TABLE #p21
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#p3') DROP TABLE #p3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#dp') DROP TABLE #dp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d0') DROP TABLE #d0
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d1') DROP TABLE #d1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d2') DROP TABLE #d2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d3') DROP TABLE #d3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d4') DROP TABLE #d4
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d5') DROP TABLE #d5
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d6') DROP TABLE #d6
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d7') DROP TABLE #d7
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#d8') DROP TABLE #d8
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#da') DROP TABLE #da
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#db') DROP TABLE #db
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#dc') DROP TABLE #dc
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#dd') DROP TABLE #dd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#r2') DROP TABLE #r2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#r4') DROP TABLE #r4
commit tran;

CREATE PROCEDURE [dbo].[SP_STRD]
(@id varchar(10),@tgl datetime,@pokok dec(18,2),@denda dec(18,2)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab') DROP TABLE #tab
DECLARE @jkep varchar(100),@nmkep varchar(50),@npkep varchar(50),@awal varchar(256),
@ttp varchar(50),@tPokok dec(18,2),@tDenda dec(18,2),@tb dec(18,2),@per varchar(100),
@tj varchar(100),@jTotal dec(18,2),@np dec(18,2),@nd dec(18,2)
SET @np = (select isnull(sum(jmlbayar),0) from SetoranHist where SubKohir = @id)
SET @nd = (select isnull(sum(jmlbayardenda),0) from SetoranHist where SubKohir = @id)
SET @tPokok = (select isnull(sum(tpajak),0) from vw_nomorkohir where KohirID = @id)
SET @tDenda = (select isnull(sum(TDenda),0) from vw_nomorkohir where KohirID = @id)
	+ (select isnull(sum(TKenaikan),0) from vw_nomorkohir where KohirID = @id)
SET @ttp = (select distinct dbo.TGL(TglPenetapan,'A') as tj from nomorkohir where KohirID=@id)
SET @tb = (select isnull(sum(tbayar),0) from vw_nomorkohir where KohirID = @id)
SET @awal = (select distinct upper(dbo.TGL(MasaAwal,'E')) from NomorKohir where KohirID=@id)
SET @per = (select (case when MasaAwal = MasaAkhir then dbo.TGL(MasaAwal,'E') else
dbo.TGL(MasaAwal,'A') + ' s.d. ' + dbo.TGL(MasaAkhir,'A') end) from NomorKohir where KohirID=@id)
SET @tj = (select distinct dbo.TGL(@tgl,'A')) set @jTotal = (@tPokok + @tDenda) - (@nd + @np)
SELECT @jkep=Jabatan,@nmkep=Nama,@npkep=NIP FROM MsUPT u LEFT JOIN MsPegawai p ON u.KepalaUPT
	= p.PegawaiID WHERE u.UPTID IN (select [Owner] from NomorKohir where KohirID = @id)
SELECT ObyekBadanNo AS NPWPD,NamaBadan AS NM_USAHA,NamaPemilik AS NM_PEMILIK,(select top 1
	vw_al_usaha from vw_obyekbadan w where w.ObyekBadanID = b.ObyekBadanID) AS AL_USAHA,
	'' AS AL_PEMILIK,j.FlagJenisPendapatan + KodeRekening AS DET_NOREK,NamaJenisPendapatan
	AS DET_JNSPAJAK,KohirID,TarifPajak AS DET_PAJAK INTO #tab FROM ((PenetapanByOmzet o
LEFT JOIN MsObyekBadan b ON o.ObyekBadanID = b.ObyekBadanID) LEFT JOIN MsJenisPendapatan j
	ON b.UsahaBadan = j.JenisPendapatanID) WHERE KohirID=@id
SELECT NPWPD,NM_USAHA,NM_PEMILIK,AL_USAHA,AL_PEMILIK,DET_NOREK,DET_JNSPAJAK,KohirID AS
	KOHIRID,DET_PAJAK,@ttp AS TGL_KETETAPAN,@awal AS TGL_AWAL,@tDenda AS DET_DENDA,@tPokok
	AS DET_NAIK,@per AS TGL_PER,@tj AS TGL_TEMPO,dbo.RP(@jTotal) AS DET_RP,@jTotal AS
	DET_TOTAL,@jkep AS JAB_KEP,@nmkep AS NM_KEP,@npkep AS NIP_KEP,@jkep AS JAB_KAS,@nmkep
	AS NM_KAS,@npkep AS NIP_KAS FROM #tab b
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab') DROP TABLE #tab commit tran;

CREATE PROCEDURE [dbo].[SP_STS]
(@idtahu varchar(3),@idbend varchar(3),@badan varchar(50),@pemda varchar(50),
@almt varchar(50),@telp varchar(50),@kota1 varchar(50),@prop1 varchar(50),
@headcek char(1),@header varchar(10),@tgl datetime,@cek char(1)) AS begin tran
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#dt') DROP TABLE #dt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pl') DROP TABLE #pl
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#np') DROP TABLE #np
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nd') DROP TABLE #nd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#cp') DROP TABLE #cp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#cd') DROP TABLE #cd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pk') DROP TABLE #pk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#dn') DROP TABLE #dn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
DECLARE @jbt varchar(50),@nmt varchar(50),@npt varchar(50),@pkt varchar(50),@jbd
varchar(50),@nmd varchar(50),@npd varchar(50),@pkd varchar(50),@bksd varchar(50),
@rksd varchar(50),@pkb dec(18,2),@bbn dec(18,2),@jml dec(18,2),@rp varchar(1024),
@sts varchar(50),@tsts datetime
SELECT @sts = NoSTS,@tsts = TglSetoran FROM SetoranUPTHdr where HeaderID=@header
SELECT @bksd = ParamStrValue from GeneralParameter where ParamID = 'bank_kasda'
SELECT @rksd = ParamStrValue from GeneralParameter where ParamID = 'norek_kasda'
SELECT @jbt=isnull(Jabatan,''),@nmt=isnull(Nama,''),@npt=isnull(NIP,''),
	@pkt=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID=@idtahu
SELECT @jbd=isnull(Jabatan,''),@nmd=isnull(Nama,''),@npd=isnull(NIP,''),
	@pkd=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID IN
	(select PegawaiID from MsBendahara where BendaharaID = @idbend)
CREATE TABLE #dt (BBN dec(18,2),BBNDENDA dec(18,2),DENDA dec(18,2),REK varchar(100),
JNS varchar(100),INI dec(18,2),Notice varchar(100),SKP varchar(100),JP varchar(100),
JPH varchar(100),Nama varchar(999),TIPE varchar(100),Model varchar(100),Merk
varchar(100),BPKB varchar(100),Rangka varchar(100),Mesin varchar(100),Thn int,
vwau varchar(999),TglBayar datetime,TglSKP datetime,Akhir datetime,plat varchar(9),
OBN varchar(100),JT varchar(100),NMT varchar(100),NPT varchar(100),PT varchar(100),
JB varchar(100),NMB varchar(100),NPB varchar(100),PB varchar(100),TTD varchar(100))
DECLARE @idth varchar(4) SET @idth = 'P'+@idtahu insert into #dt exec SP_REKAP_BLN
	@idth,@idtahu,'','','','','',@tgl,'W' delete from #dt where TglBayar <> @tgl
	update #dt set Nama = KodeRekening from #dt d left join vw_penetapanomzet o
	on SKP = KohirID where left(Jenis,3) = 'BBN'
select 'PKB' AS PB,REK AS KDREK,sum(INI) AS INI,plat AS vwplat into #pk from #dt
	group by REK,plat union select 'BBN' AS PB,Nama AS KDREK,sum(BBN) AS INI,plat
	AS vwplat from #dt group by Nama,plat delete from #pk where INI = 0

--select 'BBN' AS PB,Nama AS KDREK,sum(BBN) AS INI,plat
--	AS vwplat from #dt group by Nama,plat

select 'PKB' AS PB,(select r.KodeRekening from MsJenisPendapatan j left join
MsJenisPendapatan r on j.RekeningDenda = r.JenisPendapatanID where j.KodeRekening
	= REK and j.FlagBendaBerharga = 'N') AS REK,sum(DENDA) AS INI,REK AS KDREK,
	plat AS vwplat into #dn from #dt group by REK,plat union
select 'BBN' AS PB,(select r.KodeRekening from MsJenisPendapatan j left join
MsJenisPendapatan r on j.RekeningDenda = r.JenisPendapatanID where j.KodeRekening
	= Nama and j.FlagBendaBerharga='N') AS REK,sum(BBNDENDA) AS INI,Nama AS KDREK,
	plat AS vwplat from #dt group by Nama,plat delete from #dn where INI = 0
SET @pkb = isnull((select sum(INI) from #pk where PB='PKB'),0)
	+ isnull((select sum(INI) from #dn where PB='PKB'),0)
SET @bbn = isnull((select sum(INI) from #pk where PB='BBN'),0)
	+ isnull((select sum(INI) from #dn where PB='BBN'),0)
SELECT DISTINCT p.*,isnull(d.INI,0) AS DENDA INTO #pd FROM #pk p
	LEFT JOIN #dn d ON p.KDREK + p.vwplat = d.KDREK + d.vwplat
SELECT KodeRekening,PlatID,NamaJenisPendapatan AS NMREK INTO #pl
	FROM MsJenisPendapatan j LEFT JOIN MsPlat p ON j.PU = p.PU WHERE
FlagBendaBerharga='N' AND ParentID<>'' AND KodeRekening NOT LIKE '4.9%'
SELECT @jml = isnull((select sum(INI) from #pk),0) +
	isnull((select sum(INI) from #dn),0) SELECT @rp = dbo.RP(@jml)
SELECT DISTINCT @sts AS NOSTS,@tsts AS TGL,NMREK,left(NMREK,3) AS GRP,PlatID,
	KodeRekening AS KDREK,0 AS NP,0 AS ND,@rp AS RP,@pkb AS PKB,@bbn AS BBN,
	@jml AS JML,isnull(INI,0) AS INI,isnull(DENDA,0) AS DENDA,@jbt AS JAB_TAHU,
	@nmt AS NM_TAHU,@npt AS NIP_TAHU,@pkt AS PKT_TAHU,@jbd AS JAB_BEND,@nmd
	AS NM_BEND,@npd AS NIP_BEND,@pkd AS PKT_BEND,@bksd AS BKSD,@rksd AS RKSD
	FROM #pd LEFT JOIN #pl ON KDREK = KodeRekening and vwplat = PlatID
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#dt') DROP TABLE #dt
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pl') DROP TABLE #pl
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#np') DROP TABLE #np
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nd') DROP TABLE #nd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#cp') DROP TABLE #cp
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#cd') DROP TABLE #cd
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pk') DROP TABLE #pk
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#dn') DROP TABLE #dn
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
commit tran

--ALTER PROCEDURE [dbo].[SP_STS]
--(@idtahu varchar(3),@idbend varchar(3),@badan varchar(50),@pemda varchar(50),
--@almt varchar(50),@telp varchar(50),@kota1 varchar(50),@prop1 varchar(50),
--@headcek char(1),@header varchar(10),@tgl datetime,@cek char(1)) AS begin tran
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#dt') DROP TABLE #dt
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pl') DROP TABLE #pl
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#np') DROP TABLE #np
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nd') DROP TABLE #nd
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#cp') DROP TABLE #cp
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#cd') DROP TABLE #cd
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pk') DROP TABLE #pk
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#dn') DROP TABLE #dn
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
--DECLARE @jbt varchar(50),@nmt varchar(50),@npt varchar(50),@pkt varchar(50),@jbd
--varchar(50),@nmd varchar(50),@npd varchar(50),@pkd varchar(50),@bksd varchar(50),
--@rksd varchar(50),@pkb dec(18,2),@bbn dec(18,2),@jml dec(18,2),@rp varchar(1024),
--@sts varchar(50),@tsts datetime
--SELECT @sts = NoSTS,@tsts = TglSetoran FROM SetoranUPTHdr where HeaderID=@header
--SELECT @bksd = ParamStrValue from GeneralParameter where ParamID = 'bank_kasda'
--SELECT @rksd = ParamStrValue from GeneralParameter where ParamID = 'norek_kasda'
--SELECT @jbt=isnull(Jabatan,''),@nmt=isnull(Nama,''),@npt=isnull(NIP,''),
--	@pkt=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID=@idtahu
--SELECT @jbd=isnull(Jabatan,''),@nmd=isnull(Nama,''),@npd=isnull(NIP,''),
--	@pkd=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID IN
--	(select PegawaiID from MsBendahara where BendaharaID = @idbend)
--CREATE TABLE #dt (BBN dec(18,2),BBNDENDA dec(18,2),DENDA dec(18,2),REK varchar(100),
--JNS varchar(100),INI dec(18,2),Notice varchar(100),SKP varchar(100),JP varchar(100),
--JPH varchar(100),Nama varchar(999),TIPE varchar(100),Model varchar(100),Merk
--varchar(100),BPKB varchar(100),Rangka varchar(100),Mesin varchar(100),Thn int,
--vwau varchar(999),TglBayar datetime,TglSKP datetime,Akhir datetime,plat varchar(9),
--OBN varchar(100),JT varchar(100),NMT varchar(100),NPT varchar(100),PT varchar(100),
--JB varchar(100),NMB varchar(100),NPB varchar(100),PB varchar(100),TTD varchar(100))
--DECLARE @id1 varchar(4),@id2 varchar(4)
--select @id1 = 'P'+PegawaiID from vw_bend where BendaharaID = @idbend
--select @id2 = PegawaiID from vw_bend where BendaharaID = @idbend
--insert into #dt exec SP_HARI_WIL @id1,@id2,@tgl,'W','' UPDATE #dt
--	SET Nama = KodeRekening FROM #dt LEFT JOIN vw_penetapanomzet
--	ON SKP = KohirID WHERE left(Jenis,3) = 'BBN'
--select 'PKB' AS PB,REK AS KDREK,sum(INI) AS INI,plat AS vwplat into #pk from #dt
--	group by REK,plat union select 'BBN' AS PB,Nama AS KDREK,sum(BBN) AS INI,plat
--	AS vwplat from #dt group by Nama,plat delete from #pk where INI = 0
--select 'PKB' AS PB,(select r.KodeRekening from MsJenisPendapatan j left join
--MsJenisPendapatan r on j.RekeningDenda = r.JenisPendapatanID where j.KodeRekening
--	= REK and j.FlagBendaBerharga = 'N') AS REK,sum(DENDA) AS INI,REK AS KDREK,
--	plat AS vwplat into #dn from #dt group by REK,plat union
--select 'BBN' AS PB,(select r.KodeRekening from MsJenisPendapatan j left join
--MsJenisPendapatan r on j.RekeningDenda = r.JenisPendapatanID where j.KodeRekening
--	= Nama and j.FlagBendaBerharga='N') AS REK,sum(BBNDENDA) AS INI,Nama AS KDREK,
--	plat AS vwplat from #dt group by Nama,plat delete from #dn where INI = 0
--SET @pkb = isnull((select sum(INI) from #pk where PB='PKB'),0)
--	+ isnull((select sum(INI) from #dn where PB='PKB'),0)
--SET @bbn = isnull((select sum(INI) from #pk where PB='BBN'),0)
--	+ isnull((select sum(INI) from #dn where PB='BBN'),0)
--SELECT DISTINCT p.*,isnull(d.INI,0) AS DENDA INTO #pd FROM #pk p
--	LEFT JOIN #dn d ON p.KDREK + p.vwplat = d.KDREK + d.vwplat
--SELECT KodeRekening,PlatID,NamaJenisPendapatan AS NMREK INTO #pl
--	FROM MsJenisPendapatan j LEFT JOIN MsPlat p ON j.PU = p.PU WHERE
--FlagBendaBerharga='N' AND ParentID<>'' AND KodeRekening NOT LIKE '4.9%'
--SELECT @jml = isnull((select sum(INI) from #pk),0) +
--	isnull((select sum(INI) from #dn),0) SELECT @rp = dbo.RP(@jml)
--SELECT DISTINCT @sts AS NOSTS,@tsts AS TGL,NMREK,left(NMREK,3) AS GRP,PlatID,
--	KodeRekening AS KDREK,0 AS NP,0 AS ND,@rp AS RP,@pkb AS PKB,@bbn AS BBN,
--	@jml AS JML,isnull(INI,0) AS INI,isnull(DENDA,0) AS DENDA,@jbt AS JAB_TAHU,
--	@nmt AS NM_TAHU,@npt AS NIP_TAHU,@pkt AS PKT_TAHU,@jbd AS JAB_BEND,@nmd
--	AS NM_BEND,@npd AS NIP_BEND,@pkd AS PKT_BEND,@bksd AS BKSD,@rksd AS RKSD
--	FROM #pd LEFT JOIN #pl ON KDREK = KodeRekening and vwplat = PlatID
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#dt') DROP TABLE #dt
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pl') DROP TABLE #pl
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#np') DROP TABLE #np
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#nd') DROP TABLE #nd
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#cp') DROP TABLE #cp
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#cd') DROP TABLE #cd
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pk') DROP TABLE #pk
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#dn') DROP TABLE #dn
--IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#pd') DROP TABLE #pd
--commit tran;

CREATE PROCEDURE [dbo].[SP_STSUPT]
(@idtahu varchar(3),@idbend varchar(3),@badan varchar(50),@pemda varchar(50),
@almt varchar(50),@telp varchar(50),@kota1 varchar(50),@prop1 varchar(50),
@headcek char(1),@header varchar(10),@tgl datetime,@cek char(1)) AS begin tran
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#tab')DROP TABLE #tab
DECLARE @jbt varchar(50),@nmt varchar(50),@npt varchar(50),@pkt varchar(50),
	@jbd varchar(50),@nmd varchar(50),@npd varchar(50),@pkd varchar(50),
	@bksd varchar(50),@rksd varchar(50),@pkb dec(18,2),@bbn dec(18,2)
SELECT @bksd=ParamStrValue from GeneralParameter where ParamID='bank_kasda'
SELECT @rksd=ParamStrValue from GeneralParameter where ParamID='norek_kasda'
SELECT @jbt=isnull(Jabatan,''),@nmt=isnull(Nama,''),@npt=isnull(NIP,''),
	@pkt=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID = @idtahu
SELECT @jbd=isnull(Jabatan,''),@nmd=isnull(Nama,''),@npd=isnull(NIP,''),
	@pkd=isnull(Pangkat,'') FROM MsPegawai WHERE PegawaiID IN (select
	PegawaiID from MsBendahara where BendaharaID = @idbend)
SELECT NoSTS AS NOSTS,dbo.TGL(v.TglSetoran,'A') AS TGL,v.JmlSetoran AS JML,
	p.NamaJenisPendapatan AS NMREK,p.KodeRekening AS KDREK,dbo.RP(v.JmlSetoran)
	AS RP,d.JmlSetoran AS PD,(case when p.NamaJenisPendapatan like '%PKB%' then
	'PKB' else 'BBN' end) AS GRP INTO #tab FROM ((vw_setoranupt v LEFT JOIN
	SetoranUPTDtl d ON v.HeaderID = d.HeaderID) LEFT JOIN MsJenisPendapatan p
	ON d.JenisPendapatanID = p.JenisPendapatanID) WHERE v.HeaderID = @header
	AND v.TglSetoran = @tgl
SET @pkb = isnull((SELECT sum(PD) FROM #tab WHERE NMREK like '%PKB%'),0)
SET @bbn = isnull((SELECT sum(PD) FROM #tab WHERE NMREK like '%BBN%'),0)
SELECT NOSTS,TGL,JML,KDREK,NMREK,sum(PD) AS PD,RP,GRP,@jbt AS JAB_TAHU,@nmt AS
	NM_TAHU,@npt AS NIP_TAHU,@pkt AS PKT_TAHU,@jbd AS JAB_BEND,@nmd AS NM_BEND,
	@npd AS NIP_BEND,@pkd AS PKT_BEND,@bksd AS BKSD,@rksd AS RKSD,@pkb AS PKB,
	@bbn AS BBN FROM #tab GROUP BY NOSTS,TGL,JML,KDREK,NMREK,RP,GRP
	ORDER BY KDREK,NMREK
IF EXISTS(SELECT name FROM tempdb..sysobjects WHERE name='#tab')DROP TABLE #tab
commit tran;

CREATE PROCEDURE [dbo].[SP_TAGIHAN] (@np varchar(30)) AS
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tg') DROP TABLE #tg
begin tran CREATE TABLE #tg (urut int identity(1,1),Rek varchar(30),Pj dec(18,2),
	Dn dec(18,2),Aw datetime,Ak datetime,KB varchar(50),TB datetime)
INSERT INTO #tg (Rek,Pj,Dn,Aw,Ak,KB,TB) SELECT KodeRekening,Pajak + JKenaikan,
JDenda,o.MasaAwal,o.MasaAkhir,n.KohirKet,s.TglBayar FROM ((vw_penetapanomzet o
	LEFT JOIN SetoranHist s ON o.NoKohir = s.NoKohir AND o.KohirID = s.SubKohir)
	LEFT JOIN NomorKohir n ON o.KohirID = n.KohirID) WHERE ObyekBadanNo=@np AND
	(right(Keterangan,8)='00000000' OR Keterangan is null) AND NTPD is null AND
	CekSTS + CekSTSDenda = ''
SELECT (select min(Aw) from #tg) AS AWAL,(select max(Ak) from #tg)AS AKHIR,
	isnull((select sum(Pj)from #tg where left(Rek,8)='4.1.1.01'),0)AS PPKB,
	isnull((select sum(Dn)from #tg where left(Rek,8)='4.1.1.01'),0)AS DPKB,
	isnull((select sum(Pj)from #tg where left(Rek,8)='4.1.1.03'),0)AS PBBN,
	isnull((select sum(Dn)from #tg where left(Rek,8)='4.1.1.03'),0)AS DBBN,
	isnull((select sum(Pj)from #tg where left(Rek,8)='4.9.9.02'),0)AS PSWD,
	isnull((select sum(Dn)from #tg where left(Rek,8)='4.9.9.02'),0)AS DSWD,
	isnull((select sum(Pj)from #tg where left(Rek,8)='4.9.9.01'),0)AS PPNB,
	isnull((select sum(Dn)from #tg where left(Rek,8)='4.9.9.01'),0)AS DPNB,
isnull((select KB from #tg where urut=1),'')AS KB1,isnull((select KB from #tg
	where urut=2),'')AS KB2,isnull((select KB from #tg where urut=3),'')AS KB3,
isnull((select KB from #tg where urut=4),'')AS KB4,isnull((select KB from #tg
	where urut=5),'')AS KB5,isnull((select KB from #tg where urut=6),'')AS KB6,
	(select top 1 TB from #tg) AS TB
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name='#tg') DROP TABLE #tg
commit tran;

CREATE PROCEDURE [dbo].[SP_TEGUR]
(@pemda varchar(50),@pid int) AS begin tran DECLARE @telp varchar(50),
@nmp varchar(50),@jbt varchar(100),@nmt varchar(50),@nip varchar(50),
@kota varchar(50)
SELECT @nmp=isnull(Nama,''),@telp=isnull(NoTelp,'') FROM MsPegawai WHERE
	PegawaiID IN (select Petugas from Penagihan where PenagihanID=@pid)
SELECT @jbt=isnull(Jabatan,''),@nmt=isnull(Nama,''),@nip=isnull(NIP,'')
	FROM MsPegawai WHERE PegawaiID IN (select Penandatangan from Penagihan
	where PenagihanID=@pid) SET @kota = isnull((select IbuKotaKab from
	MsKotaProp where KotaPropID IN (select top 1 SS1 from MsPegawai p
	left join MsUPT u on p.UPTID = u.UPTID)),'')
SELECT DISTINCT a.WPID,JenisKendaraan,Merk,w.MerkID,t.NamaTarif,dbo.VNP(OBN)
	AS OBN,NamaBadan,w.Jenis,w.Tipe,w.ThnBuat,IbuKotaKab,w.Cylinder,MasaAwal,
	MasaAkhir,Ke,dbo.VNP(NopolEks) AS NopolEks,vw_al_usaha,AlamatUPT,TelpUPT,
	UPT,PokokPKB AS pPKB,PokokBBN AS pBBN,PokokSWD AS pSWD,DendaPKB AS dPKB,
DendaBBN AS dBBN,DendaSWD AS dSWD,@kota AS KOTA,@jbt AS JAB,@nmt AS NM,@nip
	AS NIP,TglTeguran,@nmp AS PET,@telp AS TELP,ltrim(rtrim(NoTelpBadan))
	+ ' ' + ltrim(rtrim(NoFaxBadan)) AS TELPWP FROM (((((((Penagihan a
	LEFT JOIN vw_history w ON a.HistoryID = w.HistoryID) LEFT JOIN MsUPT u
	ON right(u.SS1,2) = left(w.KecamatanBadan,2) AND left(KodeUPT,4) =
	(select left(kode_badan,4) from vw_header)) LEFT JOIN MsKotaProp p ON
	right(p.KotaPropID,2) = left(w.KecamatanBadan,2)) LEFT JOIN MsMerk m
	ON w.MerkID = m.MerkID) LEFT JOIN MsJenisTarif j ON w.Jenis = j.Jenis)
	LEFT JOIN MsTarifKompleks t ON w.MerkID = t.MerkID AND w.Tipe = t.Tipe
	AND w.ThnBuat = t.ThnBuat AND j.JenisTarif = t.JenisTarif) LEFT JOIN
MsJenisKendaraan k ON w.Jenis = k.Jenis) WHERE PenagihanID=@pid commit tran;

CREATE PROCEDURE [dbo].[SP_TEGURAN]
(@idtahu varchar(3),@idstj varchar(3),@idbuat varchar(3),@badan1 varchar(100),@pemda1 varchar(100),
@alamat1 varchar(100),@telepon1 varchar(100),@bulan1 varchar(100),@tgllap1 varchar(100),@kota1
varchar(100),@bln varchar(2),@thn varchar(4),@id varchar(100),@nama varchar(100),@alamat
varchar(100),@npwpd varchar(100),@tgljt varchar(100),@kohirid varchar(100),@tgltetap varchar(100))
AS DECLARE @jbt varchar(100),@nmt varchar(50),@npt varchar(50),@idint int
SELECT @jbt = isnull(Jabatan,''),@nmt = isnull(Nama,''),@npt = isnull(NIP,'')
	FROM MsPegawai WHERE PegawaiID = @idtahu SET @idint = convert(int,@id)
SELECT NoSurat AS DET_NOSURAT,dbo.TGL(TglSurat,'A') AS DET_TGLSURAT,Jenis AS DET_JENIS,
	dbo.TGL(MasaAwal,'E') + ' - ' + dbo.TGL(MasaAkhir,'E') AS DET_PERIODE,JDenda AS
	DET_SANKSI,dbo.TGL(MasaAkhir,'A') AS DET_JT,Pajak + JKenaikan as DET_POKOK,
	@jbt AS JAB_TAHU,@nmt AS NM_TAHU,@npt AS NIP_TAHU FROM SuratTeguranHist s
	LEFT JOIN vw_penetapanomzet o ON s.KohirID = o.KohirID WHERE SuratID = @idint;

CREATE PROCEDURE [dbo].[SP_WAMSG]
(@id varchar(100),@ph varchar(50),@msg varchar(1024),@stk varchar(1),
@stb varchar(1),@par varchar(100)) AS begin tran INSERT INTO Pesan
(PesanID,Pengirim,Penerima,Pesan,DateUpd,StatKirim,StatBaca,ParentID)
SELECT @id,@ph,'',@msg,getdate(),@stk,@stb,@par commit tran;

CREATE PROCEDURE [dbo].[SP_WJB_PAJAK] (@idbuat varchar(2),@np varchar(10)) AS
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab1') DROP TABLE #tab1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab2') DROP TABLE #tab2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab3') DROP TABLE #tab3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab4') DROP TABLE #tab4
DECLARE @jab varchar(100),@nama varchar(50),@nip varchar(50),@cek varchar(20)
SELECT @jab = isnull(Jabatan,''),@nama = isnull(Nama,''),@nip = isnull(NIP,'')
	FROM MsPegawai WHERE PegawaiID = @idbuat SET @np = ltrim(rtrim(@np))
SELECT NoKohir,Pajak AS TTP_SKPD INTO #tab1 FROM vw_penetapanomzet WHERE ObyekBadanNo=@np
SELECT NoKohir,JDenda + JKenaikan AS TTP_SKPDT INTO #tab2 FROM vw_penetapanomzet WHERE
	ObyekBadanNo=@np SELECT NoKohir,JBayar AS STR_SKPD INTO #tab3 FROM vw_penetapanomzet
	WHERE ObyekBadanNo=@np SELECT @cek = KodeUPT FROM MsPegawai p LEFT JOIN MsUPT u
	ON p.UPTID = u.UPTID WHERE PegawaiID = @idbuat
SELECT ObyekBadanNo,ObyekBadanID,NoKohir,OmzetBase,Jenis,MasaAwal,MasaAkhir,(case when
	KodeRekening like '4.1.1.01%' then dbo.TGL(MasaAwal,'E') +' - '+ dbo.TGL(MasaAkhir,'E')
	else '' end) AS MASA,isnull(KohirID,'') AS KOHIRID,TglPenetapan AS DET_TGL,KodeRekening
	INTO #tab4 FROM vw_penetapanomzet WHERE ObyekBadanNo = @np
if left(@cek,1)='1' begin DELETE FROM #tab4 WHERE KodeRekening LIKE '4.9%' end else
if @cek like '9.99.00.01%' begin DELETE FROM #tab4 WHERE KodeRekening NOT LIKE '4.9.9.01%'
	end else begin DELETE FROM #tab4 WHERE KodeRekening NOT LIKE '4.9.9.02%' end
SELECT t4.ObyekBadanNo,t4.ObyekBadanID,t4.NoKohir,OmzetBase,t4.Jenis,MasaAwal,MasaAkhir,MASA,
	KOHIRID,DET_TGL,b.ObyekBadanNo AS NPWPD,NamaBadan AS NM_BADAN,(select top 1 vw_al_usaha
from vw_obyekbadan w where w.ObyekBadanID = b.ObyekBadanID) AS AL_USAHA,TTP_SKPD,TTP_SKPDT,
	STR_SKPD,@jab AS JAB_BUAT,@nama AS NM_BUAT,@nip AS NIP_BUAT FROM ((((#tab4 t4 LEFT JOIN
	MsObyekBadan b ON t4.ObyekBadanID = b.ObyekBadanID) LEFT JOIN #tab1 t1 ON t4.NoKohir =
t1.NoKohir) LEFT JOIN #tab2 t2 ON t4.NoKohir = t2.NoKohir) LEFT JOIN #tab3 t3 ON t4.NoKohir
	= t3.NoKohir) WHERE b.ObyekBadanNo = @np
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab1') DROP TABLE #tab1
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab2') DROP TABLE #tab2
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab3') DROP TABLE #tab3
IF EXISTS (SELECT name FROM tempdb..sysobjects WHERE name = '#tab4') DROP TABLE #tab4;