import { Scene } from "./classes/Scene";
import { Skybox } from "./classes/Skybox";
import {
  Planet,
  NoiseDomainSettings,
  ColorParameters,
  PlanetParameters,
} from "./classes/Planet";
import { RidgeNoise, StandardNoise } from "./classes/HeightmapGenerator";
import { Mesh } from "./classes/Mesh";
import { PBRMesh } from "./classes/PBRMesh";
import { Material } from "./classes/Material";
import { TextureType, Texture } from "./classes/Texture";
import { Shader } from "./classes/Shader";
import { OceanParameters, SphereOcean } from "./classes/SphereOcean";
import { AtmosphereParameters, Atmosphere } from "./classes/Atmosphere";
import { InputService } from "./services/InputService";
import { RunService } from "./services/RunService";
import { LightingService } from "./services/LightingService";
import { GuiService } from "./services/GuiService";
import { Color3, Color4 } from "./classes/Color";
import { Icosphere } from "./classes/Icosphere";
import { SurfaceCamera } from "./classes/SurfaceCamera";
import { FreeCamera } from "./classes/FreeCamera";
import { Plane } from "./classes/Plane";
import { PostProcessingPass, PostProcessor } from "./classes/PostProcessor";

function bindEventsToInputHandler() {
  document.addEventListener("keydown", (e: KeyboardEvent) =>
    InputService.onKeyDown(e),
  );
  document.addEventListener("keyup", (e: KeyboardEvent) =>
    InputService.onKeyUp(e),
  );
  document.addEventListener("mousemove", (e: MouseEvent) =>
    InputService.onMouseMove(e),
  );
  document.addEventListener("pointerlockchange", () =>
    InputService.onPointerLockChange(),
  );
}

type FieldBase<K extends string, T> = {
  key: K;
  label: string;
  defaultValue: T;
};

type SliderField<K extends string> = FieldBase<K, number> & {
  type: "slider";
  min: number;
  max: number;
  step?: number;
};

type ColorField<K extends string> = FieldBase<K, Color3 | Color4> & {
  type: "colorPicker";
};

type NumberInputsField<K extends string> = FieldBase<K, Vector3 | Vector4> & {
  type: "numberInputs";
  count?: number;
  min?: number;
  max?: number;
};

type AnyField<K extends string, T> =
  | SliderField<K>
  | ColorField<K>
  | NumberInputsField<K>
  | (FieldBase<K, T> & { type: "unknown" });

const GuiFieldHandlers = {
  slider: (id: string, field: SliderField<any>, value: number) =>
    GuiService.addSlider(
      id,
      field.min,
      field.max,
      value,
      field.label,
      field.step,
    ),

  colorPicker: (id: string, field: ColorField<any>, value: Color3 | Color4) =>
    GuiService.addColorPicker(id, value, field.label),

  numberInputs: (
    id: string,
    field: NumberInputsField<any>,
    value: Vector3 | Vector4,
  ) =>
    GuiService.addNumberInputs(
      id,
      field.count ?? 3,
      [...value.elements],
      field.label,
    ),
} as const;

function addField(
  guiKey: string,
  field: AnyField<any, any>,
  initialValue: any,
) {
  const handler = (GuiFieldHandlers as any)[field.type];
  if (handler) handler(guiKey, field, initialValue);
}

type PlanetField = AnyField<
  keyof PlanetParameters,
  PlanetParameters[keyof PlanetParameters]
> & {
  section: "Planet Settings";
};

type PlanetColorField = AnyField<
  keyof ColorParameters,
  ColorParameters[keyof ColorParameters]
> & {
  section: "Color Settings" | "Threshold Settings";
};

type OceanField = AnyField<
  keyof OceanParameters,
  OceanParameters[keyof OceanParameters]
> & {
  section: "Ocean Settings";
};

type AtmosphereField = AnyField<
  keyof AtmosphereParameters,
  AtmosphereParameters[keyof AtmosphereParameters]
> & {
  section: "Atmosphere Settings";
};

const PLANET_GUI_FIELDS: PlanetField[] = [
  {
    key: "baseRadius",
    label: "Base Radius",
    section: "Planet Settings",
    defaultValue: 0.315,
    type: "slider",
    min: 0.0,
    max: 5.0,
  },
  {
    key: "oceanDepthMultiplier",
    label: "Ocean Depth Multiplier",
    section: "Planet Settings",
    defaultValue: 0.85,
    type: "slider",
    min: 0.0,
    max: 10.0,
  },
  {
    key: "oceanFloorDepth",
    label: "Ocean Floor Depth",
    section: "Planet Settings",
    defaultValue: 0.7,
    type: "slider",
    min: 0.0,
    max: 1.0,
  },
  {
    key: "oceanFloorSmoothing",
    label: "Ocean Floor Smoothing",
    section: "Planet Settings",
    defaultValue: 0.9,
    type: "slider",
    min: 0.0,
    max: 1.0,
  },
  {
    key: "mountainBlend",
    label: "Mountain Blend Mask",
    section: "Planet Settings",
    defaultValue: 0.55,
    type: "slider",
    min: 0.0,
    max: 1.0,
  },
  {
    key: "warpMixScale",
    label: "Warp Mix Scale",
    section: "Planet Settings",
    defaultValue: 0.312,
    type: "slider",
    min: 0.0,
    max: 5.0,
  },
];

