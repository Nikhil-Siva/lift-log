import { useEffect, useRef, useState } from 'react';
import { getState, activeProgram, useStore } from '../lib/store';
import { inWeek, weekStart } from '../lib/engine';
import { energy } from '../lib/thermal';

/* A heat map seen through ribbed glass. One small shader, drawn at reduced size and 30 frames a second, paused whenever the app is hidden. */
const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;
uniform vec2 r;uniform float t,temp,e,light,asp,ribs,focus,dim;
vec3 h3(float a,float b,float c){return vec3(a,b,c)/255.;}
vec3 ramp(float x,vec3 a,vec3 b,vec3 c,vec3 d,vec3 f,vec3 g,vec3 h){x=clamp(x,0.,1.)*6.;
 vec3 o=mix(a,b,smoothstep(0.,1.,x));o=mix(o,c,smoothstep(1.,2.,x));o=mix(o,d,smoothstep(2.,3.,x));o=mix(o,f,smoothstep(3.,4.,x));o=mix(o,g,smoothstep(4.,5.,x));return mix(o,h,smoothstep(5.,6.,x));}
vec3 heat(float x){
 vec3 cool,mid,hot;
 if(light<.5){
  cool=ramp(x,h3(8.,9.,17.),h3(13.,20.,54.),h3(24.,48.,138.),h3(35.,98.,212.),h3(46.,164.,224.),h3(120.,216.,232.),h3(190.,240.,240.));
  mid=ramp(x,h3(10.,8.,16.),h3(29.,18.,62.),h3(60.,44.,150.),h3(38.,146.,186.),h3(150.,156.,28.),h3(255.,150.,28.),h3(255.,56.,34.));
  hot=ramp(x,h3(14.,7.,10.),h3(46.,12.,30.),h3(104.,16.,40.),h3(186.,28.,34.),h3(240.,72.,26.),h3(255.,146.,32.),h3(255.,206.,104.));
 }else{
  cool=ramp(x,h3(238.,242.,248.),h3(218.,230.,248.),h3(182.,210.,250.),h3(146.,186.,252.),h3(146.,160.,250.),h3(172.,144.,248.),h3(146.,224.,240.));
  mid=ramp(x,h3(242.,238.,245.),h3(224.,217.,245.),h3(194.,188.,248.),h3(208.,152.,244.),h3(255.,152.,188.),h3(255.,170.,108.),h3(255.,122.,84.));
  hot=ramp(x,h3(248.,241.,238.),h3(252.,227.,216.),h3(255.,206.,182.),h3(255.,176.,148.),h3(255.,140.,112.),h3(255.,120.,86.),h3(255.,190.,92.));
 }
 return temp<.5?mix(cool,mid,smoothstep(.12,.5,temp)):mix(mid,hot,smoothstep(.5,.95,temp));}
