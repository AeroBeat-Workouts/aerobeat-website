// A05 supplies real glass panes/ribs; A04 supplies low enclosure/curb logic,
// NOT ETFE glazing. T02/T03 supply the raised-platform load path. These are
// generic halls, not copies of photographed landmarks or surveyed stations.
// Reference originals/credits: docs/iteration-2-reference/architecture/SOURCES.md.
import { destinationLayout } from './destination-layout.js';
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const mul=(a,s)=>a.map(v=>v*s);
const unit=a=>mul(a,1/Math.hypot(...a));

// Fixed anchors shared by hall and rail. Do not move them with live eye height.
export function cityTerminals(E={x:0,y:1.6,z:0}) {
  return [
    {id:'city',centre:[E.x-203.18076242741301,19.3,E.z-627.9471138395455],
      forward:unit([0.347,0,0.938]),railY:18,platformY:19.3,halfLength:38,halfWidth:14,roofHeight:11},
    {id:'east',centre:[E.x+412.286617484851,12.641361987427959,E.z-298.0004591251896],
      forward:unit([0.879264539719867,0,-0.4763337791834736]),railY:11.341361987427959,
      platformY:12.641361987427959,halfLength:38,halfWidth:14,roofHeight:11}
  ];
}

// Move the existing lake/east hall, do not duplicate it. The old east rail
// anchor above remains a service stop/pass-through, with no building there.
export function cityStationBuildings(E={x:0,y:1.6,z:0}) {
  const [city,lake]=cityTerminals(E),destination=destinationLayout(E).station;
  return [city,{...lake,...destination,relocatedFrom:'east',boardingExit:{start:19.5,end:28.5,height:3},stairExit:{lo:-12,hi:-4,height:3}}];
}

