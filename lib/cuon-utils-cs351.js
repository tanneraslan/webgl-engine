// cuon-utils.js (c) 2012 kanda and matsuda
// last updated by dietrich geisler 2025 with obj loading functions
/**
 * Create a program object and make current
 * @param gl GL context
 * @param {String} vshader a vertex shader program
 * @param {String} fshader a fragment shader program
 * @return {WebGLProgram} the program created
 */
function initShaders(gl, vshader, fshader) {
    let program = createProgram(gl, vshader, fshader);
    if (!program) {
        console.log('Failed to create program');
        return false;
    }

    return program;
}

/**
 * Create the linked program object
 * @param gl GL context
 * @param {String} vshader a vertex shader program
 * @param {String} fshader a fragment shader program
 * @return created program object, or null if the creation has failed
 */
function createProgram(gl, vshader, fshader) {
    // Create shader object
    let vertexShader = loadShader(gl, gl.VERTEX_SHADER, vshader);
    let fragmentShader = loadShader(gl, gl.FRAGMENT_SHADER, fshader);
    if (!vertexShader || !fragmentShader) {
        return null;
    }

    // Create a program object
    let program = gl.createProgram();
    if (!program) {
        return null;
    }

    // Attach the shader objects
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);

    // Link the program object
    gl.linkProgram(program);

    // Check the result of linking
    let linked = gl.getProgramParameter(program, gl.LINK_STATUS);
    if (!linked) {
        let error = gl.getProgramInfoLog(program);
        console.log('Failed to link program: ' + error);
        gl.deleteProgram(program);
        gl.deleteShader(fragmentShader);
        gl.deleteShader(vertexShader);
        return null;
    }
    return program;
}

/**
 * Create a shader object
 * @param gl GL context
 * @param type the type of the shader object to be created
 * @param {String} source shader program
 * @return created shader object, or null if the creation has failed.
 */
function loadShader(gl, type, source) {
    // Create shader object
    let shader = gl.createShader(type);
    if (shader == null) {
        console.log('unable to create shader');
        return null;
    }

    // Set the shader program
    gl.shaderSource(shader, source);

    // Compile the shader
    gl.compileShader(shader);

    // Check the result of compilation
    let compiled = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
    if (!compiled) {
        let error = gl.getShaderInfoLog(shader);
        console.log('Failed to compile shader: ' + error);
        gl.deleteShader(shader);
        return null;
    }

    return shader;
}

/** 
 * Initialize and get the rendering for WebGL
 * @param canvas <canvas> element
 * @param {Boolean} opt_debug flag to initialize the context for debugging
 * @return the rendering context for WebGL
 */
function getWebGLContext(canvas, opt_debug) {
    // Get the rendering context for WebGL
    let gl = WebGLUtils.setupWebGL(canvas);
    if (!gl) return null;

    // if opt_debug is explicitly false, create the context for debugging
    if (arguments.length < 2 || opt_debug) {
        gl = WebGLDebugUtils.makeDebugContext(gl);
    }

    return gl;
}

/**
 * Given the contents of a .obj file and a collection of lists to read results into
 * Populates those lists with positions, normals, and texture coordinates
 *     
 * If the .obj file doesn't contain information for any of these data
 *     then those lists will not be populated
 * @param {String} objstring, the string contents in obj format
 * @param {Number[]} positions, a list to be populated with position information
 * @param {Number[]} normals, a list to be populated with normal information
 * @param {Number[]} texcoords, a list to be populated with texture coordinate information
 * @returns {Number} 1 if the obj string was succesfully read, and 0 otherwise
 */
