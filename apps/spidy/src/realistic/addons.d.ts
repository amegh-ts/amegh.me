/* three ships this helper without types */
declare module 'three/examples/jsm/generators/city/CityGeneratorUtils.js' {
  export function bumpNormal(height: import('three/webgpu').Node<'float'>): import('three/webgpu').Node<'vec3'>;
}

declare module 'three/src/renderers/common/GPUTimer.js' {
  export default class GPUTimer {
    constructor(renderer: unknown);
    begin(): void;
    end(): Promise<{delta: number} | null>;
  }
}
