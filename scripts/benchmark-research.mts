import {concurrentEach} from '../server/src/concurrency.js';
import {writeFileSync,mkdirSync} from 'node:fs';
const trials=[];
for(const concurrency of [1,2,3]){
 let active=0,peak=0;const started=performance.now();
 await concurrentEach(Array.from({length:12},(_,i)=>i),concurrency,async()=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,40));active--;});
 trials.push({concurrency,peak,durationMs:performance.now()-started});
}
const results={scope:'Synthetic waiting jobs only; no API, crawl, or live provider latency measurement',jobs:12,waitMsPerJob:40,trials,speedupTwo:trials[0].durationMs/trials[1].durationMs,speedupThree:trials[0].durationMs/trials[2].durationMs};
mkdirSync('tmp/architecture',{recursive:true});writeFileSync('tmp/architecture/concurrency-benchmark.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