function readObjFile(objstring, positions, normals = [], texcoords = []) {
    let lines = objstring.split('\n');
    let v = [];
    let vt = [];
    let vn = [];
    let f = [];
    // first read all of the data
    for (const line of lines) {
        // split on whitespace
        sline = line.split(/[ ,]+/);
        if (sline[0] == 'v') {
            v.push(sline.slice(1, 4).map((x) => Number(x)));
        }
        else if (sline[0] == 'vt') {
            vt.push(sline.slice(1, 3).map((x) => Number(x)));
        }
        else if (sline[0] == 'vn') {
            vn.push(sline.slice(1, 4).map((x) => Number(x)));
        }
        else if (sline[0] == 'f') {
            f = f.concat(sline.slice(1, 4));
        }
    }
    // then process each face
    for (const face of f) {
        // see if we are looking for each kind of data
        let vIndex = -1;
        let vtIndex = -1;
        let vnIndex = -1;
        if (face.indexOf('/') > -1) {
            let faceData = face.split('/');
            if (faceData[0] != '') {
                vIndex = Number(faceData[0]) - 1;
            }
            if (faceData[1] != '') {
                vtIndex = Number(faceData[1]) - 1;
            }
            if (faceData[2] != '') {
                vnIndex = Number(faceData[2]) - 1;
            }
        }
        else {
            let index = Number(face) - 1;
            vIndex = index;
            if (vt.length > 0) {
                vtIndex = index;
            }
            if (vn.length > 0) {
                vnIndex = index;
            }
        }
        // add the data to the array, erroring if out of bounds
        if (vIndex > -1) {
            if (vIndex > v.length) {
                console.error(`Face vertex index ${vIndex} missing associated vertex`);
                return 0;
            }
            positions.push(v[vIndex][0]);
            positions.push(v[vIndex][1]);
            positions.push(v[vIndex][2]);
        }
        // repeat for texcoords
        if (vtIndex > -1) {
            if (vtIndex > vt.length) {
                console.error(`Face texture index ${vtIndex} missing associated vertex`);
                return 0;
            }
            texcoords.push(vt[vtIndex][0]);
            // 1 - y for vTexCoords for openGL stuff
            texcoords.push(1 - vt[vtIndex][1]);
        }
        // repeat for normals
        if (vnIndex > -1) {
            if (vnIndex > vn.length) {
                console.error(`Face normal index ${vnIndex} missing associated vertex`);
                return 0;
            }
            normals.push(vn[vnIndex][0]);
            normals.push(vn[vnIndex][1]);
            normals.push(vn[vnIndex][2]);
        }
    }
    return 1;
}

/**
 * Given the contents of a .obj file and a collection of dictionaries to read results into
 * Populates those dictionaries with positions, normals, and texture coordinates
 *     
 * If the .obj file doesn't contain information for any of these data
 *     then those dictionaries will not be populated
 * @param {String} objstring, the string contents in obj format
 * @param {Object} positions, a dictionary to be populated with position information
 * @param {Object} normals, a dictionary to be populated with normal information
 * @param {Object} texcoords, a dictionary to be populated with texture coordinate information
 * @returns {Number} 1 if the obj string was succesfully read, and 0 otherwise
 */
function readObjFileByGroup(objstring, positions, normals = {}, texcoords = {}) {
    let lines = objstring.split('\n');
    let v = [];
    let vt = [];
    let vn = [];
    let f = {};
    let group = "";
    // first read all of the data
    for (const line of lines) {
        // split on whitespace
        sline = line.split(/[ ,]+/)
        if (sline[0] == 'v') {
            v.push(sline.slice(1, 4).map((x) => Number(x)));
        }
        else if (sline[0] == 'vt') {
            vt.push(sline.slice(1, 3).map((x) => Number(x)));
        }
        else if (sline[0] == 'vn') {
            vn.push(sline.slice(1, 4).map((x) => Number(x)));
        }
        else if (sline[0] == 'g') {
            group = sline.slice(1, 2)[0].trim();
        }
        else if (sline[0] == 'f') {
            if (typeof f[group] === 'undefined') {
                f[group] = [];
                positions[group] = [];
                normals[group] = [];
                texcoords[group] = [];
            }
            f[group] = f[group].concat(sline.slice(1, 4));
        }
    }
    // then process each face
    for (const group in f) {
        for (var i = 0; i < f[group].length; i++) {
            const face = f[group][i];
            // see if we are looking for each kind of data
            let vIndex = -1;
            let vtIndex = -1;
            let vnIndex = -1;
            if (face.indexOf('/') > -1) {
                let faceData = face.split('/');
                if (faceData[0] != '') {
                    vIndex = Number(faceData[0]) - 1;
                }
                if (faceData[1] != '') {
                    vtIndex = Number(faceData[1]) - 1;
                }
                if (faceData[2] != '') {
                    vnIndex = Number(faceData[2]) - 1;
                }
            }
            else {
                let index = Number(face) - 1;
                vIndex = index;
                if (vt.length > 0) {
                    vtIndex = index;
                }
                if (vn.length > 0) {
                    vnIndex = index;
                }
            }
            // add the data to the array, erroring if out of bounds
            if (vIndex > -1) {
                if (vIndex > v.length) {
                    console.error(`Face vertex index ${vIndex} missing associated vertex`);
                    return 0;
                }
                positions[group].push(v[vIndex][0]);
                positions[group].push(v[vIndex][1]);
                positions[group].push(v[vIndex][2]);
            }
            // repeat for texcoords
            if (vtIndex > -1) {
                if (vtIndex > vt.length) {
                    console.error(`Face texture index ${vtIndex} missing associated vertex`);
                    return 0;
                }
                // 1 - y for vTexCoords for openGL stuff
                texcoords[group].push(vt[vtIndex][0]);
                texcoords[group].push(1 - vt[vtIndex][1]);
            }
            // repeat for normals
            if (vnIndex > -1) {
                if (vnIndex > vn.length) {
                    console.error(`Face normal index ${vnIndex} missing associated vertex`);
                    return 0;
                }
                normals[group].push(vn[vnIndex][0]);
                normals[group].push(vn[vnIndex][1]);
                normals[group].push(vn[vnIndex][2]);
            }
        }
    }
    return 1;
}