const PLANET_COLOR_GUI_FIELDS: PlanetColorField[] = [
  {
    key: "waterLevel",
    label: "Water Level",
    section: "Threshold Settings",
    defaultValue: 0.0,
    type: "slider",
    min: -1.0,
    max: 1.0,
  },

  {
    key: "sandThreshold",
    label: "Sand Threshold",
    section: "Threshold Settings",
    defaultValue: 0.05,
    type: "slider",
    min: -1.0,
    max: 1.0,
  },
  {
    key: "snowThreshold",
    label: "Snow Threshold",
    section: "Threshold Settings",
    defaultValue: 0.68,
    type: "slider",
    min: -1.0,
    max: 1.0,
  },
  {
    key: "rockThreshold",
    label: "Rock Threshold",
    section: "Threshold Settings",
    defaultValue: 0.052,
    type: "slider",
    min: 0.0,
    max: 1.0,
  },
  {
    key: "dirtThreshold",
    label: "Dirt Threshold",
    section: "Threshold Settings",
    defaultValue: 0.021,
    type: "slider",
    min: 0.0,
    max: 1.0,
  },

  {
    key: "grassColor",
    label: "Grass Color",
    section: "Color Settings",
    defaultValue: Color3.fromBytes(66, 201, 71),
    type: "colorPicker",
  },
  {
    key: "dirtColor",
    label: "Dirt Color",
    section: "Color Settings",
    defaultValue: Color3.fromBytes(189, 129, 86),
    type: "colorPicker",
  },
  {
    key: "rockColor",
    label: "Rock Color",
    section: "Color Settings",
    defaultValue: Color3.fromBytes(102, 102, 102),
    type: "colorPicker",
  },
  {
    key: "snowColor",
    label: "Snow Color",
    section: "Color Settings",
    defaultValue: Color3.fromBytes(230, 230, 230),
    type: "colorPicker",
  },
  {
    key: "sandColor",
    label: "Sand Color",
    section: "Color Settings",
    defaultValue: Color3.fromBytes(230, 195, 122),
    type: "colorPicker",
  },
  {
    key: "clayColor",
    label: "Clay Color",
    section: "Color Settings",
    defaultValue: Color3.fromBytes(89, 79, 56),
    type: "colorPicker",
  },
];

const OCEAN_GUI_FIELDS: OceanField[] = [
  {
    key: "depthCoefficient",
    label: "Depth Coefficient",
    section: "Ocean Settings",
    defaultValue: 6.0,
    type: "slider",
    min: 0.0,
    max: 100.0,
  },
  {
    key: "alphaCoefficient",
    label: "Alpha Coefficient",
    section: "Ocean Settings",
    defaultValue: 9.25,
    type: "slider",
    min: 0.0,
    max: 100.0,
  },
  {
    key: "shallowColor",
    label: "Shallow Water Color",
    section: "Ocean Settings",
    defaultValue: Color3.fromBytes(52, 216, 235),
    type: "colorPicker",
  },
  {
    key: "deepColor",
    label: "Deep Water Color",
    section: "Ocean Settings",
    defaultValue: Color3.fromBytes(11, 61, 77),
    type: "colorPicker",
  },

  {
    key: "waveStrength",
    label: "Wave Strength",
    section: "Ocean Settings",
    defaultValue: 0.35,
    type: "slider",
    min: 0.0,
    max: 1.0,
  },
  {
    key: "waveTiling1",
    label: "Wave 1 Tiling",
    section: "Ocean Settings",
    defaultValue: 0.355,
    type: "slider",
    min: 0.0,
    max: 1.0,
  },
  {
    key: "waveSpeed1",
    label: "Wave 1 Speed",
    section: "Ocean Settings",
    defaultValue: 0.3,
    type: "slider",
    min: 0.0,
    max: 2.0,
  },
  {
    key: "waveTiling2",
    label: "Wave 2 Tiling",
    section: "Ocean Settings",
    defaultValue: 0.66,
    type: "slider",
    min: 0.0,
    max: 1.0,
  },
  {
    key: "waveSpeed2",
    label: "Wave 2 Speed",
    section: "Ocean Settings",
    defaultValue: 0.17,
    type: "slider",
    min: 0.0,
    max: 2.0,
  },

  {
    key: "fresnelBias",
    label: "Fresnel Bias",
    section: "Ocean Settings",
    defaultValue: 0.6,
    type: "slider",
    min: 0.0,
    max: 1.0,
  },
  {
    key: "fresnelStrength",
    label: "Fresnel Strength",
    section: "Ocean Settings",
    defaultValue: 0.4,
    type: "slider",
    min: 0.0,
    max: 1.0,
  },
  {
    key: "fresnelShininess",
    label: "Fresnel Shininess",
    section: "Ocean Settings",
    defaultValue: 6.0,
    type: "slider",
    min: 0.0,
    max: 20.0,
  },
  {
    key: "fresnelNormalStrength",
    label: "Fresnel Normal Strength",
    section: "Ocean Settings",
    defaultValue: 1.35,
    type: "slider",
    min: 0.0,
    max: 5.0,
  },

  {
    key: "specularReflectance",
    label: "Specular Reflectance",
    section: "Ocean Settings",
    type: "colorPicker",
    defaultValue: new Color3(1.0, 1.0, 1.0),
  },
  {
    key: "specularNormalStrength",
    label: "Specular Normal Strength",
    section: "Ocean Settings",
    defaultValue: 1.0,
    type: "slider",
    min: 0.0,
    max: 5.0,
  },
  {
    key: "specularShininess",
    label: "Specular Shininess",
    section: "Ocean Settings",
    defaultValue: 72.0,
    type: "slider",
    min: 0.0,
    max: 100.0,
  },
];

