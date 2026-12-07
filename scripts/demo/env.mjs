import fs from 'fs';
const R='/home/batman/Projects/AgriLink';
for (const line of fs.readFileSync(R+'/.env','utf8').split('\n')) {
  const m=line.match(/^([A-Z0-9_]+)=(.*)$/); if(!m) continue;
  let v=m[2].trim(); if(/^".*"$|^'.*'$/.test(v)) v=v.slice(1,-1);
  if(!(m[1] in process.env)) process.env[m[1]]=v;
}
export const ROOT=R;
export async function client(svc, envName){
  const mod=await import(`${R}/services/${svc}/prisma/client/index.js`);
  const P=mod.PrismaClient||mod.default.PrismaClient;
  return new P({datasources:{db:{url:(u=>u+(u.includes('?')?'&':'?')+'connect_timeout=60&pool_timeout=60')(process.env[envName])}}});
}
