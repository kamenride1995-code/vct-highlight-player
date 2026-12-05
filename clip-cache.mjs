// Public MCP readers never trigger an upstream request.
const DAY=86400000;
export function createClipCache({fetchClips,now=Date.now,enabled=false}){
 let snapshot=null,inflight=null,lastAttempt=-Infinity,status=enabled?'warming':'disabled';
 const interval=30*60*1000;
 async function refresh(){
  if(!enabled)return;
  if(inflight)return inflight;
  const end=now();if(end-lastAttempt<interval)return;
  lastAttempt=end;
  inflight=(async()=>{try{
   const from=new Date(end-7*DAY).toISOString(),to=new Date(end).toISOString();
   const clips=await fetchClips({from,to,channel:'valorant_jpn'});
   if(!Array.isArray(clips))throw new Error('Invalid upstream response');
   snapshot={from,to,updatedAt:new Date(now()).toISOString(),clips:clips.slice(0,500)};
   status='ready';
  }catch{status=snapshot?'stale':'unavailable';}finally{inflight=null;}})();
  return inflight;
 }
 function read({from,to,channel='valorant_jpn'}){
  const a=Date.parse(from),b=Date.parse(to);
  if(channel!=='valorant_jpn'||!Number.isFinite(a)||!Number.isFinite(b)||b<=a||b-a>7*DAY)throw new Error('Invalid channel or time range');
  if(!snapshot)return {clips:[],status,coverage:null,updatedAt:null,complete:false};
  const partial=a<Date.parse(snapshot.from)||b>Date.parse(snapshot.to);
  return {clips:snapshot.clips.filter(c=>{const t=Date.parse(c.createdAt);return t>=a&&t<=b;}).slice(0,100),status,coverage:{from:snapshot.from,to:snapshot.to},updatedAt:snapshot.updatedAt,complete:false,partial};
 }
 return {refresh,read,health:()=>({status,updatedAt:snapshot?.updatedAt??null})};
}
