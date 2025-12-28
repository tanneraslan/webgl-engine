precision highp float;

#define NUM_SCATTERING_POINTS 5
#define PI 3.14159265359
#define MAX_LOOPS 100

#define SUN_DISC_SIZE 0.995
#define SUN_GLOW_TIGHTNESS 200.0
#define SUN_BRIGHTNESS 1000.0
#define EXPOSURE_COMPENSATION 0.7

uniform sampler2D u_SceneTexture;
uniform sampler2D u_DepthTexture;

uniform samplerCube u_Skybox;

uniform sampler2D u_Bumpmap;

uniform vec2 u_Resolution;
uniform mat4 u_CameraProjection;
uniform mat4 u_CameraView;
uniform vec3 u_ViewPos;
uniform mat4 u_InvCameraView;
uniform mat4 u_InvCameraProjection;

uniform vec3 u_SunDirection;
uniform vec3 u_SunColor;
uniform vec3 u_AmbientLight;

uniform float u_Time;

uniform float u_Radius;
uniform vec3 u_Center;

uniform vec4 u_BumpSettings; // (tiling1, speed1, tiling2, speed2)
uniform float u_WaveStrength;

uniform vec4 u_FresnelParams; // (fresnelNormalStrength, fresnelShininess, fresnelBias, fresnelStrength)
uniform vec2 u_SpecularParams; // (specularNormalStrength, specularShininess)
uniform vec3 u_SpecularReflectance;

uniform vec3 u_WaterColorShallow;
uniform vec3 u_WaterColorDeep;
uniform vec2 u_WaterMultipliers;

varying vec2 v_UV;
varying vec3 v_WorldSpaceRay;

// atmosphere uniforms
uniform sampler2D u_OpticalDepthLookup_Atmosphere;

uniform vec3 u_ScatteringCoefficients_Atmosphere;

uniform float u_Radius_Atmosphere;
uniform float u_PlanetRadius_Atmosphere;
uniform float u_DensityScale_Atmosphere;
uniform float u_DensityFalloff_Atmosphere;

struct RayMarchResult {
    vec2 uv;          // Screen UV of the hit
    float hitMask;    // 1.0 = Hit, 0.0 = Miss
    float depthDelta; // How far the ray was from the geometry (for fading)
    vec3 hitPosView;  // View-space position of the geometry at the hit point
};

