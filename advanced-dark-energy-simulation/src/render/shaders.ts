const HEAD = /* glsl */ `#version 300 es
precision highp float;
precision highp int;
precision highp sampler3D;
precision highp sampler2D;
`;

export const FULLSCREEN_VS =
  HEAD +
  /* glsl */ `
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/**
 * Dört anlık görüntüyü Catmull–Rom ağırlıklarıyla tek bir yer değiştirme alanına
 * harmanlar. MRT ile her çizimde dört z-dilimi birden yazılır.
 */
export const FIELD_FS =
  HEAD +
  /* glsl */ `
uniform sampler3D uS0, uS1, uS2, uS3;
uniform vec4 uWeight;   // Catmull–Rom
uniform vec4 uAmp;      // her görüntünün yer değiştirme ölçeği (kutu birimi)
uniform float uLogRange;
uniform int uLayer;
layout(location = 0) out vec4 o0;
layout(location = 1) out vec4 o1;
layout(location = 2) out vec4 o2;
layout(location = 3) out vec4 o3;

vec4 blend(int z) {
  ivec3 c = ivec3(gl_FragCoord.xy, z);
  vec4 a = texelFetch(uS0, c, 0);
  vec4 b = texelFetch(uS1, c, 0);
  vec4 d = texelFetch(uS2, c, 0);
  vec4 e = texelFetch(uS3, c, 0);
  vec4 w = uWeight * uAmp;
  vec3 psi = a.xyz * w.x + b.xyz * w.y + d.xyz * w.z + e.xyz * w.w;
  float l = dot(vec4(a.w, b.w, d.w, e.w), uWeight) * uLogRange;
  return vec4(psi, clamp(l, -2.0, 4.0));
}
void main() {
  o0 = blend(uLayer);
  o1 = blend(uLayer + 1);
  o2 = blend(uLayer + 2);
  o3 = blend(uLayer + 3);
}`;

const PLACE = /* glsl */ `
uniform sampler3D uField;
uniform mat4 uVP;
uniform vec3 uFocus;
uniform float uScale;       // eş-hareketli birim → sahne birimi
uniform float uBoundScale;  // merkezdeki bağlı kümenin ölçeği (genişlemez)
uniform float uBoundRadius;
uniform float uHorizon;     // olay ufku, kutu birimi
uniform float uFocal;       // piksel cinsinden odak uzaklığı

float gScale;
float gFade;

// Lagrange koordinatından sahne konumuna
vec3 place(vec3 q, out float logRho) {
  vec4 f = textureLod(uField, q, 0.0);
  logRho = f.w;
  vec3 p = q + f.xyz - uFocus;
  p -= floor(p + 0.5);
  float r = length(p);
  gScale = mix(uBoundScale, uScale, smoothstep(uBoundRadius, uBoundRadius * 2.4, r));
  gFade = 1.0 - smoothstep(0.24, 0.498, r);
  gFade *= gFade;
  gFade *= 1.0 - smoothstep(0.90, 1.0, r / uHorizon);
  return p * gScale;
}
`;

/** Karanlık madde: arabelleksiz, Lagrange uzayında R3 dizisiyle örneklenir. */
export const MATTER_VS =
  HEAD +
  PLACE +
  /* glsl */ `
uniform float uCount;
uniform uint uOffset;
uniform float uJitter;
uniform float uBalance;    // log10(ρm / |1+3w|ρde)
uniform vec2 uPx;          // en küçük, en büyük nokta boyu
uniform vec2 uFog;         // yakın, uzak derinlik
out vec3 vW;
flat out float vSoft;

uvec3 pcg3d(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}

