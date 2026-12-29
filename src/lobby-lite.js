import {registry} from './avatars.js';
import {reactionIconMarkup} from './lobby-reaction-icons.js';

const escape=text=>String(text??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// The lightweight room depicts only supplied, already sanitized lobby actors.
// Real actor identity and all full names remain in the existing semantic roster.
export function liteLobbyMarkup(actors,counting){
 const dense=actors.length>12;
 const list=actors.map((p,i)=>{
  const avatar=registry[p.avatar];if(!avatar)return '';
  const reaction=!counting&&p.reaction?`<span class="lobby-lite-reaction" data-lite-reaction-deadline="${Number(p.reaction.deadline)}">${reactionIconMarkup(p.reaction.code)}</span>`:'';
  const name=Array.from(p.name??'').slice(0,12).join('')+(Array.from(p.name??'').length>12?'…':'');
  return `<figure class="lobby-lite-actor" data-lite-actor="${escape(p.id)}" ${p.self?'data-self':''}><div class="lobby-lite-sprite"><img alt="" width="512" height="512" decoding="async" data-lite-src="${escape(avatar.poster)}">${reaction}</div><figcaption>${escape(name)}</figcaption></figure>`;
 }).join('');
 return `<template data-lite-room-template><div class="lobby-lite-room" aria-hidden="true" style="--lite-rows:${Math.max(1,Math.ceil(actors.length/3))}" data-lite-count="${actors.length}" data-lite-density="${dense?'dense':'sparse'}" data-lite-countdown="${counting?'yes':'no'}"><div class="lobby-lite-wall"></div><div class="lobby-lite-floor"></div><div class="lobby-lite-tv"><div class="lobby-lite-tv-screen"></div><i></i><i></i></div><div class="lobby-lite-console"></div><div class="lobby-lite-lamp lobby-lite-left"></div><div class="lobby-lite-lamp lobby-lite-right"></div><div class="lobby-lite-cast">${list}</div></div></template>`;
}

// Never fetch the sprite files for a successfully rendering 3D room. On failure,
// reuse six existing WebP resources; browser cache deduplicates identical species.
const warmed=new Map();
// A suspected weak renderer can warm the six existing posters while the next
// frame decides whether fallback is necessary. Healthy devices never call this.
export function warmLiteLobby(target){
 const template=target?.querySelector('template[data-lite-room-template]');if(!template)return;
 for(const node of template.content.querySelectorAll('img[data-lite-src]')){const src=node.dataset.liteSrc;if(warmed.has(src))continue;const img=new Image();img.decoding='async';warmed.set(src,img);img.onload=()=>warmed.set(src,true);img.onerror=()=>warmed.delete(src);img.src=src;}
}
export function activateLiteLobby(target){
 if(!target)return;let room=target.querySelector('.lobby-lite-room');
 if(!room){const template=target.querySelector('template[data-lite-room-template]');if(!template)return;target.insertBefore(template.content.cloneNode(true),template);room=target.querySelector('.lobby-lite-room');}
 if(!room)return;
 for(const img of room.querySelectorAll('img[data-lite-src]'))if(!img.hasAttribute('src')){img.addEventListener('load',()=>img.setAttribute('data-lite-loaded',''),{once:true});img.src=img.dataset.liteSrc;if(img.complete&&img.naturalWidth>0)img.setAttribute('data-lite-loaded','');}
 for(const badge of room.querySelectorAll('[data-lite-reaction-deadline]'))if(!badge.dataset.liteBound){
  badge.dataset.liteBound='yes';setTimeout(()=>badge.remove(),Math.max(0,Number(badge.dataset.liteReactionDeadline)-performance.now()+10));
 }
}
