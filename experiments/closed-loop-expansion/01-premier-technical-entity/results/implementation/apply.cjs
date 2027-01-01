const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../..');
for(const p of ['index.html','about-us/index.html','services/index.html']){
 const f=path.join(root,'candidate/site',p),s=fs.readFileSync(f,'utf8');
 const a='"name":"","url":"https://premierwesthomes.com/"';
 if(!s.includes(a))throw Error('Expected empty identity absent: '+p);
 fs.writeFileSync(f,s.replace(a,'"name":"Premier West Homes","url":"https://premierwesthomes.com/"'));
}
