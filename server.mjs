import express from 'express';
import {readFileSync} from 'node:fs';
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import {z} from 'zod';
import {normalize,searchTwitch} from './clips.mjs';
import {createClipCache} from './clip-cache.mjs';
const enabled=process.env.TWITCH_CACHE_ENABLED==='true'&&Boolean(process.env.TWITCH_CLIENT_ID&&process.env.TWITCH_CLIENT_SECRET);
const cache=createClipCache({fetchClips:searchTwitch,enabled});
if(enabled){void cache.refresh();setInterval(()=>void cache.refresh(),30*60*1000).unref();}
const html=readFileSync(new URL('./widget.html',import.meta.url),'utf8');
const uri='ui://vct/player-v013.html';
const frames=['https://vct-highlight-player.onrender.com','https://clips.twitch.tv','https://www.youtube-nocookie.com','https://www.youtube.com','https://platform.twitter.com'];
function makeServer(){
 const server=new McpServer({name:'vct-highlight-player',version:'0.1.4'});
 server.registerResource('VCT player',uri,{},async()=>({contents:[{uri,mimeType:'text/html;profile=mcp-app',text:html,_meta:{ui:{csp:{frameDomains:frames}},'openai/widgetCSP':{frame_domains:frames,resource_domains:[],connect_domains:[]}}}]}));
 server.registerTool('search_twitch_clips',{description:'Read cached public VALORANT_jpn Twitch clip metadata by UTC time range, without triggering Twitch API calls. Check cache status and coverage; results are not exhaustive.',inputSchema:{from:z.string(),to:z.string(),channel:z.literal('valorant_jpn').default('valorant_jpn')},annotations:{readOnlyHint:true}},async(args)=>{try{const result=cache.read(args);return {content:[{type:'text',text:JSON.stringify(result)}],structuredContent:result};}catch(e){return {isError:true,content:[{type:'text',text:e.message}]};}});
 server.registerTool('show_highlights_v013',{description:'Render verified provider links inline. Supply actual source URLs and factual titles only. Playback depends on host/provider permissions.',inputSchema:{clips:z.array(z.object({url:z.string(),title:z.string(),start:z.number().optional()})).min(1).max(12)},annotations:{readOnlyHint:true},_meta:{ui:{resourceUri:uri},'openai/outputTemplate':uri}},async({clips})=>{try{const items=clips.map(c=>normalize(c.url,c.title,c.start));return {content:[{type:'text',text:'Server v0.1.3\n'+items.map(c=>c.title+': '+c.url).join('\n')}],structuredContent:{clips:items,build:'0.1.3'},_meta:{parents:(process.env.TWITCH_PARENT_DOMAINS||'').split(',').map(s=>s.trim()).filter(s=>/^[a-z0-9.-]+$/i.test(s))}};}catch(e){return {isError:true,content:[{type:'text',text:e.message}]};}});
 return server;
}
const app=express();app.disable('x-powered-by');app.use(express.json({limit:'64kb'}));app.get('/health',(_,r)=>r.json({ok:true,version:'0.1.4',twitchCache:cache.health()}));app.get('/player',(_,r)=>{r.set('Referrer-Policy','strict-origin-when-cross-origin');r.set('Cache-Control','no-store');r.set('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-src https://www.youtube.com; base-uri 'none'; form-action 'none'");r.type('html').send(readFileSync(new URL('./player.html',import.meta.url),'utf8'));});
let requests=0,windowStart=Date.now();app.post('/mcp',async(req,res)=>{if(Date.now()-windowStart>60000){requests=0;windowStart=Date.now();}if(++requests>60)return res.sendStatus(429);const server=makeServer();const transport=new StreamableHTTPServerTransport({sessionIdGenerator:undefined});res.on('close',()=>{void transport.close();void server.close();});try{await server.connect(transport);await transport.handleRequest(req,res,req.body);}catch(e){if(!res.headersSent)res.status(500).json({error:'MCP request failed'});}});app.all('/mcp',(_,r)=>r.sendStatus(405));app.listen(Number(process.env.PORT||3000),'0.0.0.0');