vec3 getViewPos(vec2 uv) {
    float z = texture2D(u_DepthTexture, uv).r;
    vec4 clip = vec4(uv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
    vec4 view = u_InvCameraProjection * clip;
    return view.xyz / view.w;
}

// heavily based off of https://github.com/lettier/3d-game-shaders-for-beginners/blob/29700852da7b730ed7c539efc6b31e08cb3ab684/demonstration/shaders/fragment/screen-space-reflection.frag
// generalized for all raymarching purposes (for both reflection + refraction)
RayMarchResult rayMarch(vec3 startViewPos, vec3 rayDirView, float maxDistance, float resolution, int steps, float thickness) {
    vec2 texSize = u_Resolution;

    vec4 startView = vec4(startViewPos, 1.0);
    vec4 endView   = vec4(startViewPos + (rayDirView * maxDistance), 1.0);

    vec4 startFrag = u_CameraProjection * startView;
    startFrag.xyz /= startFrag.w;
    startFrag.xy   = startFrag.xy * 0.5 + 0.5;
    startFrag.xy  *= texSize;

    vec4 endFrag   = u_CameraProjection * endView;
    endFrag.xyz   /= endFrag.w;
    endFrag.xy     = endFrag.xy * 0.5 + 0.5;
    endFrag.xy    *= texSize;

    vec2 frag = startFrag.xy;
    vec2 uv   = frag / texSize;

    float deltaX    = endFrag.x - startFrag.x;
    float deltaY    = endFrag.y - startFrag.y;
    float useX      = abs(deltaX) >= abs(deltaY) ? 1.0 : 0.0;
    float delta     = mix(abs(deltaY), abs(deltaX), useX) * clamp(resolution, 0.0, 1.0);
    vec2  increment = vec2(deltaX, deltaY) / max(delta, 0.001);

    float search0 = 0.0;
    float search1 = 0.0;
    int hit0 = 0;

    float viewDistance = startView.z;
    float depth = 0.0;
    vec4 positionTo = vec4(0.0);

    // opengl es does not allow non-const for loop limits
    for (int i = 0; i < MAX_LOOPS; ++i) {
        if (float(i) >= delta) break;

        frag += increment;
        uv    = frag / texSize;

        positionTo = vec4(getViewPos(uv), 1.0);

        search1 = mix( (frag.y - startFrag.y) / deltaY, (frag.x - startFrag.x) / deltaX, useX );
        search1 = clamp(search1, 0.0, 1.0);

        viewDistance = (startView.z * endView.z) / mix(endView.z, startView.z, search1);

        depth = positionTo.z - viewDistance;

        if (depth > 0.0 && depth < thickness) {
            hit0 = 1;
            break;
        } else {
            search0 = search1;
        }
    }

    search1 = search0 + ((search1 - search0) / 2.0);
    int hit1 = 0;
    int binarySteps = steps * hit0;

    for (int i = 0; i < MAX_LOOPS; ++i) {
        if (i >= binarySteps) break;

        frag = mix(startFrag.xy, endFrag.xy, search1);
        uv   = frag / texSize;

        positionTo = vec4(getViewPos(uv), 1.0);

        viewDistance = (startView.z * endView.z) / mix(endView.z, startView.z, search1);
        depth = positionTo.z - viewDistance;

        if (depth > 0.0 && depth < thickness) {
            hit1 = 1;
            search1 = search0 + ((search1 - search0) / 2.0);
        } else {
            float temp = search1;
            search1 = search1 + ((search1 - search0) / 2.0);
            search0 = temp;
        }
    }

    RayMarchResult res;
    res.uv = uv;
    res.hitMask = float(hit1);
    res.depthDelta = depth;
    res.hitPosView = positionTo.xyz;

    return res;
}

// copied from https://stackoverflow.com/questions/51108596/linearize-depth
float linearizeDepth(float d, float zNear, float zFar) {
    float z_n = 2.0 * d - 1.0;
    return 2.0 * zNear * zFar / (zFar + zNear - z_n * (zFar - zNear));
}

// https://kylehalladay.com/blog/tutorial/math/2013/12/24/Ray-Sphere-Intersection.html
bool raySphere(vec3 rayOrigin, vec3 rayDir, float radius, out vec2 result) {
    vec3 offset = rayOrigin - u_Center;

    float a = dot(rayDir, rayDir);
    float b = 2.0 * dot(offset, rayDir);
    float c = dot(offset, offset) - radius * radius;

    float discriminant = b * b - 4.0 * a * c;

    if (discriminant > 0.0) {
        float s = sqrt(discriminant);
        float dstToSphereNear = max(0.0, (-b - s) / (2.0 * a));
        float dstToSphereFar = (-b + s) / (2.0 * a);

        if (dstToSphereFar >= 0.0) {
            result = vec2(dstToSphereNear, dstToSphereFar - dstToSphereNear);
            return true;
        }
    }

    return false;
}

// from medium.com/@bgolus/normal-mapping-for-a-triplanar-shader-10bf39dca05a
vec3 blend_rnm(vec3 n1, vec3 n2) {
    n1.z += 1.0;
    n2.xy = -n2.xy;

    return n1 * dot(n1, n2) / n1.z - n2;
}

// Not 100% certain on how this works
vec3 triplanarNormal(vec3 vertPos, vec3 normal, vec3 scale, vec2 offset, sampler2D normalMap) {
    vec3 absNormal = abs(normal);
    vec3 blendWeight = clamp(pow(normal, vec3(4.0)), 0.0, 1.0);
    blendWeight /= dot(blendWeight, vec3(1.0));

    vec2 uvX = vertPos.zy * scale.zy + offset;
    vec2 uvY = vertPos.xz * scale.xz + offset;
    vec2 uvZ = vertPos.xy * scale.xy + offset;

    vec3 tangentNormalX = texture2D(normalMap, uvX).rgb * 2.0 - 1.0;
    vec3 tangentNormalY = texture2D(normalMap, uvY).rgb * 2.0 - 1.0;
    vec3 tangentNormalZ = texture2D(normalMap, uvZ).rgb * 2.0 - 1.0;

    tangentNormalX = blend_rnm(vec3(normal.zy, absNormal.x), tangentNormalX);
    tangentNormalY = blend_rnm(vec3(normal.xz, absNormal.y), tangentNormalY);
    tangentNormalZ = blend_rnm(vec3(normal.xy, absNormal.z), tangentNormalZ);

    vec3 axisSign = sign(normal);
    tangentNormalX.z *= axisSign.x;
    tangentNormalY.z *= axisSign.y;
    tangentNormalZ.z *= axisSign.z;

    vec3 outputNormal = normalize(
            tangentNormalX.zyx * blendWeight.x +
                tangentNormalY.xzy * blendWeight.y +
                tangentNormalZ.xyz * blendWeight.z
        );

    return outputNormal;
}

// ~~~~~~~~ NOISE GENERATION ~~~~~~~~

// BEGIN CITATION
// Description : Array and textureless GLSL 2D/3D/4D simplex
//               noise functions.
//      Author : Ian McEwan, Ashima Arts.
//  Maintainer : stegu
//     Lastmod : 20201014 (stegu)
//     License : Copyright (C) 2011 Ashima Arts. All rights reserved.
//               Distributed under the MIT License. See LICENSE file.
//               https://github.com/ashima/webgl-noise
//               https://github.com/stegu/webgl-noise
//

vec3 mod289(vec3 x) {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 mod289(vec4 x) {
    return x - floor(x * (1.0 / 289.0)) * 289.0;
}

vec4 permute(vec4 x) {
    return mod289(((x * 34.0) + 10.0) * x);
}

vec4 taylorInvSqrt(vec4 r) {
    return 1.79284291400159 - 0.85373472095314 * r;
}

float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

    // First corner
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);

    // Other corners
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);

    //   x0 = x0 - 0.0 + 0.0 * C.xxx;
    //   x1 = x0 - i1  + 1.0 * C.xxx;
    //   x2 = x0 - i2  + 2.0 * C.xxx;
    //   x3 = x0 - 1.0 + 3.0 * C.xxx;
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy; // 2.0*C.x = 1/3 = C.y
    vec3 x3 = x0 - D.yyy; // -1.0+3.0*C.x = -0.5 = -D.y

    // Permutations
    i = mod289(i);
    vec4 p = permute(permute(permute(
                    i.z + vec4(0.0, i1.z, i2.z, 1.0))
                    + i.y + vec4(0.0, i1.y, i2.y, 1.0))
                + i.x + vec4(0.0, i1.x, i2.x, 1.0));

    // Gradients: 7x7 points over a square, mapped onto an octahedron.
    // The ring size 17*17 = 289 is close to a multiple of 49 (49*6 = 294)
    float n_ = 0.142857142857; // 1.0/7.0
    vec3 ns = n_ * D.wyz - D.xzx;

    vec4 j = p - 49.0 * floor(p * ns.z * ns.z); //  mod(p,7*7)

    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_); // mod(j,N)

    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);

    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);

    //vec4 s0 = vec4(lessThan(b0,0.0))*2.0 - 1.0;
    //vec4 s1 = vec4(lessThan(b1,0.0))*2.0 - 1.0;
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));

    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);

    //Normalise gradients
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;

    // Mix final noise value
    vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1),
                dot(p2, x2), dot(p3, x3)));
}

