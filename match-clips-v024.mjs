// Caller must independently establish the evidence and match intervals.
export function matchTwitchClips(clips,windows){
 if(!Array.isArray(clips)||!Array.isArray(windows)||windows.length<1||windows.length>24)throw Error('Invalid windows');
 const keys=new Set();
 for(const w of windows){
  if(typeof w.matchId!=='string'||!w.matchId.trim()||typeof w.videoId!=='string'||!/^\d+$/.test(w.videoId)||!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start<0||w.end<=w.start||w.end>172800)throw Error('Invalid match interval');
  const u=new URL(w.evidenceUrl);if(u.protocol!=='https:'||u.username||u.password)throw Error('HTTPS evidence required');
  const key=JSON.stringify([w.matchId,w.videoId,w.start,w.end]);if(keys.has(key))throw Error('Duplicate match interval');keys.add(key);
 }
 const groups=[...new Set(windows.map(w=>w.matchId))].map(matchId=>({matchId,clips:[]}));
 const byId=new Map(groups.map(g=>[g.matchId,g]));
 const excluded={missingOffset:0,unmatched:0,ambiguous:0,duplicate:0};const seen=new Set();
 for(const c of clips){
  if(typeof c.videoId!=='string'||!c.videoId||typeof c.vodOffset!=='number'||!Number.isFinite(c.vodOffset)||c.vodOffset<0||typeof c.duration!=='number'||!Number.isFinite(c.duration)||c.duration<=0){excluded.missingOffset++;continue;}
  const candidates=windows.filter(w=>w.videoId===c.videoId&&c.vodOffset>=w.start&&c.vodOffset+c.duration<=w.end);
  const overlaps=windows.filter(w=>w.videoId===c.videoId&&c.vodOffset<w.end&&c.vodOffset+c.duration>w.start);
  if(new Set(overlaps.map(w=>w.matchId)).size>1){excluded.ambiguous++;continue;}
  if(!candidates.length){excluded.unmatched++;continue;}
  if(typeof c.id!=='string'||!c.id||seen.has(c.id)){excluded.duplicate++;continue;}seen.add(c.id);
  const w=candidates[0];byId.get(w.matchId).clips.push({...c,grade:'B',matchId:w.matchId,evidenceUrl:w.evidenceUrl,verification:'contained_in_supplied_vod_interval',roundVerified:false});
 }
 for(const g of groups){g.clips.sort((a,b)=>(Number(b.views)||0)-(Number(a.views)||0)||a.vodOffset-b.vodOffset);g.candidateCount=g.clips.length;g.clips=g.clips.slice(0,12);}
 return {groups,excluded,verification:'caller_supplied_intervals_not_independently_verified',targetPerMatch:3};
}
