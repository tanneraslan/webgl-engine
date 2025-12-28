precision mediump float;

attribute vec3 a_Position;
attribute vec2 a_UV;

uniform sampler2D u_Heightmap;
uniform float u_HeightScale;

uniform mat4 u_Model;
uniform mat4 u_CameraView;
uniform mat4 u_CameraProjection;

varying vec2 v_UV;
varying vec3 v_WorldPos;
varying float v_Height;

void main() {
    // Sample height
    float sample = texture2D(u_Heightmap, a_UV).r;
    float height = sample * u_HeightScale;
    vec3 displacedPos = vec3(a_Position.x, height, a_Position.z);

    vec4 worldPos = u_Model * vec4(displacedPos, 1.0);
    v_WorldPos = worldPos.xyz;
    v_UV = a_UV;
    v_Height = sample;

    gl_Position = u_CameraProjection * u_CameraView * worldPos;
}
