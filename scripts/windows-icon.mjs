import * as R from 'resedit';import fs from 'fs';
const f='build/windows/Hoverboard.exe';const exe=R.NtExecutable.from(fs.readFileSync(f),{ignoreCert:true});const res=R.NtExecutableResource.from(exe);
const ico=R.Data.IconFile.from(fs.readFileSync('icon.ico'));const g=R.Resource.IconGroupEntry.fromEntries(res.entries);
R.Resource.IconGroupEntry.replaceIconsForResource(res.entries,g[0].id,g[0].lang,ico.icons.map(i=>i.data));
const v=R.Resource.VersionInfo.fromEntries(res.entries)[0];v.setFileVersion(1,12,0,0);v.setProductVersion(1,12,0,0);
for(const l of v.getAllLanguagesForStringValues()){v.setStringValues(l,{ProductName:'Hoverboard',FileDescription:'Hoverboard',CompanyName:'',InternalName:'Hoverboard',OriginalFilename:'Hoverboard.exe',LegalCopyright:''})}
v.outputToResourceEntries(res.entries);res.outputResource(exe);fs.writeFileSync(f,Buffer.from(exe.generate()));
