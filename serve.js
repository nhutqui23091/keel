const http=require('http');const fs=require('fs');const path=require('path');
const root=process.argv[2]||'game';
http.createServer((req,res)=>{
  let p=path.join(root, decodeURIComponent(req.url.split('?')[0]));
  try { if (fs.statSync(p).isDirectory()) p=path.join(p,'index.html'); } catch(e){}
  fs.readFile(p,(e,d)=>{
    if(e){res.statusCode=404;res.end('not found');return;}
    const ext=path.extname(p);
    const ct={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon'}[ext]||'application/octet-stream';
    res.setHeader('Content-Type',ct);res.end(d);
  });
}).listen(process.argv[3]||8123,()=>console.log('listening',process.argv[3]||8123));