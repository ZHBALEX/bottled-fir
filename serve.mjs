import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const routes=new Map(['','original/','glass/'].flatMap(path=>{
  const file=path+'index.html';
  return [['/'+path,file],['/'+file,file]];
}));
const server=createServer(async (request,response)=>{
  const path=request.url.split('?')[0];
  if (!routes.has(path)) {response.writeHead(404);response.end();return}
  try{
    const page=await readFile(new URL(routes.get(path),import.meta.url));
    response.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
    response.end(page);
  }catch{response.writeHead(500);response.end('Run node build.mjs first.')}
});
server.listen(41764,'127.0.0.1',()=>console.log('http://127.0.0.1:41764/glass/'));
