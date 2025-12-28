precision mediump float;

uniform vec3 u_ViewPos;

uniform vec3 u_SunDirection; // normalized
uniform vec3 u_SunColor;
uniform vec3 u_AmbientLight;

uniform vec2 u_HeightBounds;

uniform float u_WaterLevel;
uniform vec4 u_MaterialThresholds;

uniform vec3 u_GrassColor;
uniform vec3 u_DirtColor;
uniform vec3 u_RockColor;
uniform vec3 u_SnowColor;
uniform vec3 u_SandColor;
uniform vec3 u_ClayColor;

varying vec3 v_FragPos;
varying vec3 v_Normal;
varying vec3 v_ModelPosition;
varying float v_Height; // absolute, unscaled height

uniform sampler2D u_HeightTexture;
uniform sampler2D u_NormalTexture;

void main() {
    float scaledHeight = 0.0;
    if (v_Height > 0.0) {
        scaledHeight = v_Height / -u_HeightBounds.x;
    } else {
        scaledHeight = v_Height / u_HeightBounds.y;
    }
    // = (v_Height - u_HeightBounds.x) / (u_HeightBounds.y - u_HeightBounds.x) * 2.0 - 1.0;

    vec3 N = normalize(v_Normal);
    vec3 L = normalize(-u_SunDirection);
    vec3 V = normalize(u_ViewPos - v_FragPos);
    vec3 H = normalize(L + V);

    vec3 radial = normalize(v_ModelPosition);

    float slope = dot(N, radial);
    float steepness = 1.0 - clamp(slope, 0.0, 1.0); // 0 = flat, 1 = vertical

    vec3 baseColor;
    float diff = 0.0;
    float shininess = 4.0;

    if (steepness > u_MaterialThresholds.y) {
        baseColor = u_RockColor;
    } else if (scaledHeight < u_WaterLevel) {
        float clayMixFactor = clamp((u_WaterLevel - scaledHeight) / (1.0 + u_WaterLevel), 0.0, 1.0);
        baseColor = mix(u_SandColor, u_ClayColor, clayMixFactor);
    } else if (scaledHeight > u_MaterialThresholds.z) {
        float snowMixFactor = smoothstep(u_MaterialThresholds.z, u_MaterialThresholds.z + 0.05, scaledHeight);
        baseColor = mix(u_DirtColor, u_SnowColor, snowMixFactor);
    } else if (scaledHeight < u_MaterialThresholds.x) {
        float sandMixFactor = smoothstep(u_MaterialThresholds.x - 0.05, u_MaterialThresholds.x, scaledHeight);
        baseColor = mix(u_SandColor, u_GrassColor, sandMixFactor);
    } else if (steepness > u_MaterialThresholds.w) {
        float dirtMixFactor = smoothstep(0.0, u_MaterialThresholds.w, steepness);
        baseColor = mix(u_GrassColor, u_DirtColor, dirtMixFactor);
    } else {
        baseColor = u_GrassColor;
    }

    // TODO: make some nicer lighting for planet surface
    diff = max(dot(N, L), 0.0);
    float spec = 0.0;

    if (diff > 0.0)
        spec = pow(max(dot(N, H), 0.0), shininess);

    vec3 ambient = u_AmbientLight * baseColor;
    vec3 diffuse = diff * u_SunColor * baseColor;
    vec3 specular = spec * u_SunColor * 0.2;

    vec3 finalColor = ambient + diffuse + specular;

    gl_FragColor = vec4(finalColor, 1.0);
}