const ATMOSPHERE_GUI_FIELDS: AtmosphereField[] = [
  {
    key: "radius",
    label: "Radius",
    section: "Atmosphere Settings",
    defaultValue: 0.535,
    type: "slider",
    min: 0.0,
    max: 5.0,
  },
  {
    key: "densityFalloff",
    label: "Density Falloff",
    section: "Atmosphere Settings",
    defaultValue: 7.0,
    type: "slider",
    min: 0.0,
    max: 10.0,
  },
  {
    key: "densityScale",
    label: "Density Scale",
    section: "Atmosphere Settings",
    defaultValue: 1.75,
    type: "slider",
    min: 0.0,
    max: 5.0,
  },
  {
    key: "scatteringStrength",
    label: "Scattering Strength",
    section: "Atmosphere Settings",
    defaultValue: 12.55,
    type: "slider",
    min: 0.0,
    max: 50.0,
  },
  {
    key: "scatteringWavelengthRed",
    label: "Scattering Wavelength Red",
    section: "Atmosphere Settings",
    defaultValue: 700,
    type: "slider",
    min: 380.0,
    max: 750.0,
  },
  {
    key: "scatteringWavelengthGreen",
    label: "Scattering Wavelength Green",
    section: "Atmosphere Settings",
    defaultValue: 530,
    type: "slider",
    min: 380.0,
    max: 750.0,
  },
  {
    key: "scatteringWavelengthBlue",
    label: "Scattering Wavelength Blue",
    section: "Atmosphere Settings",
    defaultValue: 440,
    type: "slider",
    min: 380.0,
    max: 750.0,
  },
];

type NoiseKeys = keyof StandardNoise | keyof RidgeNoise;
type NoiseInstance = StandardNoise & RidgeNoise;

type NoiseField = AnyField<NoiseKeys, NoiseInstance[NoiseKeys]> & {
  count?: number;
};

const NOISE_GUI_FIELDS: NoiseField[] = [
  {
    key: "numLayers",
    label: "Layers",
    defaultValue: 8,
    type: "slider",
    min: 0,
    max: 10,
    step: 1,
  },
  {
    key: "persistence",
    label: "Persistence",
    defaultValue: 0.4,
    type: "slider",
    min: 0.0,
    max: 1.0,
  },
  {
    key: "lacunarity",
    label: "Lacunarity",
    defaultValue: 1.93,
    type: "slider",
    min: 1.5,
    max: 2.5,
  },
  {
    key: "scale",
    label: "Scale",
    defaultValue: 1.444,
    type: "slider",
    min: 0.0,
    max: 10.0,
  },
  {
    key: "elevation",
    label: "Elevation Multiplier",
    defaultValue: 0.2,
    type: "slider",
    min: 0.0,
    max: 5.0,
  },
  {
    key: "heightOffset",
    label: "Height Offset",
    defaultValue: 0.0,
    type: "slider",
    min: -5.0,
    max: 5.0,
  },
  {
    key: "noiseOffset",
    label: "Seed Offset (x,y,z)",
    defaultValue: new Vector3(3.0, 4.0, 0.0),
    type: "numberInputs",
    count: 3,
    min: -100,
    max: 100,
  },

  {
    key: "power",
    label: "Ridge Power",
    defaultValue: 2.0,
    type: "slider",
    min: 1.0,
    max: 5.0,
  },
  {
    key: "gain",
    label: "Ridge Gain",
    defaultValue: 1.0,
    type: "slider",
    min: 0.0,
    max: 2.0,
  },
  {
    key: "peakSmoothing",
    label: "Peak Smoothing",
    defaultValue: 0.0,
    type: "slider",
    min: 0.0,
    max: 1.0,
  },
];

