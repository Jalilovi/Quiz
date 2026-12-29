// Original Quizoo reaction art; fixed primitives only, no external assets.
const ART=Object.freeze({
  wave:[
    // Four distinct fingers fan out from fixed palm joints; the fifth is the thumb.
    // Keep the visible tips separated at every animation phase. The palm covers only the joints.
    ['path',{class:'reaction-finger reaction-finger-pinky',fill:'#f9bd66',d:'M7.7 16 C7.1 13.3 5.8 10.1 4.8 7.2 C4.1 5.2 6.7 4.2 7.5 6.2 L10.3 14.9 Z'}],
    ['path',{class:'reaction-finger reaction-finger-ring',fill:'#f9bd66',d:'M10.4 15 L9.2 4.9 C9 2.9 12 2.6 12.2 4.6 L13.2 14.9 Z'}],
    ['path',{class:'reaction-finger reaction-finger-middle',fill:'#f9bd66',d:'M13.8 15 L14 3.5 C14 1.4 17 1.4 17 3.5 L16.8 15 Z'}],
    ['path',{class:'reaction-finger reaction-finger-index',fill:'#f9bd66',d:'M17.5 15 L18.6 5.4 C18.8 3.4 21.7 3.7 21.4 5.7 L20.3 16 Z'}],
    ['path',{class:'reaction-finger reaction-finger-thumb',fill:'#f9bd66',d:'M18.9 18.2 L22.8 12.3 C24.1 10.5 26.5 12.1 25.4 14.1 L21.3 20.9 Z'}],
    ['path',{fill:'#f9bd66',d:'M7.7 13.7 C11.4 12.9 16.9 12.8 20.8 13.9 L21.7 18.9 C21.1 22.8 18.6 25 15.1 25 C11.1 25 8.4 23 7.7 19.2 Z'}],
    ['path',{fill:'#dc8c45',d:'M8.1 19.6 C11.1 22.3 16.9 23.5 21.3 20.1 C20.5 23 18.4 25 15.1 25 C11.9 25 9.1 23.3 8.1 19.6 Z'}],
    ['path',{fill:'none',stroke:'#ffdf92','stroke-width':'1.15','stroke-linecap':'round',d:'M10.2 16.5 Q14.6 15.2 18.9 16.6 M2.1 4.1 Q2.6 2.5 4.1 1.7 M24 3 Q25.5 4.3 26 6.4'}]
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
    // Real, independently drawn palms in opposite halves of the viewBox.
    // No transform attribute to get overridden by CSS transform-origin during motion.
    ['path',{class:'reaction-clap-hand-back',fill:'#eda253',stroke:'#915c3f','stroke-width':'.58','stroke-linejoin':'round',d:'M 3.56 25 L 2.42 21.8 Q 1.73 20.1 2.6 18.5 L 3.47 16.7 L 2.34 13.1 Q 1.9 11.6 3.03 11.1 Q 4.08 10.7 4.6 12.1 L 5.38 14.3 L 5.04 9.6 Q 4.95 8.3 5.99 8.2 Q 6.95 8.2 7.12 9.5 L 7.47 12.4 L 7.64 7 Q 7.73 5.6 8.78 5.7 Q 9.82 5.8 9.73 7.1 L 9.47 12 L 10.26 9 Q 10.6 7.8 11.56 8.2 Q 12.43 8.6 11.99 9.8 L 10.78 14.6 L 11.21 13.9 Q 11.82 12.9 12.43 13.6 Q 12.95 14.2 12.26 15.3 L 10.17 19 C 9.12 21 7.91 21.9 7.38 24.6 Z'}],
    ['path',{class:'reaction-clap-hand-front',fill:'#ffd18b',stroke:'#a56b47','stroke-width':'.58','stroke-linejoin':'round',d:'M 24.44 25 L 25.57 21.8 Q 26.27 20.1 25.4 18.5 L 24.53 16.7 L 25.66 13.1 Q 26.1 11.6 24.97 11.1 Q 23.92 10.7 23.4 12.1 L 22.62 14.3 L 22.96 9.6 Q 23.05 8.3 22.01 8.2 Q 21.05 8.2 20.88 9.5 L 20.53 12.4 L 20.36 7 Q 20.27 5.6 19.22 5.7 Q 18.18 5.8 18.27 7.1 L 18.53 12 L 17.74 9 Q 17.4 7.8 16.44 8.2 Q 15.57 8.6 16.01 9.8 L 17.22 14.6 L 16.79 13.9 Q 16.18 12.9 15.57 13.6 Q 15.05 14.2 15.74 15.3 L 17.83 19 C 18.88 21 20.09 21.9 20.62 24.6 Z'}],
    ['path',{class:'reaction-clap-hand-back',fill:'none',stroke:'#a97148','stroke-width':'.65','stroke-linecap':'round',d:'M5.3 18.5 Q7.8 17.3 9.4 18.2 M4.5 22.1 L7.3 22.4'}],
    ['path',{class:'reaction-clap-hand-front',fill:'none',stroke:'#c58a52','stroke-width':'.65','stroke-linecap':'round',d:'M22.7 18.5 Q20.2 17.3 18.6 18.2 M23.5 22.1 L20.7 22.4'}],
    ['path',{class:'reaction-clap-sparks',fill:'none',stroke:'#ffe6a1','stroke-width':'1.45','stroke-linecap':'round',d:'M14 1.3v3 M9.6 2.8l1.7 1.9 M18.4 2.8l-1.7 1.9'}]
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
