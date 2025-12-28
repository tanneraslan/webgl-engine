precision mediump float;

attribute vec3 a_Position;
attribute vec2 a_UV;

uniform mat4 u_Model;
uniform mat4 u_CameraView;
uniform mat4 u_CameraProjection;

varying vec3 v_FragPos;
varying vec2 v_UV;

void main() {
    vec4 worldPos = u_Model * vec4(a_Position, 1.0);
    v_FragPos = worldPos.xyz;
    v_UV = a_UV;
    gl_Position = u_CameraProjection * u_CameraView * worldPos;
}
