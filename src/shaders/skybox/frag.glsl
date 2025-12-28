// Skybox fragment shader

precision mediump float;

varying vec3 v_Direction;

uniform samplerCube u_Skybox;

void main() {
    gl_FragColor = textureCube(u_Skybox, normalize(v_Direction));
}
