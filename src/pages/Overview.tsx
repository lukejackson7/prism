import {Alert,Paper,Typography} from '@mui/material';
import {useResource} from '../api';
import Prospects from './Prospects';
export default function Overview(){
  const stats=useResource<Record<string,number>>('/overview',{});
  return <>{stats.error&&<Alert severity="error">{stats.error}</Alert>}<div className="metric-grid">{Object.entries(stats.data).map(([label,value])=><Paper className="metric" key={label}><Typography variant="caption">{label}</Typography><Typography variant="h5">{value.toLocaleString()}</Typography></Paper>)}</div><Typography variant="h5" my={2}>Prospect queue</Typography><Prospects/></>
}
