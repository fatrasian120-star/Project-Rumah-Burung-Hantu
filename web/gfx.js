'use strict';
// ============================================================================
// gfx.js — shader toon, bayangan, langit, air, bloom, god-ray, DOF, color grade
// ============================================================================
const SKYFN = `
uniform vec3 uSunDir; uniform vec3 uZen; uniform vec3 uMid; uniform vec3 uHor; uniform vec3 uSunCol;
vec3 skyColor(vec3 d){
  float h = clamp(d.y, 0., 1.);
  vec3 c = mix(uHor, uMid, smoothstep(0., .16, h));
  c = mix(c, uZen, smoothstep(.10, .75, h));
  float s = max(dot(d, uSunDir), 0.);
  c += uSunCol * (pow(s, 5.) * .16 + pow(s, 36.) * .45);
  c = mix(c, uSunCol * 1.25, smoothstep(.9990, .9996, s));
  return c;
}`;

const VS_MAIN = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aCol; layout(location=3) in vec2 aUv;
uniform mat4 uVP; uniform mat4 uModel; uniform mat3 uNM; uniform mat4 uLVP;
uniform float uTime; uniform float uWind; uniform float uOutline;
out vec3 vN; out vec3 vCol; out vec3 vW; out vec2 vUv; out vec4 vLP;
void main(){
  vec4 w = uModel * vec4(aPos, 1.);
  vec3 n = normalize(uNM * aNor);
  if (uWind > 0.) { float s = aUv.y; w.x += sin(uTime*1.7 + w.x*.55 + w.z*.33) * s * uWind; w.z += cos(uTime*1.3 + w.z*.45 + w.x*.2) * s * uWind * .6; }
  if (uOutline > 0.) w.xyz += n * uOutline;
  vW = w.xyz; vN = n; vCol = aCol; vUv = aUv; vLP = uLVP * w;
  gl_Position = uVP * w;
}`;

const FS_MAIN = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vN; in vec3 vCol; in vec3 vW; in vec2 vUv; in vec4 vLP;
uniform vec3 uCam; uniform vec3 uKeyDir; uniform vec3 uKeyCol; uniform vec3 uAmb; uniform vec3 uGround;
uniform vec3 uRimDir; uniform vec3 uRimCol; uniform vec3 uFogCol; uniform float uFogD;
uniform vec3 uTint; uniform float uEmis; uniform float uUvEmis; uniform float uTexOn; uniform vec2 uTexScale; uniform sampler2D uTex;
uniform float uInkMode; uniform vec3 uInk; uniform sampler2DShadow uShadow; uniform float uShadowOn; uniform float uAlpha; uniform float uToon;
out vec4 o;
void main(){
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCam - vW);
  vec3 base = vCol * uTint;
  if (uTexOn > .5) base *= texture(uTex, vUv * uTexScale).rgb;
  float emis = uUvEmis > .5 ? vUv.x : uEmis;
  float ndl = dot(N, normalize(uKeyDir));
  float sh = 1.;
  if (uShadowOn > .5) {
    vec3 lp = vLP.xyz / vLP.w * .5 + .5;
    if (lp.x > 0. && lp.x < 1. && lp.y > 0. && lp.y < 1. && lp.z < 1.) {
      float b = .0018; vec2 t = vec2(.0007);
      sh = (texture(uShadow, vec3(lp.xy + vec2(-t.x,-t.y), lp.z - b)) + texture(uShadow, vec3(lp.xy + vec2(t.x,-t.y), lp.z - b)) +
            texture(uShadow, vec3(lp.xy + vec2(-t.x,t.y), lp.z - b)) + texture(uShadow, vec3(lp.xy + vec2(t.x,t.y), lp.z - b))) * .25;
    }
  }
  float d = clamp(ndl, 0., 1.) * mix(1., sh, .92);
  float lit = mix(d, smoothstep(.03, .12, d) * .55 + smoothstep(.38, .50, d) * .45, uToon);
  vec3 hemi = mix(uGround, uAmb, N.y * .5 + .5);
  vec3 col = base * (hemi * .78 + uKeyCol * lit * .80);
  float rim = pow(1. - clamp(dot(N, V), 0., 1.), 2.6) * clamp(dot(N, normalize(uRimDir)) * .6 + .5, 0., 1.);
  col += uRimCol * rim * .42 * (base * .6 + .4);
  col = mix(col, base * 1.25, clamp(emis, 0., 1.));
  float dist = length(uCam - vW);
  float fog = 1. - exp(-pow(dist * uFogD, 1.55));
  col = mix(col, uFogCol, clamp(fog, 0., 1.));
  o = uInkMode > .5 ? vec4(mix(uInk, uFogCol, clamp(fog, 0., 1.) * .6), 1.) : vec4(col, uAlpha);
}`;