void main(){
 vec2 p=gl_FragCoord.xy/r;
 float k=p.x*ribs,f=fract(k),x=p.x+(f-.5)*mix(.17,.09,light),wide=max(1.,1.25/asp);
 vec2 q=vec2(x,p.y*asp);
 q+=.13*vec2(sin(q.y*2.3+t*.17),cos(q.x*2.9-t*.13))+.05*vec2(sin(q.y*5.1-t*.21),cos(q.x*6.3+t*.19));
 vec2 a=vec2(.44+.10*sin(t*.11),asp*(.70+.03*cos(t*.14))),b=vec2(.88+.07*cos(t*.12),asp*(.47+.05*sin(t*.1))),c=vec2(.06+.05*sin(t*.09),asp*(.26+.04*cos(t*.13)));
 float da=length((q-a)*vec2(1.,1.25))*wide,db=length(q-b)*wide,dc=length(q-c)*wide;
 float v=1.0*exp(-da*da*7.6)+.52*exp(-db*db*10.)+.34*exp(-dc*dc*9.);
 v*=mix(.66,1.08,e)*mix(.84,1.,focus)*mix(1.,.55,dim);
 v+=.05*(1.-p.y);
 float edge=smoothstep(.0,.07,f)*smoothstep(1.,.80,f);
 vec3 o=heat(v+(edge-.75)*.10);
 if(light<.5){o*=.80+.20*edge;o*=mix(.62,1.,smoothstep(-.05,.6,p.y));o*=.9;}else{o=mix(o,vec3(1.),.05*(1.-edge)+.10);}
 gl_FragColor=vec4(o,1.);}`;

export function Backdrop({ view }: { view: string }) {
  const ref = useRef<HTMLCanvasElement>(null), on = useStore((s) => s.settings.gradient), motion = useStore((s) => s.settings.motion), v = useRef(view); v.current = view;
  const [flat, setFlat] = useState(false), [gen, setGen] = useState(0); // flat: no WebGL here, so CSS paints the heat instead
  const wake = useRef<() => void>(() => {});
  useStore((s) => s.settings.temperature + (s.live ? 1000 : 0) + (s.rest ? 5000 : 0) + s.sessions.length * 1e4); // redraw a still background when any of these change
  useEffect(() => wake.current());
  useEffect(() => {
    const cv = ref.current; if (!on || !cv) return; const gl = cv.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' }); if (!gl) { setFlat(true); return; }
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram()!; gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { setFlat(true); return; } setFlat(false); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'p'); gl.vertexAttribPointer(gl.getAttribLocation(pr, 'p'), 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(pr, n), U = { r: u('r'), t: u('t'), temp: u('temp'), e: u('e'), light: u('light'), asp: u('asp'), ribs: u('ribs'), focus: u('focus'), dim: u('dim') };
    let raf = 0, last = 0, slow = 0, scale = 1, dead = false; const still = matchMedia('(prefers-reduced-motion:reduce)'), cur = { temp: -1, e: 0, focus: 0, dim: 0 };
    const moving = () => motion && !still.matches && slow < 2;
    const size = () => { const w = cv.clientWidth || innerWidth, h = cv.clientHeight || innerHeight; cv.width = Math.max(2, Math.round(Math.min(w, 1100) * scale)); cv.height = Math.max(2, Math.round(Math.min(h, 1100) * 0.5 * scale)); gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(U.r, cv.width, cv.height); gl.uniform1f(U.asp, Math.min(2.2, h / w)); gl.uniform1f(U.ribs, Math.max(7, Math.round(w / 46))); };
    const draw = (now: number) => {
      const s = getState(), p = activeProgram(s), plan = p ? p.days.filter((d) => !d.rest && d.items.length).length : 0, hot = s.settings.reactive;
      const e = hot ? energy({ live: s.live, rest: s.rest, week: plan ? inWeek(s.sessions, weekStart(Date.now())).length / plan : 0, now: Date.now() }) : 0.62;
      const to = { temp: Math.min(1, Math.max(0, s.settings.temperature / 100 + (hot ? (e - 0.5) * 0.22 : 0))), e, focus: ['today', 'welcome', 'workout'].includes(v.current) ? 1 : 0, dim: Math.min(1, scrollY / 320) };
      const k = cur.temp < 0 || !moving() ? 1 : 0.055; (Object.keys(cur) as (keyof typeof cur)[]).forEach((n) => (cur[n] += (to[n] - cur[n]) * k));
      gl.uniform1f(U.t, moving() ? now / 1000 : 12); gl.uniform1f(U.temp, cur.temp); gl.uniform1f(U.e, cur.e); gl.uniform1f(U.focus, cur.focus); gl.uniform1f(U.dim, cur.dim); gl.uniform1f(U.light, document.documentElement.dataset.mode === 'light' ? 1 : 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    let sum = 0, count = 0;
    const loop = (now: number) => { if (dead) return; if (!moving()) { raf = 0; draw(now); return; } raf = requestAnimationFrame(loop); const dt = now - last; if (dt < 31) return; if (last && dt < 400) { sum += dt; if (++count === 90) { if (sum / count > 48) { slow++; scale = 0.5; size(); } sum = count = 0; } } last = now; draw(now); }; // weak phones get a smaller, then a still, picture
    const go = () => { if (!raf && !dead && document.visibilityState === 'visible') { last = 0; raf = requestAnimationFrame(loop); } };
    const vis = () => { if (document.visibilityState === 'visible') go(); else { cancelAnimationFrame(raf); raf = 0; } };
    const lost = (e: Event) => { e.preventDefault(); dead = true; cancelAnimationFrame(raf); setFlat(true); }, back = () => setGen((n) => n + 1); // phones drop the picture of an app left in the background; start a fresh one when they give it back
    size(); go(); wake.current = go; const ro = new ResizeObserver(() => { size(); if (!raf) go(); }); ro.observe(cv); const mo = new MutationObserver(go); mo.observe(document.documentElement, { attributeFilter: ['data-mode'] });
    document.addEventListener('visibilitychange', vis); cv.addEventListener('webglcontextlost', lost); cv.addEventListener('webglcontextrestored', back); const sc = () => { if (!moving()) go(); }; addEventListener('scroll', sc, { passive: true });
    return () => { dead = true; cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); document.removeEventListener('visibilitychange', vis); cv.removeEventListener('webglcontextlost', lost); cv.removeEventListener('webglcontextrestored', back); removeEventListener('scroll', sc); wake.current = () => {}; };
  }, [on, motion, gen]);
  return <div className="back" aria-hidden="true">{on && flat && <b />}{on && <canvas ref={ref} key={`${motion}${gen}`} hidden={flat} />}<i /></div>;
}
