import { Material } from "./Material";
import { Plane } from "./Plane";
import { Heightmap } from "./Heightmap";
import { Shader } from "./Shader";
import { Color4 } from "./Color";
import { Skybox } from "./Skybox";
import { Texture, TextureType } from "./Texture";

class WaterPlaneMaterial extends Material {
    private static readonly WATER_COLOR = new Color4(0.1, 0.56, 0.9, 0.8);
    private static readonly DEPTH_SCALE = 6.0;
    private static readonly SHININESS = 1.0;
    private static readonly REFLECTION_STRENGTH = 1.0;

    private readonly heightmap: Heightmap;
    private readonly skybox: Skybox;

    public bumpmap: Texture;
    public plane: Plane;

    constructor(shader: Shader, heightmap: Heightmap, skybox: Skybox, bumpmap: Texture, plane: Plane) {
        super(shader);
        this.heightmap = heightmap;
        this.skybox = skybox;
        this.bumpmap = bumpmap;
        this.plane = plane;
    }

    public override bind(gl: WebGLRenderingContext) {
        this.shader.use();
        this.heightmap.material.heightmap.bind(0);
        gl.uniform1i(this.shader.getUniform("u_Heightmap"), 0);
        gl.uniform1f(this.shader.getUniform("u_HeightScale"), this.heightmap.material.heightScale);

        this.skybox.material.cubemap.bind(1);
        gl.uniform1i(this.shader.getUniform("u_Skybox"), 1);

        this.bumpmap.bind(2);
        gl.uniform1i(this.shader.getUniform("u_Bumpmap"), 2);

        gl.uniform4fv(this.shader.getUniform("u_WaterColor"), WaterPlaneMaterial.WATER_COLOR.toArray());
        gl.uniform1f(this.shader.getUniform("u_DepthScale"), WaterPlaneMaterial.DEPTH_SCALE);
        gl.uniform1f(this.shader.getUniform("u_Shininess"), WaterPlaneMaterial.SHININESS);
        gl.uniform1f(this.shader.getUniform("u_ReflectionStrength"), WaterPlaneMaterial.REFLECTION_STRENGTH);

        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    public override unbind(gl: WebGLRenderingContext) {
        this.heightmap.material.heightmap.unbind();
        this.skybox.material.cubemap.unbind();
        this.bumpmap.unbind();
        gl.disable(gl.BLEND);
    }
}


export class WaterPlane {
    public plane: Plane;
    public material: WaterPlaneMaterial;

    constructor(plane: Plane, material: WaterPlaneMaterial) {
        this.plane = plane;
        this.material = material;
    }

    public static async initialize(gl: WebGLRenderingContext, yPos: number, width: number, heightmap: Heightmap, skybox: Skybox): Promise<WaterPlane | null> {
        const shader = await Shader.fromFiles(gl, "./src/shaders/waterplane/vert.glsl", "./src/shaders/waterplane/frag.glsl");
        if (!shader) return null;

        const bumpmap = new Texture(gl, TextureType.Texture2D);
        await bumpmap.load2D("./resources/normalmap.png");

        const plane = new Plane("WaterPlane", 1, width);
        plane.setParent(heightmap.plane);
        plane.setTransform(new Matrix4().setTranslate(0, yPos, 0));

        const material = new WaterPlaneMaterial(shader, heightmap, skybox, bumpmap, plane);

        return new WaterPlane(plane, material);
    }
}
