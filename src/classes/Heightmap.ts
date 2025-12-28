import { Plane } from "./Plane";
import { Texture, TextureType } from "./Texture";
import { Material } from "./Material";
import { Shader } from "./Shader";

class HeightmapMaterial extends Material {
    public heightmap: Texture;
    public diffuse?: Texture;
    public heightScale: number;
    public texelSize: number;

    constructor(shader: Shader, heightmap: Texture, resolution: number, diffuse?: Texture, heightScale: number = 10.0) {
        super(shader);
        this.heightmap = heightmap;
        this.diffuse = diffuse;
        this.heightScale = heightScale;
        this.texelSize = 1.0 / resolution;
    }

    public override bind(gl: WebGLRenderingContext) {
        this.shader.use();
        this.heightmap.bind(0);
        gl.uniform1i(this.shader.getUniform("u_Heightmap"), 0);
        gl.uniform1f(this.shader.getUniform("u_HeightScale"), this.heightScale);
        gl.uniform1f(this.shader.getUniform("u_TexelSize"), this.texelSize);

        if (this.diffuse) {
            this.diffuse.bind(1);
            gl.uniform1i(this.shader.getUniform("u_DiffuseMap"), 1);
        }
    }

    public override unbind(gl: WebGLRenderingContext) {
        if (this.diffuse) this.diffuse.unbind();
        this.heightmap.unbind();
    }
}

export class Heightmap {
    public plane: Plane;
    public material: HeightmapMaterial;

    constructor(plane: Plane, material: HeightmapMaterial) {
        this.plane = plane;
        this.material = material;
    }

    public static async initialize(
        gl: WebGLRenderingContext,
        heightmapUrl: string,
        heightmapResolution: number,
        diffuseUrl?: string,
        divisions: number = 256,
        width: number = 25,
        heightScale: number = 1.0,
    ): Promise<Heightmap | null> {
        const shader = await Shader.fromFiles(gl, "./src/shaders/heightmap/vert.glsl", "./src/shaders/heightmap/frag.glsl");
        if (!shader) return null;

        const heightmapTex = new Texture(gl, TextureType.Texture2D);
        await heightmapTex.loadRawHeightmap(heightmapUrl, heightmapResolution);

        if (!heightmapTex.isLoaded()) {
            console.error("Failed to load heightmap data");
            return null;
        }

        let diffuseTex: Texture | undefined;
        if (diffuseUrl) {
            diffuseTex = new Texture(gl, TextureType.Texture2D);
            await diffuseTex.load2D(diffuseUrl);
        }

        const plane = new Plane("HeightmapPlane", divisions, width);
        const material = new HeightmapMaterial(shader, heightmapTex, heightmapResolution, diffuseTex, heightScale);

        return new Heightmap(plane, material);
    }
}
