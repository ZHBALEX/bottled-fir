// Source images stay unmodified. Inlining keeps the exhibit playable offline,
// including from file:// with no server, CORS configuration or API keys.
import {readFileSync,writeFileSync} from 'node:fs';
import {Script} from 'node:vm';
const load=path=>readFileSync(new URL(path,import.meta.url));
const read=path=>load(path).toString('utf8').replace(/\r\n/g,'\n').trim();
const scripts=['places','route','rider','ocean','craft','constellation','globe'].map(key=>read(key+'.js')).join('\n');
const maps=['day'].map(key=>'data:image/jpeg;base64,'+load('maps/'+key+'.jpg').toString('base64'));
const vendor='/*\n'+read('../vendor/three.LICENSE.txt')+'\n*/\n'+read('../vendor/three.js');
const packed=load('maps/oscar.bin').toString('base64');
function embed(code){
  new Script(code);
  return '<script>\n'+code.replace(/<\/script/gi,'<\\/script')+'\n</script>';
}
const shared='const images='+JSON.stringify(maps)+',oscar='+JSON.stringify(packed)+',elements='+read('maps/active.json')+';\n'+scripts;
// Keep the original planet unchanged. Previously shared aircraft/water URLs
// load the same standalone scenes as winter/, including file:// previews.
const effect=load('silver.js').toString('utf8').replace(/\r\n/g,'\n').trimEnd();
const flight=read('flight.js').replace('  /* GREETING */',()=>effect);
const logic='(()=>{\n"use strict";\nconst edition="silver";\n'+shared+'\n'+flight+'\n})();';
const html=read('page.html').replace('/* CSS */',()=>read('exhibit.css')).replace('<!-- JS -->',()=>embed(vendor)+'\n'+embed(logic)).replace(/[ \t]+$/gm,'');
writeFileSync(new URL('index.html',import.meta.url),html+'\n');
for(const key of ['aircraft','water']){
  const alias=read('../winter/'+key+'.html').replace('<head>','<head><base href="../winter/">');
  writeFileSync(new URL(key+'.html',import.meta.url),alias+'\n');
}
console.log('Built orbit/index.html and the two independent card entries');
