import { Mesh } from "./Mesh";

function getMidpointIndex(
    a: number,
    b: number,
    vertices: Vector3[],
    midpointCache: Map<string, number>
): number {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    if (midpointCache.has(key)) return midpointCache.get(key)!;

    const va = vertices[a];
    const vb = vertices[b];
    const mid = va.add(vb).scaled(0.5).normalize();

    /*new Vector3([
        (va.elements[0] + vb.elements[0]) * 0.5,
        (va.elements[1] + vb.elements[1]) * 0.5,
        (va.elements[2] + vb.elements[2]) * 0.5
    ]).normalize();*/

    const index = vertices.length;
    vertices.push(mid);
    midpointCache.set(key, index);
    return index;
}

export class Icosphere extends Mesh {
    constructor(name: string = "Icosphere", div: number = 2) {
        if (div < 0) div = 0;

        // golden ratio
        const t = (1.0 + Math.sqrt(5.0)) / 2.0;

        const vertices: Vector3[] = [
            new Vector3([-1,  t,  0]).normalize(),
            new Vector3([ 1,  t,  0]).normalize(),
            new Vector3([-1, -t,  0]).normalize(),
            new Vector3([ 1, -t,  0]).normalize(),
            new Vector3([ 0, -1,  t]).normalize(),
            new Vector3([ 0,  1,  t]).normalize(),
            new Vector3([ 0, -1, -t]).normalize(),
            new Vector3([ 0,  1, -t]).normalize(),
            new Vector3([ t,  0, -1]).normalize(),
            new Vector3([ t,  0,  1]).normalize(),
            new Vector3([-t,  0, -1]).normalize(),
            new Vector3([-t,  0,  1]).normalize(),
        ];

        // Base icosahedron faces
        let faces: number[][] = [
            [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
            [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
            [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
            [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]
        ];

        // Subdivide
        for (let i = 0; i < div; i++) {
            const newFaces: number[][] = [];
            const midpointCache = new Map<string, number>();

            for (const f of faces) {
                const [a, b, c] = f;
                const ab = getMidpointIndex(a, b, vertices, midpointCache);
                const bc = getMidpointIndex(b, c, vertices, midpointCache);
                const ca = getMidpointIndex(c, a, vertices, midpointCache);

                newFaces.push([a, ab, ca]);
                newFaces.push([b, bc, ab]);
                newFaces.push([c, ca, bc]);
                newFaces.push([ab, bc, ca]);
            }

            faces = newFaces;
        }

        const flatVerts: number[] = [];
        for (const v of vertices) {
            flatVerts.push(v.elements[0], v.elements[1], v.elements[2]);
        }

        const flatIndices: number[] = [];
        for (const f of faces) {
            flatIndices.push(f[0], f[1], f[2]);
        }

        super(
            name,
            undefined,
            new Float32Array(flatVerts),
            new Uint32Array(flatIndices),
        );
    }
}
