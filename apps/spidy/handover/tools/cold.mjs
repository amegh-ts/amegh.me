/* cold load: every WGSL function gets a random constant so no system cache can hold its Metal form */
import {chromium} from '/Users/ameghts/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs';
const S='/private/tmp/claude-501/s/046282025833/scratchpad/fast';
export const ARGS=['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--enable-unsafe-webgpu','--enable-features=WebGPU','--enable-webgpu-developer-features','--disable-gpu-shader-disk-cache'];
export const hook=({salt})=>{
  const R=window.__r={gaps:{over200:0,worst:0},render:0,compute:0,modules:0,chars:0,glLink:0,long:[],log:[]};
  let last=0;const beat=t=>{if(window.__sample?.ready&&!(window.__sample.marks().all>0)){const g=t-last;if(last){R.gaps.worst=Math.max(R.gaps.worst,Math.round(g));if(g>200)R.gaps.over200++}last=t}requestAnimationFrame(beat)};requestAnimationFrame(beat);
  new PerformanceObserver(l=>{for(const e of l.getEntries())R.long.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({type:'longtask',buffered:true});
  if(window.GPUDevice){const P=GPUDevice.prototype,m=P.createShaderModule;
    P.createShaderModule=function(d){let code=d.code;if(salt){let k=0;code=code.replace(/(@(?:vertex|fragment|compute)[^{]*?fn\s+\w+\s*\([^{]*\{)/g,(a)=>{k++;return a+'\nvar salt_'+k+' : f32 = '+(salt+k*1e-6).toFixed(7)+';\nif (salt_'+k+' > 2.0) { salt_'+k+' = 0.0; }\n'})}R.modules++;R.chars+=code.length;const h=m.call(this,{...d,code});(this.__m??=new Map()).set(h,code.length);return h};
    for(const [n,k] of [['createRenderPipeline','render'],['createRenderPipelineAsync','render'],['createComputePipeline','compute'],['createComputePipelineAsync','compute']]){const f=P[n];P[n]=function(d){R[k]++;const t0=performance.now(),len=this.__m?.get(d.fragment?.module)||0,vl=this.__m?.get(d.vertex?.module)||0,tg=d.fragment?.targets?.length,sm=d.multisample?.count,out=f.call(this,d);if(out?.then)out.then(()=>R.log.push([d.label,Math.round(t0),Math.round(performance.now()-t0),len,vl,tg,sm]));return out}}}
  const G=window.WebGL2RenderingContext?.prototype;if(G){const s=G.shaderSource;G.shaderSource=function(sh,src){if(salt)src=src.replace(/void main\(\)\s*\{/,a=>a+`\nfloat salt_v = ${(salt).toFixed(7)}; if (salt_v > 2.0) return;\n`);R.chars+=src.length;return s.call(this,sh,src)};const l=G.linkProgram;G.linkProgram=function(p){R.glLink++;return l.call(this,p)}}
};
export const phoneCtx={viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true};
export const deskCtx={viewport:{width:1280,height:760}};
export async function cold({phone=false,gl=false,salted=true,init={},cpu=0,wait=1500,shot}={}){
  const b=await chromium.launch({headless:true,args:ARGS});
  const c=await b.newContext(phone?phoneCtx:deskCtx);
  await c.addInitScript(hook,{salt:salted?Math.random()*0.5+0.1:0});
  await c.addInitScript(([g,i])=>{if(g)sessionStorage.setItem('realistic-webgl','1');for(const [k,v] of Object.entries(i))sessionStorage.setItem(k,v)},[gl,init]);
  const p=await c.newPage();const errors=[];p.on('console',m=>{if(['error','warning'].includes(m.type()))errors.push(m.text().slice(0,250))});p.on('pageerror',e=>errors.push('PAGE '+e.message));
  if(cpu){const s=await c.newCDPSession(p);await s.send('Emulation.setCPUThrottlingRate',{rate:cpu})}
  await p.goto('http://localhost:8791/realistic.html');
  await p.waitForFunction(()=>window.__sample?.ready,null,{timeout:90000});
  const ready=await p.evaluate(()=>Math.round(performance.now()));
  const drawnAt=await p.evaluate(async()=>{const d=window.__sample.renderer.backend.device;if(d)await d.queue.onSubmittedWorkDone();else window.__sample.renderer.backend.gl.finish();return Math.round(performance.now())});
  await p.waitForFunction(()=>!window.__sample.marks||window.__sample.marks().all>0,null,{timeout:90000});
  await p.waitForTimeout(wait);
  const r=await p.evaluate(()=>({...window.__r,marks:window.__sample.marks?.(),steps:performance.getEntriesByType('mark').filter(m=>m.name.startsWith('sample:')).map(m=>m.name.slice(7)+' '+Math.round(m.startTime)),res:performance.getEntriesByType('resource').map(e=>[e.name.split('/').pop(),Math.round(e.responseEnd)]).filter(e=>/js$|bin/.test(e[0])),stats:window.__sample.stats()}));
  return {b,p,ready,drawnAt,r,errors};
}
export const brief=(name,x)=>console.log(name,'ready',x.ready,'drawn',x.drawnAt,'marks',JSON.stringify(x.r.marks),'render',x.r.render,'compute',x.r.compute,'modules',x.r.modules,'kchars',Math.round(x.r.chars/1000),'gl',x.r.glLink,'longest',Math.max(0,...x.r.long.map(l=>l[1])),'long>200',JSON.stringify(x.r.long.filter(l=>l[1]>200)),x.errors.slice(0,3),'| steps',x.r.steps?.join(', '),'| res',JSON.stringify(x.r.res),x.r.steps?.join(', '));

if(process.argv[1].endsWith('cold.mjs')){
  for(const phone of [false,true]){
    for(const salted of [true,false]){const x=await cold({phone,salted});brief((phone?'phone ':'desk ')+(salted?'cold':'warm'),x);await x.b.close();}
  }
}
