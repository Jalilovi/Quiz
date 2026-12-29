// Six lightweight arrival performances for the existing Blender rigs. No extra
// GLB downloads: each takes the real authored gait and pose, then adds a brief
// character-specific anticipation, airborne tuck and seated follow-through.
export const SEAT_MOTION_PROFILES=Object.freeze({
  kairo:{style:'steady-brace',speed:.57,turn:.42,sit:1.08,prep:.22,land:.76,arc:.32,look:.12,
    anticipate:{Chest:[.20,0,0],Head:[-.13,0,0],ArmL:[-.31,0,-.10],ArmR:[-.31,0,.10],LegL:[-.18,0,0],LegR:[-.18,0,0],ShinL:[.29,0,0],ShinR:[.29,0,0]},
    airborne:{Chest:[-.10,0,0],ArmL:[-.38,0,-.15],ArmR:[-.38,0,.15],LegL:[-.12,0,0],LegR:[-.12,0,0],Tail:[.24,0,0]},
    settle:{Chest:[.06,0,0],Head:[.15,0,0],ArmL:[-.10,0,0],ArmR:[-.10,0,0]}},
  velis:{style:'quick-tail-sweep',speed:.82,turn:.32,sit:.91,prep:.17,land:.70,arc:.36,look:.25,
    anticipate:{Head:[-.12,.15,-.06],Chest:[.14,0,.07],ArmR:[-.30,0,.12],Tail:[.12,.37,0],LegL:[-.14,0,0],ShinL:[.21,0,0]},
    airborne:{Chest:[-.09,0,-.09],Head:[.08,-.15,.06],ArmL:[-.36,0,-.12],ArmR:[-.12,0,.05],Tail:[.38,-.34,0],LegL:[-.13,0,0],LegR:[.07,0,0]},
    settle:{Head:[.07,.17,-.06],Tail:[-.08,.24,0],EarR:[.10,0,.10]}},
  raven:{style:'controlled-tuck',speed:.53,turn:.58,sit:1.22,prep:.27,land:.79,arc:.30,look:.08,
    anticipate:{Head:[.10,-.08,0],Chest:[.27,0,0],ArmL:[-.18,0,-.05],ArmR:[-.18,0,.05],LegL:[-.17,0,0],LegR:[-.17,0,0],ShinL:[.25,0,0],ShinR:[.25,0,0]},
    airborne:{Head:[-.08,0,0],Chest:[.16,0,0],ArmL:[-.14,0,0],ArmR:[-.14,0,0],LegL:[-.21,0,0],LegR:[-.21,0,0],ShinL:[.16,0,0],ShinR:[.16,0,0]},
    settle:{Chest:[-.09,0,0],Head:[-.10,.05,0],BrowL:[.11,0,0],BrowR:[.11,0,0]}},
  lynx:{style:'compact-spring',speed:.74,turn:.37,sit:1.01,prep:.20,land:.72,arc:.39,look:.17,
    anticipate:{Chest:[.22,0,-.06],Head:[-.12,0,.05],EarL:[.22,0,-.10],EarR:[.22,0,.10],LegL:[-.23,0,0],LegR:[-.15,0,0],ShinL:[.32,0,0],ShinR:[.25,0,0]},
    airborne:{Chest:[-.15,0,.08],ArmL:[-.30,0,-.08],ArmR:[-.24,0,.08],LegR:[-.24,0,0],ShinR:[.22,0,0],Tail:[.31,.11,0],EarL:[-.14,0,0],EarR:[-.14,0,0]},
    settle:{Head:[.09,-.10,.07],EarL:[-.16,0,-.10],EarR:[.12,0,.09]}},
  orion:{style:'wing-assisted-perch',speed:.30,turn:.53,sit:1.25,prep:.22,land:.76,arc:.34,look:.16,
    anticipate:{Chest:[.14,0,0],Head:[.10,.13,0],WingL:[.04,0,.26],WingR:[.04,0,-.26],LegL:[-.11,0,0],LegR:[-.11,0,0],ShinL:[.19,0,0],ShinR:[.19,0,0]},
    airborne:{Chest:[-.10,0,0],Head:[-.11,0,.04],WingL:[-.15,0,.42],WingR:[-.15,0,-.42],FanL:[0,0,.11],FanR:[0,0,-.11],Tail:[.23,0,0],Scarf:[.14,0,0],LegL:[-.15,0,0],LegR:[-.15,0,0]},
    settle:{Head:[-.08,-.22,.07],WingL:[.04,0,.12],WingR:[.04,0,-.12],Scarf:[-.17,0,0]}},
  zyne:{style:'soft-side-settle',speed:.58,turn:.46,sit:1.13,prep:.23,land:.75,arc:.32,look:.21,
    anticipate:{Chest:[.13,0,.10],Head:[-.08,-.12,-.08],ArmL:[-.21,0,-.11],ArmR:[-.25,0,.08],LegL:[-.15,0,0],LegR:[-.14,0,0],ShinL:[.23,0,0],ShinR:[.23,0,0]},
    airborne:{Chest:[-.07,0,-.09],Head:[.03,.11,.08],ArmL:[-.34,0,-.05],ArmR:[-.18,0,.06],LegL:[-.16,0,0],Silk:[.25,.12,0],Lock:[-.12,0,.07]},
    settle:{Chest:[.04,0,.06],Head:[.06,.13,-.08],Silk:[-.17,0,-.09],Lock:[.10,-.05,-.07]}}
});
const clamp=t=>Math.max(0,Math.min(1,t));
export const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
// Trapezoidal displacement with smooth 12% acceleration/braking. The linear
// middle retains natural step cadence, without a start/end velocity jump.
export function stepProgress(p){
 p=clamp(p);const a=.12,v=1/(1-a);
 if(p<a)return v*p*p/(2*a);
 if(p>1-a)return 1-v*(1-p)*(1-p)/(2*a);
 return v*(p-a/2);
}
export function floorHeight(x,z){
 return Math.abs(x)<3.08&&z>-2.38&&z<2.88 ? .012+.053*smooth((3.08-Math.abs(x))/.15):.012;
}
export function seatGestureWeights(profile,p){
 p=clamp(p);
 if(p<profile.prep)return {prepare:Math.sin(Math.PI*p/profile.prep*.5)**2,flight:0,settle:0};
 if(p<profile.land){const u=(p-profile.prep)/(profile.land-profile.prep);return {prepare:(1-smooth(u/.28)),flight:Math.sin(Math.PI*u)**1.25,settle:0};}
 const u=(p-profile.land)/(1-profile.land);return {prepare:0,flight:0,settle:Math.sin(Math.PI*u)};
}
