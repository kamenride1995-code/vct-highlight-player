import {normalize} from './clips.mjs';
export function prepareArticleV018({title,date,intro,sections,footer}){
 const ids=new Set(),matches=new Set(),media=new Set();let count=0;
 const unique=id=>{if(!/^[A-Za-z0-9_-]{1,80}$/.test(id)||ids.has(id))throw new Error('Duplicate or invalid article ID');ids.add(id);};
 const https=raw=>{const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port)throw new Error('Invalid source URL');return u.href;};
 const result=sections.map(s=>{
  unique(s.id);
  const sources=(s.sources||[]).map(x=>({label:x.label,url:https(x.url)}));
  let match;
  if(s.kind==='match'){
   if(!s.match||!s.match.ref||!s.match.teamA.trim()||!s.match.teamB.trim()||s.match.teamA.trim().toLowerCase()===s.match.teamB.trim().toLowerCase())throw new Error('Match identity required');
   const ref=https(s.match.ref);if(matches.has(ref))throw new Error('Duplicate match reference');matches.add(ref);
   if(!sources.some(x=>x.url===ref))throw new Error('Match reference must appear in sources');
   match={...s.match,ref};
  }else if(s.match)throw new Error('Unexpected match identity');
  const blocks=s.blocks.map(b=>{
   unique(b.id);
   if(b.clips.length>1)throw new Error('Only one video per explanation block');
   if(b.clips.length&&(s.kind!=='match'||!['A','B'].includes(b.grade)))throw new Error('Only verified match blocks may embed video; archive links only');
   if(b.clips.length&&(!b.text.trim()||!b.evidence.trim()))throw new Error('Explanation and video evidence required');
   if(!b.clips.length&&b.grade!=='none')throw new Error('Empty block must use grade none');
   const clips=b.clips.map(c=>{
    if(c.sectionId!==s.id||c.blockId!==b.id||https(c.matchRef)!==match.ref)throw new Error('Video binding mismatch');
    const evidenceUrl=https(c.evidenceUrl);if(!sources.some(x=>x.url===evidenceUrl))throw new Error('Video evidence URL must appear in match sources');
    const v=normalize(c.url,c.title,c.start);const key=v.provider+':'+v.id+':'+v.start;
    if(media.has(key))throw new Error('Duplicate video segment across article');media.add(key);
    if(++count>24)throw new Error('Too many clips');
    return {...v,sectionId:s.id,blockId:b.id,matchRef:match.ref,evidenceUrl};
   });
   return {...b,clips};
  });
  return {...s,match,sources,blocks};
 });
 return {title,date,intro,sections:result,footer,build:'0.1.8'};
}