// END CITATION

// ATMOSPHERE CODE (COPIED)

float getDensityAtPos(vec3 pos) {
    float height01 = (length(pos - u_Center) - u_PlanetRadius_Atmosphere) / (u_Radius_Atmosphere - u_PlanetRadius_Atmosphere);
    return exp(-height01 * u_DensityFalloff_Atmosphere) * (1.0 - height01); // force to be between 0 and 1
}

float readOpticalDepth(vec3 origin, vec3 direction) {
    float height = length(origin - u_Center) - u_PlanetRadius_Atmosphere;
    float height01 = max(min(height / (u_Radius_Atmosphere - u_PlanetRadius_Atmosphere), 1.0), 0.0);
    float uvX = 1.0 - (dot(normalize(origin - u_Center), direction) * .5 + .5);
    return texture2D(u_OpticalDepthLookup_Atmosphere, vec2(uvX, height01)).r;
}

float approximateOpticalDepthOfFiniteLength(vec3 origin, vec3 direction, float length) {
    vec3 target = origin + direction * length;
    float d = dot(direction, normalize(origin - u_Center));
    float depth = 0.0;

    float blendWeight = max(min(0.5 + d * 1.2, 1.0), 0.0);
    depth += (blendWeight) * (readOpticalDepth(origin, direction) - readOpticalDepth(target, direction));
    depth += (1.0 - blendWeight) * (readOpticalDepth(target, -direction) - readOpticalDepth(origin, -direction));

    return depth;
}

