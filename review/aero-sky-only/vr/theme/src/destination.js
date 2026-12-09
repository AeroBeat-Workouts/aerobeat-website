// The selected Petal Pavilion is the only shipped destination.
import { destinationLayout } from './destination-layout.js';
import { petalDestinationGeometry } from './destination-petal.js';
import { photoYawFor } from './sky.js';

const sunElevation=45.9703*Math.PI/180;
const photoYaw=photoYawFor({x:Math.sin(120*Math.PI/180)*Math.cos(sunElevation),
  y:Math.sin(sunElevation),z:-Math.cos(120*Math.PI/180)*Math.cos(sunElevation)});
export const FS_DESTINATION=`
precision highp float;
uniform vec3 view_position;
uniform sampler2D uAeroSky;
uniform float uPanoYaw;
uniform float uDestinationKind;
// Private native-capture material switch: 0=historical white, 1=A, 2=B, 3=chosen C.
// No public selector, route, geometry attribute or shared theme API.
uniform float uPetalPreview;
uniform float uPetalBaseY;
varying vec3 vNormal; varying vec3 vWorld; varying vec2 vUv;
vec3 nativeSky(vec3 d){
  vec2 uv=vec2(atan(d.x,-d.z)/6.2831853+${photoYaw.toFixed(8)}+uPanoYaw,
    clamp(1.0-asin(clamp(d.y,0.0,1.0))*(2.0/3.14159265),0.003,0.997));
  vec3 p=pow(texture2D(uAeroSky,uv).rgb,vec3(1.18));
  return mix(vec3(dot(p,vec3(0.299,0.587,0.114))),p,1.32)*vec3(1.06,1.10,1.14);
}
vec3 petalPreview(vec3 n,vec3 v){
  // Existing shell UV.x=t*12; ALL other structure UV.x stays in [0,1].
  // Fade out at the shell feet: podium/terraces/deck/closed edges stay white.
  // Recover the three rings from their existing UV and world height, without
  // retagging vertices, changing normals or splitting the opaque batch.
  float t=clamp(vUv.x/12.0,0.0,1.0),s=clamp(vUv.y/2.5-1.0,-1.0,1.0);
  float across=1.0-s*s,wave=sin(3.14159265*t);
  vec3 heights=vec3(14.1*pow(t,1.6),40.7*t*(0.75+0.25*t),62.0*t*(1.18-0.18*t));
  heights+=vec3(across*4.3*(1.0-t)*(1.0-t))+across*0.1*wave*wave*vec3(14.1,40.7,62.0);
  vec3 h=vec3(vWorld.y-uPetalBaseY);
  // The same UV is on the unchanged 0.65m-thick shell underside.
  vec3 error=min(abs(h-heights),abs(h+vec3(0.65)-heights));
  float tip=smoothstep(0.55,1.0,t);
  vec3 pearl=vec3(0.94,0.98,0.99);
  vec3 c=mix(vec3(0.42,0.74,0.87),vec3(0.73,0.91,0.97),t);
  if(error.y<error.x&&error.y<=error.z)
    c=mix(vec3(0.48,0.77,0.68),vec3(0.78,0.94,0.86),t);
  else if(error.z<error.x&&error.z<error.y)
    c=mix(vec3(0.89,0.94,0.97),vec3(0.98,0.99,0.99),t);
  if(uPetalPreview>1.5){
    bool faint=uPetalPreview>2.5;
    // B keeps strong ring colours; C is deliberately nearer the white baseline.
    if(faint)c=mix(pearl,c,0.24);
    float overlap=1.0-smoothstep(0.12,0.42,t);
    c=mix(c,vec3(0.11,0.39,0.40),overlap*(faint?0.10:0.28));
    float grazing=pow(1.0-max(dot(n,v),0.0),3.0);
    float edge=pow(abs(s),6.0);
    vec3 reflected=nativeSky(reflect(-v,n));
    c=mix(c,mix(pearl,reflected,0.35),(0.08+0.22*tip)*grazing);
    c=mix(c,pearl,(faint?0.08:0.16)*edge);
    float gloss=pow(max(dot(reflect(-normalize(vec3(-0.4,0.8,0.35)),n),v),0.0),56.0);
    c+=pearl*gloss*(0.08+0.24*tip);
    if(faint){
      c=mix(c,vec3(0.76,0.96,0.99),0.14*tip);
      c+=vec3(0.008,0.025,0.030)*tip;
    }
  }
  return mix(vec3(0.93,0.97,0.98),c,smoothstep(1.0,1.8,vUv.x));
}
void main(){
  vec3 n=normalize(vNormal),v=normalize(view_position-vWorld);
  // A fixed soft fill preserves volume on sun-facing and back-facing surfaces.
  // No new texture or reference-photo facade is used.
  float volume=0.84+0.16*max(dot(n,normalize(vec3(-0.4,0.8,0.35))),0.0);
  vec3 c=vec3(0.93,0.97,0.98);
  if(uDestinationKind>1.5){
    c=mix(vec3(0.16,0.57,0.035),vec3(0.37,0.80,0.085),clamp(vUv.x,0.0,1.0));
  }else if(uDestinationKind>0.5){
    float grazing=pow(1.0-max(dot(n,v),0.0),2.0);
    c=mix(vec3(0.025,0.28,0.98),nativeSky(reflect(-v,n))*vec3(0.12,0.40,1.0),0.22+0.32*grazing);
  }else if(uPetalPreview>0.5&&vUv.x>1.0){
    c=petalPreview(n,v);
  }
  gl_FragColor=vec4(c*volume,1.0);
}`;

export function buildDestination(ctx,{material,order,prune=true}) {
  const layout=destinationLayout(ctx.cameraPosition);
  const geometry=petalDestinationGeometry(layout,{prune});
  const e=ctx.entity('destination-petal'),meshes=[],materials=[];
  for(const batch of geometry.batches){
    const mesh=ctx.mesh(batch.p,batch.n,batch.uv,batch.idx);
    const kind={structure:0,glass:1,planting:2}[batch.name];
    const m=material(ctx,`destination-petal-${batch.name}`,FS_DESTINATION,
      {blend:false,depthTest:true,depthWrite:true,cull:ctx.pc.CULLFACE_BACK,
        params:{uDestinationKind:kind,uPetalPreview:kind===0?3:0,uPetalBaseY:layout.landing[1]}});
    ctx.addRender(ctx.entity(`destination-petal-${batch.name}`,e),mesh,m,order);
    meshes.push(mesh);materials.push(m);
  }
  return {e,choice:'petal',layout,geometry,meshes,materials,
    cost:{draws:meshes.length,triangles:geometry.batches.reduce((n,b)=>n+b.idx.length/3,0),textureBytes:0}};
}
