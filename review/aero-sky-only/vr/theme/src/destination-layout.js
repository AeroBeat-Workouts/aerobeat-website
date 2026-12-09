// Common site/arrival anchors for Derrick's two December8 review alternatives.
// Only ONE alternative is built per page load. These are candidate review models,
// not a selected winner or a game/default-theme promotion.
export function destinationLayout(E={x:0,y:1.6,z:0}) {
  return {
    eye:{x:E.x,y:E.y,z:E.z},
    centre:[E.x+620,0,E.z-55],
    radius:90,
    landing:[E.x+620,12.641361987427959,E.z-108],
    // Flat ground path meets Petal's existing north podium edge. Both external
    // stair runs are removed; podium terraces, shells and pools stay unchanged.
    groundArrival:[E.x+620,.16,E.z-122],
    // Original athlete looks toward [620,25,-55]: screen-right is roughly
    // [.088,0,.996]. Offset [20,0,-20*sqrt(3)] therefore reads LEFT. Shorten
    // the existing42.98m approach straight by40m: same broad turn radii, no
    // negative/reversed connector. Station/train/buffer/end share this anchor.
    station:{id:'destination',centre:[E.x+616,12.641361987427959,E.z-122-20*Math.sqrt(3)],
      forward:[1,0,0],railY:11.341361987427959,platformY:12.641361987427959,
      halfLength:38,halfWidth:14,roofHeight:11,guidewayEndOffset:32}
  };
}