float phaseRayleigh(float cosTheta) {
    return 0.75 * (1.0 + cosTheta * cosTheta);
}

// https://stackoverflow.com/questions/596216/formula-to-determine-perceived-brightness-of-rgb-color
float computeBrightness(vec3 color) {
    return (0.2126*color.r + 0.7152*color.g + 0.0722*color.b);
}

// based off approach from https://lettier.github.io/3d-game-shaders-for-beginners/screen-space-reflection.html
vec4 getScreenSpaceReflection(vec3 worldPos, vec3 worldDir) {
    const float maxDistance = 6.0;
    const float resolution  = 0.2;
    const int   steps       = 5;
    const float thickness   = 0.1;

    vec3 viewPos    = (u_CameraView * vec4(worldPos, 1.0)).xyz;
    vec3 rayDir = normalize(mat3(u_CameraView) * worldDir);

    vec3 startPos = viewPos;

    // 4. March
    RayMarchResult res = rayMarch(startPos, rayDir, maxDistance, resolution, steps, thickness);

    // 5. Visibility / Fading
    float visibility = res.hitMask;

    // Fade at Screen Edges
    vec2 uvCheck = res.uv * 2.0 - 1.0;
    float screenFade = clamp(1.0 - max(abs(uvCheck.x), abs(uvCheck.y)), 0.0, 1.0);
    visibility *= pow(screenFade, 0.2);

    // Fade if facing camera (Retro-reflection)
    float facingFade = 1.0 - max(dot(-normalize(viewPos), rayDir), 0.0);
    visibility *= facingFade;

    // Fade based on how "deep" the hit was into the geometry
    visibility *= (1.0 - clamp(res.depthDelta / thickness, 0.0, 1.0));

    // Fade with Distance
    float dist = length(res.hitPosView - viewPos);
    visibility *= (1.0 - clamp(dist / maxDistance, 0.0, 1.0));

    // Bounds check
    if (res.uv.x < 0.0 || res.uv.x > 1.0 || res.uv.y < 0.0 || res.uv.y > 1.0) visibility = 0.0;

    vec3 color = texture2D(u_SceneTexture, res.uv).rgb;
    return vec4(color, visibility);
}

