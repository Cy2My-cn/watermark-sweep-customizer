import {defineConfig} from 'vite';
import motionCanvasPlugin from '@motion-canvas/vite-plugin';

const motionCanvas =
  typeof motionCanvasPlugin === 'function'
    ? motionCanvasPlugin
    : (motionCanvasPlugin as unknown as {default: typeof motionCanvasPlugin})
        .default;

export default defineConfig({
  plugins: [motionCanvas()],
});
