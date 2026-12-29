// What the metal sees inside the machine: two upright light strips, one across, sheet steel and dark. No picture needed.
/** Film-like brightness, the same curve Blender uses (AgX), so the live metal and the film agree.
 * Fit by Benjamin Wrensch, MIT licence. */
export const TONE = /* glsl */ `
vec3 tone(vec3 v){
  v = mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*max(v,0.);
  v = clamp((log2(max(v,1e-10))+12.47393)/16.5,0.,1.);
  vec3 a = v*v, b = a*a; v = 15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
  v = pow(max(v,0.), vec3(1.22)); float l = dot(v, vec3(.2126,.7152,.0722)); v = l+1.22*(v-l);
  v = mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v;
  return clamp(v,0.,1.);
}
`;
export const LIGHT = /* glsl */ `
float bar(float x, float a, float b, float s){ return smoothstep(a-s, a+s, x)*(1.-smoothstep(b-s, b+s, x)); }
// units: millimetres, block top at zero. The room is a box: x +-780, y -900..900, z -260..1100
vec3 room(vec3 p, vec3 d, float s){
  vec3 lo = vec3(-780.,-760.,-240.), hi = vec3(780.,880.,1150.);
  vec3 t = max((lo-p)/d, (hi-p)/d); float k = min(t.x, min(t.y, t.z)); vec3 h = p+d*k;
  float b = 40.+s*620.;
  vec3 c = vec3(.050,.056,.062);
  if (k == t.x) {                       // side walls with their light strips
    c = mix(vec3(.10,.112,.12), vec3(.30,.33,.345), smoothstep(-200., 900., h.z));
    c += vec3(7.2,7.9,8.5)*bar(h.y, -700., -560., b*.45)*bar(h.z, -60., 1010., b)*(1./(1.+s*4.));
    c *= mix(1.,.55,smoothstep(0.,880.,h.y));
  } else if (k == t.z) {
    if (d.z > 0.) { c = vec3(.30,.32,.335); c += vec3(9.,9.8,10.4)*bar(h.x,-560.,560.,b)*bar(h.y,-700.,-600.,b*.5)*(1./(1.+s*4.)); }
    else c = vec3(.07,.075,.08);
  } else if (d.y > 0.) { c = mix(vec3(.10,.11,.118), vec3(.42,.45,.47), smoothstep(-100.,1100.,h.z))*(.86+.14*sin(h.z*.09)*(1.-s)); c += vec3(6.4,7.,7.5)*bar(h.x,-520.,520.,b)*bar(h.z,700.,800.,b*.7)*(1./(1.+s*3.)); }
  else c = mix(vec3(.05,.055,.06), vec3(.85,.93,1.0)*(.6+.4*sin(h.x*.012)*(1.-s)), bar(h.z,200.,1000.,b)*bar(h.x,-600.,600.,b));  // the open door and the hall
  return c;
}
${TONE}
`;
