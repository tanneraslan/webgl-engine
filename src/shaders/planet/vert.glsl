precision mediump float;

uniform mat4 u_Model;
uniform mat3 u_NormalMatrix;

uniform mat4 u_CameraView;
uniform mat4 u_CameraProjection;

uniform sampler2D u_HeightTexture;
uniform sampler2D u_NormalTexture;

uniform float u_BaseRadius;

attribute vec3 a_Position;
attribute vec2 a_UV;

varying vec3 v_FragPos;
varying vec3 v_ModelPosition;
varying vec3 v_Normal;
varying float v_Height;

void main() {
    vec3 p = normalize(a_Position);

    float h0 = texture2D(u_HeightTexture, a_UV).r;
    vec3 normal = texture2D(u_NormalTexture, a_UV).xyz * (1.0 / u_BaseRadius);

    float displacement = u_BaseRadius + h0;
    vec3 displacedPosition = p * displacement;

    vec4 worldPos = u_Model * vec4(displacedPosition, 1.0);

    v_FragPos = worldPos.xyz;
    v_ModelPosition = displacedPosition;
    v_Normal = normalize(u_NormalMatrix * normal);
    v_Height = h0;

    gl_Position = u_CameraProjection * u_CameraView * worldPos;
}
