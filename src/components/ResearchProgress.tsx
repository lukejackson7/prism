import {useEffect,useRef,useState,type ReactNode} from 'react';
import {LinearProgress,Paper,Typography} from '@mui/material';

type Row=Record<string,any>;
export function ResearchProgress({operation:op,status,running,children}:{operation:Row;status:string;running:boolean;children:ReactNode}){
  const [expanded,setExpanded]=useState(false);
  const previous=useRef({id:op.id,running});
  useEffect(()=>{
    if(previous.current.id!==op.id||previous.current.running&&!running)setExpanded(false);
    previous.current={id:op.id,running};
  },[op.id,running]);
  return <Paper className="research-progress">
    <div className="research-summary">
      <div><Typography fontWeight={700} role="status">{status}</Typography>
        {running&&<Typography variant="caption">{op.activity?.stage||'Processing saved research'}{op.activity?.business?` / ${op.activity.business}`:''}</Typography>}
      </div>
      <div className="research-summary-counts">
        <span><strong>{op.counts.requested}</strong> requested</span>
        <span><strong>{op.counts.verified}</strong> qualified</span>
        <span><strong>{op.results.filter((r:Row)=>r.visibility?.count>0).length}</strong> measured</span>
        <span><strong>${Number(op.committed??0).toFixed(2)}</strong> of ${Number(op.maxBudget??0).toFixed(2)} authorized</span>
      </div>
      <button type="button" aria-expanded={expanded} aria-controls="research-details" onClick={()=>setExpanded(v=>!v)}>{expanded?'Collapse details':'Expand details'}</button>
    </div>
    {running&&<LinearProgress aria-label="Research in progress" sx={{height:3}}/>}
    <div id="research-details" hidden={!expanded} className="research-details">{children}</div>
  </Paper>;
}