const NOISE_DOMAIN_CONFIGS: Record<
  keyof NoiseDomainSettings,
  { label: string; type: "StandardNoise" | "RidgeNoise" }
> = {
  continents: { label: "Continents Noise", type: "StandardNoise" },
  mountains: { label: "Mountains Noise (Ridged)", type: "RidgeNoise" },
  mask: { label: "Mask Noise", type: "StandardNoise" },
  warp: { label: "Warp Noise", type: "StandardNoise" },
};

function setupGuiControls(
  planetParams: PlanetParameters,
  colorParams: ColorParameters,
  oceanParams: OceanParameters,
  atmosphereParams: AtmosphereParameters,
  noiseDomains: NoiseDomainSettings,
  regenerateAtmosphereCallback: () => void,
  regeneratePlanetCallback: () => void,
) {
  let currentSection = "";

  PLANET_GUI_FIELDS.forEach((field) => {
    if (field.section !== currentSection) {
      GuiService.addSection(field.section);
      currentSection = field.section;
    }
    addField(
      field.key,
      field,
      planetParams[field.key as keyof PlanetParameters] ?? field.defaultValue,
    );
    GuiService.onChange(field.key, regeneratePlanetCallback);
  });

  PLANET_COLOR_GUI_FIELDS.forEach((field) => {
    if (field.section !== currentSection) {
      GuiService.addSection(field.section);
      currentSection = field.section;
    }
    addField(
      field.key,
      field,
      colorParams[field.key as keyof ColorParameters] ?? field.defaultValue,
    );
  });

  OCEAN_GUI_FIELDS.forEach((field) => {
    if (field.section !== currentSection) {
      GuiService.addSection(field.section);
      currentSection = field.section;
    }
    addField(
      field.key,
      field,
      oceanParams[field.key as keyof OceanParameters] ?? field.defaultValue,
    );
  });

  ATMOSPHERE_GUI_FIELDS.forEach((field) => {
    if (field.section !== currentSection) {
      GuiService.addSection(field.section);
      currentSection = field.section;
    }
    addField(
      field.key,
      field,
      atmosphereParams[field.key as keyof AtmosphereParameters] ??
        field.defaultValue,
    );

    GuiService.onChange(field.key, regenerateAtmosphereCallback);
  });

  for (const domainKey in NOISE_DOMAIN_CONFIGS) {
    const info = NOISE_DOMAIN_CONFIGS[domainKey as keyof NoiseDomainSettings];
    GuiService.addSection(info.label);

    NOISE_GUI_FIELDS.forEach((field) => {
      const noiseInstance =
        noiseDomains[domainKey as keyof NoiseDomainSettings];

      if ((noiseInstance as any)[field.key] !== undefined) {
        const guiKey = `${domainKey}_${field.key}`;
        addField(
          guiKey,
          field,
          noiseInstance[field.key as keyof StandardNoise] ?? field.defaultValue,
        );

        GuiService.onChange(guiKey, regeneratePlanetCallback);
      }
    });
  }
}

function updateFromGui(
  planetParams: PlanetParameters,
  colorParams: ColorParameters,
  oceanParams: OceanParameters,
  atmosphereParams: AtmosphereParameters,
  noiseDomains: NoiseDomainSettings,
) {
  const handleFields = (fields: any[], params: any) => {
    fields.forEach((field) => {
      const value = GuiService.getValue(field.key);
      if (value === undefined) return;

      if (field.type === "slider") params[field.key] = value as number;
      if (field.type === "colorPicker") params[field.key] = value as Color3;
      if (field.type === "numberInputs")
        params[field.key] =
          (value as number[]).length === 3
            ? new Vector3(value as number[])
            : new Vector4(value as number[]);
    });
  };

  handleFields(PLANET_GUI_FIELDS, planetParams);
  handleFields(PLANET_COLOR_GUI_FIELDS, colorParams);
  handleFields(OCEAN_GUI_FIELDS, oceanParams);
  handleFields(ATMOSPHERE_GUI_FIELDS, atmosphereParams);

  oceanParams.radius = planetParams.baseRadius + colorParams.waterLevel;
  atmosphereParams.planetRadius = planetParams.baseRadius;
  atmosphereParams.oceanRadius = oceanParams.radius;

  /*
  PLANET_GUI_FIELDS.forEach((field) => {
    const value = GuiService.getValue(field.key);
    if (value === undefined) return;

    if (field.type === "slider")
      (planetParams as any)[field.key] = value as number;
    if (field.type === "colorPicker")
      (planetParams as any)[field.key] = value as Color3;
  });

  PLANET_COLOR_GUI_FIELDS.forEach((field) => {
    const value = GuiService.getValue(field.key);
    if (value === undefined) return;

    if (field.type === "slider")
      (colorParams as any)[field.key] = value as number;
    if (field.type === "colorPicker")
      (colorParams as any)[field.key] = value as Color3;
  });

  OCEAN_GUI_FIELDS.forEach((field) => {
    const value = GuiService.getValue(field.key);
    if (value === undefined) return;

    if (field.type === "slider")
      (oceanParams as any)[field.key] = value as number;
    if (field.type === "colorPicker")
      (oceanParams as any)[field.key] = value as Color3;
  });

  ATMOSPHERE_GUI_FIELDS.forEach((field) => {
    const value = GuiService.getValue(field.key);
    if (value === undefined) return;

    if (field.type === "slider")
      (atmosphereParams as any)[field.key] = value as number;
  });*/

  for (const domainKey in NOISE_DOMAIN_CONFIGS) {
    const noiseInstance = noiseDomains[domainKey as keyof NoiseDomainSettings];
    NOISE_GUI_FIELDS.forEach((field) => {
      const guiKey = `${domainKey}_${field.key}`;
      const value = GuiService.getValue(guiKey);
      if (value === undefined) return;

      if (field.type === "numberInputs")
        (noiseInstance as any)[field.key] = new Vector3(value as number[]);
      if (field.type === "slider")
        (noiseInstance as any)[field.key] = value as number;
    });
  }
}

