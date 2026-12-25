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
for(const [edition,file] of [['silver','index'],['aircraft','aircraft'],['water','water']]){
  const original=edition==='silver';
  const intro=original?'':read(edition+'.js')+'\n';
  const effect=load(original?'silver.js':'formation.js').toString('utf8').replace(/\r\n/g,'\n').trimEnd();
  const flight=read('flight.js').replace('  /* GREETING */',()=>effect);
  const logic='(()=>{\n"use strict";\nconst edition='+JSON.stringify(edition)+';\n'+shared+'\n'+intro+flight+'\n})();';
  const html=read('page.html').replace('/* CSS */',()=>read('exhibit.css')).replace('<!-- JS -->',()=>embed(vendor)+'\n'+embed(logic)).replace(/[ \t]+$/gm,'');
  writeFileSync(new URL(file+'.html',import.meta.url),html+'\n');
  console.log('Built orbit/'+file+'.html',Math.round(Buffer.byteLength(html)/1024),'KiB');
}
