import {normalize} from './clips.mjs';
export function prepareArticle({title,date,intro,sections,footer}){
 const ids=new Set(),media=new Map();let count=0;
 const unique=(id)=>{if(!/^[A-Za-z0-9_-]{1,80}$/.test(id)||ids.has(id))throw new Error('Duplicate or invalid article ID');ids.add(id);};
 const safeSource=(x)=>{const u=new URL(x.url);if(u.protocol!=='https:'||u.username||u.password||u.port)throw new Error('Invalid source URL');return {label:x.label,url:u.href};};
 const result=sections.map(s=>{unique(s.id);return {...s,sources:(s.sources||[]).map(safeSource),blocks:s.blocks.map(b=>{unique(b.id);if(b.clips.length&&!b.evidence.trim())throw new Error('Video requires evidence');if(b.clips.length&&s.kind==='news')throw new Error('News section cannot contain unclassified match video');if(b.clips.length&&s.kind==='match'&&!['A','B'].includes(b.grade))throw new Error('Unmatched video cannot be attached to a match');if(b.clips.length&&s.kind==='archive'&&b.grade!=='C')throw new Error('Archive must be labeled as C');return {...b,clips:b.clips.map(c=>{if(c.sectionId!==s.id||c.blockId!==b.id)throw new Error('Video binding mismatch');const v=normalize(c.url,c.title,c.start);const key=v.provider+':'+v.id+':'+v.start;if(media.has(key))throw new Error('Duplicate video segment across article');media.set(key,s.id);if(++count>24)throw new Error('Too many clips');return {...v,sectionId:s.id,blockId:b.id};})};})};});
 return {title,date,intro,sections:result,footer,build:'0.1.7'};
}
