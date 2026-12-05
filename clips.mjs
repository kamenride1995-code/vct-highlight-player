const validId=/^[A-Za-z0-9_-]{1,200}$/;
export function normalize(raw,title='',start=0){
 const u=new URL(raw);if(u.protocol!=='https:'||u.username||u.password||u.port)throw new Error('HTTPS provider URL required');
 const h=u.hostname,p=u.pathname.split('/').filter(Boolean);let provider,id,url;
 if(h==='clips.twitch.tv'&&p.length===1&&p[0]!=='embed'){provider='twitch';id=p[0];}
 else if(['www.twitch.tv','twitch.tv'].includes(h)&&p.length===3&&p[1]==='clip'){provider='twitch';id=p[2];}
 else if(['x.com','www.x.com','twitter.com','www.twitter.com'].includes(h)&&p.length===3&&p[1]==='status'&&/^\d{1,25}$/.test(p[2])&&validId.test(p[0])){provider='x';id=p[2];url='https://x.com/'+p[0]+'/status/'+id;}
 else if(['www.youtube.com','youtube.com','m.youtube.com','youtu.be'].includes(h)){provider='youtube';id=h==='youtu.be'?p[0]:p[0]==='watch'?u.searchParams.get('v'):['shorts','live'].includes(p[0])?p[1]:null;if(!/^[A-Za-z0-9_-]{11}$/.test(id??''))throw new Error('Invalid YouTube ID');}
 else throw new Error('Unsupported provider');
 if(!validId.test(id??''))throw new Error('Invalid video ID');
 if(provider==='twitch')url='https://clips.twitch.tv/'+id;
 if(provider==='youtube')url='https://www.youtube.com/watch?v='+id;
 start=Math.max(0,Math.min(86400,Math.trunc(Number(start)||0)));
 if(provider==='youtube'&&start)url+='&t='+start+'s';
 return {provider,id,url,title:String(title||'Highlight').slice(0,200),start};
}
export async function searchTwitch({from,to,channel='valorant_jpn'},env=process.env,fetcher=fetch){
 const a=new Date(from),b=new Date(to);if(!Number.isFinite(+a)||!Number.isFinite(+b)||b<=a||b-a>7*86400000)throw new Error('Invalid date range');
 if(!/^[a-zA-Z0-9_]{1,25}$/.test(channel))throw new Error('Invalid channel');
 const cid=env.TWITCH_CLIENT_ID,secret=env.TWITCH_CLIENT_SECRET;if(!cid||!secret)throw new Error('Twitch API credentials not configured');
 const tokenRes=await fetcher('https://id.twitch.tv/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:cid,client_secret:secret,grant_type:'client_credentials'}),signal:AbortSignal.timeout(15000)});if(!tokenRes.ok)throw new Error('Twitch authentication failed');
 const {access_token}=await tokenRes.json();const headers={'Client-Id':cid,Authorization:'Bearer '+access_token};
 const get=async(path,query)=>{const r=await fetcher('https://api.twitch.tv/helix/'+path+'?'+new URLSearchParams(query),{headers,signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error('Twitch API: '+r.status);return r.json();};
 const user=(await get('users',{login:channel})).data[0];if(!user)return [];
 const out=[];let cursor;for(let page=0;page<5;page++){const data=await get('clips',{broadcaster_id:user.id,started_at:a.toISOString(),ended_at:b.toISOString(),first:'100',...(cursor?{after:cursor}:{})});for(const c of data.data){out.push({...normalize(c.url,c.title),createdAt:c.created_at,views:c.view_count,duration:c.duration,broadcaster:c.broadcaster_name,creator:c.creator_name,videoId:c.video_id,vodOffset:c.vod_offset,verification:'metadata_only'});}cursor=data.pagination?.cursor;if(!cursor)break;}return out;
}