/**
 * a rewritten version of the above to parse by index instead. 
 */
function readObjIndexed(objString, shouldComputeTangents = false) {
    const group = createEmptyGroup(); // { positions: [], normals: [], texcoords: [], tangents: [], indices: [], vertexMap: {} }

    const positions = [];
    const texcoords = [];
    const normals = [];

    const lines = objString.split('\n');

    for (let rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;

        const parts = line.split(/\s+/);
        const type = parts[0];

        switch (type) {
            case 'v':
                positions.push([
                    parseFloat(parts[1]),
                    parseFloat(parts[2]),
                    parseFloat(parts[3])
                ]);
                break;

            case 'vt':
                texcoords.push([
                    parseFloat(parts[1]),
                    parseFloat(parts[2])
                ]);
                break;

            case 'vn':
                normals.push([
                    parseFloat(parts[1]),
                    parseFloat(parts[2]),
                    parseFloat(parts[3])
                ]);
                break;

            case 'f': {
                // Assume triangles only
                for (let i = 1; i <= 3; i++) {
                    const key = parts[i];
                    let index = group.vertexMap[key];

                    if (index === undefined) {
                        const [vStr, vtStr, vnStr] = key.split('/');
                        const vIndex  = parseInt(vStr, 10) - 1;
                        const vtIndex = vtStr ? parseInt(vtStr, 10) - 1 : -1;
                        const vnIndex = vnStr ? parseInt(vnStr, 10) - 1 : -1;

                        const pos = positions[vIndex];
                        group.positions.push(pos[0], pos[1], pos[2]);

                        if (vtIndex >= 0 && texcoords[vtIndex]) {
                            const uv = texcoords[vtIndex];
                            group.texcoords.push(uv[0], uv[1]); // Flip Y for WebGL
                        } else {
                            group.texcoords.push(0, 0);
                        }

                        if (vnIndex >= 0 && normals[vnIndex]) {
                            const n = normals[vnIndex];
                            group.normals.push(n[0], n[1], n[2]);
                        } else {
                            group.normals.push(0, 0, 0);
                        }

                        index = group.nextIndex++;
                        group.vertexMap[key] = index;
                    }

                    group.indices.push(index);
                }
                break;
            }
        }
    }

    if (shouldComputeTangents) {
        group.tangents = computeTangents(group);
    }

    return group;
}

/**
 * Parse an OBJ string into per-group geometry.
 * Each group contains positions, texcoords, normals, indices,
 * and optionally tangents if shouldComputeTangents = true.
 */
function readObjIndexedByGroup(objString, shouldComputeTangents = false) {
    const positionsGlobal = [];
    const texcoordsGlobal = [];
    const normalsGlobal = [];

    const groups = {};
    let currentGroup = 'default';
    groups[currentGroup] = createEmptyGroup();

    const lines = objString.split('\n');
    for (let rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line[0] === '#') continue;

        const parts = line.split(/\s+/);
        const type = parts[0];

        switch (type) {
            case 'v': {
                positionsGlobal.push(parts.slice(1, 4).map(parseFloat));
                break;
            }
            case 'vt': {
                texcoordsGlobal.push(parts.slice(1, 3).map(parseFloat));
                break;
            }
            case 'vn': {
                normalsGlobal.push(parts.slice(1, 4).map(parseFloat));
                break;
            }
            case 'o':
            case 'g': {
                currentGroup = parts[1] || 'default';
                if (!groups[currentGroup]) groups[currentGroup] = createEmptyGroup();
                break;
            }
            case 'f': {
                const g = groups[currentGroup];
                for (let i = 1; i <= 3; i++) {
                    const key = parts[i];
                    let index = g.vertexMap[key];
                    if (index === undefined) {
                        const kv = key.split('/');
                        const vIndex = parseInt(kv[0], 10) - 1;
                        const vtIndex = kv[1] ? parseInt(kv[1], 10) - 1 : -1;
                        const vnIndex = kv[2] ? parseInt(kv[2], 10) - 1 : -1;

                        const pos = positionsGlobal[vIndex];
                        g.positions.push(...pos);

                        if (vtIndex >= 0 && texcoordsGlobal[vtIndex]) {
                            const uv = texcoordsGlobal[vtIndex];
                            g.texcoords.push(uv[0], uv[1]); // Flip Y
                        } else g.texcoords.push(0, 0);

                        if (vnIndex >= 0 && normalsGlobal[vnIndex]) {
                            const n = normalsGlobal[vnIndex];
                            g.normals.push(...n);
                        } else g.normals.push(0, 0, 0);

                        index = g.nextIndex++;
                        g.vertexMap[key] = index;
                    }

                    g.indices.push(index);
                }
                break;
            }
        }
    }

    // Compute tangents/bitangents per group if requested
    if (shouldComputeTangents) {
        for (const [groupName, g] of Object.entries(groups)) {
            g.tangents = computeTangents(g);
        }
    }

    return groups;
}

