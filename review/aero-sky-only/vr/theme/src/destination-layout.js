// Common site/arrival anchors for Derrick's two December8 review alternatives.
// Only ONE alternative is built per page load. These are candidate review models,
// not a selected winner or a game/default-theme promotion.
export function destinationLayout(E={x:0,y:1.6,z:0}) {
  return {
    eye:{x:E.x,y:E.y,z:E.z},
    centre:[E.x+620,0,E.z-55],
    radius:90,
    landing:[E.x+620,12.641361987427959,E.z-108],
    // The east platform's end edge meets landing exactly: x620, z-108.
    // Stop is the train CENTRE; the capped beam ends32m ahead, still6m
    // inside the76m platform. A48m train has8m clear beam ahead of its cab.
    station:{id:'destination',centre:[E.x+612,12.641361987427959,E.z-146],
      forward:[0,0,1],railY:11.341361987427959,platformY:12.641361987427959,
      halfLength:38,halfWidth:14,roofHeight:11,guidewayEndOffset:32}
  };
}
