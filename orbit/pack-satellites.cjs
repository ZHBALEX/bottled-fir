const fs=require('fs');
const rows=fs.readFileSync(process.argv[2],'utf8').trim().split('\n').slice(1);
const ref=Date.UTC(2026,11,25);
const data=rows.map(line=>{
 const [,epoch,n,e,i,node,w,m]=line.trim().split(',').slice(-16);
 const phase=(+m+360*n*(ref-Date.parse(epoch+'Z'))/86400000)%360;
 const a=[+n,+e,+i,+node,+w,+phase.toFixed(6)];
 if(!a.every(Number.isFinite)||n<=0||e>=1)throw Error(line);
 return a;
});
fs.writeFileSync(__dirname+'/maps/active.json',JSON.stringify(data));