const VS_SHADOW = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=3) in vec2 aUv;
uniform mat4 uVP; uniform mat4 uModel; uniform float uTime; uniform float uWind;
void main(){
  vec4 w = uModel * vec4(aPos, 1.);
  if (uWind > 0.) { float s = aUv.y; w.x += sin(uTime*1.7 + w.x*.55 + w.z*.33) * s * uWind; w.z += cos(uTime*1.3 + w.z*.45 + w.x*.2) * s * uWind * .6; }
  gl_Position = uVP * w;
}`;
const FS_SHADOW = `#version 300 es
precision highp float; void main(){}`;

const VS_FS = `#version 300 es
out vec2 uv; void main(){ vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); uv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

const FS_SKY = `#version 300 es
precision highp float;
in vec2 uv; uniform mat4 uInvVP; uniform vec3 uCam; uniform float uTime; out vec4 o;
${SKYFN}
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * vn(p); p = p * 2.03 + 11.7; a *= .5; } return s; }
void main(){
  vec4 w = uInvVP * vec4(uv * 2. - 1., 1., 1.); vec3 d = normalize(w.xyz / w.w - uCam);
  vec3 c = skyColor(d);
  float h = d.y;
  if (h > -.02) {
    vec2 p = d.xz / (h + .28) * 1.3 + vec2(uTime * .004, 0.);
    float n = fbm(p * 1.4);
    float cl = smoothstep(.50, .78, n) * smoothstep(.0, .14, h) * (1. - smoothstep(.55, .95, h));
    float s = max(dot(d, uSunDir), 0.);
    vec3 cc = mix(uMid * 1.15, vec3(1., .66, .46), clamp(pow(s, 1.5) * 1.3 + .25, 0., 1.));
    cc = mix(cc, uZen * 1.3, smoothstep(.0, .5, n) * .0);
    c = mix(c, cc, cl * .78);
    // asap tipis / kabut di cakrawala
    c = mix(c, uHor * 1.05, (1. - smoothstep(0., .07, h)) * .55);
  }
  o = vec4(c, 1.);
}`;

