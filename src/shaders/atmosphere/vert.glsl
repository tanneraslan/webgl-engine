precision mediump float;

uniform mat4 u_InvCameraView;
uniform mat4 u_InvCameraProjection;

attribute vec4 a_Position;
attribute vec2 a_UV;

varying vec2 v_UV;
varying vec3 v_WorldSpaceRay;

void main() {
    gl_Position = a_Position;
    v_UV = a_UV;

    vec4 clipPos = vec4(v_UV.x * 2.0 - 1.0, v_UV.y * 2.0 - 1.0, 0.0, 1.0);
    vec4 viewPos = u_InvCameraProjection * clipPos;
    v_WorldSpaceRay = (u_InvCameraView * vec4(viewPos.xyz, 0.0)).xyz;
}
