// Textured mesh vertex shader

precision mediump float;

uniform mat4 u_Model;
uniform mat3 u_NormalMatrix;

uniform mat4 u_CameraView;
uniform mat4 u_CameraProjection;

uniform float u_Time;

attribute vec3 a_Position;
attribute vec3 a_Normal;
attribute vec2 a_UV;

varying vec3 v_FragPos;
varying vec3 v_Normal;
varying vec2 v_UV;

void main() {
    float s = 3.0;
    float a = 0.4;
    float k = 1.0;

    float x = a_UV.x;
    float time_s = u_Time * s;
    float phase = x / a - time_s;
    float dampening = 1.0 - exp(-x * k);

    float displacement = sin(phase) * dampening;

    float d_sin_part = (1.0 / a) * cos(phase) * dampening;
    float d_damp_part = sin(phase) * (k * exp(-x * k));
    float df_dx = d_sin_part + d_damp_part;

    vec3 localPos = a_Position;
    localPos.y += displacement * 33.0;

    vec3 localNormal = vec3(-df_dx, 1.0, 0.0);
    localNormal = normalize(localNormal);
    vec4 worldPos = u_Model * vec4(localPos, 1.0);

    v_FragPos = worldPos.xyz;
    v_Normal = normalize(u_NormalMatrix * localNormal);

    v_UV = a_UV;

    gl_Position = u_CameraProjection * u_CameraView * worldPos;
}
