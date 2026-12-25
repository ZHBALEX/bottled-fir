import fs from 'node:fs';
// Earth & Space Research OSCAR, 2014-01-31. See README for source.
const [u,v]=JSON.parse(fs.readFileSync(process.argv[2]));
if(u.header.nx!==1080||u.header.ny!==481||u.header.lo1!==20)throw Error('Unexpected grid');
const bytes=Buffer.alloc(1080*481*2);
for(let i=0;i<u.data.length;i++){
  if(u.data[i]==null||v.data[i]==null)continue;
  for(const [k,value] of [u.data[i],v.data[i]].entries())
    bytes[i*2+k]=128+Math.max(-127,Math.min(127,Math.round(value*64)));
}
fs.writeFileSync(new URL('maps/oscar.bin',import.meta.url),bytes);