async function loadSkybox(gl: WebGLRenderingContext, scene: Scene) {
  const skybox = await Skybox.initialize(gl, {
    back: "./resources/skybox/nz.png",
    bottom: "./resources/skybox/ny.png",
    front: "./resources/skybox/pz.png",
    left: "./resources/skybox/nx.png",
    right: "./resources/skybox/px.png",
    top: "./resources/skybox/py.png",
  });

  if (!skybox) {
    return;
  }

  LightingService.setGlobalSkybox(skybox);

  RunService.bind((dt: number) => {
    scene.renderer.submit({
      mesh: skybox.mesh,
      material: skybox.material,
    });
  });
}

function computeLookAtMatrix(planetCenter: Vector3, targetPosition: Vector3) {
  const U_radial = targetPosition.add(planetCenter.scaled(-1)).normalize();
  const absX = Math.abs(U_radial.elements[0]);
  const absY = Math.abs(U_radial.elements[1]);
  const absZ = Math.abs(U_radial.elements[2]);

  let initialTangent: Vector3;
  if (absX < absY && absX < absZ) {
    initialTangent = new Vector3(1, 0, 0);
  } else if (absY < absZ) {
    initialTangent = new Vector3(0, 1, 0);
  } else {
    initialTangent = new Vector3(0, 0, 1);
  }

  let R_tangent = U_radial.cross(initialTangent).normalize();
  const F_tangent = R_tangent.cross(U_radial).normalize();

  const lookTarget = targetPosition.add(F_tangent);
  const lookUp = U_radial;

  return new Matrix4().setLookAt(targetPosition, lookTarget, lookUp).invert();
}

