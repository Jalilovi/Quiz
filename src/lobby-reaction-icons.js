// Original Quizoo reaction art; fixed primitives only, no external assets.
const ART=Object.freeze({
  wave:[
    // Finger silhouettes overlap the palm at their respective joints;
    // each path has its own transform origin for a tiny flex during the wave.
    ['path',{class:'reaction-finger reaction-finger-pinky',fill:'#f9bd66',d:'M11.3 15 5.5 9.1a1.5 1.5 0 0 1 2.3-1.95l5 6.55Z'}],
    ['path',{class:'reaction-finger reaction-finger-ring',fill:'#f9bd66',d:'m10.1 13.6-1.7-7.8a1.5 1.5 0 0 1 2.9-.65l2 7.8Z'}],
    ['path',{class:'reaction-finger reaction-finger-middle',fill:'#f9bd66',d:'m13.45 13.1.18-9.4a1.52 1.52 0 0 1 3.04.06l-.04 9.3Z'}],
    ['path',{class:'reaction-finger reaction-finger-index',fill:'#f9bd66',d:'m16.9 14 1.3-8.5a1.5 1.5 0 0 1 2.96.45l-1.2 8.8Z'}],
    ['path',{class:'reaction-finger reaction-finger-thumb',fill:'#f9bd66',d:'m18.8 16.8 3.3-4.5a1.9 1.9 0 0 1 2.95 2.4l-4.4 5.6Z'}],
    ['path',{fill:'#f9bd66',d:'M9 12.1q5.6-1.6 10.6.5l1.2 5.6a7.2 7.2 0 0 1-13.7 2.1l-2.5-4.8a1.7 1.7 0 0 1 2.9-1.7l2.25 3.2Z'}],
    ['path',{fill:'#dc8c45',d:'M8.1 19.1q5.7 5.4 12.4.1a7.2 7.2 0 0 1-13.4 1.1l-1.2-2.3Z'}],
    ['path',{fill:'none',stroke:'#ffdf92','stroke-width':'1.45','stroke-linecap':'round',d:'M3 7a5.8 5.8 0 0 1 3-4M24 4a6 6 0 0 1 2 4'}]
  ],
  heart:[
    ['path',{class:'reaction-heart-piece',fill:'#fa769b',d:'M14 24.2C11.9 22.4 3 16.8 3 10.1 3 6.6 5.6 4 9 4c2.2 0 4 1.25 5 3 1-1.75 2.8-3 5-3 3.4 0 6 2.6 6 6.1 0 6.7-8.9 12.3-11 14.1Z'}],
    ['path',{class:'reaction-heart-piece',fill:'#e94d80',d:'M14 24.2C11.9 22.4 3 16.8 3 10.1c0-1.6.5-3 1.45-4.05C5 13.2 13 19.4 14 20c2.1-1.4 8.9-6.6 10.55-13.2.3 1 .45 2.1.45 3.3 0 6.7-8.9 12.3-11 14.1Z'}],
    ['path',{class:'reaction-heart-piece',fill:'none',stroke:'#ffc5d7','stroke-width':'1.6','stroke-linecap':'round',d:'M6.8 9.2c.2-1.5 1.5-2.5 3-2.5'}]
  ],
  laugh:[
    ['circle',{cx:'14',cy:'14',r:'11',fill:'#ffd176'}],
    ['path',{fill:'#f2aa43',d:'M4.2 17.7a11 11 0 0 0 19.6 0C21.2 22 17 23.4 14 23.4s-7.2-1.4-9.8-5.7Z'}],
    ['path',{class:'reaction-laugh-eyes',fill:'none',stroke:'#5e3b6e','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round',d:'m7.5 10.5 2.5-1.8 2 1.8m4 0 2-1.8 2.5 1.8'}],
    ['path',{class:'reaction-laugh-mouth',fill:'#5e3b6e',d:'M8 14h12a6 6 0 0 1-12 0Z'}],
    ['path',{class:'reaction-laugh-mouth',fill:'#fff3d6',d:'M8 14h12l-.55 1.8H8.55Z'}],
    ['path',{class:'reaction-laugh-mouth',fill:'#ff8f9f',d:'M11 18.7q3-2.9 6 0a5.4 5.4 0 0 1-6 0Z'}],
    ['path',{class:'reaction-laugh-tear-left',fill:'#7cd2f6',d:'M5.4 11.2C4.2 13.1 2.7 15 2.7 16.4a2 2 0 0 0 4 0c0-1.4-.8-3.2-1.3-5.2Z'}],
    ['path',{class:'reaction-laugh-tear-right',fill:'#7cd2f6',d:'M22.6 11.2c1.2 1.9 2.7 3.8 2.7 5.2a2 2 0 0 1-4 0c0-1.4.8-3.2 1.3-5.2Z'}]
  ],
  wow:[
    ['circle',{cx:'14',cy:'14',r:'11',fill:'#ffd176'}],
    ['path',{fill:'#f2aa43',d:'M4.3 18a11 11 0 0 0 19.4 0C21.2 22 17 23.5 14 23.5s-7.2-1.5-9.7-5.5Z'}],
    ['path',{class:'reaction-wow-brows',fill:'none',stroke:'#a66e39','stroke-width':'1.5','stroke-linecap':'round',d:'M6.7 8.8q2.1-1.7 4.2-.4m6.2 0q2.1-1.3 4.2.4'}],
    ['ellipse',{class:'reaction-wow-eye',cx:'9.6',cy:'12',rx:'1.8',ry:'2.5',fill:'#5e3b6e'}],
    ['ellipse',{class:'reaction-wow-eye',cx:'18.4',cy:'12',rx:'1.8',ry:'2.5',fill:'#5e3b6e'}],
    ['ellipse',{class:'reaction-wow-mouth',cx:'14',cy:'18',rx:'2.6',ry:'3.4',fill:'#5e3b6e'}],
    ['path',{class:'reaction-wow-mouth',fill:'#ffb9a4',d:'M12.4 20.1q1.6-1.5 3.2 0a2 2 0 0 1-3.2 0Z'}]
  ],
  clap:[
    ['path',{class:'reaction-clap-hand-back',fill:'#eda253',stroke:'#996344','stroke-width':'.55','stroke-linejoin':'round',d:'M4 24.2 2.5 21l2.3-3.7-.9-4.8a1.35 1.35 0 0 1 2.65-.5l.55 2.7 3-6.7a1.4 1.4 0 0 1 2.55 1.1l-1.8 4.35 2.85-4.05a1.25 1.25 0 0 1 2.05 1.45l-2.4 4 1.7-.9a1.45 1.45 0 0 1 1.7 2.3l-3.2 3.1a5.8 5.8 0 0 1-3.8 2.2l-1.9 3.55Z'}],
    ['path',{class:'reaction-clap-hand-front',fill:'#ffd18b',stroke:'#a56b47','stroke-width':'.55','stroke-linejoin':'round',transform:'translate(28 0) scale(-1 1)',d:'M4 24.2 2.5 21l2.3-3.7-.9-4.8a1.35 1.35 0 0 1 2.65-.5l.55 2.7 3-6.7a1.4 1.4 0 0 1 2.55 1.1l-1.8 4.35 2.85-4.05a1.25 1.25 0 0 1 2.05 1.45l-2.4 4 1.7-.9a1.45 1.45 0 0 1 1.7 2.3l-3.2 3.1a5.8 5.8 0 0 1-3.8 2.2l-1.9 3.55Z'}],
    ['path',{class:'reaction-clap-sparks',fill:'none',stroke:'#ffe6a1','stroke-width':'1.6','stroke-linecap':'round',d:'M14 2v2.8M8.8 3.6l2 2M19.2 3.6l-2 2'}]
  ],
  fire:[
    ['path',{class:'reaction-fire-outer',fill:'#ff805b',d:'M14 2c3.6 4 5.3 7 5 10.4 1.7-.9 2.5-2.25 2.8-4.2 3.3 4 4.15 7.1 3 10.55C23.15 23.25 19.2 26 14 26 8.65 26 4.5 22.9 3.25 18.5 2 14.1 4 10.3 7.7 7.05c-.3 2.5.2 4.4 1.6 5.7C8.9 8.65 11 5 14 2Z'}],
    ['path',{class:'reaction-fire-middle',fill:'#ffb84f',d:'M14 10.1c2.2 2.8 3.1 5.4 2.65 7.8 1.4-.45 2.5-1.5 3-2.9 1.35 2 1.6 3.9.6 5.85a7.2 7.2 0 0 1-12.5-.3c-1-2.2-.35-4.4 1.3-6.2.3 1.6 1 2.65 2 3.15-.05-2.7 1.25-5.1 2.95-7.4Z'}],
    ['path',{class:'reaction-fire-core',fill:'#ffe2a0',d:'M14 18c2.1 2.2 2.65 3.65 1.95 5a2.2 2.2 0 0 1-3.9-.3c-.65-1.3-.1-2.5 1.95-4.7Z'}]
  ]
});
const attrs=(attributes)=>Object.entries(attributes).map(([key,value])=>' '+key+'="'+value+'"').join('');
const SVG_NS='http://www.w3.org/2000/svg';
const iconAttrs=code=>({class:'lobby-reaction-art','data-reaction-icon':code,viewBox:'0 0 28 28','aria-hidden':'true',focusable:'false'});
export const hasReactionIcon=code=>Object.hasOwn(ART,code);
// The markup serializer and DOM factory consume the same static allowlist.
export function reactionIconMarkup(code){
  if(!hasReactionIcon(code))return '';
  return '<svg'+attrs(iconAttrs(code))+'>'+ART[code].map(([tag,properties])=>'<'+tag+attrs(properties)+'/>').join('')+'</svg>';
}
export function createReactionIcon(code){
  if(!hasReactionIcon(code))return null;
  const svg=document.createElementNS(SVG_NS,'svg');
  for(const [name,value] of Object.entries(iconAttrs(code)))svg.setAttribute(name,value);
  for(const [tag,properties] of ART[code]){
    const shape=document.createElementNS(SVG_NS,tag);
    for(const [name,value] of Object.entries(properties))shape.setAttribute(name,value);
    svg.append(shape);
  }
  return svg;
}
