// Existing meadow flowers only: true world-space stems, thick petals and domed centres.
// No cards, atlas sampling, facing-camera update, or replacement grass.
// Approved coverage envelope: standing radius1.5 + lean0.35 + margin0.15 = 2m.
export const MEADOW_VIEW = Object.freeze({ radius: 2, minEye: 0.6, maxEye: 2.2 });
const TAU = Math.PI * 2;
export const FS_MEADOW = `
precision highp float;
uniform vec3 uFlowerColor;
varying vec3 vNormal;
void main() {
  vec3 N = normalize(vNormal);
  float sun = max(dot(N, normalize(vec3(0.55,0.8,0.3))), 0.0);
  float sky = max(N.y, 0.0);
  gl_FragColor = vec4(uFlowerColor * (0.62 + 0.26 * sun + 0.12 * sky), 1.0);
}`;
const COLORS = { stems: [0.20,0.43,0.075], white: [0.97,0.98,0.91], yellow: [1,0.80,0.08], centres: [0.92,0.52,0.035] };
const cross = (a,b,c) => {
  const u=b.map((v,i)=>v-a[i]),v=c.map((w,i)=>w-a[i]);
  return [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
};
const dot = (a,b) => a.reduce((s,v,i)=>s+v*b[i],0);
/** Conservative potential-facing test, NOT actual occlusion or coverage acceptance. */
export function flowerFacePotential(normal, centre) {
  const eye = normal[1] >= 0 ? MEADOW_VIEW.maxEye : MEADOW_VIEW.minEye;
  return dot(normal,[-centre[0],eye-centre[1],-centre[2]])
    + MEADOW_VIEW.radius * Math.hypot(normal[0],normal[2]) > 1e-12;
}

/** Pure production geometry; indexed batches with exact item/part triangle ranges for coverage. */
export function meadowGeometry(items) {
  // Reject grass rather than silently turning it into a new decoration.
  for (const it of items) {
    if (![0,1].includes(it.cell) || ![it.bearing,it.dist,it.w,it.h].every(Number.isFinite)
      || it.dist <= 0 || it.w <= 0 || it.h <= 0 || it.h >= MEADOW_VIEW.minEye) {
      throw new RangeError('meadow: only cell0/1 flowers, 0<h<0.6m, positive distance/dimensions');
    }
  }
  const batches = Object.fromEntries(Object.keys(COLORS).map(k=>[k,{p:[],n:[],uv:[],idx:[],groups:[]}]));
  const face = (batch,points,desired,itemIndex,part) => {
    const kept=[], normals=points.map(()=>[0,0,0]);
    for (let j=1;j<points.length-1;j++) {
      let ids=[0,j,j+1],n=cross(...ids.map(i=>points[i]));
      if (dot(n,desired)<0) { ids=[0,j+1,j]; n=n.map(v=>-v); }
      const centre=[0,1,2].map(k=>ids.reduce((s,i)=>s+points[i][k],0)/3);
      if (!flowerFacePotential(n,centre)) continue;
      kept.push(...ids);
      for (const i of ids) for (let k=0;k<3;k++) normals[i][k]+=n[k];
    }
    if (!kept.length) return;
    const base=batch.p.length/3, firstIndex=batch.idx.length;
    for (let i=0;i<points.length;i++) {
      batch.p.push(...points[i]);
      const len=Math.hypot(...normals[i]) || 1;
      batch.n.push(...normals[i].map(v=>v/len)); batch.uv.push(0,0);
    }
    batch.idx.push(...kept.map(i=>base+i));
    batch.groups.push({itemIndex,part,firstIndex,indexCount:kept.length});
  };
  items.forEach((it,itemIndex)=> {
    const b=it.bearing*Math.PI/180, x=Math.sin(b)*it.dist,z=-Math.cos(b)*it.dist,w=it.w,h=it.h;
    const world=(p,a=0)=>[x+p[0]*Math.cos(a)-p[2]*Math.sin(a),p[1],z+p[0]*Math.sin(a)+p[2]*Math.cos(a)];
    const stem=batches.stems, petals=it.cell===0?batches.white:batches.yellow;
    // Tapered hexagonal stem. No buried bottom or flower-covered top cap.
    for (let j=0;j<6;j++) {
      const a=TAU*j/6,c=TAU*(j+1)/6,r=w*0.025,rt=r*0.65;
      face(stem,[[r*Math.cos(a),0,r*Math.sin(a)],[r*Math.cos(c),0,r*Math.sin(c)],
        [rt*Math.cos(c),h*0.82,rt*Math.sin(c)],[rt*Math.cos(a),h*0.82,rt*Math.sin(a)]].map(p=>world(p)),
      [Math.cos((a+c)/2),0,Math.sin((a+c)/2)],itemIndex,'stem');
    }
    const count=it.cell===0?8:5, thickness=h*0.018;
    for (let j=0;j<count;j++) {
      const a=TAU*j/count+b, side=it.cell===0?0.065:0.12;
      const top=[[w*0.08,h*0.82,-w*side*0.45],[w*0.32,h*0.90,-w*side],
        [w*0.5,h*0.96,0],[w*0.32,h*0.90,w*side],[w*0.08,h*0.82,w*side*0.45]];
      const bottom=top.map(p=>[p[0],p[1]-thickness,p[2]]);
      face(petals,top.map(p=>world(p,a)),[0,1,0],itemIndex,'petal-top');
      // Sloping undersides are retained only when the observer envelope can see them.
      face(petals,bottom.map(p=>world(p,a)),[0,-1,0],itemIndex,'petal-under');
      for (let k=0;k<top.length;k++) {
        const next=(k+1)%top.length, p=top[k],q=top[next];
        // Outward normal of each edge of the convex petal footprint.
        const dx=q[0]-p[0],dz=q[2]-p[2],nx=dz,nz=-dx;
        const desired=[nx*Math.cos(a)-nz*Math.sin(a),0,nx*Math.sin(a)+nz*Math.cos(a)];
        face(petals,[p,bottom[k],bottom[next],q].map(v=>world(v,a)),desired,itemIndex,'petal-edge');
      }
    }
    // A small faceted dome, not a painted disc, with its apex at the original h.
    for (let j=0;j<8;j++) {
      const a=TAU*j/8,c=TAU*(j+1)/8;
      const ring=(ang,r,y)=>[Math.cos(ang)*w*r,h*y,Math.sin(ang)*w*r];
      face(batches.centres,[ring(a,0.13,0.84),ring(c,0.13,0.84),ring(c,0.08,0.96),ring(a,0.08,0.96)].map(p=>world(p)),
        [Math.cos((a+c)/2),0.5,Math.sin((a+c)/2)],itemIndex,'centre-side');
      face(batches.centres,[ring(a,0.08,0.96),ring(c,0.08,0.96),[0,h,0]].map(p=>world(p)),[0,1,0],itemIndex,'centre-top');
    }
  });
  return batches;
}

/**
 * buildMeadow(ctx,{items,material,order}): items are the parent's EXISTING placements
 * [{bearing,dist,cell,w,h}], cells0/1 only; filter grass3 before calling. No placements
 * are generated. Requires ctx.{pc,entity,mesh,addRender} and the existing parent
 * material(ctx,name,fragment,options) factory (its standard VS exports vNormal).
 * At most FOUR opaque depth-writing/backface-culled draws, no texture or update.
 * Returns {batches,geometry,viewEnvelope}; batches[kind]={entity,mesh,material,instance}.
 * ctx resources follow normal runtime teardown. Expose this return in the existing
 * probe: geometry[kind].groups maps index ranges to item/part IDs; material overrides
 * on batches[kind].instance enable real-runtime coverage with actual occluders.
 * Approved potential-facing envelope: standing radius1.5m + lean0.35m + margin0.15m
 * = radius2m; eyes0.6/1.6/2.2m (continuous bounds0.6..2.2m), all headings.
 * Flower height must remain below0.6m, so no below-flower observer is assumed.
 * Potential-facing bounds are not proof of visibility or a substitute for parent's
 * raw-ID/high-resolution coverage render. No pixel-count pruning is applied here.
 */
export function buildMeadow(ctx,{items,material,order=16}) {
  const geometry=meadowGeometry(items),batches={};
  for (const [kind,g] of Object.entries(geometry)) {
    if (!g.idx.length) continue;
    const entity=ctx.entity('meadow-'+kind),mesh=ctx.mesh(g.p,g.n,g.uv,g.idx);
    const mat=material(ctx,'meadow-'+kind,FS_MEADOW,{blend:false,depthTest:true,depthWrite:true,
      cull:ctx.pc.CULLFACE_BACK,params:{uFlowerColor:COLORS[kind]}});
    const instance=ctx.addRender(entity,mesh,mat,order);
    batches[kind]={entity,mesh,material:mat,instance};
  }
  return {batches,geometry,viewEnvelope:MEADOW_VIEW};
}
