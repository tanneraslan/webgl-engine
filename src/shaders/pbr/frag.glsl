precision mediump float;

uniform vec3 u_ViewPos;

uniform vec3 u_SunDirection; // assume normalized
uniform vec3 u_SunColor;
uniform vec3 u_AmbientLight;

uniform sampler2D u_AlbedoMap;
uniform sampler2D u_NormalMap;
uniform sampler2D u_ORMMap; // R=AO, G=Roughness, B=Metallic

varying vec3 v_FragPos;
varying vec3 v_Normal;
varying vec2 v_UV;

varying vec3 v_Tangent;
varying vec3 v_Bitangent;

const float PI = 3.14159265359;

// mostly from https://learnopengl.com/PBR/Lighting

vec3 getNormalFromMap() {
    vec3 tangentNormal = texture2D(u_NormalMap, v_UV).xyz * 2.0 - 1.0;

    vec3 T = normalize(v_Tangent);
    vec3 B = normalize(v_Bitangent);
    vec3 N = normalize(v_Normal);
    mat3 TBN = mat3(T, B, N);

    return normalize(TBN * tangentNormal);
}

float DistributionGGX(vec3 N, vec3 H, float roughness) {
    float a = roughness * roughness;
    float a2 = a * a;
    float NdotH = max(dot(N, H), 0.0);
    float NdotH2 = NdotH * NdotH;

    float denom = (NdotH2 * (a2 - 1.0) + 1.0);
    return a2 / (PI * denom * denom);
}

float GeometrySchlickGGX(float NdotV, float roughness) {
    float r = (roughness + 1.0);
    float k = (r * r) / 8.0;
    return NdotV / (NdotV * (1.0 - k) + k);
}

float GeometrySmith(vec3 N, vec3 V, vec3 L, float roughness) {
    float NdotV = max(dot(N, V), 0.0);
    float NdotL = max(dot(N, L), 0.0);
    float ggx1 = GeometrySchlickGGX(NdotV, roughness);
    float ggx2 = GeometrySchlickGGX(NdotL, roughness);
    return ggx1 * ggx2;
}

vec3 fresnelSchlick(float cosTheta, vec3 F0) {
    return F0 + (1.0 - F0) * pow(1.0 - cosTheta, 5.0);
}

void main() {
    vec3 albedo = pow(texture2D(u_AlbedoMap, v_UV).rgb, vec3(2.2)); // gamma -> linear
    vec3 orm = texture2D(u_ORMMap, v_UV).rgb;

    float ao = orm.r;
    float roughness = orm.g;
    float metallic = orm.b;

    vec3 N = getNormalFromMap();
    vec3 V = normalize(u_ViewPos - v_FragPos);
    vec3 L = normalize(-u_SunDirection);
    vec3 H = normalize(V + L);

    vec3 F0 = mix(vec3(0.04), albedo, metallic);

    // Cook-Torrance BRDF
    float NDF = DistributionGGX(N, H, roughness);
    float G   = GeometrySmith(N, V, L, roughness);
    vec3  F   = fresnelSchlick(max(dot(H, V), 0.0), F0);

    vec3 numerator = NDF * G * F;
    float denominator = 4.0 * max(dot(N, V), 0.0) * max(dot(N, L), 0.0) + 0.001;
    vec3 specular = numerator / denominator;

    vec3 kS = F;
    vec3 kD = (1.0 - kS) * (1.0 - metallic);

    float NdotL = max(dot(N, L), 0.0);
    vec3 Lo = (kD * albedo / PI + specular) * u_SunColor * NdotL;

    vec3 ambient = u_AmbientLight * albedo * ao;
    vec3 color = ambient + Lo;

    color = color / (color + vec3(1.0));
    color = pow(color, vec3(1.0 / 2.2));

    gl_FragColor = vec4(color, 1.0);
}
