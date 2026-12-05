import test from 'node:test';
import assert from 'node:assert/strict';
import {createClipCache} from './clip-cache.mjs';
const base=Date.parse('2026-12-06T00:00:00Z'), range={from:'2026-12-05T00:00:00Z',to:'2026-12-06T00:00:00Z'};
test('disabled cache never invokes upstream',async()=>{let n=0;const c=createClipCache({fetchClips:async()=>{n++;return []}});await c.refresh();assert.equal(c.read(range).status,'disabled');assert.equal(n,0)});
test('public reads cannot invoke upstream and fixed refresh is throttled',async()=>{let n=0,t=base;const c=createClipCache({enabled:true,now:()=>t,fetchClips:async(args)=>{n++;assert.equal(args.channel,'valorant_jpn');return [{createdAt:'2026-12-05T12:00:00Z'}]}});for(let i=0;i<100;i++)c.read(range);assert.equal(n,0);await Promise.all([c.refresh(),c.refresh()]);assert.equal(n,1);for(let i=0;i<100;i++)assert.equal(c.read(range).clips.length,1);await c.refresh();assert.equal(n,1);t+=1800000;await c.refresh();assert.equal(n,2)});
test('reject arbitrary channel and excessive range',()=>{const c=createClipCache({fetchClips:async()=>[]});assert.throws(()=>c.read({...range,channel:'other'}));assert.throws(()=>c.read({...range,from:'2026-01-01T00:00:00Z'}))});
test('refresh failure retains stale snapshot without disclosing error',async()=>{let t=base,n=0;const c=createClipCache({enabled:true,now:()=>t,fetchClips:async()=>{if(n++)throw Error('secret');return []}});await c.refresh();t+=1800000;await c.refresh();const result=c.read(range);assert.equal(result.status,'stale');assert.ok(!JSON.stringify(result).includes('secret'))});
