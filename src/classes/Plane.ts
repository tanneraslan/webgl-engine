import { Mesh } from "./Mesh";

export class Plane extends Mesh {
    constructor(name: string = "Plane", div: number, width: number, doubledSided: boolean = false) {
        if (div < 1) div = 1;

        const triangleSide = width / div;
        const half = width / 2;
        const vertices: number[] = [];
        const uvs: number[] = [];
        const indices: number[] = [];

        for (let row = 0; row <= div; row++) {
            for (let col = 0; col <= div; col++) {
                const x = col * triangleSide - half;
                const y = 0.0;
                const z = row * -triangleSide + half;

                vertices.push(x, y, z);
                uvs.push(col / div, row / div);
            }
        }

        const N = div + 1;

        for (let row = 0; row < div; row++) {
            for (let col = 0; col < div; col++) {
                const index = row * N + col;

                const BL = index;
                const BR = index + 1;
                const TL = index + N;
                const TR = index + N + 1;

                indices.push(BL, BR, TL);
                indices.push(BR, TR, TL);
            }
        }

        super(
            name,
            undefined,
            new Float32Array(vertices),
            new Uint32Array(indices),
            undefined,
            undefined,
            new Float32Array(uvs),
            doubledSided
        );
    }
}
