import {Gradient, makeScene2D, Rect} from '@motion-canvas/2d';
import {createRef, linear} from '@motion-canvas/core';

import catWatermarkImg from '../assets/cat-watermark.png';
import {
  CatWatermarkWall3D,
  type ScrollDirection,
} from '../components/CatWatermarkWall3D';

/**
 * 10-second seamless 3D perspective cat watermark wall animation.
 *
 * Replicates template #12 (`ScrollingHandles3D` / 透视文字墙) from
 * `qc2168/remotion-background-templates`, replacing all text labels with the
 * transparent blue cat watermark sprite.
 */
export const DURATION_SECONDS = 10;

/** 滚动方向开关：'up' = 从下到上，'down' = 从上到下，'right' = 从左到右 */
export const SCROLL_DIRECTION: ScrollDirection = 'right';

/** 滚动速度倍率：0.5 = 慢速，1 = 标准，2 = 双倍速（自动取整周期保证 10 秒无缝循环） */
export const SCROLL_SPEED = 0.5;

export default makeScene2D(function* (view) {
  const wall = createRef<CatWatermarkWall3D>();

  // Deep matte black backdrop matching ScrollingHandles3D
  view.fill('#000000');

  view.add(
    <>
      <CatWatermarkWall3D
        ref={wall}
        src={catWatermarkImg}
        progress={0}
        scrollDirection={SCROLL_DIRECTION}
        speed={SCROLL_SPEED}
        // 3D 视角参数（按用户设定：perspective 2200，仰角 18°，倾角 -16°）
        perspective={2200}
        rotateX={18} // 仰角（建议范围 -60° ~ 60°）
        rotateY={0}
        tilt={-16} // 倾角（建议范围 -30° ~ 30°）
        // 对齐列排布与 10 秒无缝循环参数
        catHeight={82}
        colGap={214}
        rowGap={118}
        rowsPerLoop={13}
        colsPerLoop={7}
        // 平时暗态底亮（0.18）+ 扫光经过时恢复猫咪 100% 原本亮度（sweepIntensity=1.0）
        watermarkOpacity={0.18}
        depthFade={0.18}
        monochrome={false}
        sweepEnabled={true}
        sweepSpeed={1.0} // 单次扫光移动速度倍率 (0.3 ~ 3.0，越大扫过越快)
        sweepIntensity={1.0} // 1.0 = 扫光中心恢复原图 100% 原本亮度（不发白过曝）
        sweepWidth={240} // 扫光宽度 (80 ~ 600 px)
        sweepCycles={2} // 10 秒内扫过次数（整数保证无缝循环）
        sweepAngle={135} // 扫光方向角度（135° = 从右上到左下）
        sweepBeam={0.15} // 轻微背景光带衬托（设为 0 则纯黑底仅点亮猫咪）
      />
      {/* Subtle dark atmospheric vignette around outer horizon/edges */}
      <Rect
        width={1920}
        height={1080}
        fill={
          new Gradient({
            type: 'radial',
            from: [0, 80],
            to: [0, 0],
            fromRadius: 240,
            toRadius: 1220,
            stops: [
              {offset: 0, color: 'rgba(0, 0, 0, 0)'},
              {offset: 0.78, color: 'rgba(0, 0, 0, 0.06)'},
              {offset: 1, color: 'rgba(0, 0, 0, 0.22)'},
            ],
          })
        }
      />
    </>,
  );

  // Constant linear progress 0 -> 1 over exactly 10 seconds for a seamless loop
  yield* wall().progress(1, DURATION_SECONDS, linear);
});
