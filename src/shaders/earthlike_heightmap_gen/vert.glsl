precision mediump float;

uniform float oceanDepthMultiplier;
uniform float oceanFloorDepth;
uniform float oceanFloorSmoothing;
uniform float mountainBlend;
uniform vec4 params;

uniform vec4 noiseParams_continents[3];
uniform vec4 noiseParams_mask[3];
uniform vec4 noiseParams_mountains[3];
uniform vec4 noiseParams_warp[3];

attribute vec3 a_Position;
attribute vec2 a_UV;

varying float v_Height;
varying vec2 v_UV;
varying vec3 v_Normal;

const float EPSILON = 0.005; 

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
    return mod289(((x*34.0)+10.0)*x);
}

vec4 taylorInvSqrt(vec4 r) {
    return 1.79284291400159 - 0.85373472095314 * r;
}

float snoise(vec3 v) { 
    const vec2  C = vec2(1.0/6.0, 1.0/3.0) ;
    const vec4  D = vec4(0.0, 0.5, 1.0, 2.0);

    // First corner
    vec3 i  = floor(v + dot(v, C.yyy) );
    vec3 x0 =   v - i + dot(i, C.xxx) ;

    // Other corners
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min( g.xyz, l.zxy );
    vec3 i2 = max( g.xyz, l.zxy );

    //   x0 = x0 - 0.0 + 0.0 * C.xxx;
    //   x1 = x0 - i1  + 1.0 * C.xxx;
    //   x2 = x0 - i2  + 2.0 * C.xxx;
    //   x3 = x0 - 1.0 + 3.0 * C.xxx;
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy; // 2.0*C.x = 1/3 = C.y
    vec3 x3 = x0 - D.yyy;      // -1.0+3.0*C.x = -0.5 = -D.y

    // Permutations
    i = mod289(i); 
    vec4 p = permute( permute( permute( 
              i.z + vec4(0.0, i1.z, i2.z, 1.0 ))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0 )) 
            + i.x + vec4(0.0, i1.x, i2.x, 1.0 ));

    // Gradients: 7x7 points over a square, mapped onto an octahedron.
    // The ring size 17*17 = 289 is close to a multiple of 49 (49*6 = 294)
    float n_ = 0.142857142857; // 1.0/7.0
    vec3  ns = n_ * D.wyz - D.xzx;

    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);  //  mod(p,7*7)

    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_ );    // mod(j,N)

    vec4 x = x_ *ns.x + ns.yyyy;
    vec4 y = y_ *ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);

    vec4 b0 = vec4( x.xy, y.xy );
    vec4 b1 = vec4( x.zw, y.zw );

    //vec4 s0 = vec4(lessThan(b0,0.0))*2.0 - 1.0;
    //vec4 s1 = vec4(lessThan(b1,0.0))*2.0 - 1.0;
    vec4 s0 = floor(b0)*2.0 + 1.0;
    vec4 s1 = floor(b1)*2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));

    vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy ;
    vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww ;

    vec3 p0 = vec3(a0.xy,h.x);
    vec3 p1 = vec3(a0.zw,h.y);
    vec3 p2 = vec3(a1.xy,h.z);
    vec3 p3 = vec3(a1.zw,h.w);

    //Normalise gradients
    vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2, p2), dot(p3,p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;

    // Mix final noise value
    vec4 m = max(0.5 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
    m = m * m;
    return 105.0 * dot( m*m, vec4( dot(p0,x0), dot(p1,x1), 
                                  dot(p2,x2), dot(p3,x3) ) );
}
  
// END CITATION


// BEGIN CITATION

/*
 * Much of the following shader code for noise generation was either directly copied from
 * or highly inspired by Sebastian Lague's procedural planet generation, which is an open-source
 * Unity project available on Github at this link:
 * https://github.com/SebLague/Solar-System/tree/Episode-03/Assets
 */

float simpleNoise(vec3 pos, vec4 params[3]) {
    // Extract parameters for readability
    vec3 offset = params[0].xyz;
    int numLayers = int(params[0].w);
    float persistence = params[1].x;
    float lacunarity = params[1].y;
    float scale = params[1].z;
    float multiplier = params[1].w;
    float verticalShift = params[2].x;

    // Sum up noise layers
    float noiseSum = 0.0;
    float amplitude = 1.0;
    float frequency = scale;
    for (int i = 0; i < 10; i ++) {
        if (i > numLayers) {
            break;
        }

        noiseSum += snoise(pos * frequency + offset) * amplitude;
        amplitude *= persistence;
        frequency *= lacunarity;
    }
    return noiseSum * multiplier + verticalShift;
}

float ridgidNoise(vec3 pos, vec4 params[3]) {
	// Extract parameters for readability
    vec3 offset = params[0].xyz;
    int numLayers = int(params[0].w);
    float persistence = params[1].x;
    float lacunarity = params[1].y;
    float scale = params[1].z;
    float multiplier = params[1].w;
    float verticalShift = params[2].x;
    float gain = params[2].y;
    float power = params[2].z;

	// Sum up noise layers
	float noiseSum = 0.0;
    float amplitude = 1.0;
    float frequency = scale;
    float ridgeWeight = 1.0;

    for (int i = 0; i < 10; i ++) {
        if (i > numLayers) {
            break;
        }

        float noiseVal = 1.0 - abs(snoise(pos * frequency + offset));
        noiseVal = pow(abs(noiseVal), power);
        noiseVal *= ridgeWeight;
        ridgeWeight = clamp(noiseVal * gain, 0.0, 1.0);

        noiseSum += noiseVal * amplitude;
        amplitude *= persistence;
        frequency *= lacunarity;
    }

	return noiseSum * multiplier + verticalShift;
}

float smoothMax(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(a, b, h) + k * h * (1.0 - h);
}

float calculateHeight(vec3 p) {
    vec3 warpNoise = vec3(
        simpleNoise(p, noiseParams_warp),
        simpleNoise(p + 100.0, noiseParams_warp),
        simpleNoise(p - 100.0, noiseParams_warp)
    ) * params.w; 
    
    vec3 warpedPos = p + warpNoise;

    float continentShape = simpleNoise(warpedPos * params.x, noiseParams_continents);
    continentShape = smoothMax(continentShape, -oceanFloorDepth, oceanFloorSmoothing);

    if (continentShape < 0.0) {
        continentShape *= (1.0 + oceanDepthMultiplier);
    }

    float ridgeNoise = ridgidNoise(warpedPos * params.y, noiseParams_mountains);

    float maskNoise = simpleNoise(warpedPos * params.z, noiseParams_mask);
    float mask = mix(0.0, mountainBlend, maskNoise);

    float finalHeight = 
        continentShape * 0.01 + ridgeNoise * 0.01 * mask; 

    return finalHeight;
}

void main() {
    vec3 p = normalize(a_Position);
    float h0 = calculateHeight(p);

    vec3 up = vec3(0.0, 1.0, 0.0);
    if (abs(p.y) > 0.99) {
        up = vec3(1.0, 0.0, 0.0);
    }

    // finite difference normals
    
    vec3 tangent_T1 = normalize(cross(up, p));
    vec3 tangent_T2 = normalize(cross(p, tangent_T1)); 
        
    vec3 p_t1_offset = normalize(p + tangent_T1 * EPSILON);
    float h_t1 = calculateHeight(p_t1_offset);
    
    vec3 p_t2_offset = normalize(p + tangent_T2 * EPSILON);
    float h_t2 = calculateHeight(p_t2_offset);
    
    float dh_dt1 = (h_t1 - h0) / EPSILON;
    float dh_dt2 = (h_t2 - h0) / EPSILON;
    
    vec3 gradient = tangent_T1 * dh_dt1 + tangent_T2 * dh_dt2;
    vec3 calculatedNormal = normalize(p - gradient);

    v_Height = h0;
    v_Normal = calculatedNormal;
    v_UV = a_UV;

    gl_Position = vec4(a_UV * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = 1.0;

}

// END CITATION