// same author has an article on refraction too https://lettier.github.io/3d-game-shaders-for-beginners/screen-space-refraction.html
vec4 getScreenSpaceRefraction(vec3 worldPos, vec3 worldNormal) {
    const float maxDistance = 2.0;
    const float resolution  = 0.2;
    const int   steps       = 5;
    const float thickness   = 0.1;

    vec3 viewPos    = (u_CameraView * vec4(worldPos, 1.0)).xyz;
    vec3 viewNormal = normalize(mat3(u_CameraView) * worldNormal);

    vec3 rayDir = refract(normalize(viewPos), viewNormal, 1.0 / 1.333);

    vec3 startPos = viewPos;

    RayMarchResult res = rayMarch(startPos, rayDir, maxDistance, resolution, steps, thickness);

    float visibility = res.hitMask;

    vec2 uvCheck = res.uv * 2.0 - 1.0;
    float screenFade = clamp(1.0 - max(abs(uvCheck.x), abs(uvCheck.y)), 0.0, 1.0);
    visibility *= pow(screenFade, 0.1);

    if (res.uv.x < 0.0 || res.uv.x > 1.0 || res.uv.y < 0.0 || res.uv.y > 1.0) visibility = 0.0;

    vec3 color = texture2D(u_SceneTexture, res.uv).rgb;
    return vec4(color, visibility);
}

vec3 calculateLight(vec3 origin, vec3 direction, float length, vec3 sceneColor) {
    vec3 scatterPoint = origin;
    float stepSize = length / float(NUM_SCATTERING_POINTS - 1);
    vec3 scatteredLight = vec3(0.0);
    float viewRayOpticalDepth = 0.0;

    for (int i = 0; i < NUM_SCATTERING_POINTS; i++) {
        vec2 sunRayResults;
        raySphere(scatterPoint, u_SunDirection, u_Radius_Atmosphere, sunRayResults);

        float sunRayLength = sunRayResults.y;
        float sunRayOpticalDepth = readOpticalDepth(scatterPoint, -u_SunDirection);
        float localDensity = getDensityAtPos(scatterPoint);
        viewRayOpticalDepth = approximateOpticalDepthOfFiniteLength(origin, direction, stepSize * float(i));

        vec3 transmittance = exp(-(sunRayOpticalDepth + viewRayOpticalDepth) * u_ScatteringCoefficients_Atmosphere);

        scatteredLight += localDensity * transmittance;
        scatterPoint += direction * stepSize;
    }
    float cosTheta = dot(direction, u_SunDirection);
    float phase = phaseRayleigh(cosTheta);

    scatteredLight *= u_ScatteringCoefficients_Atmosphere * u_SunColor * phase * u_DensityScale_Atmosphere * stepSize / u_PlanetRadius_Atmosphere;

    return sceneColor * exp(-viewRayOpticalDepth * computeBrightness(scatteredLight) * 10.0) + scatteredLight;
}

vec3 computeEnvironmentContribution(vec3 oceanSurfacePos, vec3 reflectedDir) {
    vec4 ssrResult = getScreenSpaceReflection(oceanSurfacePos, reflectedDir);
    float ssrWeight = ssrResult.a;

    if (ssrWeight > 0.95) {
        return ssrResult.rgb;
    }

    vec2 hitDistances;
    bool hit = raySphere(oceanSurfacePos, reflectedDir, u_Radius_Atmosphere, hitDistances);
    float distToAtmosphereEdge = hit ? hitDistances.y : 0.0;

    vec3 skyboxColor = textureCube(u_Skybox, reflectedDir).rgb;
    vec3 backgroundStars = skyboxColor.rgb;
    vec3 sunLight = vec3(0.0);
    vec3 toSun = normalize(-u_SunDirection);
    float sunDot = dot(reflectedDir, toSun);
    float sunCore = step(SUN_DISC_SIZE, sunDot) * SUN_BRIGHTNESS;
    float sunGlow = pow(max(0.0, sunDot), SUN_GLOW_TIGHTNESS) * (SUN_BRIGHTNESS * 0.1);
    sunLight = u_SunColor * (sunCore + sunGlow);

    vec3 skyLight = backgroundStars + sunLight;
    vec3 atmosphereLight = calculateLight(
        oceanSurfacePos,
        reflectedDir,
        distToAtmosphereEdge,
        skyLight
    );

    return mix(atmosphereLight, ssrResult.rgb, ssrWeight);
}

