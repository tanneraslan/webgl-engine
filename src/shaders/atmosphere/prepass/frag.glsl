precision mediump float;

varying vec2 v_UV;

#define PLANET_RADIUS 1.0
#define PLANET_CENTER vec2(0.0, 0.0)
#define PI 3.14159265358979323846
#define MAX_FLOAT 3.402823466e+38

// can't make this a uniform due to webgl limitations
#define NUM_OPTICAL_DEPTH_POINTS 10

uniform float u_Radius;
uniform float u_DensityFalloff;

float getDensityAtPos(vec2 pos) {
    float height01 = (length(pos - PLANET_CENTER) - PLANET_RADIUS) / (u_Radius - PLANET_RADIUS);
    return exp(-height01 * u_DensityFalloff) * (1.0 - height01); // force to be between 0 and 1
}

float computeOpticalDepth(vec2 origin, vec2 direction, float rayLength) {
    float opticalDepth = 0.0;
    float stepSize = rayLength / float(NUM_OPTICAL_DEPTH_POINTS);
    vec2 pos = origin;

    pos += direction * (stepSize * 0.5);

    for (int i = 0; i < NUM_OPTICAL_DEPTH_POINTS; i++) {
        float localDensity = getDensityAtPos(pos);
        opticalDepth += localDensity * stepSize;
        pos += direction * stepSize;
    }

    return opticalDepth;
}

// 2D version of ray sphere function
vec2 rayCircle(vec2 rayOrigin, vec2 rayDir, float radius) {
    vec2 offset = rayOrigin - PLANET_CENTER;

    float a = 1.0; // dot(rayDir, rayDir);
    float b = 2.0 * dot(offset, rayDir);
    float c = dot(offset, offset) - radius * radius;

    float discriminant = b * b - 4.0 * a * c;

    if (discriminant > 0.0) {
        float s = sqrt(discriminant);
        float dstToSphereNear = max(0.0, (-b - s) / (2.0 * a));
        float dstToSphereFar = (-b + s) / (2.0 * a);

        if (dstToSphereFar >= 0.0) {
            return vec2(dstToSphereNear, dstToSphereFar - dstToSphereNear);
        }
    }

    return vec2(MAX_FLOAT, 0.0);
}

void main() {
    float height01 = v_UV.y;
    float y = -2.0 * v_UV.x + 1.0;
    float x = sqrt(1.0 - y * y);
    vec2 dir = vec2(x, y);

    vec2 inPoint = vec2(0, PLANET_RADIUS + (u_Radius - PLANET_RADIUS) * height01);
    vec2 rayResults = rayCircle(inPoint, dir, u_Radius);

    float dstThroughAtmosphere = rayResults.y;
    vec2 outPoint = inPoint + dir * rayResults.y;
    float outScattering = computeOpticalDepth(inPoint + dir * 0.0001, dir, dstThroughAtmosphere - 0.0002);

    gl_FragColor = vec4(outScattering, 0.0, 0.0, 1.0);
}
