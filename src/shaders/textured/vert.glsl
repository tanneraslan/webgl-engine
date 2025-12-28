// Textured mesh vertex shader

precision mediump float;

uniform mat4 u_Model;
uniform mat3 u_NormalMatrix;

uniform mat4 u_CameraView;
uniform mat4 u_CameraProjection;

attribute vec3 a_Position;
attribute vec3 a_Normal;
attribute vec2 a_UV;

varying vec3 v_FragPos;
varying vec3 v_Normal;
varying vec2 v_UV;

void main() {
    vec4 worldPos = u_Model * vec4(a_Position, 1.0);
    v_FragPos = worldPos.xyz;
    v_Normal = normalize(u_NormalMatrix * a_Normal);
    v_UV = a_UV;

    gl_Position =  u_CameraProjection * u_CameraView * worldPos;
}