float dotClamped(vec3 a, vec3 b) {
    return min(max(dot(a, b), 0.0), 1.0);
}

bool isShorelineFoam(float shoreDist, vec3 pos) {
    float offset = (snoise(pos * 35.0) + 1.0) * 200.0 + (snoise(pos * 5.0 + vec3(5.0, 10.0, -20.0)) + 1.0) * 2000.0;
    float waveMax = (exp(sin((u_Time - 500.0 + offset) / 600.0)) - 0.367879441171) * 0.367879441171;
    float waveMin = (exp(sin((u_Time + offset) / 600.0)) - 0.367879441171) * 0.367879441171;

    return (waveMax >= waveMin && shoreDist >= waveMin * 0.005 && shoreDist <= waveMax * 0.01);
}

vec3 calculateWaterNormal(vec3 rayOceanIntersectPos, bool isFoam, bool isUnderWater) {
    vec3 sphereNormal = normalize(rayOceanIntersectPos);

    if (isFoam || isUnderWater) {
        return sphereNormal;
    }

    vec2 offset1 = vec2(u_Time * u_BumpSettings.y) * vec2(1.0, 0.8);
    vec2 offset2 = vec2(u_Time * u_BumpSettings.w) * vec2(-0.8, -0.3);
    vec3 normal = triplanarNormal(rayOceanIntersectPos, sphereNormal, vec3(u_BumpSettings.x), offset1, u_Bumpmap);
    normal = triplanarNormal(rayOceanIntersectPos, normal, vec3(u_BumpSettings.z), offset2, u_Bumpmap);
    normal = normalize(mix(sphereNormal, normal, u_WaveStrength));
    return normal;
}

vec4 calculateWaterColor(vec3 oceanSurfacePos, float viewDepth, bool isFoam) {
    if (isFoam) {
        return vec4(1.0);
    }

    float t = 1.0 - exp(-viewDepth * u_WaterMultipliers.x);
    float alpha = 1.0 - exp(-viewDepth * u_WaterMultipliers.y);
    vec3 waterColor = mix(u_WaterColorShallow, u_WaterColorDeep, t);

    return vec4(waterColor, alpha);
}

// u_FresnelParams = (fresnelNormalStrength, fresnelShininess, fresnelBias, fresnelStrength)
// u_SpecularParams = (specularNormalStrength, specularShininess)
// u_SpecularReflectance
void applyLighting(vec3 waterColor, vec3 oceanSurfacePos, vec3 viewDir, vec3 normal, out vec3 surfaceLight, out vec3 bodyLight) {
    vec3 lightDir = -normalize(u_SunDirection);
    vec3 halfwayDir = normalize(lightDir + viewDir);
	float ndotl = dotClamped(lightDir, normal);

    vec3 diffuse = u_SunColor * waterColor * ndotl;

	vec3 fresnelNormal = normal;
	fresnelNormal.xz *= u_FresnelParams.x;
	fresnelNormal = normalize(fresnelNormal);
	float base = 1.0 - dot(viewDir, fresnelNormal);
	float exponential = pow(base, u_FresnelParams.y);
	float R = exponential + u_FresnelParams.z * (1.0 - exponential);
	R *= u_FresnelParams.w;

	vec3 reflectedDir = reflect(-viewDir, normal);
	vec3 environmentColor = computeEnvironmentContribution(oceanSurfacePos, reflectedDir);
	vec3 sunContribution = u_SunColor * 15.0 * pow(max(0.0, dotClamped(reflectedDir, lightDir)), 1500.0);
	vec3 fresnel = environmentColor * R;

	fresnel += sunContribution * R;

	vec3 specNormal = normal;
	specNormal.xz *= u_SpecularParams.x;
	specNormal = normalize(specNormal);
	float spec = pow(dotClamped(specNormal, halfwayDir), u_SpecularParams.y) * ndotl;
    vec3 specular = u_SunColor * u_SpecularReflectance * spec;

	base = 1.0 - dotClamped(viewDir, halfwayDir);
	exponential = pow(base, 5.0);
	R = exponential + u_FresnelParams.z * (1.0 - exponential);

	specular *= R;

	bodyLight = u_AmbientLight + diffuse;
	surfaceLight = specular + fresnel;
}