const VS_WATER = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uVP; uniform mat4 uModel; out vec3 vW;
void main(){ vec4 w = uModel * vec4(aPos, 1.); vW = w.xyz; gl_Position = uVP * w; }`;
const FS_WATER = `#version 300 es
precision highp float;
in vec3 vW; uniform vec3 uCam; uniform float uTime; uniform vec3 uWaterDeep; uniform vec3 uFogCol; uniform float uFogD;
${SKYFN}
out vec4 o;
void main(){
  vec3 V = normalize(uCam - vW); vec2 p = vW.xz; float t = uTime;
  vec3 N = normalize(vec3(sin(p.x*2.6 + t*1.2)*.05 + sin(p.y*5.1 - t*1.5)*.03 + sin((p.x+p.y)*9. + t*2.)*.012, 1.,
                          cos(p.y*2.9 + t*1.0)*.05 + cos(p.x*4.3 - t*1.1)*.03 + cos((p.x-p.y)*8. - t*1.7)*.012));
  vec3 R = reflect(-V, N); R.y = abs(R.y);
  float fres = pow(1. - clamp(dot(N, V), 0., 1.), 3.);
  vec3 refl = skyColor(normalize(R));
  vec3 col = mix(uWaterDeep, refl * vec3(.36,.46,.54), clamp(.12 + fres * .42, 0., 1.));
  float g = pow(max(dot(R, uSunDir), 0.), 220.) * 1.6 + pow(max(dot(R, uSunDir), 0.), 18.) * .06;
  col += uSunCol * g;
  float dist = length(uCam - vW);
  float fog = 1. - exp(-pow(dist * uFogD, 1.55));
  col = mix(col, uFogCol, clamp(fog, 0., 1.));
  o = vec4(col, mix(.62, .94, clamp(fres + .25, 0., 1.)));
}`;

const FS_BRIGHT = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uC; uniform vec2 uPx; out vec4 o;
void main(){
  vec3 c = (texture(uC, uv + uPx*vec2(-1.,-1.)).rgb + texture(uC, uv + uPx*vec2(1.,-1.)).rgb + texture(uC, uv + uPx*vec2(-1.,1.)).rgb + texture(uC, uv + uPx*vec2(1.,1.)).rgb) * .25;
  float l = dot(c, vec3(.3, .6, .1)); o = vec4(c * smoothstep(.55, .95, l), 1.);
}`;
const FS_BLUR = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uC; uniform vec2 uDir; out vec4 o;
void main(){
  vec3 s = texture(uC, uv).rgb * .227; vec2 d = uDir;
  s += (texture(uC, uv + d*1.38).rgb + texture(uC, uv - d*1.38).rgb) * .316;
  s += (texture(uC, uv + d*3.23).rgb + texture(uC, uv - d*3.23).rgb) * .070;
  o = vec4(s, 1.);
}`;
const FS_RAYS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uC; uniform sampler2D uD; uniform vec2 uSun; out vec4 o;
float occ(vec2 p){ vec3 c = texture(uC, p).rgb; float sky = step(.99995, texture(uD, p).r); float l = dot(c, vec3(.3,.6,.1)); return sky * smoothstep(.55, .95, l) + (1. - sky) * 0.; }
void main(){
  vec2 d = (uSun - uv) / 40.; vec2 p = uv; float w = 1., a = 0.;
  for (int i = 0; i < 40; i++) { p += d; a += occ(clamp(p, 0., 1.)) * w; w *= .958; }
  o = vec4(vec3(a / 14.), 1.);
}`;
const FS_COMP = `#version 300 es
precision highp float;
in vec2 uv; uniform sampler2D uC; uniform sampler2D uD; uniform sampler2D uBloom; uniform sampler2D uRays;
uniform vec2 uPx; uniform float uN; uniform float uF; uniform float uFocus; uniform float uAper; uniform float uMaxR; uniform float uSkyCoc;
uniform float uBloomK; uniform float uRaysK; uniform vec3 uRayCol; uniform float uTime; uniform float uVig; uniform float uSat; uniform float uCon; uniform float uFlash;
out vec4 o;
float zlin(float d){ return 2. * uN * uF / (uF + uN - (d * 2. - 1.) * (uF - uN)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453); }
void main(){
  float d = texture(uD, uv).r; float z = zlin(d);
  float coc = d >= .99999 ? uSkyCoc : clamp(abs(z - uFocus) / max(uFocus, .1) * uAper, 0., 1.);
  vec3 c = texture(uC, uv).rgb;
  if (coc > .02) {
    vec3 acc = c; float ws = 1.;
    for (int i = 0; i < 14; i++) {
      float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 14.) * coc * uMaxR;
      vec2 q = uv + vec2(cos(a), sin(a)) * r * uPx;
      acc += texture(uC, q).rgb; ws += 1.;
    }
    c = acc / ws;
  }
  c += texture(uBloom, uv).rgb * uBloomK;
  c += texture(uRays, uv).rgb * uRayCol * uRaysK;
  // grading: bayangan keunguan, sorotan hangat, kontras filmik
  float l = dot(c, vec3(.3, .6, .1));
  c = mix(vec3(l), c, uSat);
  c = (c - .5) * uCon + .5;
  c = mix(c * vec3(.94, .93, 1.06), c * vec3(1.06, 1.0, .90), smoothstep(.15, .75, l));
  vec2 q = uv - .5; float vg = 1. - dot(q, q) * uVig; c *= clamp(vg, 0., 1.);
  c += (hash(uv * 800.) - .5) * .018;
  c = mix(c, vec3(1.), uFlash);
  o = vec4(clamp(c, 0., 1.), 1.);
}`;

