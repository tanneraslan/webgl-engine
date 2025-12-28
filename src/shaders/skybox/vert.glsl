// Skybox vertex shader

precision mediump float;

attribute vec3 a_Position;
varying vec3 v_Direction;

uniform vec3 u_ViewPos;

uniform vec3 u_SunDirection;
uniform vec3 u_SunColor;
uniform vec3 u_AmbientLight;

uniform mat4 u_CameraView;
uniform mat4 u_CameraProjection;

// Based on https://learnopengl.com/Advanced-OpenGL/Cubemaps

void main() {
    v_Direction = a_Position;
    mat4 view = mat4(mat3(u_CameraView)); // remove translation
    gl_Position = u_CameraProjection * view * vec4(a_Position, 1.0);
    gl_Position = gl_Position.xyww; // depth = 1
}