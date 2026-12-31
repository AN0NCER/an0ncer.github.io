/**
 * Живые фоны и фильтры: один фрагментный шейдер, нужная пара выбирается номерами S и F при сборке.
 *
 *   R — размер холста, M — указатель, A и B — цвета профиля, C — касание (место и сколько секунд прошло),
 *   T — время, K — насыщенность, I — картинка, IA — её отношение сторон
 */

/** Порядок — номер S в шейдере */
const SCENES = ['rhombs', 'aurora', 'liquid', 'waves', 'warp', 'grid', 'smoke', 'lines', 'rays', 'tunnel', 'dots', 'blobs', 'water', 'bokeh', 'pulse', 'pixels', 'image', 'threads', 'sky'];

/** Порядок — номер F в шейдере */
const FILTERS = ['none', 'glitch', 'pixel', 'half', 'ripple', 'mirror', 'crt', 'grain', 'duo', 'flute', 'manga', 'drops', 'holo'];

export const VERTEX = `#version 300 es
void main() {
    vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1.;
    gl_Position = vec4(p, 0, 1);
}`;

export const fragment = (scene, filter) => `#version 300 es
#define S ${SCENES.indexOf(scene)}
#define F ${FILTERS.indexOf(filter)}
${BODY}`;

const BODY = `precision highp float;
uniform vec2 R, M;
uniform vec3 A, B, C;
uniform float T, K, IA;
uniform vec3 FV;
uniform sampler2D I;
out vec4 o;
const vec3 D = vec3(.063, .075, .094);
// Насколько размыта картинка: номер её уменьшенной копии
float LO = 0.;
float h1(vec2 p) {
    p = fract((p+37.)*vec2(123.34, 456.21));
    p += dot(p, p+45.32);
    return fract(p.x*p.y);
}
float ns(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(h1(i), h1(i+vec2(1, 0)), f.x), mix(h1(i+vec2(0, 1)), h1(i+1.), f.x), f.y);
}
float fb(vec2 p) {
    float v = 0., a = .5;
    for (int i = 0; i < 4; i++) {
        v += a*ns(p);
        p = p*2.03+17.;
        a *= .5;
    }
    return v;
}
const vec2 X = vec2(1., 1.7320508);
vec4 hx(vec2 p) {
    vec4 c = floor(vec4(p, p-vec2(.5, .8660254))/X.xyxy)+.5;
    vec4 h = vec4(p-c.xy*X, p-(c.zw+.5)*X);
    return dot(h.xy, h.xy)<dot(h.zw, h.zw)?vec4(h.xy, c.xy):vec4(h.zw, c.zw+.5);
}
float hd(vec2 p) {
    p = abs(p);
    return max(dot(p, X*.5), p.x);
}
vec3 scene(vec2 u) {
    float a = R.x/R.y, t = T;
    vec3 c = D;
#if S==0
    {
        vec4 h = hx(u*4.4+vec2(t*.05, t*.03));
        float d = hd(h.xy), n = ns(h.zw*.55+vec2(t*.22, -t*.13)), l = smoothstep(.42, .86, n), r = h1(h.zw+3.1);
        l = max(l, 1.1*exp(-dot(u-M, u-M)*9.));
        vec3 q = mix(A, B, smoothstep(.66, .7, r)*.94+.06*n);
        float in_ = smoothstep(.445, .435, d), rim = smoothstep(.49, .482, d)-smoothstep(.458, .45, d);
        c = D*.72;
        c = mix(c, mix(vec3(.098, .11, .13), q*(.5+.45*(h.y+.55)), l), in_);
        c += rim*mix(vec3(.2, .21, .235), q*1.05, l)*(1.-.45*smoothstep(.0, .5, h.y));
        c += q*l*.16;
    }
#elif S==1
    {
        for (int i = 0; i < 4; i++) {
            float f = float(i), n = fb(vec2(u.x*1.1+f*3.7+t*.05, t*.07+f)), y = u.y-.12+f*.09+(n-.5)*1.05;
            float s = .55+.45*ns(vec2(u.x*16.+n*7., t*.25+f));
            c += mix(A, B, (.5+.5*sin(f*2.3+n*4.4)))*s*(y>0.?exp(-y*4.2):exp(y*17.))*.52;
        }
    }
#elif S==2
    {
        vec2 q = vec2(fb(u*1.5+t*.09), fb(u*1.5+5.2-t*.07));
        float n = fb(u*1.3+q*2.2+t*.04);
        c = mix(D, A, smoothstep(.25, .62, n));
        c = mix(c, B, smoothstep(.42, .78, q.x+n*.3-.12));
        c += .22*smoothstep(.55, .9, q.y)*vec3(1);
    }
#elif S==3
    {
        c = mix(D, A*.28, smoothstep(-.2, .6, u.y));
        for (int i = 0; i < 8; i++) {
            float f = float(i), y = .3-f*.105+.07*sin(u.x*(1.7+f*.32)+t*(.35+f*.07)+f*1.9)+.03*sin(u.x*5.1-t*.5+f);
            float e = u.y-y;
            vec3 q = mix(A, B, f/7.)*(.92-f*.1);
            c = mix(c, q, smoothstep(.004, -.004, e));
            c += q*.35*exp(-abs(e)*70.);
        }
    }
#elif S==4
    {
        float r = length(u-M*.12), g = atan(u.y-M.y*.12, u.x-M.x*.12);
        for (int i = 0; i < 3; i++) {
            float f = float(i), n = 90.+f*70., id = floor((g/6.28318+.5)*n), k = h1(vec2(id, f)), z = fract(k*9.+t*(.16+.2*k)), w = abs(fract((g/6.28318+.5)*n)-.5);
            float s = smoothstep(.0, .35, z)*smoothstep(z*1.5+.02, z*1.35, r)*smoothstep(z*.9, z*1.4, r);
            c += mix(mix(A, B, k), vec3(1), .45*z)*s*smoothstep(.42, .05, w)*step(.45, h1(vec2(id, f+7.)))*1.5;
        }
        c += mix(A, B, .5)*.35*exp(-r*5.);
    }
#elif S==5
    {
        float y = u.y+.06;
        if (y<0.) {
            float z = .16/(-y);
            vec2 p = vec2((u.x-M.x*.1)*z*5., z*3.+t*.7);
            vec2 g = abs(fract(p)-.5), w = vec2(z*5., z*z*20.)*1.6/R.y;
            float l = max(smoothstep(.5-w.x-.02, .5, g.x), smoothstep(.5-w.y-.03, .5, g.y));
            c = mix(D*.6, A, l*exp(-z*.16)*1.1)+B*.5*exp(y*13.);
        }
        else {
            c = mix(D*.7, B*.4, exp(-y*3.4));
            float d = length(u-vec2(0, .13)), s = smoothstep(.262, .255, d), b = step(.5-(.3-u.y)*.75, fract(u.y*22.));
            s *= u.y>.14?1.:b;
            c = mix(c, mix(A, vec3(1., .86, .36), smoothstep(-.05, .36, u.y)), s);
            c += A*.34*exp(-d*4.);
            c += step(.9975, h1(floor(u*230.)))*.6;
        }
    }
#elif S==6
    {
        vec2 q = u*1.2+vec2(t*.05, -t*.1);
        float n = fb(q+fb(q*1.7+t*.06)*1.7);
        c = mix(D, mix(A, B, u.x/a+.5), smoothstep(.38, .92, n)*.95);
        c += .14*smoothstep(.62, .9, n);
    }
#elif S==7
    {
        float n = fb(u*1.25+vec2(t*.025, t*.018)+M*.08)*13., w = fwidth(n)*1.1, l = 1.-smoothstep(0., w, abs(fract(n)-.5)*1.-.0);
        float k = step(.5, fract(floor(n+.5)*.25+.1));
        c = D*.85+mix(A, B, n/13.*1.3-.1)*(l*(.55+.5*k)+.07*smoothstep(4., 9., n));
    }
#elif S==8
    {
        vec2 p = u-vec2(-.35*a+M.x*.2, .72);
        float g = atan(p.x, -p.y), r = length(p), n = ns(vec2(g*7.+t*.12, 1.))*.6+ns(vec2(g*17.-t*.17, 4.))*.45;
        c += mix(A, B, ns(vec2(g*3., 9.)))*pow(n, 2.3)*2.3*exp(-r*.95)+A*.5*exp(-r*3.2);
        c += .35*A*smoothstep(.72, .8, ns(u*26.+t*.2))*exp(-r*1.4);
    }
#elif S==9
    {
        vec2 p = u-M*.18;
        float r = length(p)+.001, g = atan(p.y, p.x)/6.28318;
        vec4 h = hx(vec2(g*12., .55/r+t*.35));
        float d = hd(h.xy), l = ns(h.zw*.9+t*.35);
        vec3 q = mix(A, B, ns(h.zw*.6));
        c = D*.5+q*((smoothstep(.47, .45, d)-smoothstep(.43, .4, d))*.9+smoothstep(.55, .95, l)*smoothstep(.42, .38, d)*.7);
        c *= smoothstep(.02, .42, r)*1.15;
        c += q*.05/r*.5;
    }
#elif S==10
    {
        float s = 26.;
        vec2 g = fract(u*s)-.5, i = floor(u*s)/s;
        float n = fb(i*2.1+t*.13)+.35*sin(i.x*4.+t*.7)*.5+.55*exp(-dot(i-M, i-M)*10.), r = clamp((n-.25)*.72, .03, .46);
        c = mix(D*.85, mix(A, B, clamp(n*1.3-.35, 0., 1.)), smoothstep(r, r-.09, length(g)));
    }
#elif S==11
    {
        float f = 0.;
        for (int i = 0; i < 9; i++) {
            float k = float(i);
            vec2 p = vec2(sin(t*(.13+k*.021)+k*2.1)*a*.46, cos(t*(.17+k*.017)+k*1.3)*.44);
            f += .0125*(1.+h1(vec2(k, 2.)))/dot(u-p, u-p);
        }
        f += .012/dot(u-M+.001, u-M+.001);
        float e = smoothstep(.93, 1.06, f);
        c = mix(D, mix(A, B, clamp(u.y+.5+.2*sin(t*.3), 0., 1.))*(.62+.42*smoothstep(1., 3.2, f)), e);
        c += A*.24*smoothstep(.35, 1., f)*(1.-e);
    }
#elif S==12
    {
        vec2 p = u*5.4-250., i = p;
        float s = 1.;
        for (int n = 0; n < 5; n++) {
            float k = t*.42*(1.-3.5/float(n+1));
            i = p+vec2(cos(k-i.x)+sin(k+i.y), sin(k-i.y)+cos(k+i.x));
            s += 1./length(vec2(p.x/(sin(i.x+k)/.005), p.y/(cos(i.y+k)/.005)));
        }
        s = pow(abs(1.17-pow(s/5., 1.4)), 8.);
        c = mix(B*.22, A*.62, u.y*.7+.5)+vec3(.8, .95, 1.)*clamp(s, 0., 1.)*.62;
    }
#elif S==13
    {
        c = mix(D*.8, B*.22, smoothstep(.4, -.5, u.y));
        for (int i = 0; i < 26; i++) {
            float k = float(i), z = h1(vec2(k, 1.)), r = .03+.085*z;
            vec2 p = vec2((fract(h1(vec2(k, 2.))+t*.006*(z+.3))-.5)*(a+.3), (h1(vec2(k, 3.))-.62)*.95+.012*sin(t+k));
            float d = length(u-p-M*.05*z);
            vec3 q = mix(mix(A, B, h1(vec2(k, 5.))), vec3(1., .8, .5), .3*h1(vec2(k, 6.)));
            c += q*(smoothstep(r, r*.9, d)*.24+.22*smoothstep(r*.12, 0., abs(d-r*.93)))*(.6+.4*sin(t*.8+k*2.));
        }
    }
#elif S==14
    {
        vec2 p = u-M*.6;
        float d = hd(p*1.15), w = sin(d*34.-t*2.), e = smoothstep(.55, 1., w);
        c = D*.8+mix(A, B, clamp(d*1.3, 0., 1.))*(e*exp(-d*1.7)*1.15+.2*exp(-d*3.));
    }
#elif S==15
    {
        float s = 17.;
        vec2 i = floor(u*s), g = abs(fract(u*s)-.5);
        float n = fb(i*.13+t*.1)+.25*(h1(i+floor(t*.9+h1(i)*5.))-.5);
        n += .35*exp(-dot(i/s-M, i/s-M)*8.);
        float q = floor(clamp((n-.28)*2.1, 0., .99)*5.)/4.;
        c = mix(D, mix(A, B, q), q)*(.25+.75*step(max(g.x, g.y), .455));
        c = max(c, D*.7);
    }
#elif S==16
    {
        vec2 q = u/vec2(a, 1.);
        q *= .93+.02*sin(t*.12);
        q += M*vec2(-.018, -.014)+.012*vec2(sin(t*.09), cos(t*.11));
        vec2 v = (a>IA?vec2(1., IA/a):vec2(a/IA, 1.))/FV.z;
        q = q*v+(vec2(FV.x, 1.-FV.y)-.5)*(1.-v);
        c = textureLod(I, clamp(q+.5, .001, .999), LO).rgb;
    }
#elif S==17
    {
        for (int i = 0; i < 26; i++) {
            float f = float(i)/25., y = (f-.5)*.32+.2*sin(u.x*1.9+t*.32+f*2.4)*(.4+f)+.09*sin(u.x*4.3-t*.41+f*5.)+M.y*.12*exp(-abs(u.x-M.x)*2.);
            c += mix(A, B, f)*(.0017/(abs(u.y-y)+.0016))*.5;
        }
    }
#else
    {
        c = mix(D*.55, A*.2, smoothstep(.5, -.5, u.y));
        float n = fb(u*1.6+vec2(t*.01, 3.));
        c += mix(A, B, n)*smoothstep(.45, .95, n+.35*exp(-abs(u.y-u.x*.35)*5.))*.62;
        for (int i = 0; i < 3; i++) {
            float z = 24.+float(i)*26.;
            vec2 p = u*z+M*(3.-float(i))*.8, j = floor(p);
            float k = h1(j+float(i)*9.);
            vec2 g = fract(p)-.5-(vec2(h1(j+1.3), h1(j+2.7))-.5)*.6;
            c += step(.86, k)*smoothstep(.12, .0, length(g))*(.55+.45*sin(t*(1.+k*2.)+k*60.));
        }
    }
#endif
    return c;
}
#if F==11
// Капли: xy — как капля преломляет картинку, z — есть ли она здесь. Крупные стекают и оставляют дорожку
vec3 drop(vec2 u, float s, float t) {
    vec2 p = u*vec2(s, s*.42);
    float col = floor(p.x), k = h1(vec2(col, s));
    p.y += t*(.1+.16*k)+k*7.;
    vec2 i = vec2(col, floor(p.y)), g = fract(p)-.5;
    float r = h1(i+s), r2 = h1(i*1.7+3.1);
    if (r<.42) return vec3(0);
    float x = (r2-.5)*.55+sin((g.y+i.y)*9.+r*6.)*.05, w = fract(t*.13+r);
    float y = .36-.72*smoothstep(0., .88, w)-.05*sin(w*25.);
    vec2 d = (g-vec2(x, y))*vec2(1., 1./.42);
    float q = .17+.1*r2, m = smoothstep(q, q*.72, length(d*vec2(1., g.y>y?.8:1.)));
    float tail = smoothstep(q*.62, q*.2, abs(g.x-x))*smoothstep(y, y+.04, g.y)*smoothstep(y+.5, y, g.y)*.55;
    return vec3(d*m*.5/s*-1.6, max(m, tail));
}
#endif
void main() {
    vec2 u = (gl_FragCoord.xy-.5*R)/R.y;
    float a = R.x/R.y;
    if (C.z<3.) {
        vec2 e = u-C.xy;
        float d = length(e), w = exp(-abs(d-C.z*.8)*15.)*exp(-C.z*1.9);
        u -= e/(d+.001)*w*.055;
    }
    if (F==2) u = (floor(u*46.)+.5)/46.;
    if (F==4) u += .014*vec2(sin(u.y*24.+T*1.6), cos(u.x*20.+T*1.3));
    if (F==5) {
        float r = length(u), g = mod(atan(u.y, u.x), 1.0472);
        g = abs(g-.5236);
        u = r*vec2(cos(g), sin(g))-vec2(.12, 0.);
    }
    if (F==6) u *= 1.+.05*dot(u, u);
    if (F==9) {
        float f = fract(u.x*15.);
        u.x += (f-.5)*.13;
        u.y += (f-.5)*.02;
    }
    vec3 c;
#if F==11
    // Запотевшее стекло: за каплей видно чётко, вокруг размыто
    {
        vec3 w = drop(u, 7., T)+drop(u+vec2(3.7, 1.3), 12., T*1.15);
        vec2 g = u*26., j = floor(g), e = fract(g)-.5-(vec2(h1(j), h1(j+5.))-.5)*.6;
        float k = h1(j+9.), r = .04+.16*k*fract(k*17.+T*.03), m = smoothstep(r, r*.6, length(e))*step(.78, k);
        w = w.z>.05?w:vec3(e*m*-.05, m*.7);
        w.z = clamp(w.z, 0., 1.);
        LO = mix(3.4, 0., w.z);
        vec2 q = vec2(.007, 0.);
#if S==16
        vec3 f = (scene(u+q)+scene(u-q)+scene(u+q.yx)+scene(u-q.yx))*.25;
#else
        vec3 f = (scene(u+q)+scene(u-q))*.5;
#endif
        LO = 0.;
        c = mix(f*.84+vec3(.035, .042, .055), scene(u+w.xy)*1.12+.03, w.z);
        c += w.z*.16*smoothstep(.012, .04, -w.y*1.6-w.x*.6);
    }
#else
    if (F==1) {
        float k = floor(T*7.), b = h1(vec2(floor(u.y*21.), k)), j = step(.84, b)*(h1(vec2(k, b))-.5)*.22;
        u.x += j;
        float e = .007+.02*step(.9, h1(vec2(k, 3.)));
        c = vec3(scene(u+vec2(e, 0)).r, scene(u).g, scene(u-vec2(e, 0)).b);
        c += .06*step(.5, fract(u.y*90.));
    }
    else c = scene(u);
#endif
    float l = dot(c, vec3(.3, .59, .11));
    if (F==3) {
        float s = 78.;
        mat2 m = mat2(.8, -.6, .6, .8);
        vec2 g = fract(m*u*s)-.5;
        c = mix(D*.7, c*1.5+.04, smoothstep(.0, .12, sqrt(clamp(l, 0., 1.))*.66-length(g)));
    }
    if (F==6) {
        c *= .8+.28*sin(gl_FragCoord.y*2.1);
        c *= 1.12-.7*dot(u/vec2(a, 1.), u/vec2(a, 1.));
        c += .025*sin(u.y*8.-T*3.);
    }
    if (F==7) {
        c = mix(c, vec3(l)*vec3(1.08, 1., .88), .35)+(h1(gl_FragCoord.xy+fract(T)*91.)-.5)*.17;
        c *= 1.-.6*dot(u/vec2(a, 1.), u/vec2(a, 1.));
    }
    if (F==8) c = l<.5?mix(D, A, l*2.):mix(A, mix(B, vec3(1), .35), l*2.-1.);
    if (F==9) c *= .8+.32*fract(u.x*15.);
#if F==10
    // Манга: контур тушью, тени растром, светлое — бумага; цвет профиля — только в самых ярких местах
    {
        float p = 1.6/R.y;
        vec3 W = vec3(.3, .59, .11);
        float lx = dot(scene(u+vec2(p, 0)), W), ly = dot(scene(u+vec2(0, p)), W);
        float e = smoothstep(.035, .12, abs(l-lx)+abs(l-ly)), v = smoothstep(.02, .8, l);
        vec2 g = fract(mat2(.7071, -.7071, .7071, .7071)*u*88.)-.5;
        float w = fwidth(u.y*88.)*.9, r = .72*sqrt(clamp(1.-v*1.45, 0., 1.)), k = smoothstep(r-w, r+w, length(g));
        k *= smoothstep(.02, .1, v);
        vec3 P = vec3(.8, .8, .78);
        float sat = max(c.r, max(c.g, c.b))-min(c.r, min(c.g, c.b));
        P = mix(P, A*.55+P*.45, .55*smoothstep(.25, .75, sat));
        c = mix(D*.75, P, k*(1.-e));
    }
#elif F==12
    // Голограмма: переливы сдвигаются за курсором, тёмное остаётся тёмным
    {
        float q = dot(u, vec2(.8, .6)), z = q*1.5+l*.55+M.x*1.5-M.y*1.1+T*.035+.12*ns(u*3.);
        vec3 ir = .5+.5*cos(6.28318*(z+vec3(0., .33, .67)));
        vec4 h = hx(u*30.);
        float f = .72+.28*smoothstep(.5, .4, hd(h.xy))*h1(h.zw)+.1*sin(q*320.);
        float s = fract(z*.5+.25)-.5, n = .5+.5*cos(3.14159*z), k = h1(h.zw+7.);
        s = exp(-s*s*70.);
        c = c*(.86+.2*f)+(ir*.75+.12)*(l*.34+.035)*(.25+n*n*n)*f+(ir*.35+.65)*s*(.05+.26*l);
        c += step(.965, k)*pow(max(0., sin(z*9.+k*80.)), 18.)*smoothstep(.34, .05, length(h.xy))*.9;
    }
#endif
    if (C.z<3.) {
        float d = length((gl_FragCoord.xy-.5*R)/R.y-C.xy);
        c += A*.42*exp(-abs(d-C.z*.8)*18.)*exp(-C.z*1.9);
    }
    o = vec4(mix(D, c, K), 1.);
}`;
