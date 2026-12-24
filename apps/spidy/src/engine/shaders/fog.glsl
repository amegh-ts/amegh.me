uniform vec3 uFog;
uniform float uFogD;
varying float vD;
vec3 fogged(vec3 c) { return mix(c, uFog, 1. - exp(-uFogD * uFogD * vD * vD)); }