void main() {
  uint id = uint(gl_VertexID) + uOffset;
  vec3 q = vec3(uvec3(id) * uvec3(3518319155u, 2882110345u, 2360945575u)) * 2.3283064365386963e-10;
  q += (vec3(pcg3d(uvec3(id, id ^ 0x9e3779b9u, 77u))) * 2.3283064365386963e-10 - 0.5) * uJitter;

  float l;
  vec3 p = place(q, l);
  vec4 c = uVP * vec4(p, 1.0);
  if (gFade <= 0.0 || c.w < 0.015) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    vW = vec3(0.0);
    vSoft = 0.0;
    return;
  }
  // SPH benzeri uyarlanır çekirdek: boşluklarda geniş, kümelerde sıkı
  float ppu = uFocal * gScale / c.w;
  float h = 1.35 * pow(uCount, -1.0 / 3.0) * exp2(-l * 1.1073);
  float px = max(h * ppu, uPx.x);
  float size = min(px, uPx.y);
  vSoft = smoothstep(1.8, 3.2, size);
  float w = ppu * ppu / (uCount * px * px) * gFade;
  w *= mix(1.25, 0.5, smoothstep(uFog.x, uFog.y, c.w));

  float net = l + uBalance;                      // > 0: çekim kazanıyor
  float pull = smoothstep(-0.75, 0.75, net);
  float push = 1.0 - smoothstep(-0.95, 0.25, net);
  float volume = min(exp2(-l * 3.3219), 9.0);    // kütle öğesinin kapladığı hacim
  vW = vec3(w, w * pull, w * volume * push);
  gl_Position = c;
  gl_PointSize = size;
}`;

export const MATTER_FS =
  HEAD +
  /* glsl */ `
in vec3 vW;
flat in float vSoft;
out vec4 o;
void main() {
  vec2 d = gl_PointCoord * 2.0 - 1.0;
  float k = max(0.0, 1.0 - dot(d, d));
  o = vec4(vW * mix(1.0, k * k * 3.82, vSoft), 0.0);
}`;

/** Gökadalar: fiziksel boyları sabit kalır, aralarındaki uzay açılır. */
export const GALAXY_VS =
  HEAD +
  PLACE +
  /* glsl */ `
layout(location = 0) in vec4 aGal; // q.xyz, doğrusal aşırı yoğunluk
uniform float uD;
uniform float uA;
uniform float uDpr;
uniform float uLight;   // yıldız oluşum tarihi
uniform float uAge;     // 0 genç mavi → 1 yaşlı kızıl
uniform float uSeconds;
out vec3 vColor;
out vec4 vShape;        // dönme (cos, sin), basıklık, nokta boyu
out float vPhase;

float hash(uint n) {
  n = (n << 13u) ^ n;
  n = n * (n * n * 15731u + 789221u) + 1376312589u;
  return float(n & 0x7fffffffu) / 2147483647.0;
}

void main() {
  uint id = uint(gl_VertexID);
  float r1 = hash(id * 3u + 1u);
  float r2 = hash(id * 5u + 11u);
  float r3 = hash(id * 7u + 29u);
  float l;
  vec3 p = place(aGal.xyz, l);
  vec4 c = uVP * vec4(p, 1.0);
  // Çöküş eşiği: yoğun tepeler önce yanar
  float birth = (0.16 + 0.5 * r1) / aGal.w;
  float lit = smoothstep(birth, birth * 1.35, uD) * gFade;
  if (lit <= 0.001 || c.w < 0.02) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    vColor = vec3(0.0); vShape = vec4(1.0, 0.0, 1.0, 1.0); vPhase = 0.0;
    return;
  }
  float ppu = uFocal * uScale / c.w;
  float mass = pow(r2, 5.0);
  float world = (0.0007 + 0.0030 * mass) / max(uA, 0.7);
  float real = world * ppu * 2.0;
  float size = clamp(real, (1.25 + 1.9 * mass) * uDpr, 64.0 * uDpr);

  // Ara sıra bir gökadada süpernova parlar
  float slot = uSeconds * 0.55 + r3 * 61.0;
  float flash = step(0.9975, hash(id + uint(floor(slot)) * 7919u)) * exp(-fract(slot) * 5.0) * uLight;

  vec3 young = vec3(0.72, 0.86, 1.0);
  vec3 mid = vec3(1.0, 0.93, 0.80);
  vec3 old = vec3(1.0, 0.52, 0.28);
  float age = clamp(uAge + (r3 - 0.5) * 0.35, 0.0, 1.0);
  vec3 col = age < 0.5 ? mix(young, mid, age * 2.0) : mix(mid, old, age * 2.0 - 1.0);
  float small = clamp(real / (2.0 * uDpr), 0.35, 1.0);
  float depth = clamp(1.7 / (0.5 + c.w), 0.35, 1.8);
  vColor = col * lit * uLight * (0.16 + 1.5 * mass) * mix(0.55, 1.0, small) * depth * clamp(uScale * 0.8, 0.22, 1.0)
         + vec3(0.85, 0.93, 1.0) * flash * 7.0 * lit;
  size *= 1.0 + flash * 1.2;
  float ang = r1 * 6.2831853;
  vShape = vec4(cos(ang), sin(ang), mix(0.28, 1.0, r3), size / uDpr);
  vPhase = r2 * 6.2831853;
  gl_Position = c;
  gl_PointSize = size * 1.6;
}`;

export const GALAXY_FS =
  HEAD +
  /* glsl */ `
