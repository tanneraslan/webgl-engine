import { Body } from "./Body";

export interface InterleavedBufferInfo {
    array: Float32Array;
    stride: number;
    offsets: {
        position: number;
        normal?: number;
        tangent?: number;
        uv?: number;
    };
};

export type MeshSettings = {
    loadUVs: boolean;
    loadNormals: boolean;
    calculateTangents?: boolean;
    isIndexed?: boolean;
    isDoubleSided?: boolean;
}

export class Mesh extends Body {
    public isIndexed: boolean = false;
    public isDoubleSided: boolean = false;

    public vertices: Float32Array;
    public indices?: Uint32Array;
    public normals?: Float32Array;
    public tangents?: Float32Array;
    public texcoords?: Float32Array;

    constructor(
        name: string = "Mesh",
        initialTransform: Matrix4 = new Matrix4(),
        vertices: Float32Array = new Float32Array(),
        indices?: Uint32Array,
        normals?: Float32Array,
        tangents?: Float32Array,
        texcoords?: Float32Array,
        isDoubleSided?: boolean
    ) {
        super(name, initialTransform);

        this.vertices = vertices;
        this.indices = indices;
        this.isIndexed = Boolean(indices && indices.length);

        this.normals = normals;
        this.tangents = tangents;
        this.texcoords = texcoords;

        this.isDoubleSided = Boolean(isDoubleSided);
    }

    protected override inheritProperties(other: Mesh) {
        super.inheritProperties(other);

        this.vertices = structuredClone(other.vertices);
        this.indices = structuredClone(other.indices);
        this.isIndexed = other.isIndexed;

        this.normals = structuredClone(other.normals);
        this.tangents = structuredClone(other.tangents);
        this.texcoords = structuredClone(other.texcoords);

        this.isDoubleSided = other.isDoubleSided;
    }

    protected static isSingleMeshSettings(
        settings: MeshSettings | Record<string, MeshSettings>
    ): settings is MeshSettings {
        return "loadNormals" in settings;
    }

    protected static fetchSingleObjData(objText: string, settings: MeshSettings): ObjGroup | null {
        if (settings.isIndexed) {
            return readObjIndexed(objText, settings.calculateTangents);
        }

        const data: ObjGroup = {
            positions: [],
            normals: [],
            texcoords: [],
            tangents: [],
            indices: []
        };

        const result = readObjFile(objText, data.positions, data.normals, data.texcoords);
        if (result === 0) {
            return null;
        }

        return data;
    }

    protected static fetchGroupObjData(objText: string, settings: MeshSettings): Record<string, ObjGroup> | null;
    protected static fetchGroupObjData(objText: string, settings: Record<string, MeshSettings>): Record<string, ObjGroup> | null;

    protected static fetchGroupObjData(
        objText: string,
        settings: MeshSettings | Record<string, MeshSettings>
    ): Record<string, ObjGroup> | null {
        const perSubMeshSettings = !Mesh.isSingleMeshSettings(settings);
        const shouldLoadTangents = ((): boolean => {
            if (perSubMeshSettings) {
                return Object.values(settings).some(s => s.calculateTangents);
            } else {
                return settings.calculateTangents || false;
            }
        })();

        const isIndexed = perSubMeshSettings
            ? Object.values(settings).some(s => s.isIndexed)
            : settings.isIndexed;

        if (isIndexed && perSubMeshSettings && Object.values(settings).some(s => !s.isIndexed)) {
            throw new Error("Meshes currently do not support mixed index/unindexed loading within the same file");
        }

        if (isIndexed) {
            return readObjIndexedByGroup(objText, shouldLoadTangents);
        }

        const positionsByGroup: Record<string, number[]> = {};
        const normalsByGroup: Record<string, number[]> = {};
        const texcoordsByGroup: Record<string, number[]> = {};

        const result = readObjFileByGroup(objText, positionsByGroup, normalsByGroup, texcoordsByGroup);

        if (result === 0) {
            return null;
        }

        const ret: Record<string, ObjGroup> = {};

        for (const groupName in positionsByGroup) {
            ret[groupName] = {
                positions: positionsByGroup[groupName],
                indices: [],
                normals: normalsByGroup[groupName],
                tangents: [],
                texcoords: texcoordsByGroup[groupName],
            };
        }

        return ret;
    }

    static async loadSingleMesh(filePath: string, settings: MeshSettings): Promise<Mesh> {
        const objText = await fetch(filePath).then(r => r.text());

        const data = Mesh.fetchSingleObjData(objText, settings);

        if (!data) {
            throw new Error(`Failed to read OBJ file: ${filePath}`);
        }

        const meshName = filePath.split('/').pop()!.split('.')[0];

        return new Mesh(
            meshName,
            undefined,
            new Float32Array(data.positions),
            (data.indices.length    && settings.isIndexed)          ? new Uint32Array(data.indices)     : undefined,
            (data.normals.length    && settings.loadNormals)        ? new Float32Array(data.normals)    : undefined,
            (data.tangents.length   && settings.calculateTangents)  ? new Float32Array(data.tangents)   : undefined,
            (data.texcoords.length  && settings.loadUVs)            ? new Float32Array(data.texcoords)  : undefined,
            settings.isDoubleSided,
        );
    }

