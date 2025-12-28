precision mediump float;

#define NUM_SCATTERING_POINTS 10

#define SUN_DISC_SIZE 0.995
#define SUN_GLOW_TIGHTNESS 600.0
#define SUN_BRIGHTNESS 1000.0
#define EXPOSURE_COMPENSATION 0.7

uniform sampler2D u_SceneTexture;
uniform sampler2D u_DepthTexture;
uniform sampler2D u_OpticalDepthLookup;

uniform mat4 u_CameraProjection;
uniform vec3 u_ViewPos;
uniform mat4 u_InvCameraView;
uniform mat4 u_InvCameraProjection;

uniform float u_Radius;
uniform float u_PlanetRadius;
uniform vec3 u_PlanetCenter;
uniform float u_OceanRadius;

uniform float u_DensityScale;
uniform float u_DensityFalloff;
uniform vec3 u_ScatteringCoefficients;

uniform vec3 u_SunDirection;
uniform vec3 u_SunColor;

varying vec2 v_UV;
varying vec3 v_WorldSpaceRay;

vec3 aces(vec3 x) {
    const float a = 2.51;
    const float b = 0.03;
    const float c = 2.43;
    const float d = 0.59;
    const float e = 0.14;
    return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float linearizeDepth(float d, float zNear, float zFar) {
    float z_n = 2.0 * d - 1.0;
    return 2.0 * zNear * zFar / (zFar + zNear - z_n * (zFar - zNear));
}

// https://kylehalladay.com/blog/tutorial/math/2013/12/24/Ray-Sphere-Intersection.html
bool raySphere(vec3 rayOrigin, vec3 rayDir, float radius, out vec2 result) {
    vec3 offset = rayOrigin - u_PlanetCenter;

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

float getDensityAtPos(vec3 pos) {
    float height01 = (length(pos - u_PlanetCenter) - u_PlanetRadius) / (u_Radius - u_PlanetRadius);
    return exp(-height01 * u_DensityFalloff) * (1.0 - height01); // force to be between 0 and 1
}

float readOpticalDepth(vec3 origin, vec3 direction) {
    float height = length(origin - u_PlanetCenter) - u_PlanetRadius;
    float height01 = max(min(height / (u_Radius - u_PlanetRadius), 1.0), 0.0);
    float uvX = 1.0 - (dot(normalize(origin - u_PlanetCenter), direction) * .5 + .5);
    return texture2D(u_OpticalDepthLookup, vec2(uvX, height01)).r;
}

float approximateOpticalDepthOfFiniteLength(vec3 origin, vec3 direction, float length) {
    vec3 target = origin + direction * length;
    float d = dot(direction, normalize(origin - u_PlanetCenter));
    float depth = 0.0;

    float blendWeight = max(min(0.5 + d * 1.2, 1.0), 0.0);
    depth += (blendWeight) * (readOpticalDepth(origin, direction) - readOpticalDepth(target, direction));
    depth += (1.0 - blendWeight) * (readOpticalDepth(target, -direction) - readOpticalDepth(origin, -direction));

    return depth;
}

float phaseRayleigh(float cosTheta) {
    return 0.75 * (1.0 + cosTheta * cosTheta);
}

float computeBrightness(vec3 color) {
    return (0.2126*color.r + 0.7152*color.g + 0.0722*color.b);
}

vec3 calculateLight(vec3 origin, vec3 direction, float length, vec3 sceneColor, bool atSkybox) {
    vec3 scatterPoint = origin;
    float stepSize = length / float(NUM_SCATTERING_POINTS);
    vec3 scatteredLight = vec3(0.0);
    float viewRayOpticalDepth = 0.0;

    scatterPoint += direction * (stepSize * 0.5);

    for (int i = 0; i < NUM_SCATTERING_POINTS; i++) {
        vec2 sunRayResults;
        raySphere(scatterPoint, u_SunDirection, u_Radius, sunRayResults);

        float sunRayOpticalDepth = readOpticalDepth(scatterPoint, -u_SunDirection);
        float localDensity = getDensityAtPos(scatterPoint);
        viewRayOpticalDepth = approximateOpticalDepthOfFiniteLength(origin, direction, stepSize * float(i));

        vec3 transmittance = exp(-(sunRayOpticalDepth + viewRayOpticalDepth) * u_ScatteringCoefficients);

        scatteredLight += localDensity * transmittance;
        scatterPoint += direction * stepSize;
    }

    float cosTheta = dot(direction, u_SunDirection);
    float phase = phaseRayleigh(cosTheta);

    scatteredLight *= u_ScatteringCoefficients * u_SunColor * phase * u_DensityScale * stepSize / u_PlanetRadius;

    float brightness = computeBrightness(scatteredLight);
    if (atSkybox && brightness > 0.01) {
        sceneColor *= min(0.05 / brightness, 1.0);
    }

    return sceneColor * exp(-viewRayOpticalDepth * u_ScatteringCoefficients) + scatteredLight;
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

    vec2 oceanHitDistances;
    bool oceanHit = raySphere(u_ViewPos, v_WorldSpaceRay, u_OceanRadius, oceanHitDistances);

    float dstToSurface = linearSceneDepth;
    if (oceanHit) {
        dstToSurface = min(dstToSurface, oceanHitDistances.x);
    }

    float dstToAtmosphere = hitDistances.x;
    float dstThroughAtmosphere = min(hitDistances.y, dstToSurface - dstToAtmosphere);

    vec3 backgroundStars = sceneColor.rgb;
    vec3 sunLight = vec3(0.0);

    bool isAtSkybox = rawSceneDepth >= 0.999 && !oceanHit;

    if (isAtSkybox) {
        vec3 toSun = normalize(-u_SunDirection);
        float sunDot = dot(rayDir, toSun);
        float sunCore = step(SUN_DISC_SIZE, sunDot) * SUN_BRIGHTNESS;
        float sunGlow = pow(max(0.0, sunDot), SUN_GLOW_TIGHTNESS) * (SUN_BRIGHTNESS * 0.1);

        sunLight = u_SunColor * (sunCore + sunGlow);
    }

    vec3 skyLight = backgroundStars + sunLight;
    vec3 finalColor;

    if (hit && dstThroughAtmosphere > 0.0) {
        vec3 atmospherePos = u_ViewPos + v_WorldSpaceRay * dstToAtmosphere;
        finalColor = calculateLight(atmospherePos, rayDir, dstThroughAtmosphere, skyLight, isAtSkybox);
    } else {
        finalColor = skyLight;
    }

    finalColor *= EXPOSURE_COMPENSATION;
    finalColor = aces(finalColor);
    gl_FragColor = vec4(finalColor, 1.0);
}
