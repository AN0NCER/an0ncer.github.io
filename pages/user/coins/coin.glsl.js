/**
 * Шейдер монеты: каждый пиксель рисунка — кубик со своей высотой. Луч идёт по клеткам, поэтому видны ребро и бока рельефа.
 * Нули в vec3() только дробные: с целыми Chrome на Windows не рисует ничего.
 */

/** Сторона рисунка в клетках */
export const CELLS = 56;

export const VERTEX = `#version 300 es
out vec2 v;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.; v = q; gl_Position = vec4(q, 0, 1); }`;

/**
 * C — рисунок, R — поворот, l — свет, rim — цвет ребра, t — время, off — насколько погашена, ice — переливы алмаза,
 * px — точек экрана на клетку, aa — лучей на точку
 */
export const FRAGMENT = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D C; uniform mat3 R; uniform vec3 l, rim; uniform float t, off, ice, px; uniform int aa;
const float N = ${CELLS}., T = 2.6, H = 3.4, F = 3.6;
// Клетка: r — высота, g — металл, b — есть ли здесь монета. Оборот отражён, чтобы читался правильно после поворота
vec4 at(ivec2 c, bool b, int k) { if (c.x < 0 || c.y < 0 || c.x >= int(N) || c.y >= int(N)) return vec4(0.); if (b) c.x = int(N) - 1 - c.x; return texelFetch(C, ivec2(c.x + (k + (b ? 2 : 0)) * int(N), c.y), 0); }
float hi(ivec2 c, bool b) { return floor(at(c, b, 1).r * 10. + .5) / 10. * H; }
vec4 ray(vec2 q) {
  vec3 ro = R * vec3(0., 0., F * N * .5), rd = normalize(R * vec3(q * N * .56, -F * N * .5)); float Z = T + H + .5;
  vec3 id = 1. / rd, a = (vec3(-N * .5, -N * .5, -Z) - ro) * id, b = (vec3(N * .5, N * .5, Z) - ro) * id, lo = min(a, b), hi2 = max(a, b); float te = max(lo.x, max(lo.y, lo.z)), tz = min(hi2.x, min(hi2.y, hi2.z)); if (te >= tz) return vec4(0.);
  vec3 nrm = lo.x > lo.y ? vec3(-sign(rd.x), 0., 0.) : vec3(0., -sign(rd.y), 0.); vec2 p = ro.xy + rd.xy * (te + 1e-3) + N * .5; ivec2 c = ivec2(floor(p)); ivec2 s = ivec2(sign(rd.xy)); vec2 td = abs(id.xy), tn = ((vec2(c) + max(vec2(s), 0.)) - (ro.xy + N * .5)) * id.xy;
  int k = 0; float th = te;
  for (int i = 0; i < 130; i++) {
    float tx = min(min(tn.x, tn.y), tz); vec4 f = at(c, false, 1);
    if (f.b > .5) {
      float up = T + floor(f.r * 10. + .5) / 10. * H, dn = -T - hi(c, true), z0 = ro.z + rd.z * te, z1 = ro.z + rd.z * tx; th = te;
      if (z0 <= up && z0 >= dn) k = 1; else if (z0 > up && z1 < up) { k = 2; th = (up - ro.z) * id.z; } else if (z0 < dn && z1 > dn) { k = 3; th = (dn - ro.z) * id.z; }
    }
    if (k > 0 || tx >= tz - 1e-4) break;
    te = tx; bool h = tn.x < tn.y; nrm = h ? vec3(-float(s.x), 0., 0.) : vec3(0., -float(s.y), 0.); c += h ? ivec2(s.x, 0) : ivec2(0, s.y); tn += h ? vec2(td.x, 0.) : vec2(0., td.y);
  }
  if (k == 0) return vec4(0.);
  vec3 w = ro + rd * th; bool back = k == 3 || (k == 1 && w.z < 0.); vec4 m = at(c, back, 1); vec3 col = at(c, back, 0).rgb; vec3 n = nrm; float ao = 1., edge = 0., metal = m.g, sg = back ? -1. : 1.;
  if (k > 1) {
    // Тень у стенки соседа, который выше, и тонкая светлая кромка кубика
    float h0 = hi(c, back); vec2 f = fract(w.xy + N * .5); vec4 h = vec4(hi(c + ivec2(1, 0), back), hi(c - ivec2(1, 0), back), hi(c + ivec2(0, 1), back), hi(c - ivec2(0, 1), back));
    n = normalize(vec3((h.y - h.x) * .22, (h.w - h.z) * .22, sg)); vec4 q4 = 1. - clamp((h - h0) / 2.5, 0., 1.) * .42 * (1. - vec4(1. - f.x, f.x, 1. - f.y, f.y)); ao = q4.x * q4.y * q4.z * q4.w;
    vec2 e = min(f, 1. - f); edge = smoothstep(.10, .02, min(e.x, e.y)) * step(9., px);
  } else if (abs(w.z) < T + .6 && at(c + ivec2(nrm.xy), false, 1).b < .5) {
    // Ребро монеты с насечкой
    vec2 u = normalize(w.xy); n = normalize(vec3(u, 0.) + nrm * .45); float g = step(.5, fract(atan(u.y, u.x) * 60. / 6.2832)); col = rim * (g > .5 ? 1. : .62) * (abs(w.z) > T - .4 ? 1.18 : 1.); metal = 1.;
  } else { col *= .74; n = normalize(nrm + vec3(0., 0., sg * .3)); }
  vec3 L = R * l, V = normalize(ro - w), hv = normalize(L + V); float df = max(dot(n, L), 0.), sp = pow(max(dot(n, hv), 0.), 22.);
  df = floor(df * 7. + .5) / 7.; sp = floor(sp * 5. + .5) / 5.; vec2 cc = vec2(c) / N; vec3 r = col * (.5 + .62 * df) * ao; r += sp * mix(vec3(.10), col * .3 + .03, metal);
  // Блик проходит по металлу полосой, целыми пикселями
  float z = abs(cc.x * .8 + (back ? -cc.y : cc.y) * .6 - fract(t * .16) * 5. + 1.5), bd = step(z, .055) + .5 * step(abs(z - .11), .02); r += (k > 1 ? 1. : .5) * bd * metal * (col * .45 + .14);
  if (ice > 0.) { float q2 = dot(n.xy, vec2(1.7, 1.3)) + dot(rd.xy, vec2(2.4, 1.8)) + (cc.x + cc.y) * 1.3 + t * .05; vec3 ir = .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + floor(q2 * 9.) / 9.)); r = mix(r, r * (.94 + .42 * ir) + col * vec3(.02, .07, .10), ice * metal); }
  // Искры на самых ярких клетках
  float hs = fract(sin(dot(vec2(c), vec2(12.99, 78.23))) * 43758.5), lu = dot(col, vec3(.3, .6, .1)); if (k > 1) r += metal * step(.62, lu) * step(.955, hs) * pow(max(0., sin(t * 1.6 + hs * 900.)), 14.) * vec3(1., .97, .9);
  r += edge * (.05 + .06 * lu) * (n.z * sg);
  if (off > 0.) { float gy = dot(r, vec3(.3, .6, .1)); r = mix(r, vec3(.12, .128, .14) + gy * vec3(.44, .455, .475), off); }
  return vec4(r, 1.);
}
void main() {
  // Сглаживание: несколько лучей на точку
  vec4 r = vec4(0.); vec2 e = fwidth(v) * .25; for (int i = 0; i < aa; i++) r += ray(v + e * (aa > 2 ? (i == 0 ? vec2(-1.5, -.5) : i == 1 ? vec2(.5, -1.5) : i == 2 ? vec2(1.5, .5) : vec2(-.5, 1.5)) : (i == 0 ? vec2(-1.) : vec2(1.))));
  o = clamp(r / float(aa), 0., 1.);
}`;
