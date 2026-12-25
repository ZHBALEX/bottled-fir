// Source images stay unmodified. Inlining keeps the exhibit playable offline,
// including from file:// with no server, CORS configuration or API keys.
import {readFileSync,writeFileSync} from 'node:fs';
import {Script} from 'node:vm';
const load=path=>readFileSync(new URL(path,import.meta.url));
const read=path=>load(path).toString('utf8').replace(/\r\n/g,'\n').trim();
const scripts=['places','route','rider','ocean','craft','constellation','globe','flight'].map(key=>read(key+'.js')).join('\n');
const maps=['day'].map(key=>'data:image/jpeg;base64,'+load('maps/'+key+'.jpg').toString('base64'));
const vendor='/*\n'+read('../vendor/three.LICENSE.txt')+'\n*/\n'+read('../vendor/three.js');
const packed=load('maps/oscar.bin').toString('base64');
const logic='(()=>{\n"use strict";\nconst images='+JSON.stringify(maps)+',oscar='+JSON.stringify(packed)+',elements='+read('maps/active.json')+';\n'+scripts+'\n})();';
function embed(code){
  new Script(code);
  return '<script>\n'+code.replace(/<\/script/gi,'<\\/script')+'\n</script>';
}
const html=read('page.html').replace('/* CSS */',()=>read('exhibit.css')).replace('<!-- JS -->',()=>embed(vendor)+'\n'+embed(logic));
writeFileSync(new URL('index.html',import.meta.url),html+'\n');
console.log('Built orbit/index.html',Math.round(Buffer.byteLength(html)/1024),'KiB');