in vec3 vColor;
in vec4 vShape;
in float vPhase;
out vec4 o;
void main() {
  vec2 d = (gl_PointCoord * 2.0 - 1.0) * 1.25;
  float r2 = dot(d, d);
  float point = exp(-r2 * 5.5);
  float big = smoothstep(7.0, 18.0, vShape.w);
  vec3 c = vColor * point;
  if (big > 0.0) {
    vec2 e = vec2(d.x * vShape.x + d.y * vShape.y, (d.y * vShape.x - d.x * vShape.y) / vShape.z);
    float r = length(e);
    float arm = 0.5 + 0.5 * cos(2.0 * (atan(e.y, e.x) + 2.6 * log(r + 0.06)) + vPhase);
    float disc = exp(-r * 4.2) * mix(0.35, 1.25, arm * smoothstep(0.08, 0.3, r)) * smoothstep(1.2, 0.7, r);
    float core = exp(-r * r * 60.0) + 0.35 * exp(-dot(d, d) * 26.0);
    vec3 g = vColor * vec3(0.8, 0.95, 1.2) * disc * 1.3 + mix(vColor, vec3(1.0, 0.85, 0.65) * length(vColor), 0.5) * core * 1.4;
    c = mix(c, g, big);
  }
  o = vec4(c, 0.0);
}`;

/** Yoğunluk + itme hacmi + arka plan ışıması → HDR renk */
export const RESOLVE_FS =
  HEAD +
  /* glsl */ `
in vec2 vUv;
out vec4 o;
uniform sampler2D uAccum;
uniform sampler2D uHaze;
uniform vec3 uEye, uRight, uUp, uFwd;
uniform vec4 uLens;      // tan(fov/2)·aspect, tan(fov/2), kayma x, kayma y
uniform float uSplit;
uniform vec4 uA0, uB0;   // ölçek, ufuk·ölçek, parıltı, sıcaklık
uniform vec4 uA1, uB1;   // itme payı, son (beyaz), son (karanlık), a
uniform float uSeconds;

vec3 toLin(vec3 c) { return pow(c, vec3(2.2)); }

vec3 blackbody(float T) {
  float t = clamp(T, 1000.0, 15000.0);
  float u = (0.860117757 + 1.54118254e-4 * t + 1.28641212e-7 * t * t) / (1.0 + 8.42420235e-4 * t + 7.08145163e-7 * t * t);
  float v = (0.317398726 + 4.22806245e-5 * t + 4.20481691e-8 * t * t) / (1.0 - 2.89741816e-5 * t + 1.61456053e-7 * t * t);
  float d = 2.0 * u - 8.0 * v + 4.0;
  float x = 3.0 * u / d, y = 2.0 * v / d;
  vec3 X = vec3(x / y, 1.0, (1.0 - x - y) / y);
  vec3 c = vec3(dot(X, vec3(3.2406, -1.5372, -0.4986)), dot(X, vec3(-0.9689, 1.8758, 0.0415)), dot(X, vec3(0.0557, -0.2040, 1.0570)));
  c = max(c, 0.0);
  return c / max(c.r, max(c.g, c.b));
}

float h31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}

vec3 ramp(float x, vec3 c0, vec3 c1, vec3 c2, vec3 c3) {
  x = clamp(x, 0.0, 1.0) * 3.0;
  if (x < 1.0) return mix(c0, c1, x);
  if (x < 2.0) return mix(c1, c2, x - 1.0);
  return mix(c2, c3, x - 2.0);
}