async function loadPlanet(gl: WebGLRenderingContext, scene: Scene) {
  const getInitialParams = <
    T extends
      | PlanetParameters
      | ColorParameters
      | OceanParameters
      | AtmosphereParameters
      | NoiseInstance,
  >(
    fields:
      | NoiseField[]
      | PlanetField[]
      | PlanetColorField[]
      | AtmosphereField[]
      | OceanField[],
  ): T => {
    const params: Partial<Record<string, any>> = {};
    fields.forEach((field) => {
      (params as any)[field.key] = field.defaultValue;
    });
    return params as T;
  };

  const planetParams = getInitialParams<PlanetParameters>(PLANET_GUI_FIELDS);
  const colorParams = getInitialParams<ColorParameters>(
    PLANET_COLOR_GUI_FIELDS,
  );
  const oceanParams = getInitialParams<OceanParameters>(OCEAN_GUI_FIELDS);
  const atmosphereParams = getInitialParams<AtmosphereParameters>(
    ATMOSPHERE_GUI_FIELDS,
  );
  const defaultNoise = getInitialParams<NoiseInstance>(NOISE_GUI_FIELDS);

  let noiseDomains: NoiseDomainSettings = {
    continents: Object.assign(new StandardNoise(), defaultNoise, {
      numLayers: 8,
      persistence: 0.464,
      lacunarity: 1.945,
      scale: 6.17,
      elevation: 0.75,
      heightOffset: 0.0,
      noiseOffset: new Vector3(3.0, 4.0, 0.0),
    }),
    mountains: Object.assign(new RidgeNoise(), defaultNoise, {
      numLayers: 5,
      scale: 3.251,
      persistence: 0.884,
      lacunarity: 1.95,
      elevation: 3.127,
      power: 3.068,
      gain: 1.167,
      peakSmoothing: 0.0,
    }),
    mask: Object.assign(new StandardNoise(), defaultNoise, {
      numLayers: 3,
      persistence: 0.436,
      lacunarity: 2.006,
      scale: 1.444,
      elevation: 0.2,
    }),
    warp: Object.assign(new StandardNoise(), defaultNoise, {
      numLayers: 3,
      persistence: 0.392,
      lacunarity: 1.942,
      scale: 5.336,
      elevation: 3.335,
      heightOffset: 0.03,
      noiseOffset: new Vector3(0.0, 2.0, 0.0),
    }),
  };

  setupGuiControls(
    planetParams,
    colorParams,
    oceanParams,
    atmosphereParams,
    noiseDomains,
    () => {
      atmospherePass.updateParameters(gl, atmosphereParams);
    },
    () => {
      planet.regeneratePlanet(gl, noiseDomains, planetParams);
    },
  );

  const planet = await Planet.initialize(
    gl,
    "Earth",
    8,
    noiseDomains,
    planetParams,
    colorParams,
  );
  const planetScale = 20.0;

  planet.sphere.setTransform(
    new Matrix4()
      .setTranslate(0, 0, 0)
      .scale(planetScale, planetScale, planetScale),
  );

  oceanParams.scale = planetScale;
  oceanParams.center = new Vector3(
    planet.sphere.transform.elements[12],
    planet.sphere.transform.elements[13],
    planet.sphere.transform.elements[14],
  );
  oceanParams.radius = planetParams.baseRadius + colorParams.waterLevel;

  atmosphereParams.planetCenter = oceanParams.center;
  atmosphereParams.planetRadius = planetParams.baseRadius;
  atmosphereParams.oceanRadius = oceanParams.radius;
  atmosphereParams.scale = planetScale;
  atmosphereParams.lookupTextureSize = 1024;

  const atmospherePass = await Atmosphere.initialize(gl, atmosphereParams);
  const sphereOceanPass = await SphereOcean.initialize(
    gl,
    atmospherePass,
    oceanParams,
  );

  scene.postProcessor.addPostProcessing(sphereOceanPass);
  scene.postProcessor.addPostProcessing(atmospherePass);

  const defaultCamera = scene.camera;
  const surfaceCamera = new SurfaceCamera(planet, undefined, false);

  let isSpacePressed = false;

  const flagShader = await Shader.fromFiles(
    gl,
    "./src/shaders/untextured/vert.glsl",
    "./src/shaders/untextured/frag.glsl",
  );
  const flagMesh = await Mesh.loadSingleMesh("./resources/flag.obj", {
    loadNormals: true,
    loadUVs: true,
    isIndexed: true,
  });
  const flagMat = new Material(flagShader!, {
    diffuse: new Color3(0.5, 0.5, 0.5),
    specular: new Color3(1.0, 1.0, 1.0),
    shininess: 32,
  });

  const wavingFlagShader = await Shader.fromFiles(
    gl,
    "./src/shaders/waving_flag/vert.glsl",
    "./src/shaders/waving_flag/frag.glsl",
  );
  const wavingFlagMesh = new Plane("Flag", 30, 60, true);
  const flagTexture = new Texture(gl, TextureType.Texture2D);
  await flagTexture.load2D("./resources/flagtext.png", false);
  const wavingFlagMat = new Material(wavingFlagShader!, {
    diffuse: flagTexture,
    specular: new Color3(0.0, 0.0, 0.0),
    shininess: 2,
  });

  wavingFlagMesh.setTransform(
    new Matrix4().setScale(1.5, 1, 1).rotate(90, 1, 0, 0).translate(45, 115, 0),
  );
  wavingFlagMesh.setParent(flagMesh);

  const satelite = await PBRMesh.loadPBRMeshByGroup(
    gl,
    "./resources/satellite/satellite.obj",
    {
      Antenna_Cube: {
        albedo: "./resources/satellite/Antenna_BaseColor.jpg",
        normal: "./resources/satellite/Antenna_Normal.jpg",
        orm: "./resources/satellite/Antenna_ORM.png",
      },
      "Satelite_Cylinder.004": {
        albedo: "./resources/satellite/Satelite_BaseColor.jpg",
        normal: "./resources/satellite/Satelite_Normal.jpg",
        orm: "./resources/satellite/Satelite_orm.png",
      },
      "Pinos_Cylinder.002": {
        albedo: "./resources/satellite/Pinos_BaseColor.jpg",
        normal: "./resources/satellite/Pinos_Normal.jpg",
        orm: "./resources/satellite/Pinos_orm.png",
      },
      "Placas_Cylinder.001": {
        albedo: "./resources/satellite/Placas_BaseColor.jpg",
        normal: "./resources/satellite/Placas_Normal.jpg",
        orm: "./resources/satellite/Placas_orm.png",
      },
      Couro_Cylinder: {
        albedo: "./resources/satellite/Couro_BaseColor.jpg",
        normal: "./resources/satellite/Couro_Normal.jpg",
        orm: "./resources/satellite/Couro_orm.png",
      },
    },
    {
      vertex: "./src/shaders/pbr/vert.glsl",
      fragment: "./src/shaders/pbr/frag.glsl",
    },
    {
      loadUVs: true,
      loadNormals: true,
      calculateTangents: true,
      isIndexed: true,
    },
  );

  const boatShader = await Shader.fromFiles(
    gl,
    "./src/shaders/untextured/vert.glsl",
    "./src/shaders/untextured/frag.glsl",
  );
  const boatMesh = await Mesh.loadSingleMesh("./resources/boat.obj", {
    loadNormals: true,
    loadUVs: true,
    isIndexed: true,
  });
  const boatMaterial = new Material(boatShader!, {
    diffuse: Color3.fromBytes(199, 12, 56),
    specular: Color3.fromBytes(255, 255, 255),
    shininess: 24,
  });

  let t = 0.0;

  if (defaultCamera instanceof FreeCamera) {
    defaultCamera.addFocusTarget(boatMesh);
    defaultCamera.addFocusTarget(satelite["Satelite_Cylinder.004"]);
    defaultCamera.addFocusTarget(flagMesh);
    defaultCamera.addFocusTarget(wavingFlagMesh);
  }

  RunService.bind((dt: number) => {
    updateFromGui(
      planetParams,
      colorParams,
      oceanParams,
      atmosphereParams,
      noiseDomains,
    );

    planet.setPlanetColors(colorParams);
    sphereOceanPass.updateParameters(oceanParams);

    const planetCenter = oceanParams.center;
    {
      // compute flag position (took me too long to realize lookat is inverted)
      const flagPosition = planet.getHighestPoint();

      const mat = computeLookAtMatrix(planetCenter, flagPosition).multiply(
        new Matrix4().setScale(0.005, 0.005, 0.005),
      );

      flagMesh.setTransform(mat);
    }
    {
      // compute boat position
      const groundPosition = planet.getLowestPoint(); // Point on the surface/terrain
      const directionVector = groundPosition
        .add(planetCenter.scaled(-1))
        .normalize();
      const oceanRadius = oceanParams.scale * oceanParams.radius - 0.007;

      const boatPosition = planetCenter.add(
        directionVector.scaled(oceanRadius),
      );
      const mat = computeLookAtMatrix(planetCenter, boatPosition).multiply(
        new Matrix4().setScale(0.01, 0.01, 0.01),
      );

      boatMesh.setTransform(mat);
    }
    const satelliteMat = (() => {
      // compute satellite position
      const planetCenter = oceanParams.center;
      const orbitRadius = planetParams.baseRadius * planetScale * 1.1;
      const pitchAngle = 0;
      const yawAngle = Math.PI * t * 0.03;

      const P1_local = new Vector3(
        Math.cos(pitchAngle) * Math.sin(yawAngle),
        Math.sin(pitchAngle),
        Math.cos(pitchAngle) * Math.cos(yawAngle),
      )
        .normalize()
        .scaled(orbitRadius);
      const satellitePosition =
        planet.sphere.transform.multiplyVector3(P1_local);

      const DELTA_YAW = 0.01;
      const P2_local = new Vector3(
        Math.cos(pitchAngle) * Math.sin(yawAngle + DELTA_YAW),
        Math.sin(pitchAngle),
        Math.cos(pitchAngle) * Math.cos(yawAngle + DELTA_YAW),
      )
        .normalize()
        .scaled(orbitRadius);
      const P2_world = planet.sphere.transform.multiplyVector3(P2_local);

      const U_radial = satellitePosition
        .add(planetCenter.scaled(-1))
        .normalize();
      let F_tangent = P2_world.add(satellitePosition.scaled(-1));

      if (F_tangent.magnitude() < 0.00001) {
        F_tangent = new Vector3(0, 0, 1);
      } else {
        F_tangent.normalize();
      }

      const satelliteLookTarget = satellitePosition.add(F_tangent);
      const orientationMatrix = new Matrix4()
        .lookAt(satellitePosition, satelliteLookTarget, U_radial)
        .invert()
        .multiply(new Matrix4().setRotate(-90, 0, 0, 1))
        .scale(0.1, 0.1, 0.1);

      return orientationMatrix;
    })();

    scene.renderer.submit({
      mesh: planet.sphere,
      material: planet.material,
    });

    scene.renderer.submit({
      mesh: flagMesh,
      material: flagMat,
    });

    scene.renderer.submit({
      mesh: wavingFlagMesh,
      material: wavingFlagMat,
    });

    for (const mesh in satelite) {
      satelite[mesh].setTransform(satelliteMat);
      scene.renderer.submit({
        mesh: satelite[mesh],
        material: satelite[mesh].material,
      });
    }

    scene.renderer.submit({
      mesh: boatMesh,
      material: boatMaterial,
    });

    if (InputService.isKeyPressed(" ")) {
      if (!isSpacePressed) {
        isSpacePressed = true;

        if (defaultCamera.isEnabled()) {
          defaultCamera.setEnabled(false);
          surfaceCamera.setEnabled(true);
          surfaceCamera.setPosition(new Vector3(defaultCamera.getPosition()));
          scene.setCamera(surfaceCamera);
        } else {
          defaultCamera.setEnabled(true);
          surfaceCamera.setEnabled(false);
          scene.setCamera(defaultCamera);
        }
      }
    } else {
      isSpacePressed = false;
    }

    t += dt;
  });
}

