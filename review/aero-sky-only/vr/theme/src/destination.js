// Two explicitly requested review alternatives; build only the selected one.
// Selection reloads the existing single-world viewer rather than retaining worlds.
import { destinationLayout } from './destination-layout.js';
import { groveDestinationGeometry } from './destination-grove.js';
import { petalDestinationGeometry } from './destination-petal.js';
import { photoYawFor } from './sky.js';

export function destinationChoice(search=globalThis.location?.search ?? '') {
  return new URLSearchParams(search).get('destination') === 'petal' ? 'petal' : 'grove';
}
const sunElevation=45.9703*Math.PI/180;
const photoYaw=photoYawFor({x:Math.sin(120*Math.PI/180)*Math.cos(sunElevation),
  y:Math.sin(sunElevation),z:-Math.cos(120*Math.PI/180)*Math.cos(sunElevation)});
export const FS_DESTINATION=`
precision highp float;
uniform vec3 view_position;
uniform sampler2D uAeroSky;
uniform float uPanoYaw;
uniform float uDestinationKind;
varying vec3 vNormal; varying vec3 vWorld; varying vec2 vUv;
vec3 nativeSky(vec3 d){
  vec2 uv=vec2(atan(d.x,-d.z)/6.2831853+${photoYaw.toFixed(8)}+uPanoYaw,
    clamp(1.0-asin(clamp(d.y,0.0,1.0))*(2.0/3.14159265),0.003,0.997));
  vec3 p=pow(texture2D(uAeroSky,uv).rgb,vec3(1.18));
  return mix(vec3(dot(p,vec3(0.299,0.587,0.114))),p,1.32)*vec3(1.06,1.10,1.14);
}
void main(){
  vec3 n=normalize(vNormal),v=normalize(view_position-vWorld);
  // A fixed soft fill preserves volume without making a sun-facing/back-facing
  // alternative bright/dark. No new texture or reference-photo facade is used.
  float volume=0.84+0.16*max(dot(n,normalize(vec3(-0.4,0.8,0.35))),0.0);
  vec3 c=vec3(0.93,0.97,0.98);
  if(uDestinationKind>1.5){
    c=mix(vec3(0.16,0.57,0.035),vec3(0.37,0.80,0.085),clamp(vUv.x,0.0,1.0));
  }else if(uDestinationKind>0.5){
    float grazing=pow(1.0-max(dot(n,v),0.0),2.0);
    c=mix(vec3(0.025,0.28,0.98),nativeSky(reflect(-v,n))*vec3(0.12,0.40,1.0),0.22+0.32*grazing);
  }else if(vUv.x < -1.0){
    c=vec3(0.47,0.29,0.11);
  }
  gl_FragColor=vec4(c*volume,1.0);
}`;

export function buildDestination(ctx,{material,order,choice=destinationChoice(),prune=true}) {
  const layout=destinationLayout(ctx.cameraPosition);
  const geometry=choice==='petal' ? petalDestinationGeometry(layout,{prune}) : groveDestinationGeometry(layout,{prune});
  const e=ctx.entity(`destination-${choice}`),meshes=[],materials=[];
  for(const batch of geometry.batches){
    const mesh=ctx.mesh(batch.p,batch.n,batch.uv,batch.idx);
    const kind={structure:0,glass:1,planting:2}[batch.name];
    const m=material(ctx,`destination-${choice}-${batch.name}`,FS_DESTINATION,
      {blend:false,depthTest:true,depthWrite:true,cull:ctx.pc.CULLFACE_BACK,
        params:{uDestinationKind:kind}});
    ctx.addRender(ctx.entity(`destination-${choice}-${batch.name}`,e),mesh,m,order);
    meshes.push(mesh);materials.push(m);
  }
  return {e,choice,layout,geometry,meshes,materials,
    cost:{draws:meshes.length,triangles:geometry.batches.reduce((n,b)=>n+b.idx.length/3,0),textureBytes:0}};
}