void main() {
  bool left = gl_FragCoord.x < uSplit;
  vec4 s0 = left ? uA0 : uB0;
  vec4 s1 = left ? uA1 : uB1;

  vec4 acc = texture(uAccum, vUv);
  vec4 hz = texture(uHaze, vUv);
  float m = acc.r;
  float pull = m > 1e-6 ? clamp(acc.g / m, 0.0, 1.0) : 1.0;

  // Sütun yoğunluğu → logaritmik ton + yerel kontrast (iplikler arka plandan ayrılsın)
  float L = log(1.0 + m * 3.0) / log(1.0 + 42.0 * 3.0);
  float local = log2((m + 0.04) / (hz.r + 0.04));
  float gain = 0.085 * clamp(0.95 / max(s1.w, 0.05), 1.0, 5.0);
  float x = clamp(pow(clamp(L, 0.0, 1.4), 1.25) + gain * clamp(local, -1.6, 2.5) * smoothstep(0.02, 0.4, m), 0.0, 1.4);

  vec3 cold = ramp(x, vec3(0.0), vec3(0.020, 0.090, 0.210), vec3(0.190, 0.500, 0.880), vec3(0.88, 0.96, 1.0));
  vec3 bone = ramp(x, vec3(0.0), vec3(0.085, 0.062, 0.050), vec3(0.620, 0.450, 0.320), vec3(1.0, 0.95, 0.86));
  vec3 warm = ramp(x, vec3(0.0), vec3(0.120, 0.012, 0.010), vec3(0.760, 0.120, 0.055), vec3(1.0, 0.78, 0.60));
  vec3 col = pull > 0.5 ? mix(bone, cold, smoothstep(0.5, 0.86, pull)) : mix(warm, bone, smoothstep(0.10, 0.5, pull));
  col *= (0.30 + 1.35 * x + 1.5 * smoothstep(0.72, 1.3, x)) * mix(0.22, 1.0, smoothstep(0.02, 0.22, s1.w));

  // Karanlık enerjinin baskın olduğu hacim: derin kızıl pus
  float push = hz.b;
  float veil = 1.0 - exp(-push * 1.35);
  veil *= veil * 0.55 + 0.45;
  float voidness = 1.0 - 0.72 * smoothstep(0.10, 0.55, x);
  col += vec3(0.385, 0.0205, 0.0145) * veil * (0.15 + 0.85 * s1.x) * voidness;

  // Işın geometrisi
  vec2 ndc = vUv * 2.0 - 1.0 - uLens.zw;
  vec3 dir = normalize(uFwd + ndc.x * uLens.x * uRight + ndc.y * uLens.y * uUp);
  float along = -dot(uEye, dir);
  vec3 closest = uEye + dir * along;
  float b = length(closest);

  // İlk ışık: kızgın plazma. 380 bin yılda saydamlaşır, sonra kızılaltına kayar
  if (s0.z > 0.001) {
    float R = 0.62 * s0.x;
    col += blackbody(s0.w) * exp(-max(b / R - 0.35, 0.0) * 2.3) * 0.34 * s0.z;
    if (b < R) {
      float reach = sqrt(R * R - b * b);
      float jit = h31(vec3(gl_FragCoord.xy, 3.0));
      vec3 fire = vec3(0.0);
      float cover = 0.0;
      const int STEPS = 8;
      for (int i = 0; i < STEPS; i++) {
        float u = (float(i) + jit) / float(STEPS) * 2.0 - 1.0;
        vec3 q3 = (closest + dir * reach * u) / R;
        float fall = 1.0 - smoothstep(0.12, 1.0, length(q3));
        float f = noise(q3 * 5.5) * 0.52 + noise(q3 * 12.0 + 7.0) * 0.30 + noise(q3 * 25.0 + 3.0) * 0.18;
        float d = fall * fall * smoothstep(0.26, 0.74, f);
        fire += blackbody(s0.w * (0.72 + 0.56 * f)) * d;
        cover += d;
      }
      float len = reach / R / float(STEPS);
      col = mix(col, vec3(0.0), clamp(cover * len * 5.0, 0.0, 1.0) * s0.z);
      col += fire * len * 6.4 * s0.z;
    }
  }

  // Olay ufku
  if (s0.y < 6.0) {
    float R = s0.y;
    float px = fwidth(b);
    float ring = exp(-pow((b - R) / (px * 1.1 + 0.0009), 2.0));
    float inner = b < R ? pow(b / R, 14.0) * 0.10 : 0.0;
    float show = smoothstep(4.0, 1.2, R);
    col += vec3(0.92, 0.84, 0.70) * (ring * 0.55 + inner) * show;
  }

  col = mix(col, vec3(1.35, 1.28, 1.2), s1.y);
  col *= 1.0 - s1.z;
  o = vec4(col, 1.0);
}`;

/** Kareleri artımlı ortalama: durağanken görüntü uzun pozlama gibi netleşir */
export const AVERAGE_FS =
  HEAD +
  /* glsl */ `
