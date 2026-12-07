/** Small dependency-free PNG codec used to merge the editable lighting layers. */
import zlib from 'node:zlib';

const signature=Buffer.from([137,80,78,71,13,10,26,10]);
const table=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function crc32(bytes){let c=0xffffffff;for(const byte of bytes)c=table[(c^byte)&255]^(c>>>8);return(c^0xffffffff)>>>0;}
function chunk(name,data){const type=Buffer.from(name),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);type.copy(out,4);data.copy(out,8);out.writeUInt32BE(crc32(Buffer.concat([type,data])),data.length+8);return out;}
const paeth=(a,b,c)=>{const p=a+b-c,da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c);return da<=db&&da<=dc?a:db<=dc?b:c;};

export function decodePNG(bytes){
  if(!bytes.subarray(0,8).equals(signature))throw Error('Not a PNG image.');
  let width,height,depth,type,interlace,palette,transparency;const compressed=[];
  for(let offset=8;offset<bytes.length;){
    const length=bytes.readUInt32BE(offset),end=offset+12+length;
    if(end>bytes.length)throw Error('Truncated PNG chunk.');
    const name=bytes.toString('ascii',offset+4,offset+8),data=bytes.subarray(offset+8,offset+8+length);
    if(crc32(bytes.subarray(offset+4,offset+8+length))!==bytes.readUInt32BE(offset+8+length))throw Error('PNG checksum mismatch.');
    if(name==='IHDR'){width=data.readUInt32BE();height=data.readUInt32BE(4);depth=data[8];type=data[9];interlace=data[12];}
    if(name==='PLTE')palette=data;if(name==='tRNS')transparency=data;if(name==='IDAT')compressed.push(data);offset=end;
  }
  if(!width||!height||interlace!==0||![0,2,3,4,6].includes(type)||!([0,3].includes(type)?[1,2,4,8].includes(depth):depth===8))throw Error('Export an 8-bit RGB/RGBA or non-interlaced indexed PNG from your editor.');
  const channels=({0:1,2:3,3:1,4:2,6:4})[type],stride=Math.ceil(width*channels*depth/8),bpp=Math.max(1,Math.ceil(channels*depth/8));
  const raw=zlib.inflateSync(Buffer.concat(compressed)),rows=Buffer.alloc(stride*height),data=Buffer.alloc(width*height*4);
  if(raw.length!==(stride+1)*height)throw Error('PNG pixel data has an unexpected length.');
  for(let y=0;y<height;y++){
    const filter=raw[y*(stride+1)];if(filter>4)throw Error('Unknown PNG filter.');
    for(let x=0;x<stride;x++){
      const a=x>=bpp?rows[y*stride+x-bpp]:0,b=y?rows[(y-1)*stride+x]:0,c=y&&x>=bpp?rows[(y-1)*stride+x-bpp]:0;
      rows[y*stride+x]=(raw[y*(stride+1)+x+1]+[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter])&255;
    }
  }
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    let p;const offset=y*stride+x*channels;
    if(type===6)p=[...rows.subarray(offset,offset+4)];
    else if(type===4)p=[rows[offset],rows[offset],rows[offset],rows[offset+1]];
    else if(type===2){p=[...rows.subarray(offset,offset+3),255];if(transparency&&p.slice(0,3).every((v,i)=>v===transparency.readUInt16BE(i*2)))p[3]=0;}
    else{
      const bit=x*depth,sample=(rows[y*stride+(bit>>3)]>>(8-depth-(bit%8)))&((1<<depth)-1);
      if(type===3){if(!palette||sample*3+2>=palette.length)throw Error('Missing PNG palette entry.');p=[...palette.subarray(sample*3,sample*3+3),transparency?.[sample]??255];}
      else{const value=Math.round(sample*255/((1<<depth)-1));p=[value,value,value,transparency&&sample===transparency.readUInt16BE()?0:255];}
    }
    data.set(p,(y*width+x)*4);
  }
  return{width,height,data};
}

export function encodePNG(image){
  const header=Buffer.alloc(13);header.writeUInt32BE(image.width);header.writeUInt32BE(image.height,4);header[8]=8;header[9]=6;
  const stride=image.width*4,rows=Buffer.alloc((stride+1)*image.height);
  for(let y=0;y<image.height;y++)image.data.copy(rows,y*(stride+1)+1,y*stride,(y+1)*stride);
  return Buffer.concat([signature,chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}

export function composite(images){
  const {width,height}=images[0],out={width,height,data:Buffer.alloc(width*height*4)};
  for(const image of images){
    if(image.width!==width||image.height!==height)throw Error('Lighting layers must have the same dimensions.');
    for(let i=0;i<out.data.length;i+=4){
      const alpha=image.data[i+3];if(!alpha)continue;
      if(alpha===255||!out.data[i+3]){image.data.copy(out.data,i,i,i+4);continue;}
      const combined=alpha+out.data[i+3]*(255-alpha)/255;
      for(let c=0;c<3;c++)out.data[i+c]=Math.round((image.data[i+c]*alpha+out.data[i+c]*out.data[i+3]*(255-alpha)/255)/combined);
      out.data[i+3]=Math.round(combined);
    }
  }
  return out;
}

export function imagePalette(image){
  const colors=new Set();for(let i=0;i<image.data.length;i+=4)if(image.data[i+3]){colors.add('#'+image.data.subarray(i,i+3).toString('hex'));if(colors.size>256)throw Error('Automatic palettes support up to 256 colors; use a limited-color texture.');}
  if(!colors.size)throw Error('A wood texture cannot be completely transparent.');return [...colors];
}
