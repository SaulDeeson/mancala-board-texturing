#!/usr/bin/env node
/** Embed editable assets into the portable index.html. No npm dependencies. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {decodePNG,encodePNG,composite,imagePalette} from './png.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const marker='/* @embed-assets */null';
const args=process.argv.slice(2);
if(args.includes('--help')){console.log('Build: node scripts/build.mjs\nCheck: node scripts/build.mjs --check');process.exit(0);}

function build(){
  if(args.some(arg=>arg!=='--check'))throw Error('Unknown argument. Use --check or --help.');
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets/manifest.json'),'utf8'));
  if(manifest.schemaVersion!==1||!Array.isArray(manifest.kits)||!manifest.kits.length||!Array.isArray(manifest.woods)||!manifest.woods.length)throw Error('assets/manifest.json needs schemaVersion 1, kits and woods.');
  const assetsRoot=fs.realpathSync(path.join(root,'assets')),cache=new Map();
  function image(relative,size){
    if(typeof relative!=='string'||path.isAbsolute(relative))throw Error('Asset paths must be relative to this repository.');
    const file=path.resolve(root,relative);
    if(!file.startsWith(path.join(root,'assets')+path.sep))throw Error('PNG assets must stay inside assets/: '+relative);
    const actual=fs.realpathSync(file);
    if(!actual.startsWith(assetsRoot+path.sep))throw Error('PNG assets must stay inside assets/: '+relative);
    if(!cache.has(actual)){
      const bytes=fs.readFileSync(actual);let pixels;
      try{pixels=decodePNG(bytes);}catch(error){throw Error(relative+': '+error.message);}
      cache.set(actual,{bytes,pixels,url:'data:image/png;base64,'+bytes.toString('base64')});
    }
    const result=cache.get(actual);
    if(size&&(result.pixels.width!==size[0]||result.pixels.height!==size[1]))throw Error(relative+' must be '+size.join(' x ')+' pixels.');
    return result;
  }
  const ids=new Set();
  function identify(entry,kind){
    if(!/^[a-z0-9][a-z0-9-]*$/.test(entry.id)||typeof entry.name!=='string'||!entry.name.trim())throw Error(kind+' needs a simple id and a name.');
    const key=kind+':'+entry.id;if(ids.has(key))throw Error('Duplicate '+kind+' id: '+entry.id);ids.add(key);
  }
  const kits=manifest.kits.map(kit=>{
    identify(kit,'asset');
    if(!Array.isArray(kit.size)||kit.size.length!==2||kit.size.some(v=>!Number.isInteger(v)||v<1))throw Error(kit.id+': size must contain two positive pixel dimensions.');
    if(![0,90,180,270].includes(kit.rotation)||!Array.isArray(kit.offset)||kit.offset.length!==2||kit.offset.some(v=>!Number.isInteger(v)))throw Error(kit.id+': use a 90-degree rotation and two integer offsets.');
    const fields={};for(const key of ['mask','fixed','shadows','highlights','warmth'])fields[key]=image(kit[key],kit.size);
    const lighting=encodePNG(composite([fields.shadows.pixels,fields.highlights.pixels,fields.warmth.pixels]));
    return{...kit,maskData:fields.mask.url,fixedData:fields.fixed.url,shadowData:fields.shadows.url,highlightData:fields.highlights.url,warmthData:fields.warmth.url,lightingData:'data:image/png;base64,'+lighting.toString('base64')};
  });
  const woods=manifest.woods.map(wood=>{
    identify(wood,'wood');const texture=image(wood.texture),used=imagePalette(texture.pixels);
    const palette=wood.palette===undefined||wood.palette==='auto'?used:wood.palette;
    if(!Array.isArray(palette)||!palette.length||palette.length>256||palette.some(c=>typeof c!=='string'||!/^#[0-9a-f]{6}$/i.test(c))||new Set(palette.map(c=>c.toLowerCase())).size!==palette.length)throw Error(wood.id+': palette must be "auto" or an array of unique #RRGGBB colors.');
    const allowed=new Set(palette.map(c=>c.toLowerCase())),extra=used.find(c=>!allowed.has(c));
    if(extra)throw Error(wood.id+' contains '+extra+' outside its palette. Update assets/manifest.json or set its palette to "auto".');
    return{...wood,palette,data:texture.url};
  });
  if(!woods.some(w=>w.id===manifest.defaultWood))throw Error('defaultWood must match a wood id.');
  const data={...manifest,kits,woods};
  const template=fs.readFileSync(path.join(root,'src/index.template.html'),'utf8').replace(/\r\n/g,'\n');
  if(template.split(marker).length!==2)throw Error('src/index.template.html must contain exactly one asset marker.');
  const serialized=JSON.stringify(data).replaceAll('<','\\u003c');
  const html=template.replace(marker,()=>serialized),output=path.join(root,'index.html');
  const existing=fs.existsSync(output)?fs.readFileSync(output,'utf8').replace(/\r\n/g,'\n'):null;
  if(args.includes('--check')){
    if(existing!==html)throw Error('index.html is out of date. Run node scripts/build.mjs.');
    console.log('index.html is up to date. '+kits.length+' asset shapes, '+woods.length+' woods.');return;
  }
  if(existing===html){console.log('index.html is already up to date.');return;}
  const temporary=output+'.tmp';
  try{fs.writeFileSync(temporary,html);fs.renameSync(temporary,output);}finally{if(fs.existsSync(temporary))fs.unlinkSync(temporary);}
  console.log('Built index.html from '+cache.size+' editable PNGs ('+kits.length+' asset shapes, '+woods.length+' woods).');
}
try{build();}catch(error){console.error('Build failed: '+error.message);process.exitCode=1;}