in vec2 vUv;
out vec4 o;
uniform sampler2D uPrev, uNew;
uniform float uMix;
void main() { o = mix(texture(uPrev, vUv), texture(uNew, vUv), uMix); }`;

export const DOWN_FS =
  HEAD +
  /* glsl */ `
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uClamp;
vec4 s(float x, float y) { return min(texture(uTex, vUv + vec2(x, y) * uTexel), vec4(uClamp)); }
void main() {
  vec4 a = s(-2.0, 2.0), b = s(0.0, 2.0), c = s(2.0, 2.0);
  vec4 d = s(-2.0, 0.0), e = s(0.0, 0.0), f = s(2.0, 0.0);
  vec4 g = s(-2.0, -2.0), h = s(0.0, -2.0), i = s(2.0, -2.0);
  vec4 j = s(-1.0, 1.0), k = s(1.0, 1.0), l = s(-1.0, -1.0), m = s(1.0, -1.0);
  o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
}`;

export const UP_FS =
  HEAD +
  /* glsl */ `
in vec2 vUv;
out vec4 o;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uGain;
vec4 s(float x, float y) { return texture(uTex, vUv + vec2(x, y) * uTexel); }
void main() {
  vec4 c = s(0.0, 0.0) * 4.0;
  c += (s(-1.0, 0.0) + s(1.0, 0.0) + s(0.0, -1.0) + s(0.0, 1.0)) * 2.0;
  c += s(-1.0, -1.0) + s(1.0, -1.0) + s(-1.0, 1.0) + s(1.0, 1.0);
  o = c / 16.0 * uGain;
}`;

export const FINAL_FS =
  HEAD +
  /* glsl */ `
in vec2 vUv;
out vec4 o;
uniform sampler2D uScene, uBloom;
uniform float uBloomGain;
uniform float uSeconds;
uniform float uPlate;   // 1: negatif cam plaka
uniform vec2 uRes;

float h21(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
void main() {
  vec3 c = texture(uScene, vUv).rgb + texture(uBloom, vUv).rgb * uBloomGain;
  // Renk tonunu koruyan yumuşak omuz
  float pk = max(c.r, max(c.g, c.b));
  float mapped = 1.0 - exp(-pk * 1.12);
  vec3 hue = c / max(pk, 1e-5);
  hue = mix(hue, vec3(1.0), smoothstep(1.1, 4.0, pk) * 0.75);
  c = hue * mapped;

  vec2 q = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
  c += vec3(0.0026, 0.0024, 0.0030);
  c *= 1.0 - 0.28 * smoothstep(0.45, 1.25, length(q));

  c = mix(12.92 * c, 1.055 * pow(max(c, 1e-6), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  float g = h21(gl_FragCoord.xy + fract(uSeconds * 7.13) * 311.0) - 0.5;
  if (uPlate > 0.5) {
    // Cam negatif: ışık mürekkebe dönüşür
    float lum = dot(c, vec3(0.30, 0.55, 0.15));
    vec3 paper = vec3(0.925, 0.902, 0.850);
    vec3 ink = mix(vec3(0.075, 0.085, 0.105), vec3(0.62, 0.10, 0.06), clamp((c.r - c.b) * 2.4, 0.0, 1.0));
    float d = 1.0 - exp(-lum * 2.7);
    c = mix(paper, ink, d);
    c += g * 0.030;
  } else {
    c += g * 0.018;
  }
  o = vec4(c, 1.0);
}`;
