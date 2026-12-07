import fs from 'fs';
const titles = JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const UA = {'User-Agent':'AgriLinkDemoSeeder/1.0 (open-source demo seeding) node-fetch'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(u,bin){ for(let i=0;i<8;i++){ const r=await fetch(u,{headers:UA}); if(bin){ if(r.ok) return Buffer.from(await r.arrayBuffer()); } else { const t=await r.text(); try{return JSON.parse(t)}catch{} } await sleep(15000*(i+1)); } throw new Error('blocked '+u); }
const meta = fs.existsSync('meta.json')?JSON.parse(fs.readFileSync('meta.json','utf8')):{};
for (const [key,title] of Object.entries(titles)) {
  if (meta[key]?.title===title && fs.existsSync(`${key}.jpg`)) continue;
  await sleep(4000);
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({action:'query',format:'json',titles:title,prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'1000'}).forEach(([k,v])=>u.searchParams.set(k,v));
  const j=await get(u); const p=Object.values(j.query.pages)[0]; const ii=p.imageinfo[0]; const m=ii.extmetadata;
  const strip=s=>(s||'').replace(/<[^>]+>/g,'').trim();
  fs.writeFileSync(`${key}.jpg`, await get(ii.thumburl,true));
  meta[key]={title, page:ii.descriptionurl, artist:strip(m.Artist?.value), license:m.LicenseShortName?.value, licenseUrl:m.LicenseUrl?.value||''};
  fs.writeFileSync('meta.json',JSON.stringify(meta,null,1)); console.log('ok',key);
}
