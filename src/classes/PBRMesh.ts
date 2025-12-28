import { MeshSettings, Mesh } from "./Mesh";
import { Texture, TextureType } from "./Texture";
import { Shader } from "./Shader";
import { Material } from "./Material";

type TextureFilePaths = {
    albedo: string;
    normal: string;
    orm: string
}

type ShaderFilePaths = {
    vertex: string;
    fragment: string;
}

export class PBRMesh extends Mesh {
    public material: Material;

    constructor(
        mesh: Mesh,
        material: Material,
    ) {
        super();
        super.inheritProperties(mesh);

        if (!this.indices || !this.normals || !this.tangents || !this.texcoords) {
            throw new Error("Mesh data is missing one or more key properties for PBRMesh");
        }

        this.material = material;
    }

    static isPBRMesh(mesh: Mesh): mesh is PBRMesh {
        return 'material' in mesh;
    }

    static async loadSinglePBRMesh(
        gl: WebGLRenderingContext,
        filePath: string,
        textureFilePaths: TextureFilePaths,
        shaderFilePaths: ShaderFilePaths,
        settings: MeshSettings
    ): Promise<PBRMesh> {
        const albedoTexture = new Texture(gl, TextureType.Texture2D);
        const normalTexture = new Texture(gl, TextureType.Texture2D);
        const ormTexture = new Texture(gl, TextureType.Texture2D);

        const [mesh, shader] = await Promise.all([
            Mesh.loadSingleMesh(filePath, settings),
            Shader.fromFiles(gl, shaderFilePaths.vertex, shaderFilePaths.fragment),
            albedoTexture.load2D(textureFilePaths.albedo, false),
            normalTexture.load2D(textureFilePaths.normal, false),
            ormTexture.load2D(textureFilePaths.orm, false)
        ]);

        if (!shader) {
            throw new Error(`Failed to load PBR shaders: ${shaderFilePaths.vertex}`);
        }

        const mat = new Material(shader);

        mat.setUniform("u_AlbedoMap", albedoTexture);
        mat.setUniform("u_NormalMap", normalTexture);
        mat.setUniform("u_ORMMap", ormTexture);

        return new PBRMesh(
            mesh,
            mat
        )
    }

    static async loadPBRMeshByGroup(gl: WebGLRenderingContext, filePath: string,  textureFilePaths: Record<string, TextureFilePaths>,
        shaderFilePaths: ShaderFilePaths, settings: MeshSettings): Promise<Record<string, PBRMesh>>;
    static async loadPBRMeshByGroup(gl: WebGLRenderingContext, filePath: string, textureFilePaths: Record<string, TextureFilePaths>,
        shaderFilePaths: ShaderFilePaths, settings: Record<string, MeshSettings>): Promise<Record<string, PBRMesh>>;

    static async loadPBRMeshByGroup(
        gl: WebGLRenderingContext,
        filePath: string,
        textureFilePaths: Record<string, TextureFilePaths>,
        shaderFilePaths: ShaderFilePaths,
        settings: MeshSettings | Record<string, MeshSettings>
    ): Promise<Record<string, PBRMesh>> {
        const perSubMeshSettings = !Mesh.isSingleMeshSettings(settings);
        // more typescript shenanigans
        const meshes = perSubMeshSettings ? await this.loadMeshByGroup(filePath, settings) : await this.loadMeshByGroup(filePath, settings);

        const meshPromises = Object.entries(meshes).map(async ([name, mesh]) => {
            const filePaths = textureFilePaths[name];
            if (!filePaths) return undefined; // resolves to undefined if no textures

            const albedoTexture = new Texture(gl, TextureType.Texture2D);
            const normalTexture = new Texture(gl, TextureType.Texture2D);
            const ormTexture = new Texture(gl, TextureType.Texture2D);

            const [shader] = await Promise.all([
                Shader.fromFiles(gl, shaderFilePaths.vertex, shaderFilePaths.fragment),
                albedoTexture.load2D(filePaths.albedo, false),
                normalTexture.load2D(filePaths.normal, false),
                ormTexture.load2D(filePaths.orm, false)
            ]);

            if (!shader) throw new Error(`Failed to load PBR shaders: ${shaderFilePaths.vertex}`);

            const mat = new Material(shader);
            mat.setUniform("u_AlbedoMap", albedoTexture);
            mat.setUniform("u_NormalMap", normalTexture);
            mat.setUniform("u_ORMMap", ormTexture);

            return [name, new PBRMesh(mesh, mat)] as const;
        });

        const entriesWithUndefined = await Promise.all(meshPromises);
        const validEntries = entriesWithUndefined.filter(
            (v): v is readonly [string, PBRMesh] => v !== undefined
        );

        return Object.fromEntries(validEntries);
    }

}
