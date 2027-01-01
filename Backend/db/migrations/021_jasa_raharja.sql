BEGIN;
INSERT INTO public.approle (roleid,idapp,"role",role_type,menuid,parentid,link,kdlevel,is_show)
VALUES ('09.07.',2,'Jasa Raharja','D ','907','9','/laporan/jasa-raharja',2,1)
ON CONFLICT (roleid) DO NOTHING;

INSERT INTO public.appotor (kdgroup,roleid,ket,created_by,updated_by)
SELECT g.kdgroup,r.roleid,r."role",'legacy_rbac','legacy_rbac'
FROM public.appgroupuser g CROSS JOIN public.approle r
WHERE g.kdgroup IN ('adminjr','jr')
  AND (r.roleid='09.' OR (r.roleid='09.07.' AND r.link='/laporan/jasa-raharja'))
ON CONFLICT (kdgroup,roleid) DO NOTHING;
COMMIT;
