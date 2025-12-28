precision mediump float;

#define WATER_LEVEL 0.11

uniform mat3 u_NormalMatrix;

uniform vec3 u_ViewPos; 
uniform vec3 u_SunDirection;
uniform vec3 u_SunColor;
uniform vec3 u_AmbientLight;

uniform float u_Time;

uniform samplerCube u_Skybox; 
uniform float u_Shininess; 
uniform float u_ReflectionStrength; 

uniform vec4 u_WaterColor; 
uniform float u_DepthScale; 
uniform float u_WaveStrength; 
uniform float u_WaveSpeed; 

uniform sampler2D u_Heightmap; 
uniform float u_HeightScale; 

uniform sampler2D u_Bumpmap;

varying vec3 v_FragPos;
varying vec2 v_UV;

void main() {
    vec2 uv = v_UV;
    vec3 viewDir = normalize(u_ViewPos - v_FragPos);

    const float BUMP_TILING1 = 50.0;
    const float BUMP_TILING2 = 25.0;
    const float BUMP_SPEED1 = 0.00005;
    const float BUMP_SPEED2 = 0.00003;

    vec3 bump1 = texture2D(u_Bumpmap, uv * BUMP_TILING1 + vec2(u_Time * BUMP_SPEED1)).rgb;
    vec3 bump2 = texture2D(u_Bumpmap, uv * BUMP_TILING2 - vec2(u_Time * BUMP_SPEED2)).rgb;

    vec3 normalTex = normalize(vec3(bump1.r * 2.0 - 1.0, -bump1.b, bump1.g * 2.0 - 1.0) * 0.6 + vec3(bump2.r * 2.0 - 1.0, -bump2.b, bump2.g * 2.0 -1.0) * 0.4);
    vec3 normal = u_NormalMatrix * normalTex;

    vec3 reflectDir = normalize(reflect(-viewDir, normal));

    vec3 reflectionColor = textureCube(u_Skybox, reflectDir).rgb;

    float fresnel = pow(clamp(1.0 - dot(viewDir, normal), 0.0, 1.0), 5.0);

    float terrainHeight = texture2D(u_Heightmap, uv).r * u_HeightScale;
    float depth = max(WATER_LEVEL - terrainHeight, 0.0);
    float attenuation = smoothstep(0.0, 1.0, depth * u_DepthScale);

    vec3 absorptionTint = mix(vec3(1.0), u_WaterColor.rgb, attenuation);
    vec3 surfaceColor = reflectionColor * absorptionTint;

    vec3 lightDir = normalize(-u_SunDirection);
    vec3 halfDir = normalize(lightDir + viewDir);
    float spec = pow(max(dot(normal, halfDir), 0.0), u_Shininess);
    vec3 specular = u_SunColor * spec;

    surfaceColor += specular * 0.07;

    vec3 finalColor = mix(surfaceColor, reflectionColor, fresnel * u_ReflectionStrength);
    float waterAlpha = mix(u_WaterColor.a, 1.0, attenuation);
    waterAlpha = clamp(waterAlpha, 0.2, 1.0);

    gl_FragColor = vec4(finalColor, waterAlpha);
}
