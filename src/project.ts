import {makeProject} from '@motion-canvas/core';

import catWatermark3D from './scenes/catWatermark3D?scene';

export default makeProject({
  name: 'cat-watermark-3d-wall',
  scenes: [catWatermark3D],
});