class Stage {
  constructor(canvas, RW, RH) {
    this.RW = RW; this.RH = RH; this.gx = new GLX(canvas); const gl = this.gl = this.gx.gl; const g = this.gx;
    this.pMain = g.prog(VS_MAIN, FS_MAIN); this.pShadow = g.prog(VS_SHADOW, FS_SHADOW); this.pSky = g.prog(VS_FS, FS_SKY);
    this.pWater = g.prog(VS_WATER, FS_WATER); this.pBright = g.prog(VS_FS, FS_BRIGHT); this.pBlur = g.prog(VS_FS, FS_BLUR);
    this.pRays = g.prog(VS_FS, FS_RAYS); this.pComp = g.prog(VS_FS, FS_COMP);
    this.emptyVAO = gl.createVertexArray();
    const S = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 1); this.samples = S;
    // MSAA
    this.fboMS = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboMS);
    const rc = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rc); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, S, gl.RGBA8, RW, RH);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rc);
    const rd = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rd); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, S, gl.DEPTH_COMPONENT24, RW, RH);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rd);
    // resolve
    this.fboRes = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboRes);
    this.texC = this.tex2d(RW, RH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texC, 0);
    this.texD = this.tex2d(RW, RH, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.NEAREST);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.texD, 0);
    // bloom / rays (1/4)
    const qw = Math.ceil(RW / 4), qh = Math.ceil(RH / 4); this.qw = qw; this.qh = qh;
    const mkq = () => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); const t = this.tex2d(qw, qh, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { f, t }; };
    this.qA = mkq(); this.qB = mkq(); this.qR = mkq();
    // shadow maps
    this.SM = 2048;
    const mkShadow = () => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.SM, this.SM, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); return { f, t }; };
    this.shS = mkShadow(); this.shD = mkShadow();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.white = this.gx.texture(Object.assign(document.createElement('canvas'), { width: 2, height: 2 }));
  }
  tex2d(w, h, ifmt, fmt, type, filt) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filt); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filt);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  }
  setLook(p, L) {
    const g = this.gx;
    g.U(p, 'uKeyDir', L.keyDir); g.U(p, 'uKeyCol', L.keyCol); g.U(p, 'uAmb', L.amb); g.U(p, 'uGround', L.ground);
    g.U(p, 'uRimDir', L.rimDir); g.U(p, 'uRimCol', L.rimCol); g.U(p, 'uFogCol', L.fogCol); g.U(p, 'uFogD', L.fogD);
  }
  setSky(p, L) { const g = this.gx; g.U(p, 'uSunDir', L.sunDir); g.U(p, 'uZen', L.zen); g.U(p, 'uMid', L.mid); g.U(p, 'uHor', L.hor); g.U(p, 'uSunCol', L.sunCol); }
  drawNode(p, n, opts) {
    const gl = this.gl, g = this.gx, m = n.mesh;
    g.U(p, 'uModel', n.world); g.U(p, 'uNM', M.nm(n.world));
    if (opts.shadow) { g.U(p, 'uWind', n.wind || 0); }
    else {
      g.U(p, 'uTint', n.tint); g.U(p, 'uEmis', n.emis); g.U(p, 'uUvEmis', n.uvEmis ? 1 : 0); g.U(p, 'uWind', n.wind || 0); g.U(p, 'uAlpha', n.alpha);
      g.U(p, 'uToon', n.toon === undefined ? 1 : n.toon);
      if (n.tex) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, n.tex); g.U(p, 'uTexOn', 1); g.U(p, 'uTexScale', n.texScale); } else g.U(p, 'uTexOn', 0);
    }
    gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_INT, 0);
  }
  // world: {statics:[Node], water:[Node], look}, dyn:[Node]
  renderShadowStatic(world) {
    const gl = this.gl, g = this.gx, p = this.pShadow, L = world.look;
    const c = world.shadowCenter, dir = V.norm(L.keyDir);
    const eye = V.add(c, V.mul(dir, 40)); this.lightVP = M.mul(M.ortho(-world.shadowR, world.shadowR, -world.shadowR, world.shadowR, 1, 90), M.lookAt(eye, c, [0, 1, 0]));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shS.f); gl.viewport(0, 0, this.SM, this.SM); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p); g.U(p, 'uVP', this.lightVP); g.U(p, 'uTime', world.time || 0);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.colorMask(false, false, false, false);
    for (const n of world.statics) if (!n.noShadow && n.mesh.b.r < 30 && V.len(V.sub(n.mesh.b.c, c)) < world.shadowR * 1.6 + n.mesh.b.r) this.drawNode(p, n, { shadow: true });
    gl.colorMask(true, true, true, true);
  }
  renderFrame(S) { // S: {world, dyn, cam, time, focus, aper, ...}
    const gl = this.gl, g = this.gx, W = this.RW, H = this.RH, world = S.world, L = world.look;
    const proj = M.persp(S.cam.fov * PI / 180, W / H, .3, 400), view = M.lookAt(S.cam.pos, S.cam.target, [0, 1, 0]);
    const vp = M.mul(proj, view), fr = frustum(vp);
    const dyn = []; for (const d of S.dyn) { d.update(null); d.collect(dyn); }
    // ---- bayangan dinamis (salin statis lalu tambah dinamis)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.shS.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.shD.f);
    gl.blitFramebuffer(0, 0, this.SM, this.SM, 0, 0, this.SM, this.SM, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shD.f); gl.viewport(0, 0, this.SM, this.SM);
    gl.useProgram(this.pShadow); g.U(this.pShadow, 'uVP', this.lightVP); g.U(this.pShadow, 'uTime', S.time);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.colorMask(false, false, false, false);
    for (const n of dyn) if (!n.noShadow && n.alpha >= 1) this.drawNode(this.pShadow, n, { shadow: true });
    gl.colorMask(true, true, true, true);
    // ---- scene utama
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fboMS); gl.viewport(0, 0, W, H);
    gl.clearColor(L.fogCol[0], L.fogCol[1], L.fogCol[2], 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    // langit
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.useProgram(this.pSky); this.setSky(this.pSky, L);
    g.U(this.pSky, 'uInvVP', M.inv(vp)); g.U(this.pSky, 'uCam', S.cam.pos); g.U(this.pSky, 'uTime', S.time);
    gl.bindVertexArray(this.emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST);
    const p = this.pMain; gl.useProgram(p);
    this.setLook(p, L); g.U(p, 'uVP', vp); g.U(p, 'uLVP', this.lightVP); g.U(p, 'uCam', S.cam.pos); g.U(p, 'uTime', S.time);
    g.U(p, 'uInk', (window.DBG && DBG.inkRed) ? [1, 0, 0] : (L.ink || [.10, .07, .16])); g.U(p, 'uInkMode', 0); g.U(p, 'uOutline', 0); g.U(p, 'uShadowOn', (window.DBG && DBG.noShadow) ? 0 : 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.shD.t); g.U(p, 'uShadow', { i: 0 }); g.U(p, 'uTex', { i: 1 });
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.white);
    gl.depthMask(true);
    for (const n of world.statics) { if (!inFrustum(fr, n.mesh.b.c, n.mesh.b.r)) continue; if (n.cull) gl.enable(gl.CULL_FACE); else gl.disable(gl.CULL_FACE); this.drawNode(p, n, {}); }
    // dinamis opak + outline
    gl.enable(gl.CULL_FACE); gl.frontFace(window.DBG && DBG.flip ? gl.CW : gl.CCW);
    for (const n of dyn) { if (n.alpha < 1) continue; if (n.cull === false) gl.disable(gl.CULL_FACE); else gl.enable(gl.CULL_FACE); g.U(p, 'uInkMode', 0); g.U(p, 'uOutline', 0); this.drawNode(p, n, {}); }
    gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); g.U(p, 'uInkMode', 1);
    for (const n of dyn) { if (window.DBG && DBG.noOutline) break; if (n.alpha < 1 || !n.outline || n.cull === false) continue; g.U(p, 'uOutline', n.outline); this.drawNode(p, n, {}); }
    gl.cullFace(gl.BACK); g.U(p, 'uInkMode', 0); g.U(p, 'uOutline', 0);
    // air
    gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    const w = this.pWater; gl.useProgram(w); this.setSky(w, L); g.U(w, 'uVP', vp); g.U(w, 'uCam', S.cam.pos); g.U(w, 'uTime', S.time);
    g.U(w, 'uWaterDeep', L.waterDeep); g.U(w, 'uFogCol', L.fogCol); g.U(w, 'uFogD', L.fogD);
    for (const n of world.water) { g.U(w, 'uModel', n.world); gl.bindVertexArray(n.mesh.vao); gl.drawElements(gl.TRIANGLES, n.mesh.count, gl.UNSIGNED_INT, 0); }
    // transparan dinamis (riak, dll)
    gl.useProgram(p); g.U(p, 'uInkMode', 0);
    for (const n of dyn) { if (n.alpha >= 1) continue; this.drawNode(p, n, {}); }
    gl.depthMask(true); gl.disable(gl.BLEND);
    // ---- resolve
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fboMS); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fboRes);
    gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    // ---- bloom
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.emptyVAO);
    const qw = this.qw, qh = this.qh;
    gl.viewport(0, 0, qw, qh);
    const bind = (u, unit, tex) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.qA.f); gl.useProgram(this.pBright); bind(0, 0, this.texC); g.U(this.pBright, 'uC', { i: 0 }); g.U(this.pBright, 'uPx', [1 / W, 1 / H]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.qB.f); gl.useProgram(this.pBlur); bind(0, 0, this.qA.t); g.U(this.pBlur, 'uC', { i: 0 }); g.U(this.pBlur, 'uDir', [2.2 / qw, 0]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.qA.f); bind(0, 0, this.qB.t); g.U(this.pBlur, 'uDir', [0, 2.2 / qh]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // ---- god-ray
    const sunW = V.add(S.cam.pos, V.mul(L.sunDir, 500)), cl = [0, 0, 0, 0];
    for (let r = 0; r < 4; r++) cl[r] = vp[r] * sunW[0] + vp[4 + r] * sunW[1] + vp[8 + r] * sunW[2] + vp[12 + r];
    const raysOn = cl[3] > 0 ? 1 : 0, sunUV = [(cl[0] / (cl[3] || 1)) * .5 + .5, (cl[1] / (cl[3] || 1)) * .5 + .5];
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.qR.f); gl.useProgram(this.pRays); bind(0, 0, this.texC); bind(0, 1, this.texD);
    g.U(this.pRays, 'uC', { i: 0 }); g.U(this.pRays, 'uD', { i: 1 }); g.U(this.pRays, 'uSun', sunUV); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // ---- komposit ke canvas
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(this.pComp);
    bind(0, 0, this.texC); bind(0, 1, this.texD); bind(0, 2, this.qA.t); bind(0, 3, this.qR.t);
    const c = this.pComp;
    g.U(c, 'uC', { i: 0 }); g.U(c, 'uD', { i: 1 }); g.U(c, 'uBloom', { i: 2 }); g.U(c, 'uRays', { i: 3 });
    g.U(c, 'uPx', [1 / W, 1 / H]); g.U(c, 'uN', .3); g.U(c, 'uF', 400); g.U(c, 'uFocus', S.focus || 6); g.U(c, 'uAper', S.aper === undefined ? 1.2 : S.aper);
    g.U(c, 'uMaxR', S.maxR || 7); g.U(c, 'uSkyCoc', S.skyCoc === undefined ? .25 : S.skyCoc);
    g.U(c, 'uBloomK', S.bloom === undefined ? .55 : S.bloom); g.U(c, 'uRaysK', raysOn * (S.rays === undefined ? .55 : S.rays)); g.U(c, 'uRayCol', L.rayCol || [1, .78, .5]);
    g.U(c, 'uTime', (S.time % 7) * .13); g.U(c, 'uVig', 1.15); g.U(c, 'uSat', 1.12); g.U(c, 'uCon', 1.07); g.U(c, 'uFlash', S.flash || 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // proyeksi untuk overlay
    this.vp = vp;
  }
  project(p) { // dunia -> CSS 1080x1920
    const v = this.vp, x = v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12], y = v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13], w = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15];
    return [(x / w * .5 + .5) * 1080, (1 - (y / w * .5 + .5)) * 1920, w];
  }
}
