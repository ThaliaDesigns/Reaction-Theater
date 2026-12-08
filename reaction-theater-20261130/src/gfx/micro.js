/* 微观视图：SDF 光线步进 + HDR Bloom 后处理 */
(function (G) {
  'use strict';
  const GL = G.GL;
  const MAXA = 32, MAXB = 64;

  const VS = `#version 300 es
const vec2 P[3] = vec2[3](vec2(-1.0,-1.0), vec2(3.0,-1.0), vec2(-1.0,3.0));
out vec2 vUV;
void main(){
  vec2 p = P[gl_VertexID];
  vUV = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

  const FS_SCENE = `#version 300 es
precision highp float;
precision highp int;
in vec2 vUV;
out vec4 outColor;

uniform vec2 uRes;
uniform float uTime;
uniform vec3 uCamPos;
uniform vec3 uCamTarget;
uniform float uPulse;
uniform int uHover;
uniform sampler2D uAtoms;
uniform sampler2D uBonds;
uniform int uAtomCount;
uniform int uBondCount;

const int MAXA = 32;
const int MAXB = 64;

float hash13(vec3 p3){
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash13(i);
  float n100 = hash13(i + vec3(1,0,0));
  float n010 = hash13(i + vec3(0,1,0));
  float n110 = hash13(i + vec3(1,1,0));
  float n001 = hash13(i + vec3(0,0,1));
  float n101 = hash13(i + vec3(1,0,1));
  float n011 = hash13(i + vec3(0,1,1));
  float n111 = hash13(i + vec3(1,1,1));
  return mix(
    mix(mix(n000, n100, f.x), mix(n010, n110, f.x), f.y),
    mix(mix(n001, n101, f.x), mix(n011, n111, f.x), f.y),
    f.z);
}
float fbm(vec3 p){
  float s = 0.0, a = 0.5;
  for(int i = 0; i < 4; i++){
    s += a * vnoise(p);
    p = p * 2.03 + 17.1;
    a *= 0.5;
  }
  return s;
}

float sdSphere(vec3 p, vec3 c, float r){ return length(p - c) - r; }
float sdCapsule(vec3 p, vec3 a, vec3 b, float r){
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float mapScene(vec3 p, out int mat){
  float d = 1e9;
  mat = -1;
  for(int i = 0; i < MAXA; i++){
    if(i >= uAtomCount) break;
    vec4 a = texelFetch(uAtoms, ivec2(0, i), 0);
    float di = length(p - a.xyz) - a.w;
    if(di < d){ d = di; mat = i; }
  }
  for(int i = 0; i < MAXB; i++){
    if(i >= uBondCount) break;
    vec4 a = texelFetch(uBonds, ivec2(0, i), 0);
    vec4 b = texelFetch(uBonds, ivec2(1, i), 0);
    float di = sdCapsule(p, a.xyz, b.xyz, a.w);
    if(di < d){ d = di; mat = 100 + i; }
  }
  float fl = p.y + 3.8;
  if(fl < d){ d = fl; mat = 900; }
  return d;
}

vec3 calcNormal(vec3 p){
  vec2 e = vec2(0.0022, 0.0);
  int m;
  return normalize(vec3(
    mapScene(p + e.xyy, m) - mapScene(p - e.xyy, m),
    mapScene(p + e.yxy, m) - mapScene(p - e.yxy, m),
    mapScene(p + e.yyx, m) - mapScene(p - e.yyx, m)
  ));
}

float calcAO(vec3 p, vec3 n){
  float occ = 0.0, sca = 1.0;
  for(int i = 0; i < 5; i++){
    float h = 0.03 + 0.11 * float(i);
    int m;
    float d = mapScene(p + n * h, m);
    occ += (h - d) * sca;
    sca *= 0.72;
  }
  return clamp(1.0 - 1.8 * occ, 0.35, 1.0);
}

float softShadow(vec3 ro, vec3 rd){
  float res = 1.0, t = 0.04;
  for(int i = 0; i < 10; i++){
    int m;
    float h = mapScene(ro + rd * t, m);
    res = min(res, 9.0 * h / t);
    t += clamp(h, 0.03, 0.22);
    if(res < 0.03 || t > 2.6) break;
  }
  return clamp(res, 0.0, 1.0);
}

float ggxD(float ndh, float rough){
  float a = max(rough * rough, 0.002);
  float a2 = a * a;
  float d = ndh * ndh * (a2 - 1.0) + 1.0;
  return a2 / (3.14159 * d * d + 1e-7);
}
float visSmith(float ndl, float ndv, float rough){
  float a = max(rough * rough, 0.002);
  float a2 = a * a;
  float gv = ndl * sqrt(ndv * ndv * (1.0 - a2) + a2);
  float gl = ndv * sqrt(ndl * ndl * (1.0 - a2) + a2);
  return 0.5 / max(gv + gl, 1e-5);
}

vec3 backgroundColor(vec3 rd){
  vec3 base = mix(vec3(0.0012, 0.0022, 0.0050), vec3(0.0040, 0.0072, 0.0150), 0.5 + 0.5 * rd.y);
  float n1 = fbm(rd * 2.2 + vec3(0.0, 0.0, uTime * 0.006));
  float n2 = fbm(rd * 4.6 + 9.0);
  vec3 neb = vec3(0.0);
  neb += vec3(0.011, 0.026, 0.062) * smoothstep(0.34, 0.95, n1);
  neb += vec3(0.030, 0.009, 0.050) * pow(smoothstep(0.45, 1.0, n2), 2.0) * 0.85;
  neb += vec3(0.014, 0.005, 0.026) * pow(smoothstep(0.58, 1.0, n2), 3.0);
  float band = exp(-pow((rd.y + 0.08) * 3.2, 2.0));
  neb += vec3(0.008, 0.022, 0.036) * band * smoothstep(0.30, 0.85, n1);
  vec3 fwd = normalize(uCamTarget - uCamPos);
  float halo = pow(max(dot(rd, fwd), 0.0), 8.0);
  neb += vec3(0.012, 0.030, 0.070) * halo * 0.55;

  vec3 sp = rd * 165.0;
  vec3 cell = floor(sp);
  float h = hash13(cell);
  float star = step(0.9993, h) * smoothstep(0.26, 0.0, length(fract(sp) - 0.5));
  neb += mix(vec3(0.55, 0.70, 1.0), vec3(1.0, 0.85, 0.62), hash13(cell + 3.1)) * star * 0.7;
  return base + neb;
}

void main(){
  vec3 ro = uCamPos;
  vec3 ww = normalize(uCamTarget - ro);
  vec3 uu = normalize(cross(ww, vec3(0.0, 1.0, 0.0)));
  vec3 vv = cross(uu, ww);
  vec2 q = vUV * 2.0 - 1.0;
  q.x *= uRes.x / uRes.y;
  vec3 rd = normalize(q.x * uu + q.y * vv + 1.65 * ww);

  float t = 0.0;
  int mat = -1;
  bool hit = false;
  for(int i = 0; i < 110; i++){
    vec3 p = ro + rd * t;
    int m;
    float d = mapScene(p, m);
    if(d < 0.0016 * t + 0.0007){ mat = m; hit = true; break; }
    t += d * 0.9;
    if(t > 34.0) break;
  }

  vec3 col;
  if(!hit){
    col = backgroundColor(rd);
  } else {
    vec3 p = ro + rd * t;
    vec3 v = -rd;
    vec3 L1 = normalize(vec3(0.55, 0.85, 0.65));
    vec3 L2 = normalize(vec3(-0.75, 0.25, 0.45));
    vec3 L3 = normalize(vec3(0.10, -0.80, -0.35));

    if(mat == 900){
      vec3 n = vec3(0.0, 1.0, 0.0);
      float sh = softShadow(p + n * 0.02, L1);
      vec2 g = abs(fract(p.xz * 0.55) - 0.5);
      float line = smoothstep(0.485, 0.5, max(g.x, g.y));
      vec3 base = vec3(0.004, 0.006, 0.012) + vec3(0.030, 0.070, 0.120) * line * 0.30;
      float fade = smoothstep(11.0, 1.2, length(p.xz));
      base *= 0.12 + 0.88 * fade;
      base *= 0.55 + 0.45 * sh;
      vec3 Lh = normalize(L1 + v);
      float spec = pow(max(dot(n, Lh), 0.0), 90.0) * 0.28;
      col = base + vec3(0.70, 0.85, 1.0) * spec;
      col += vec3(0.010, 0.026, 0.055) * exp(-length(p.xz) * 0.55) * fade;
      float fog = 1.0 - exp(-t * 0.020);
      col = mix(col, backgroundColor(rd), clamp(fog, 0.0, 1.0) * 0.9);
      outColor = vec4(col, 1.0);
      return;
    }

    vec3 n = calcNormal(p);
    vec3 base = vec3(0.05, 0.06, 0.08);
    float glow = 0.0;
    float rough = 0.45;

    if(mat >= 0 && mat < 100){
      vec4 c = texelFetch(uAtoms, ivec2(1, mat), 0);
      base = c.rgb;
      glow = c.a;
      rough = 0.22;
    } else if(mat >= 100 && mat < 900){
      vec4 c = texelFetch(uBonds, ivec2(2, mat - 100), 0);
      base = c.rgb;
      glow = c.a;
      rough = 0.45;
    }

    float ao = calcAO(p, n);
    float sh = softShadow(p + n * 0.01, L1);

    vec3 F0 = vec3(0.045);
    vec3 diffuse = base * 0.62;
    vec3 spec = vec3(0.0);

    {
      vec3 h = normalize(L1 + v);
      float ndl = max(dot(n, L1), 0.0);
      float ndh = max(dot(n, h), 0.0);
      float ndv = max(dot(n, v), 1e-4);
      float vdh = max(dot(v, h), 0.0);
      vec3 F = F0 + (1.0 - F0) * pow(1.0 - vdh, 5.0);
      float D = ggxD(ndh, rough);
      float Vis = visSmith(ndl, ndv, rough);
      spec += D * Vis * F * ndl * sh * 2.0;
      diffuse += base * ndl * sh * 0.92 * (1.0 - F);
    }
    {
      vec3 h = normalize(L2 + v);
      float ndl = max(dot(n, L2), 0.0);
      float ndh = max(dot(n, h), 0.0);
      float ndv = max(dot(n, v), 1e-4);
      float vdh = max(dot(v, h), 0.0);
      vec3 F = F0 + (1.0 - F0) * pow(1.0 - vdh, 5.0);
      float D = ggxD(ndh, rough);
      float Vis = visSmith(ndl, ndv, rough);
      spec += D * Vis * F * ndl * 0.45;
      diffuse += base * vec3(0.16, 0.26, 0.55) * ndl * 0.50 * (1.0 - F);
    }
    {
      float ndl = max(dot(n, L3), 0.0);
      diffuse += base * vec3(0.10, 0.18, 0.16) * ndl * 0.22;
    }

    col = diffuse * vec3(1.02, 0.99, 0.95) + spec * vec3(1.0, 0.97, 0.92);
    vec3 sky = mix(vec3(0.006, 0.010, 0.022), vec3(0.10, 0.16, 0.30), smoothstep(-0.7, 0.9, n.y));
    col += base * sky * 0.55 * ao;
    col += base * vec3(0.032, 0.045, 0.075) * ao;

    float rim = pow(1.0 - max(dot(n, v), 0.0), 2.6);
    vec3 rimCol = mix(vec3(0.22, 0.48, 0.95), base, 0.35);
    col += rimCol * rim * 0.62 * ao;

    vec3 R = reflect(rd, n);
    vec3 env = mix(vec3(0.008, 0.016, 0.035), vec3(0.09, 0.16, 0.30), smoothstep(-0.2, 0.9, R.y));
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
    col += env * fres * 0.80 * ao;

    float sss = pow(max(dot(-n, L1), 0.0), 2.0);
    col += base * vec3(1.0, 0.45, 0.35) * sss * 0.15;

    col += base * glow * 1.8 * (0.7 + uPulse);

    if(mat == uHover){
      col += vec3(0.10, 0.45, 0.65) * rim * 2.2;
    }

    float fog = 1.0 - exp(-t * 0.018);
    col = mix(col, backgroundColor(rd), clamp(fog, 0.0, 1.0) * 0.85);
  }

  outColor = vec4(col, 1.0);
}`;

  const FS_BRIGHT = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uScene;
uniform float uThreshold;
void main(){
  vec3 c = texture(uScene, vUV).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float k = smoothstep(uThreshold, uThreshold + 0.55, l);
  outColor = vec4(c * k, 1.0);
}`;

  const FS_BLUR = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uTex;
uniform vec2 uDir;
void main(){
  float w0 = 0.2270, w1 = 0.1946, w2 = 0.1216, w3 = 0.0540, w4 = 0.0162;
  vec3 s = texture(uTex, vUV).rgb * w0;
  s += (texture(uTex, vUV + uDir * 1.0).rgb + texture(uTex, vUV - uDir * 1.0).rgb) * w1;
  s += (texture(uTex, vUV + uDir * 2.0).rgb + texture(uTex, vUV - uDir * 2.0).rgb) * w2;
  s += (texture(uTex, vUV + uDir * 3.0).rgb + texture(uTex, vUV - uDir * 3.0).rgb) * w3;
  s += (texture(uTex, vUV + uDir * 4.0).rgb + texture(uTex, vUV - uDir * 4.0).rgb) * w4;
  outColor = vec4(s, 1.0);
}`;

  const FS_COMPOSITE = `#version 300 es
precision highp float;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uRes;
uniform float uTime;
uniform float uBloomStrength;
uniform float uExposure;

vec3 aces(vec3 x){
  x *= 1.05;
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}
float hash21(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
void main(){
  vec2 uv = vUV;
  vec2 d = uv - 0.5;
  float ca = dot(d, d) * 0.006;
  vec3 scene;
  scene.r = texture(uScene, uv + vec2(ca, 0.0)).r;
  scene.g = texture(uScene, uv).g;
  scene.b = texture(uScene, uv - vec2(ca, 0.0)).b;
  vec3 bloom = texture(uBloom, uv).rgb;

  vec3 col = scene + bloom * uBloomStrength * vec3(0.82, 0.92, 1.0);
  col *= uExposure;
  col = aces(col);
  col = pow(col, vec3(1.0 / 2.2));

  float vig = smoothstep(1.45, 0.28, length(d));
  col *= 0.70 + 0.30 * vig;
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(lum), col, 1.16);
  float g = hash21(uv * uRes + fract(uTime) * 117.0);
  col += (g - 0.5) * 0.016;
  outColor = vec4(col, 1.0);
}`;

  class MicroRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.gl = GL.createContext(canvas);
      if (!this.gl) throw new Error('WebGL2 不可用');
      const gl = this.gl;

      this.sceneProgram = GL.program(gl, VS, FS_SCENE);
      this.brightProgram = GL.program(gl, VS, FS_BRIGHT);
      this.blurProgram = GL.program(gl, VS, FS_BLUR);
      this.compProgram = GL.program(gl, VS, FS_COMPOSITE);

      this.sLoc = this._locs(this.sceneProgram, ['uRes','uTime','uCamPos','uCamTarget','uPulse','uHover','uAtoms','uBonds','uAtomCount','uBondCount']);
      this.bLoc = this._locs(this.brightProgram, ['uScene','uThreshold']);
      this.blLoc = this._locs(this.blurProgram, ['uTex','uDir']);
      this.cLoc = this._locs(this.compProgram, ['uScene','uBloom','uRes','uTime','uBloomStrength','uExposure']);

      this.vao = gl.createVertexArray();
      this.atomsTex = GL.texture(gl, 2, MAXA);
      this.bondsTex = GL.texture(gl, 3, MAXB);
      this.atomData = new Float32Array(2 * MAXA * 4);
      this.bondData = new Float32Array(3 * MAXB * 4);
      this.atomCount = 0;
      this.bondCount = 0;
      this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);

      this.floatOK = !!gl.getExtension('EXT_color_buffer_float');
      this.sceneW = 0; this.sceneH = 0;
      this.targets = null;
    }

    _locs(program, names) {
      const out = {};
      names.forEach(n => { out[n] = this.gl.getUniformLocation(program, n); });
      return out;
    }

    _tex(w, h, internal, type) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, type, null);
      return tex;
    }

    _fbo(tex) {
      const gl = this.gl;
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return fbo;
    }

    _createTargets(w, h) {
      const gl = this.gl;
      if (this.targets) {
        const t = this.targets;
        [t.sceneTex, t.brightTex, t.blurA, t.blurB].forEach(x => gl.deleteTexture(x));
        [t.sceneFBO, t.brightFBO, t.blurAFBO, t.blurBFBO].forEach(x => gl.deleteFramebuffer(x));
      }
      const internal = this.floatOK ? gl.RGBA16F : gl.RGBA8;
      const type = this.floatOK ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
      const bw = Math.max(2, Math.floor(w / 2));
      const bh = Math.max(2, Math.floor(h / 2));
      const sceneTex = this._tex(w, h, internal, type);
      const brightTex = this._tex(bw, bh, internal, type);
      const blurA = this._tex(bw, bh, internal, type);
      const blurB = this._tex(bw, bh, internal, type);
      this.targets = {
        sceneTex: sceneTex, brightTex: brightTex, blurA: blurA, blurB: blurB,
        sceneFBO: this._fbo(sceneTex), brightFBO: this._fbo(brightTex),
        blurAFBO: this._fbo(blurA), blurBFBO: this._fbo(blurB),
        bw: bw, bh: bh
      };
      this.sceneW = w; this.sceneH = h;
    }

    resize() {
      const c = this.canvas;
      const w = Math.max(2, Math.floor(c.clientWidth * this.dpr));
      const h = Math.max(2, Math.floor(c.clientHeight * this.dpr));
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      if (!this.targets || this.sceneW !== c.width || this.sceneH !== c.height) {
        this._createTargets(c.width, c.height);
      }
    }

    setScene(atoms, bonds) {
      this.atomCount = Math.min(atoms.length, MAXA);
      this.bondCount = Math.min(bonds.length, MAXB);
      const ad = this.atomData, bd = this.bondData;
      ad.fill(0); bd.fill(0);
      for (let i = 0; i < this.atomCount; i++) {
        const a = atoms[i];
        const o = i * 8;
        ad[o] = a.p[0]; ad[o + 1] = a.p[1]; ad[o + 2] = a.p[2]; ad[o + 3] = a.r;
        ad[o + 4] = a.color[0]; ad[o + 5] = a.color[1]; ad[o + 6] = a.color[2]; ad[o + 7] = a.glow || 0;
      }
      for (let i = 0; i < this.bondCount; i++) {
        const b = bonds[i];
        const o = i * 12;
        bd[o] = b.a[0]; bd[o + 1] = b.a[1]; bd[o + 2] = b.a[2]; bd[o + 3] = b.r;
        bd[o + 4] = b.b[0]; bd[o + 5] = b.b[1]; bd[o + 6] = b.b[2]; bd[o + 7] = b.alpha;
        bd[o + 8] = b.color[0]; bd[o + 9] = b.color[1]; bd[o + 10] = b.color[2]; bd[o + 11] = 0;
      }
    }

    _upload() {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, this.atomsTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2, MAXA, gl.RGBA, gl.FLOAT, this.atomData);
      gl.bindTexture(gl.TEXTURE_2D, this.bondsTex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 3, MAXB, gl.RGBA, gl.FLOAT, this.bondData);
    }

    _quad() {
      const gl = this.gl;
      gl.bindVertexArray(this.vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    render(cam, time, pulse, hover) {
      const gl = this.gl;
      this.resize();
      const W = this.canvas.width, H = this.canvas.height;
      const T = this.targets;

      // 1) scene -> HDR target
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.sceneFBO);
      gl.viewport(0, 0, W, H);
      gl.clearColor(0.0, 0.0, 0.0, 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(this.sceneProgram);
      this._upload();

      gl.uniform2f(this.sLoc.uRes, W, H);
      gl.uniform1f(this.sLoc.uTime, time);
      gl.uniform3f(this.sLoc.uCamPos, cam.pos[0], cam.pos[1], cam.pos[2]);
      gl.uniform3f(this.sLoc.uCamTarget, cam.target[0], cam.target[1], cam.target[2]);
      gl.uniform1f(this.sLoc.uPulse, pulse || 0);
      gl.uniform1i(this.sLoc.uHover, typeof hover === 'number' ? hover : -1);
      gl.uniform1i(this.sLoc.uAtomCount, this.atomCount);
      gl.uniform1i(this.sLoc.uBondCount, this.bondCount);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.atomsTex);
      gl.uniform1i(this.sLoc.uAtoms, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.bondsTex);
      gl.uniform1i(this.sLoc.uBonds, 1);
      this._quad();

      // 2) bright -> half res
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.brightFBO);
      gl.viewport(0, 0, T.bw, T.bh);
      gl.useProgram(this.brightProgram);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, T.sceneTex);
      gl.uniform1i(this.bLoc.uScene, 0);
      gl.uniform1f(this.bLoc.uThreshold, 1.3);
      this._quad();

      // 3) blur H -> A, V -> B
      gl.useProgram(this.blurProgram);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, T.brightTex);
      gl.uniform1i(this.blLoc.uTex, 0);
      gl.uniform2f(this.blLoc.uDir, 1.0 / T.bw, 0.0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.blurAFBO);
      this._quad();

      gl.bindTexture(gl.TEXTURE_2D, T.blurA);
      gl.uniform1i(this.blLoc.uTex, 0);
      gl.uniform2f(this.blLoc.uDir, 0.0, 1.0 / T.bh);
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.blurBFBO);
      this._quad();

      // 4) composite -> screen
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, W, H);
      gl.useProgram(this.compProgram);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, T.sceneTex);
      gl.uniform1i(this.cLoc.uScene, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, T.blurB);
      gl.uniform1i(this.cLoc.uBloom, 1);
      gl.uniform2f(this.cLoc.uRes, W, H);
      gl.uniform1f(this.cLoc.uTime, time);
      gl.uniform1f(this.cLoc.uBloomStrength, 0.30);
      gl.uniform1f(this.cLoc.uExposure, 0.90);
      this._quad();
    }
  }

  G.MicroRenderer = MicroRenderer;
  G.MICRO_MAX = { atoms: MAXA, bonds: MAXB };
})(typeof window !== 'undefined' ? window : globalThis);