void main() {
    vec4 clip_far = vec4(v_UV * 2.0 - 1.0, 1.0, 1.0);
    vec4 world_far = u_InvCameraView * u_InvCameraProjection * clip_far;
    world_far /= world_far.w;
    vec3 rayDir = normalize(world_far.xyz - u_ViewPos);

    vec4 sceneColor = texture2D(u_SceneTexture, v_UV);
    float rawSceneDepth = texture2D(u_DepthTexture, v_UV).r;
    // extraction copied from https://stackoverflow.com/questions/56428880/how-to-extract-camera-parameters-from-projection-matrix
    float zNear = u_CameraProjection[3][2] / (u_CameraProjection[2][2] - 1.0);
    float zFar = u_CameraProjection[3][2] / (u_CameraProjection[2][2] + 1.0);
    float linearSceneDepth = linearizeDepth(rawSceneDepth, zNear, zFar);

    vec2 hitDistances;
    bool hit = raySphere(u_ViewPos, v_WorldSpaceRay, u_Radius, hitDistances);

    float dstToOcean = hitDistances.x;
    float dstThroughOcean = hitDistances.y;

    float viewDepth = min(dstThroughOcean, linearSceneDepth - dstToOcean);
    float shoreDistance = abs(dstToOcean - linearSceneDepth);

    if (hit && viewDepth > 0.0) {
        vec2 hitDistances2;
        raySphere(u_ViewPos, rayDir, u_Radius, hitDistances2); // evil dark magic for triplanar mapping to work properly

        vec3 rayOceanIntersectPos = u_ViewPos + rayDir * hitDistances2.x;
        vec3 oceanSurfacePos = u_ViewPos + v_WorldSpaceRay * hitDistances.x;

        bool isFoam = isShorelineFoam(shoreDistance, oceanSurfacePos);
        bool underWater = length(u_ViewPos - u_Center) < u_Radius;
        vec3 normal = calculateWaterNormal(rayOceanIntersectPos, isFoam, underWater);

        vec4 waterColor = calculateWaterColor(rayOceanIntersectPos, viewDepth, isFoam);
        vec3 surfaceLight, bodyLight;
        applyLighting(waterColor.rgb, oceanSurfacePos, -rayDir, normal, surfaceLight, bodyLight);

        // if water is already near opaque, dont bother calculating refraction
        vec4 refraction = waterColor.a > 0.99 ? vec4(0.0) : getScreenSpaceRefraction(rayOceanIntersectPos, normal);
        vec3 underwaterColor = mix(sceneColor.rgb, refraction.rgb, refraction.a);

        vec3 backgroundVisible = underwaterColor * (1.0 - waterColor.a);
        vec3 bodyVisible = bodyLight * waterColor.a;
        vec3 finalCol = backgroundVisible + bodyVisible + (underWater ? vec3(0.0) : surfaceLight); // if under water, do not add surface lighting

        gl_FragColor = vec4(finalCol, 1.0);
    } else {
        gl_FragColor = sceneColor;
    }
}
