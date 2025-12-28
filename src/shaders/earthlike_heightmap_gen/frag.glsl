precision mediump float;

#extension GL_EXT_draw_buffers : require

varying float v_Height;
varying vec2 v_UV;
varying vec3 v_Normal;

void main() {
    gl_FragData[0] = vec4(v_Height, v_Height, v_Height * 0.5, 1.0);
    vec3 packedNormal = normalize(v_Normal) * 0.5 + 0.5;
    gl_FragData[1] = vec4(v_Normal, 1.0);
}