// Textured mesh fragment shader

precision mediump float;

uniform vec3 u_ViewPos;

uniform vec3 u_SunDirection;
uniform vec3 u_SunColor;
uniform vec3 u_AmbientLight;

uniform sampler2D u_MaterialDiffuse;
uniform vec3 u_MaterialSpecular;
uniform float u_MaterialShininess;

varying vec3 v_FragPos;
varying vec3 v_Normal;
varying vec2 v_UV;

// Standard blinn-phong lighting model
// Based on https://stackoverflow.com/questions/53950935/webgl-adding-specular-light-without-the-help-of-three-js

void main() {
    vec3 N = normalize(v_Normal);
    
    vec3 L = normalize(-u_SunDirection);
    vec3 V = normalize(u_ViewPos - v_FragPos);
    vec3 H = normalize(L + V);

    // Diffuse
    vec3 tex = texture2D(u_MaterialDiffuse, v_UV).rgb;
    float diff = max(dot(N, L), 0.0);
    vec3 diffuse = diff * tex * u_SunColor;

    // Specular
    float spec = pow(max(dot(N, H), 0.0), u_MaterialShininess);
    vec3 specular = spec * u_MaterialSpecular * u_SunColor;

    // Ambient
    vec3 ambient = tex * u_AmbientLight;

    vec3 color = ambient + diffuse + specular;
    gl_FragColor = vec4(color, 1.0);
}
