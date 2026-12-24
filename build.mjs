import {readFileSync,writeFileSync} from 'node:fs';
import {Script} from 'node:vm';
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8').trim();
const files=['fluid','motion','materials','tree3d','habitat','bottle3d','studio','play'];
const project=files.map(key=>'// ── '+key+'.js ──\n'+read('src/'+key+'.js')).join('\n\n');
const bundle=[ '/*\n'+read('vendor/three.LICENSE.txt')+'\n*/\n'+read('vendor/three.js'),
  '(() => {\n"use strict";\n'+project+'\n})();'].map(code=>{
  new Script(code);
  return '<script>\n'+code.replace(/<\/script/gi,'<\\/script')+'\n</script>';
});
const poster=readFileSync(new URL('glass/preview.jpg',import.meta.url)).toString('base64');
const page=read('src/exhibit.html').replace('/* styles */',()=>read('src/exhibit.css'))
 .replace('id="poster"','id="poster" src="data:image/jpeg;base64,'+poster+'"')
 .replace('<!-- code -->',()=>bundle.join('\n'));
writeFileSync(new URL('glass/index.html',import.meta.url),page+'\n');
console.log('Built standalone glass/index.html, '+Math.round(Buffer.byteLength(page)/1024)+' KiB');
