import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Serve a frozen inspection fixture in memory; keep the W build and active pointer independent.
const bytes = (path) => readFileSync(resolve(path));
const json = (value) => Buffer.from(JSON.stringify(value));
const sha = (buffer) => createHash('sha256').update(buffer).digest('hex');

function reviewFiles() {
  const prefix = '/__review/';
  const base = 'public/assets/sets/proxy-v0.1/';
  const source = JSON.parse(bytes(base+'asset-set.json'));
  const pilot = 'build/submissions/E-layout-pilot/1/';
  const inputs = [
    ['chef_glb','chef.glb',bytes(base+'chef.glb')],
    ['kitchen_glb','kitchen.glb',bytes(pilot+'kitchen.glb')],
    ['props_glb','props.glb',bytes(pilot+'props.glb')],
    ['environment_manifest','environment.json',bytes('data/environment-manifest.json')],
    ['prop_manifest','props.json',bytes('data/prop-manifest.json')],
    ['fx_presets','fx.json',bytes('data/fx-presets.json')]
  ];
  const eventBytes=bytes(base+'clip-events.json');
  const fingerprint = inputs.map(([role, , buffer]) => [role, sha(buffer)]);
  fingerprint.push(['clip_events_source', sha(eventBytes)], ['source_manifest', sha(bytes(base+'asset-set.json'))]);
  const id = 'E-M-pilot-' + sha(json(fingerprint)).slice(0,12);
  for (const [role,buffer] of [['chef_glb',inputs[0][2]],['clip_events',eventBytes]]) {
    if (source.files.find(entry=>entry.role===role)?.sha256 !== sha(buffer)) {
      throw new Error('프록시 원본 해시 불일치: '+role);
    }
  }
  const events=JSON.parse(eventBytes);
  if (events.targetChefGlbSha256 !== sha(inputs[0][2])) throw new Error('셰프 이벤트 대상 불일치');
  inputs.push(['clip_events','events.json',json({...events,assetSetId:id})]);
  const files=new Map(inputs.map(([,name,buffer])=>[prefix+name,buffer]));
  const manifest={...source,assetSetId:id,isProxy:true,environmentSpecRev:'T03-v0.1',
    files:inputs.map(([role,name,buffer])=>({role,path:prefix+name,sha256:sha(buffer)}))};
  files.set(prefix+'manifest.json',json(manifest));
  files.set(prefix+'active.json',json({manifestUrl:prefix+'manifest.json'}));
  return files;
}

export default defineConfig({
  publicDir:false,
  build:{outDir:'build/submissions/E-M-pilot/web'},
  server:{host:'127.0.0.1',port:5188,strictPort:true},
  plugins:[{
    name:'kitchen-review-fixture',
    generateBundle() {
      for (const [url, source] of reviewFiles()) {
        this.emitFile({type:'asset',fileName:url.slice(1),source});
      }
    },
    transformIndexHtml:{order:'pre',handler(html) {
      return html.replace('src="/src/main.ts"', 'src="/fixtures/scenarios/pilot.ts"')
        .replace('테스트 주방 A — 웹 3D 비주얼 시연 (v0.3 Proxy)','주방·소품·효과 검수');
    }},
    configureServer(server) {
      const files=reviewFiles();
      server.middlewares.use((req,res,next)=>{
        const path=req.url?.split('?')[0];
        const buffer=files.get(path);
        if (!buffer) return next();
        res.setHeader('Content-Type',path.endsWith('.glb')?'model/gltf-binary':'application/json');
        res.setHeader('Cache-Control','no-store');
        res.end(buffer);
      });
    }
  }]
});