// Append to the city's EXISTING glass/structure batches and standing-envelope
// triangle filter. No new material, render instance, texture or world entity.
export function appendCityTerminals(E,{g,box,beam,quad,setBatch}) {
  for(const [i,t] of cityStationBuildings(E).entries()){
    const first=g.idx.length,f=t.forward,right=[f[2],0,-f[0]],up=[0,1,0];
    const P=(u,y,s)=>add(add(t.centre,mul(right,u)),add([0,y,0],mul(f,s)));
    const footingBottom=-0.8,plinthHeight=1.2,slabThickness=1.1,bayTop=t.platformY-slabThickness;
    const exit=t.boardingExit,sideRuns=exit?[[-38,exit.start],[exit.end,38]]:[[-38,38]];
    for(const sign of [-1,1]){
      // Footings overlap the actual y0 surface rather than ending coplanar with
      // it. A wider exposed stone step gives the facade a visible seated base.
      box(P(sign*8.3,(footingBottom+plinthHeight)/2-t.platformY,0),[right,up,f],
        [6.3,(plinthHeight-footingBottom)/2,38.6],-5);
      box(P(sign*7.2,(plinthHeight+bayTop)/2-t.platformY,0),[right,up,f],
        [5.2,(bayTop-plinthHeight)/2,38],-4);
      box(P(sign*8,-slabThickness/2,0),[right,up,f],[6,slabThickness/2,38]);
      for(const s of [-37.4,-25,-12.5,0,12.5,25,37.4])
        box(P(sign*13.4,(plinthHeight+bayTop)/2-t.platformY,s),[right,up,f],
          [0.6,(bayTop-plinthHeight)/2,0.6]);
      for(const [a,b] of sign===-1?sideRuns:[[-38,38]])
        box(P(sign*13.8,0.35,(a+b)/2),[right,up,f],[0.2,0.35,(b-a)/2]);
    }
    const slices=16,bays=8;
    const p=(j,s)=>{const a=j/slices*Math.PI;return P(-14*Math.cos(a),11*Math.sin(a),s);};
    const normal=j=>{const a=j/slices*Math.PI;return unit(add(mul(right,-Math.cos(a)/14),[0,Math.sin(a)/11,0]));};
    setBatch('glass');
    for(let k=0;k<bays;k++)for(let j=0;j<slices;j++){
      const s=-38+k*76/bays,b=-38+(k+1)*76/bays;
      const cuts=[s,...(exit?[exit.start,exit.end].filter(v=>v>s&&v<b):[]),b];
      for(let c=0;c<cuts.length-1;c++){
        const a=cuts[c],d=cuts[c+1];let lo=0;
        // Only a pedestrian opening in the moved hall's south wall. Preserve
        // its exact barrel/chord profile, ribs, size and existing glass recipe.
        if(exit&&j<slices/2&&(a+d)/2>exit.start&&(a+d)/2<exit.end){
          const y0=11*Math.sin(j/slices*Math.PI),y1=11*Math.sin((j+1)/slices*Math.PI);
          if(y1<=exit.height)continue;
          lo=Math.max(0,(exit.height-y0)/(y1-y0));
        }
        const lower=s=>add(mul(p(j,s),1-lo),mul(p(j+1,s),lo));
        const pts=[lower(a),p(j+1,a),p(j+1,d),lower(d)],
          u=s=>(s+38)/76*bays*3,
          uv=[[u(a),j+lo],[u(a),j+1],[u(d),j+1],[u(d),j+lo]],
          ns=[normal(j+lo),normal(j+1),normal(j+1),normal(j+lo)];
        quad(pts,uv,normal(j+0.5),ns);
        // Retain inward surfaces through train portals and pedestrian exit.
        quad(pts.map(p=>[...p]),uv.map(u=>[...u]),mul(normal(j+0.5),-1),ns.map(n=>mul(n,-1)));
      }
    }
    // The previous complete barrel skin ended at an entirely open arch. Close
    // BOTH ends with actual glazing, leaving only a deliberate train portal.
    // End-pane tops interpolate the exact roof CHORDS, not an analytic ellipse
    // above those chords, so the joins have no triangular daylight slivers.
    const portalHalfWidth=2.2,portalHeight=4.8;
    for(const end of [-1,1]){
      const s=end*38,n=mul(f,end);
      for(let j=0;j<slices;j++){
        const a=j/slices*Math.PI,b=(j+1)/slices*Math.PI;
        const u0=-14*Math.cos(a),u1=-14*Math.cos(b),y0=11*Math.sin(a),y1=11*Math.sin(b);
        const stair=end===-1?t.stairExit:null;
        const cuts=[u0,...[-portalHalfWidth,portalHalfWidth,...(stair?[stair.lo,stair.hi]:[])].filter(u=>u>u0&&u<u1).sort((a,b)=>a-b),u1];
        for(let k=0;k<cuts.length-1;k++){
          const lo=cuts[k],hi=cuts[k+1],mid=(lo+hi)/2;
          const bottom=Math.abs(mid)<portalHalfWidth?portalHeight:stair&&mid>stair.lo&&mid<stair.hi?stair.height:0;
          const top=u=>y0+(y1-y0)*(u-u0)/(u1-u0);
          const pts=[P(lo,bottom,s),P(hi,bottom,s),P(hi,top(hi),s),P(lo,top(lo),s)];
          // UV.x<0 selects STRUCTURE in the city shader. Derive glass UVs
          // directly in local space: projecting the translated world position
          // back onto right turned the east end's exact u=-14 into a tiny
          // negative material tag (-6.8e-15), misclassifying its edge pane.
          const uv=[[lo,bottom],[hi,bottom],[hi,top(hi)],[lo,top(lo)]]
            .map(([u,y])=>[(u+14)/2.6,y/2.6]);
          setBatch('glass');
          quad(pts,uv,n);quad(pts.map(p=>[...p]),uv.map(u=>[...u]),mul(n,-1));
        }
      }
      // White portal jambs/lintel terminate the pane edges, not the roof curve.
      for(const sign of [-1,1])beam(P(sign*portalHalfWidth,0,s),P(sign*portalHalfWidth,portalHeight,s),0.24);
      beam(P(-portalHalfWidth,portalHeight,s),P(portalHalfWidth,portalHeight,s),0.24);
    }
    for(let k=0;k<=bays;k++)for(let j=0;j<slices;j++)beam(p(j,-38+k*76/bays),p(j+1,-38+k*76/bays),0.24);
    for(const j of [0,4,8,12,16])for(const [a,b] of j===0?sideRuns:[[-38,38]])
      beam(p(j,a),p(j,b),j===0||j===16?0.30:0.16);
    g.parts.push({kind:'dome',x:i===0?922:1332,terminalId:t.id,centre:[...t.centre],relocatedFrom:t.relocatedFrom,boardingExit:exit,stairExit:t.stairExit,
      height:11,groundY:0,footingBottom,halfLength:38,halfWidth:14,openEnds:false,
      trainPortals:true,portalHalfWidth,portalHeight,corridorWidth:4,
      platformY:t.platformY,railY:t.railY,firstIndex:first,indexCount:g.idx.length-first});
  }
}
