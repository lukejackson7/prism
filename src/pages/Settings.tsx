import {useEffect,useState} from 'react';
import {Alert,Button,Paper,Stack,TextField,Typography} from '@mui/material';
import {request} from '../api';
import {DiagnosticSettings} from '../components/DiagnosticSettings';
import ApiSetup from './ApiSetup';
export default function Settings(){
  const [values,setValues]=useState<Record<string,string>>({}),[message,notify]=useState(''),[error,fail]=useState('');
  const [runtime,setRuntime]=useState<{version:string;commit?:string;modified?:boolean}>();
  useEffect(()=>{void request<{version:string;commit?:string;modified?:boolean}>('/diagnostics/runtime').then(setRuntime).catch(()=>{});},[]);
  useEffect(()=>{request<Record<string,string>>('/settings').then(setValues).catch(e=>fail(e.message))},[]);
  async function save(e:React.FormEvent){e.preventDefault();try{await request('/settings',values,'PUT');notify('Crawler settings saved');fail('')}catch(e){fail(String(e))}}
  return <><Typography variant="body2">Running application: {runtime?.version||'unknown'} / {runtime?.commit||'commit unavailable'}{runtime?.modified?' (workspace changes at startup)':''}</Typography><ApiSetup/><DiagnosticSettings/><details><summary>Advanced crawler settings</summary><Paper className="settings"><Stack component="form" onSubmit={save} spacing={2}>
  {error&&<Alert severity="error">{error}</Alert>}{message&&<Alert severity="success">{message}</Alert>}
  {Object.entries({max_pages:'Successful page limit (1–15)',timeout_ms:'Request timeout in milliseconds (1000–30000)',delay_ms:'Request delay in milliseconds (100–5000)'}).map(([k,label])=><TextField required key={k} type="number" label={label} value={values[k]??''} onChange={e=>{notify('');setValues({...values,[k]:e.target.value})}}/>)}
  <Button variant="contained" type="submit">Save crawler settings</Button>
  </Stack></Paper></details></>
}
