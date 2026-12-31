import {useEffect,useState} from 'react';
import {LinearProgress,Paper,Skeleton,Stack,Typography} from '@mui/material';

export function SavedResearchLoading({business}:{business?:string}){
 const [seconds,setSeconds]=useState(0);
 useEffect(()=>{const started=Date.now();setSeconds(0);const timer=setInterval(()=>setSeconds(Math.floor((Date.now()-started)/1000)),1000);return()=>clearInterval(timer);},[business]);
 return <Paper sx={{p:3}} aria-busy="true" data-testid="saved-research-loading"><Stack spacing={2}>
  <Typography role="status" aria-live="polite">{business?`Loading ${business} assessment…`:'Loading saved research…'}</Typography>
  <Typography variant="body2" color="text.secondary">{business?'Loading and checking this business’s saved evidence.':'Loading saved results and measurement summaries.'}{seconds>=3?` ${seconds} seconds elapsed.`:''}</Typography>
  <LinearProgress aria-label={business?'Loading business assessment':'Loading saved research'}/>
  <Skeleton variant="rounded" height={36}/><Skeleton variant="rounded" height={72}/>
 </Stack></Paper>;
}
