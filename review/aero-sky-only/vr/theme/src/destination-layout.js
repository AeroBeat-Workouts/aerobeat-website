// Common site/arrival anchors for Derrick's two December8 review alternatives.
// Only ONE alternative is built per page load. These are candidate review models,
// not a selected winner or a game/default-theme promotion.
export function destinationLayout(E={x:0,y:1.6,z:0}) {
  return {
    eye:{x:E.x,y:E.y,z:E.z},
    centre:[E.x+620,0,E.z-55],
    radius:90,
    landing:[E.x+620,12.641361987427959,E.z-108],
    // Run BESIDE the north entrance, not end-on38m away from it. The south
    // platform's long edge adjoins all8m of the immutable landing. At the stop
    // the front cab aligns with x620; the capped beam ends8m farther east.
    station:{id:'destination',centre:[E.x+596,12.641361987427959,E.z-122],
      forward:[1,0,0],railY:11.341361987427959,platformY:12.641361987427959,
      halfLength:38,halfWidth:14,roofHeight:11,guidewayEndOffset:32}
  };
}
