import React,{lazy,Suspense} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter,NavLink,Route,Routes} from 'react-router-dom';
import {Alert,Box,Container,LinearProgress,Typography} from '@mui/material';
import './styles.css';
import './workspace.css';
const screens={
  Overview:lazy(()=>import('./pages/OperatorHome')),
  Markets:lazy(()=>import('./pages/Markets')),
  Discover:lazy(()=>import('./pages/Discover')),
  Prospects:lazy(()=>import('./pages/Prospects')),
  Auditor:lazy(()=>import('./pages/Auditor')),
  Reports:lazy(()=>import('./pages/Commercial').then(m=>({default:m.Reports}))),
  Clients:lazy(()=>import('./pages/Commercial').then(m=>({default:m.Clients}))),
  Settings:lazy(()=>import('./pages/Settings'))
};
function Workspace(){
  return <><aside className="sidebar"><div className="brand"><span className="brand-mark">P</span><Typography variant="h6">PRISM</Typography></div><nav>{['Overview','Reports','Clients'].map(name=><NavLink end key={name} to={name==='Overview'?'/':'/'+name.toLowerCase()}>{name==='Overview'?'Home':name}</NavLink>)}<details><summary>Advanced workspace</summary>{['Markets','Discover','Prospects','Auditor','Settings'].map(name=><NavLink key={name} to={'/'+name.toLowerCase()}>{name}</NavLink>)}</details></nav></aside>
  <Box component="main" className="main"><Container maxWidth="xl" className="content"><Suspense fallback={<LinearProgress/>}><Routes>{Object.entries(screens).map(([name,Screen])=><Route key={name} path={name==='Overview'?'/':'/'+name.toLowerCase()} element={<><Typography component="h1" variant="h3" mb={3}>{name==='Overview'?'Home':name}</Typography><Screen/></>}/>)}<Route path="*" element={<Alert severity="info">Section unavailable. Select a workspace section.</Alert>}/></Routes></Suspense></Container></Box></>
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><Workspace/></BrowserRouter>);
