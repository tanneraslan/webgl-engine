attribute vec3 a_Position;
attribute vec3 a_Normal;
attribute vec4 a_Tangent;
attribute vec2 a_UV;

uniform mat4 u_Model;
uniform mat3 u_NormalMatrix;

uniform mat4 u_CameraView;
uniform mat4 u_CameraProjection;

varying vec3 v_FragPos;
varying vec3 v_Normal;
varying vec3 v_Tangent;
varying vec3 v_Bitangent;
varying vec2 v_UV;

void main() {
    vec3 N = normalize(u_NormalMatrix * a_Normal);
    vec3 T = normalize(u_NormalMatrix * a_Tangent.xyz); 
    
    // Gram-Schmidt orthogonalization
    T = normalize(T - dot(T, N) * N);

    float handedness = a_Tangent.w;
    vec3 B = cross(N, T) * handedness;

    v_Tangent = T;
    v_Bitangent = B;
    v_Normal = N;

    vec4 worldPos = u_Model * vec4(a_Position, 1.0);
    
    v_FragPos = worldPos.xyz;
    v_UV = a_UV;

    gl_Position = u_CameraProjection * u_CameraView * worldPos;
}