    // You may choose between defining a global mesh setting (for each sub mesh), or a per-submesh setting
    static async loadMeshByGroup(filePath: string, settings: MeshSettings): Promise<Record<string, Mesh>>;
    static async loadMeshByGroup(filePath: string, settings: Record<string, MeshSettings>): Promise<Record<string, Mesh>>;

    static async loadMeshByGroup(
        filePath: string,
        settings: MeshSettings | Record<string, MeshSettings>
    ): Promise<Record<string, Mesh>> {
        const objText = await fetch(filePath).then(r => r.text());
        const perSubMeshSettings = !Mesh.isSingleMeshSettings(settings);

        // unfortunate typescript shenanigans
        const groupData = perSubMeshSettings ? Mesh.fetchGroupObjData(objText, settings) : Mesh.fetchGroupObjData(objText, settings);

        if (!groupData) throw new Error(`Failed to read OBJ file by group: ${filePath}`);

        const meshes: Record<string, Mesh> = {};
        for (const [name, data] of Object.entries(groupData)) {
            const positions = new Float32Array(data.positions);

            const subSettings = perSubMeshSettings
                ? settings[name] ?? { loadUVs: true, loadNormals: true }
                : settings;

            const indices =
                data.indices.length && subSettings.isIndexed
                    ? new Uint32Array(data.indices)
                    : undefined;

            const normals =
                data.normals.length && subSettings.loadNormals
                    ? new Float32Array(data.normals)
                    : undefined;

            const tangents =
                data.tangents.length && subSettings.calculateTangents
                    ? new Float32Array(data.tangents)
                    : undefined;

            const texcoords =
                data.texcoords?.length && subSettings.loadUVs
                    ? new Float32Array(data.texcoords)
                    : undefined;

            // TODO: Compute bounding boxes per mesh and set initial transform to mimic original offset
            meshes[name] = new Mesh(
                name,
                undefined,
                positions,
                indices,
                normals,
                tangents,
                texcoords,
                subSettings.isDoubleSided
            );
        }

        return meshes;
    }

    public calculateInterleavedArray(): InterleavedBufferInfo {
        const vertexCount = this.vertices.length / 3;

        const hasNormals = !!this.normals;
        const hasTangents = !!this.tangents;
        const hasUV = !!this.texcoords;

        // stride = position (3) + normal (3) + tangent (4) + uv (2)
        const totalNum = 3 + (hasNormals ? 3 : 0) + (hasTangents ? 4 : 0) + (hasUV ? 2 : 0);
        const interleaved = new Float32Array(vertexCount * totalNum);

        const stride = totalNum;
        const pos = this.vertices;
        const norm = this.normals;
        const tan = this.tangents;
        const uv = this.texcoords;

        let pOffset = 0;
        let nOffset = 3;
        let tOffset = hasNormals ? nOffset + 3 : 3;
        let uvOffset = tOffset + (hasTangents ? 4 : 0);

        const offsets = {
            position: pOffset,
            normal: hasNormals ? nOffset : undefined,
            tangent: hasTangents ? tOffset : undefined,
            uv: hasUV ? uvOffset : undefined
        };

        let dst = 0;
        let vi3 = 0, ni3 = 0, ti3 = 0, ui2 = 0;

        for (let i = 0; i < vertexCount; i++, vi3 += 3, ni3 += hasNormals ? 3 : 0, ti3 += hasTangents ? 4 : 0, ui2 += hasUV ? 2 : 0) {
            // Position
            interleaved[dst++] = pos[vi3];
            interleaved[dst++] = pos[vi3 + 1];
            interleaved[dst++] = pos[vi3 + 2];

            // Normal
            if (hasNormals) {
                interleaved[dst++] = norm![ni3];
                interleaved[dst++] = norm![ni3 + 1];
                interleaved[dst++] = norm![ni3 + 2];
            }

            // Tangent
            if (hasTangents) {
                interleaved[dst++] = tan![ti3];
                interleaved[dst++] = tan![ti3 + 1];
                interleaved[dst++] = tan![ti3 + 2];
                interleaved[dst++] = tan![ti3 + 3];
            }

            // UV
            if (hasUV) {
                interleaved[dst++] = uv![ui2];
                interleaved[dst++] = uv![ui2 + 1];
            }
        }

        return {
            array: interleaved,
            stride: stride * 4,
            offsets: {
                position: offsets.position * 4,
                normal: offsets.normal !== undefined ? offsets.normal * 4 : undefined,
                tangent: offsets.tangent !== undefined ? offsets.tangent * 4 : undefined,
                uv: offsets.uv !== undefined ? offsets.uv * 4 : undefined
            }
        };
    }

    public override clone(): Mesh {
        const baseClone = new Mesh();
        baseClone.inheritProperties(this);
        return baseClone;
    }
}
