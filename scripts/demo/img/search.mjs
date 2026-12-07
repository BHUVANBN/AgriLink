const qs = process.argv.slice(2);
const UA = {'User-Agent':'AgriLinkDemoSeeder/1.0 (https://github.com/; open-source demo seeding) node-fetch'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(u){ for(let i=0;i<8;i++){ const r=await fetch(u,{headers:UA}); const t=await r.text(); try{return JSON.parse(t)}catch{ await sleep(20000*(i+1)); } } throw new Error('blocked'); }
for (const q of qs) {
  await sleep(5000);
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({action:'query',format:'json',generator:'search',gsrsearch:q+' filetype:bitmap',gsrnamespace:'6',gsrlimit:'6',prop:'imageinfo',iiprop:'url|extmetadata|size',iiurlwidth:'800'}).forEach(([k,v])=>u.searchParams.set(k,v));
  const j = await get(u);
  console.log('## '+q);
  for (const p of Object.values(j.query?.pages??{}).sort((a,b)=>a.index-b.index)) {
    const ii=p.imageinfo[0]; const m=ii.extmetadata;
    console.log(`  ${p.title} | ${m.LicenseShortName?.value} | ${ii.width}x${ii.height}`);
  }
}
