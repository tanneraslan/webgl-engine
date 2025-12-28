import { Mesh } from "./Mesh";

export default class FullscreenQuad extends Mesh {
  private static readonly _vertices = new Float32Array([
    -1, 1, -1, -1, -1, -1, 1, -1, -1, 1, 1, -1,
  ]);

  private static readonly _indices = new Uint32Array([0, 1, 2, 0, 2, 3]);

  private static readonly _texcoords = new Float32Array([
    0, 1, 0, 0, 1, 0, 1, 1,
  ]);

  constructor(name: string = "FullscreenQuad") {
    super(
      name,
      undefined,
      FullscreenQuad._vertices,
      FullscreenQuad._indices,
      undefined,
      undefined,
      FullscreenQuad._texcoords,
    );
  }
}
