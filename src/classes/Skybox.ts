import { Mesh } from "./Mesh";
import { Material } from "./Material";
import { Shader } from "./Shader";
import { TextureType, Texture } from "./Texture";

// This skybox implementation is based on learnopengl's tutorial
// https://learnopengl.com/Advanced-OpenGL/Cubemaps

// Beautiful set of skyboxes for free online
// https://opengameart.org/content/cloudy-skyboxes-0

// Also incredibly useful
// https://jaxry.github.io/panorama-to-cubemap/

export type SkyboxTextures = {
    back: string,
    bottom: string,
    front: string,
    left: string,
    right: string,
    top: string
}

class SkyboxMaterial extends Material {
    cubemap: Texture;

    constructor(shader: Shader, cubemap: Texture) {
        super(shader);

        if (cubemap.getType() !== TextureType.CubeMap) {
            throw new Error("Skybox requires a CubeMap texture!");
        }

        this.cubemap = cubemap;
    }

    public override bind(gl: WebGLRenderingContext) {
        this.shader.use();

        gl.depthMask(false);
        gl.depthFunc(gl.LEQUAL);

        this.cubemap.bind(0);
        gl.uniform1i(this.shader.getUniform("u_Skybox"), 0);
    }

    public override unbind(gl: WebGLRenderingContext) {
        this.cubemap.unbind();
        gl.depthMask(true);
        gl.depthFunc(gl.LESS);
    }
}

export class Skybox {
    public material: SkyboxMaterial;
    public mesh: Mesh;

    constructor(material: SkyboxMaterial) {
        const vertices = new Float32Array([
            -1, -1, 1,
            1, -1, 1,
            1,  1, 1,
            -1,  1, 1,
            -1, -1, -1,
            1, -1, -1,
            1,  1, -1,
            -1,  1, -1
        ]);

        const indices = new Uint32Array([
            0, 2, 1,
            0, 3, 2,
            5, 7, 4,
            5, 6, 7,
            1, 6, 5,
            1, 2, 6,
            4, 3, 0,
            4, 7, 3,
            3, 6, 2,
            3, 7, 6,
            4, 1, 5,
            4, 0, 1,
        ]);


        this.material = material;
        this.mesh = new Mesh("Skybox", undefined, vertices, indices);
    }

    public static async initialize(gl: WebGLRenderingContext, textures: SkyboxTextures): Promise<Skybox | null> {
        const shader = await Shader.fromFiles(gl, "./src/shaders/skybox/vert.glsl", "./src/shaders/skybox/frag.glsl");

        if (!shader) {
            return null;
        }

        const cubemapTexture = new Texture(gl, TextureType.CubeMap);
        await cubemapTexture.loadCubeMap([
            textures.right,
            textures.left,
            textures.top,
            textures.bottom,
            textures.front,
            textures.back
        ]);

        const material = new SkyboxMaterial(shader, cubemapTexture);

        return new Skybox(material);
    }
}