function createEmptyGroup() {
    return {
        positions: [],
        texcoords: [],
        normals: [],
        indices: [],
        tangents: [],
        vertexMap: Object.create(null),
        nextIndex: 0,
    };
}

function computeTangents(group) {
    const { positions, texcoords, normals, indices } = group;
    const numVerts = positions.length / 3;
    // T1 will hold the summed tangent (T) vector
    const tan1 = Array(numVerts).fill().map(() => [0, 0, 0]);
    // T2 will hold the summed bitangent (B) vector
    const tan2 = Array(numVerts).fill().map(() => [0, 0, 0]);

    for (let i = 0; i < indices.length; i += 3) {
        const i0 = indices[i];
        const i1 = indices[i + 1];
        const i2 = indices[i + 2];

        const p0 = getVec3(positions, i0);
        const p1 = getVec3(positions, i1);
        const p2 = getVec3(positions, i2);

        // Ensure we have texture coordinates for the tangent calculation
        if (texcoords.length < 2 * numVerts) {
            console.error("Cannot compute tangents: Missing texture coordinates.");
            return [];
        }

        const uv0 = getVec2(texcoords, i0);
        const uv1 = getVec2(texcoords, i1);
        const uv2 = getVec2(texcoords, i2);

        const edge1 = subtract3(p1, p0);
        const edge2 = subtract3(p2, p0);
        const deltaUV1 = subtract2(uv1, uv0);
        const deltaUV2 = subtract2(uv2, uv0);

        // Determinant of the UV matrix
        const det = deltaUV1[0] * deltaUV2[1] - deltaUV2[0] * deltaUV1[1];
        const f = det === 0 ? 0.0 : 1.0 / det;

        // T (Tangent) calculation
        const tangent = [
            f * (deltaUV2[1] * edge1[0] - deltaUV1[1] * edge2[0]),
            f * (deltaUV2[1] * edge1[1] - deltaUV1[1] * edge2[1]),
            f * (deltaUV2[1] * edge1[2] - deltaUV1[1] * edge2[2]),
        ];
        
        // B (Bitangent) calculation
        const bitangent = [
            f * (-deltaUV2[0] * edge1[0] + deltaUV1[0] * edge2[0]),
            f * (-deltaUV2[0] * edge1[1] + deltaUV1[0] * edge2[1]),
            f * (-deltaUV2[0] * edge1[2] + deltaUV1[0] * edge2[2]),
        ];

        // Sum T and B for all vertices of the current face
        if (f !== 0) {
            addTo(tan1[i0], tangent);
            addTo(tan1[i1], tangent);
            addTo(tan1[i2], tangent);

            addTo(tan2[i0], bitangent); // <-- NOW ACCUMULATING BITANGENT
            addTo(tan2[i1], bitangent);
            addTo(tan2[i2], bitangent);
        }
    }

    const tangents = [];

    for (let i = 0; i < numVerts; i++) {
        const n = getVec3(normals, i);
        const t = tan1[i]; // Averaged Tangent
        const b = tan2[i]; // Averaged Bitangent
        
        // Gram–Schmidt orthogonalize: T' = normalize(T - N * dot(N, T))
        let tangent = normalize3(subtract3(t, scale3(n, dot3(n, t))));
        
        // Calculate handedness/sign (W component): 
        // W = dot(cross(N, T), B) < 0.0 ? -1.0 : 1.0;
        const handedness = dot3(cross3(n, t), b) < 0.0 ? -1.0 : 1.0;

        // Push T' and the handedness sign (W)
        tangents.push(tangent[0], tangent[1], tangent[2], handedness);
    }

    return tangents;
}

function getVec3(a, i) { return [a[3*i], a[3*i+1], a[3*i+2]]; }
function getVec2(a, i) { return [a[2*i], a[2*i+1]]; }
function subtract3(a, b) { return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
function subtract2(a, b) { return [a[0]-b[0], a[1]-b[1]]; }
function addTo(a, b) { a[0]+=b[0]; a[1]+=b[1]; a[2]+=b[2]; }
function dot3(a, b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
function cross3(a, b){
  return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
}
function scale3(a, s){return [a[0]*s,a[1]*s,a[2]*s];}
function scaleInPlace3(a,s){a[0]*=s;a[1]*=s;a[2]*=s;return a;}
function normalize3(a){const l=Math.hypot(...a);return l>0?[a[0]/l,a[1]/l,a[2]/l]:[0,0,0];}
