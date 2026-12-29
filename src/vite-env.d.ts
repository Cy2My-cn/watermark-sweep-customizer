/// <reference types="vite/client" />
/// <reference types="@motion-canvas/core" />
/// <reference types="@motion-canvas/2d" />

declare module '*?scene' {
  import type {FullSceneDescription} from '@motion-canvas/core';
  const scene: FullSceneDescription;
  export default scene;
}
