import test from 'node:test';
import assert from 'node:assert/strict';
import {crawl} from './audit.js';
import {normalizeWebsite,publicAddress,scopedUrl,selectAddress} from './crawlNetwork.js';

test('normalization, network boundaries and redirect scope',()=>{
  assert.equal(normalizeWebsite('WWW.Example.org/a#b'),'https://www.example.org/a');
  for(const ip of ['127.0.0.1','10.1.2.3','169.254.169.254','::1','::ffff:127.0.0.1','fd00::1'])assert.equal(publicAddress(ip),false);
  assert.throws(()=>selectAddress([{address:'8.8.8.8',family:4},{address:'192.168.1.1',family:4}]));
  assert.throws(()=>scopedUrl('https://elsewhere.example','https://example.org','https://example.org'));
  assert.equal(scopedUrl('https://www.example.org','http://example.org','http://example.org'),'https://www.example.org/');
});
test('robots groups, empty responses and blocked pages',async()=>{
  const seen:string[]=[];
  const result=await crawl('example.org',{maxPages:2,delay:0},async url=>{
    seen.push(url);
    const path=new URL(url).pathname;
    const rules='User-agent: *\nDisallow: /hidden\nUser-agent: Googlebot\nAllow: /';
    return {status:200,headers:{'content-type':'text/html'},body:path==='/robots.txt'?rules:path==='/'?'<title>Example</title><h1>Roof repair</h1><a href="/hidden">Hidden</a>':'Unavailable'};
  });
  assert.equal(result.pages.length,1);
  assert.ok(!seen.includes('https://example.org/hidden'));
  const blank=await crawl('example.org',{delay:0},async()=>({status:200,headers:{'content-type':'text/html'},body:''}),async()=>({html:'',validation:{status:'failed',visibleCharacters:0,mainCharacters:0,exposedMarkup:false,errors:[],blockedResources:0,scope:'Fixture browser',observedAt:new Date().toISOString()}}));
  assert.ok(blank.findings.some(f=>f.key==='visual-rendering'&&f.status==='Confirmed issue'));
});
