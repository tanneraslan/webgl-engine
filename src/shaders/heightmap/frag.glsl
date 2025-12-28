precision mediump float;

#define WATER_LEVEL 0.111

uniform sampler2D u_Heightmap;
uniform sampler2D u_DiffuseMap;
uniform float u_HeightScale;
uniform float u_TexelSize;

uniform mat4 u_Model;

uniform vec3 u_SunDirection;
uniform vec3 u_SunColor;
uniform vec3 u_AmbientLight;

varying vec2 v_UV;
varying vec3 v_WorldPos;
varying float v_Height;

void main() {
    bool inWater = v_Height < WATER_LEVEL;
    vec3 baseColor = texture2D(u_DiffuseMap, v_UV).rgb;

    vec3 color;

    if (inWater) {
        float x = (v_Height / WATER_LEVEL);

        color = mix(vec3(172., 165., 154.) / 255.0, baseColor, min(exp(x * 3.0) - 1.0, 1.0)) * (1.0 - exp(-x) * (1.0 - x));
    } else {
        float hL = texture2D(u_Heightmap, v_UV + vec2(-u_TexelSize, 0.0)).r * u_HeightScale;
        float hR = texture2D(u_Heightmap, v_UV + vec2(u_TexelSize, 0.0)).r * u_HeightScale;
        float hD = texture2D(u_Heightmap, v_UV + vec2(0.0, -u_TexelSize)).r * u_HeightScale;
        float hU = texture2D(u_Heightmap, v_UV + vec2(0.0, u_TexelSize)).r * u_HeightScale;

        vec3 dx = vec3(2.0 * u_TexelSize, hL - hR, 0.0);
        vec3 dz = vec3(0.0, hD - hU, -2.0 * u_TexelSize);

        vec3 N_local = normalize(cross(dz, dx));
        vec3 N_world = normalize(mat3(u_Model) * N_local);

        vec3 L = normalize(-u_SunDirection);
        float diff = max(dot(N_world, L), 0.0);

        vec3 diffuse = diff * u_SunColor * baseColor;
        vec3 ambient = u_AmbientLight * baseColor;

        color = diffuse + ambient;
    }

    gl_FragColor = vec4(color, 1.0);
}