async function loadPBRMesh(gl: WebGLRenderingContext, scene: Scene) {
  const skybox = await Skybox.initialize(gl, {
    back: "./resources/skybox/nz.png",
    bottom: "./resources/skybox/ny.png",
    front: "./resources/skybox/pz.png",
    left: "./resources/skybox/nx.png",
    right: "./resources/skybox/px.png",
    top: "./resources/skybox/py.png",
  });

  const dagger = await PBRMesh.loadSinglePBRMesh(
    gl,
    "./resources/dagger/Dagger.obj",
    {
      albedo: "./resources/dagger/Dagger_low_DefaultMaterial_BaseColor.png",
      normal: "./resources/dagger/Dagger_low_DefaultMaterial_Normal.png",
      orm: "./resources/dagger/Dagger_low_DefaultMaterial_OcclusionRoughnessMetallic.png",
    },
    {
      vertex: "./src/shaders/pbr/vert.glsl",
      fragment: "./src/shaders/pbr/frag.glsl",
    },
    {
      loadUVs: true,
      loadNormals: true,
      calculateTangents: true,
      isIndexed: true,
    },
  );

  const coffeecup = await PBRMesh.loadSinglePBRMesh(
    gl,
    "./resources/coffeecup/cup.obj",
    {
      albedo: "./resources/coffeecup/Base_color.png",
      normal: "./resources/coffeecup/normal.png",
      orm: "./resources/coffeecup/orm.png",
    },
    {
      vertex: "./src/shaders/pbr/vert.glsl",
      fragment: "./src/shaders/pbr/frag.glsl",
    },
    {
      loadUVs: true,
      loadNormals: true,
      calculateTangents: true,
      isIndexed: true,
    },
  );

  coffeecup.setTransform(new Matrix4().translate(20, 0, 0).scale(4, 4, 4));

  RunService.bind((dt) => {
    scene.renderer.submit({
      mesh: dagger,
      material: dagger.material,
    });

    scene.renderer.submit({
      mesh: coffeecup,
      material: coffeecup.material,
    });

    if (skybox) {
      scene.renderer.submit({
        mesh: skybox.mesh,
        material: skybox.material,
      });
    }
  });
}

