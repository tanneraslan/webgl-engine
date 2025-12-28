import { Color3, Color4 } from './Color';
import { Shader } from './Shader';
import { Texture } from './Texture';

type MaterialProperties = {
    diffuse?: Color3 | Texture;
    specular?: Color3;
    shininess?: number;
};

type UniformValue =  number | Float32Array | Texture | Color3 | Color4;

export class Material {
    public shader: Shader;
    public properties?: MaterialProperties;
    public uniforms: Record<string, UniformValue> = {};
    public drawMode: GLenum;

    constructor(shader: Shader, properties?: MaterialProperties, drawMode: GLenum = WebGLRenderingContext.TRIANGLES) {
        this.properties = properties;
        this.shader = shader;
        this.drawMode = drawMode;
    }

    public setUniform(name: string, value: UniformValue) {
        this.uniforms[name] = value;
    }

    public bind(gl: WebGLRenderingContext) {
        this.shader.use();

        // Set up base material properties
        if (this.properties) {
            if (this.properties.diffuse)
                this.setUniform("u_MaterialDiffuse", this.properties.diffuse);

            if (this.properties.specular)
                this.setUniform("u_MaterialSpecular", this.properties.specular);

            if (this.properties.shininess !== undefined)
                this.setUniform("u_MaterialShininess", this.properties.shininess);
        }

        let textureUnit = 0;

        for (const [name, value] of Object.entries(this.uniforms)) {
            const location = this.shader.tryGetUniform(name);
            if (!location) continue;

            if (typeof value === "number") {
                gl.uniform1f(location, value);
            } else if (value instanceof Float32Array) {
                switch (value.length) {
                    case 16: gl.uniformMatrix4fv(location, false, value); break;
                    case 12: gl.uniform4fv(location, value); break;
                    case 4:  gl.uniform4fv(location, value); break;
                    case 3:  gl.uniform3fv(location, value); break;
                    case 2:  gl.uniform2fv(location, value); break;
                }
            } else if (value instanceof Texture) {
                gl.activeTexture(gl.TEXTURE0 + textureUnit);
                value.bind(textureUnit);
                gl.uniform1i(location, textureUnit);
                textureUnit++;
            } else if (value instanceof Color4) {
                gl.uniform4fv(location, value.toArray());
            } else if (value instanceof Color3) {
                gl.uniform3fv(location, value.toArray());
            }
        }
    }

    public unbind(gl: WebGLRenderingContext) {
        let textureUnit = 0;
        for (const value of Object.values(this.uniforms)) {
            if (value instanceof Texture) {
                gl.activeTexture(gl.TEXTURE0 + textureUnit);
                value.unbind();
                textureUnit++;
            }
        }
    }
}