function initializeLighting() {
  LightingService.setSunDirection(new Vector3(0, 0, -1));
  LightingService.setSunColor(new Color3(1.0, 1.0, 1.0));
  LightingService.setAmbientLight(new Color3(0.01, 0.01, 0.01));
}

function main() {
  const canvas = document.getElementById("canvas") as HTMLCanvasElement;

  function resizeCanvas() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  const gl = getWebGLContext(canvas, false);

  if (!gl) {
    return;
  }

  const ext = gl.getExtension("OES_element_index_uint");
  if (!ext) {
    console.warn(
      "OES_element_index_uint extension is required but not supported/enabled.",
    );
  }
  const floatExt = gl.getExtension("OES_texture_float");
  if (!floatExt) {
    console.warn(
      "OES_texture_float extension is required but not supported/enabled.",
    );
  }
  const texFloatExt = gl.getExtension("OES_texture_float_linear");
  if (!texFloatExt) {
    console.warn(
      "OES_texture_float_linear extension is required but not supported/enabled.",
    );
  }
  const drawBuffersExt = gl.getExtension("WEBGL_draw_buffers");
  if (!drawBuffersExt) {
    console.error(
      "WEBGL_draw_buffers extension required for Multiple Render Targets.",
    );
  }
  const floatFBOExt = gl.getExtension("WEBGL_color_buffer_float");
  if (!floatFBOExt) {
    throw new Error(
      "Cannot generate heightmap: required WEBGL_color_buffer_float extension is absent for FBO attachments",
    );
  }
  const depthTexExt = gl.getExtension("WEBGL_depth_texture");
  if (!depthTexExt) {
    throw new Error(
      "Cannot render postprocessing effects without depth texture extension",
    );
  }

  const defaultCamera = new FreeCamera();
  const scene = new Scene(gl, canvas, defaultCamera);

  initializeLighting();
  loadSkybox(gl, scene).then(() => {
    loadPlanet(gl, scene);
  });
  bindEventsToInputHandler();

  scene.startRenderLoop();
}

window.addEventListener("load", main);
