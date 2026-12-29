import {
  computed,
  initial,
  Node,
  NodeProps,
  nodeName,
  signal,
} from '@motion-canvas/2d';
import {
  DependencyContext,
  DetailedError,
  SignalValue,
  SimpleSignal,
  viaProxy,
} from '@motion-canvas/core';

export type ScrollDirection = 'up' | 'down' | 'right';

export interface CatWatermarkWall3DProps extends NodeProps {
  /** Image URL for the transparent watermark sprite. */
  src: SignalValue<string>;
  /** Normalized loop progress from 0 to 1 over the clip duration. */
  progress?: SignalValue<number>;
  /** 滚动方向：'up' 从下到上，'down' 从上到下，'right' 从左到右（默认 'up'）。 */
  scrollDirection?: SignalValue<ScrollDirection>;
  /** 滚动速度倍率（默认 1.0，例如 0.5 为慢速，2.0 为双倍速）。 */
  speed?: SignalValue<number>;
  /** 是否对速度倍率取整以严格保持首尾帧无缝循环（默认 true）。 */
  seamlessLoop?: SignalValue<boolean>;
  /** CSS-equivalent perspective distance in pixels (reference ScrollingHandles3D: 2200). */
  perspective?: SignalValue<number>;
  /** Pitch angle around X axis in degrees (reference ScrollingHandles3D: 32). */
  rotateX?: SignalValue<number>;
  /** Yaw angle around Y axis in degrees (reference ScrollingHandles3D: 0). */
  rotateY?: SignalValue<number>;
  /** Roll angle around Z axis in degrees (reference ScrollingHandles3D: -10). */
  tilt?: SignalValue<number>;
  /** Watermark height in local plane pixels (width preserves natural aspect ratio). */
  catHeight?: SignalValue<number>;
  /** Horizontal distance between aligned columns in local plane pixels. */
  colGap?: SignalValue<number>;
  /** Vertical distance between rows in local plane pixels. */
  rowGap?: SignalValue<number>;
  /**
   * Integer number of rows scrolled during one full progress cycle (0 -> 1)
   * when moving vertically ('up' / 'down'). Using an integer guarantees a seamless loop.
   */
  rowsPerLoop?: SignalValue<number>;
  /**
   * Integer number of columns scrolled during one full progress cycle (0 -> 1)
   * when moving horizontally ('right'). Using an integer guarantees a seamless loop.
   */
  colsPerLoop?: SignalValue<number>;
  /** 平时未被扫光扫到时的基础暗度/不透明度（默认 0.18，光扫过时恢复至 1.0 原图亮度）。 */
  watermarkOpacity?: SignalValue<number>;
  /** Subtle depth attenuation for distant rows (0 = uniform, 0.25 = gentle depth fade). */
  depthFade?: SignalValue<number>;
  /** Optional monochrome watermark rendering (desaturated silver tint like classic text watermarks). */
  monochrome?: SignalValue<boolean>;
  /** 是否开启从右上到左下的动态扫光效果（默认 true）。 */
  sweepEnabled?: SignalValue<boolean>;
  /** 单次扫光掠过画面的速度倍率（0.3 ~ 3.0，默认 1.0，数值越大单次扫光越快）。 */
  sweepSpeed?: SignalValue<number>;
  /** 扫光还原亮度强度（1.0 = 扫到时刚好恢复原图 100% 亮度，>1.0 叠加额外高光，默认 1.0）。 */
  sweepIntensity?: SignalValue<number>;
  /** 扫光光带基准宽度（像素，80 ~ 600，默认 240）。 */
  sweepWidth?: SignalValue<number>;
  /** 一个完整循环（10 秒）内扫过的次数（整数保证首尾无缝循环，默认 2）。 */
  sweepCycles?: SignalValue<number>;
  /** 扫光移动方向角度（度，0°=左→右，90°=上→下，135°=右上→左下，默认 135）。 */
  sweepAngle?: SignalValue<number>;
  /** 背景体积光束浓度（0 = 仅点亮猫咪无背景光带，默认 0.15）。 */
  sweepBeam?: SignalValue<number>;
  /** Local 3D plane width in pixels (reference ScrollingHandles3D: 3840). */
  planeWidth?: SignalValue<number>;
  /** Local 3D plane height in pixels (reference ScrollingHandles3D: 3840). */
  planeHeight?: SignalValue<number>;
}

const DEG_TO_RAD = Math.PI / 180;

/**
 * Custom Motion Canvas 2D node replicating the 3D perspective scrolling wall
 * (`ScrollingHandles3D` from `qc2168/remotion-background-templates`) with an
 * image watermark replacing all text.
 *
 * Uses the exact analytical Jacobian of the CSS 3D perspective projection
 * (`perspective(d) rotateX(rx) rotateY(ry) rotateZ(tilt)`) so every tiled cat
 * watermark undergoes true 3D foreshortening, keystone convergence, and depth
 * scaling natively on Canvas2D.
 */
@nodeName('CatWatermarkWall3D')
export class CatWatermarkWall3D extends Node {
  private static readonly imagePool: Record<string, HTMLImageElement> = {};
  private monochromeCanvas: HTMLCanvasElement | null = null;
  private monochromeSourceKey = '';
  private shineCanvas: HTMLCanvasElement | null = null;
  private shineSourceKey = '';

  @initial('')
  @signal()
  public declare readonly src: SimpleSignal<string, this>;

  @initial(0)
  @signal()
  public declare readonly progress: SimpleSignal<number, this>;

  @initial('right')
  @signal()
  public declare readonly scrollDirection: SimpleSignal<ScrollDirection, this>;

  @initial(0.5)
  @signal()
  public declare readonly speed: SimpleSignal<number, this>;

  @initial(true)
  @signal()
  public declare readonly seamlessLoop: SimpleSignal<boolean, this>;

  @initial(2200)
  @signal()
  public declare readonly perspective: SimpleSignal<number, this>;

  @initial(18)
  @signal()
  public declare readonly rotateX: SimpleSignal<number, this>;

  @initial(0)
  @signal()
  public declare readonly rotateY: SimpleSignal<number, this>;

  @initial(-16)
  @signal()
  public declare readonly tilt: SimpleSignal<number, this>;

  @initial(82)
  @signal()
  public declare readonly catHeight: SimpleSignal<number, this>;

  @initial(214)
  @signal()
  public declare readonly colGap: SimpleSignal<number, this>;

  @initial(118)
  @signal()
  public declare readonly rowGap: SimpleSignal<number, this>;

  @initial(13)
  @signal()
  public declare readonly rowsPerLoop: SimpleSignal<number, this>;

  @initial(7)
  @signal()
  public declare readonly colsPerLoop: SimpleSignal<number, this>;

  @initial(0.18)
  @signal()
  public declare readonly watermarkOpacity: SimpleSignal<number, this>;

  @initial(0.18)
  @signal()
  public declare readonly depthFade: SimpleSignal<number, this>;

  @initial(false)
  @signal()
  public declare readonly monochrome: SimpleSignal<boolean, this>;

  @initial(true)
  @signal()
  public declare readonly sweepEnabled: SimpleSignal<boolean, this>;

  @initial(1.0)
  @signal()
  public declare readonly sweepSpeed: SimpleSignal<number, this>;

  @initial(1.0)
  @signal()
  public declare readonly sweepIntensity: SimpleSignal<number, this>;

  @initial(240)
  @signal()
  public declare readonly sweepWidth: SimpleSignal<number, this>;

  @initial(2)
  @signal()
  public declare readonly sweepCycles: SimpleSignal<number, this>;

  @initial(135)
  @signal()
  public declare readonly sweepAngle: SimpleSignal<number, this>;

  @initial(0.15)
  @signal()
  public declare readonly sweepBeam: SimpleSignal<number, this>;

  @initial(3840)
  @signal()
  public declare readonly planeWidth: SimpleSignal<number, this>;

  @initial(3840)
  @signal()
  public declare readonly planeHeight: SimpleSignal<number, this>;

  public constructor(props: CatWatermarkWall3DProps) {
    super(props);
  }

  protected override collectAsyncResources(): void {
    super.collectAsyncResources();
    this.image();
  }

  @computed()
  protected image(): HTMLImageElement {
    const rawSrc = this.src();
    let src = '';
    let key = '';

    if (rawSrc) {
      key = viaProxy(rawSrc);
      const url = new URL(key, window.location.origin);
      if (url.origin === window.location.origin) {
        url.searchParams.set('asset-hash', this.view().assetHash());
      }
      src = url.toString();
    }

    let image = CatWatermarkWall3D.imagePool[key];
    if (!image) {
      image = document.createElement('img');
      image.crossOrigin = 'anonymous';
      image.src = src;
      CatWatermarkWall3D.imagePool[key] = image;
    }

    if (!image.complete) {
      DependencyContext.collectPromise(
        new Promise((resolve, reject) => {
          image.addEventListener('load', resolve, {once: true});
          image.addEventListener(
            'error',
            () =>
              reject(
                new DetailedError({
                  message: 'Failed to load watermark image',
                  remarks: `Could not load image from <code>${rawSrc}</code>.`,
                  inspect: this.key,
                }),
              ),
            {once: true},
          );
        }),
      );
    }

    return image;
  }

  private getDrawableSource(image: HTMLImageElement): CanvasImageSource {
    if (!this.monochrome()) {
      return image;
    }

    const sourceKey = `${image.src}:${image.naturalWidth}x${image.naturalHeight}`;
    if (this.monochromeCanvas && this.monochromeSourceKey === sourceKey) {
      return this.monochromeCanvas;
    }

    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.filter = 'grayscale(100%) brightness(1.12) contrast(1.08)';
      ctx.drawImage(image, 0, 0);
    }
    this.monochromeCanvas = canvas;
    this.monochromeSourceKey = sourceKey;
    return canvas;
  }

  private getShineSource(image: HTMLImageElement): CanvasImageSource {
    const sourceKey = `${image.src}:${image.naturalWidth}x${image.naturalHeight}`;
    if (this.shineCanvas && this.shineSourceKey === sourceKey) {
      return this.shineCanvas;
    }

    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.filter = 'brightness(1.8) contrast(1.08) saturate(0.75)';
      ctx.drawImage(image, 0, 0);
      ctx.filter = 'none';
      ctx.globalCompositeOperation = 'source-atop';
      ctx.fillStyle = 'rgba(225, 242, 255, 0.55)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    this.shineCanvas = canvas;
    this.shineSourceKey = sourceKey;
    return canvas;
  }

  protected override draw(context: CanvasRenderingContext2D): void {
    const image = this.image();
    if (!image.complete || image.naturalWidth === 0 || image.naturalHeight === 0) {
      return;
    }

    const drawable = this.getDrawableSource(image);
    const shineDrawable = this.getShineSource(image);
    const viewSize = this.view().size();
    const halfViewW = viewSize.x / 2;
    const halfViewH = viewSize.y / 2;

    const d = Math.max(400, this.perspective());
    const rx = this.rotateX() * DEG_TO_RAD;
    const ry = this.rotateY() * DEG_TO_RAD;
    const rz = this.tilt() * DEG_TO_RAD;

    const cx = Math.cos(rx);
    const sx = Math.sin(rx);
    const cy = Math.cos(ry);
    const sy = Math.sin(ry);
    const cz = Math.cos(rz);
    const sz = Math.sin(rz);

    // First two columns of M = Rx(rx) * Ry(ry) * Rz(rz)
    const m00 = cz * cy;
    const m10 = sz * cx + cz * sy * sx;
    const m20 = sz * sx - cz * sy * cx;

    const m01 = -sz * cy;
    const m11 = cz * cx - sz * sy * sx;
    const m21 = cz * sx + sz * sy * cx;

    const dwDu = -m20 / d;
    const dwDv = -m21 / d;

    const catH = this.catHeight();
    const aspect = image.naturalWidth / image.naturalHeight;
    const catW = catH * aspect;
    const halfCatW = catW / 2;
    const halfCatH = catH / 2;

    const colGap = Math.max(catW * 1.15, this.colGap());
    const rowGap = Math.max(catH * 1.15, this.rowGap());
    // 当仰角较陡（|rotateX| > 35°）时自动扩展局部平面覆盖范围，避免远景边缘出现留黑
    const steepPadding = Math.abs(this.rotateX()) > 35 ? 2800 : 0;
    const halfPlaneW = Math.max(this.planeWidth() / 2, steepPadding);
    const halfPlaneH = Math.max(this.planeHeight() / 2, steepPadding);

    // 沿倾斜平面局部坐标轴无缝循环滚动：
    // 'up' 从下到上 (-Y)，'down' 从上到下 (+Y)，'right' 从左到右 (+X)
    const dir = this.scrollDirection();
    const speed = Math.max(0, this.speed());
    const baseCycles = dir === 'right' ? this.colsPerLoop() : this.rowsPerLoop();
    const effectiveCycles =
      speed === 0
        ? 0
        : this.seamlessLoop()
          ? Math.max(1, Math.round(baseCycles * speed))
          : baseCycles * speed;

    let offsetX = 0;
    let offsetY = 0;
    if (dir === 'right') {
      const rawColCycles = this.progress() * effectiveCycles;
      const fractionalCol = ((rawColCycles % 1) + 1) % 1;
      offsetX = fractionalCol * colGap;
    } else {
      const rawRowCycles = this.progress() * effectiveCycles;
      const fractionalRow = ((rawRowCycles % 1) + 1) % 1;
      offsetY = (dir === 'down' ? 1 : -1) * fractionalRow * rowGap;
    }

    const minCol = Math.floor(-halfPlaneW / colGap) - 2;
    const maxCol = Math.ceil(halfPlaneW / colGap) + 2;
    const minRow = Math.floor(-halfPlaneH / rowGap) - 2;
    const maxRow = Math.ceil(halfPlaneH / rowGap) + 2;

    const baseOpacity = Math.max(0, Math.min(1, this.watermarkOpacity()));
    const depthFade = Math.max(0, Math.min(0.85, this.depthFade()));

    // 动态对角扫光参数（默认 135° 从右上向左下扫过）
    const sweepOn = this.sweepEnabled() && this.sweepIntensity() > 0;
    const sweepCycles = Math.max(1, Math.round(this.sweepCycles()));
    const slotPhase = (((this.progress() * sweepCycles) % 1) + 1) % 1;
    // 按 10 秒基准计算每个周期槽时长，使 sweepSpeed 独立控制单次扫光横跨屏幕的快慢
    const slotSeconds = 10 / sweepCycles;
    const sweepSpeed = Math.max(0.1, this.sweepSpeed());
    const desiredCrossSeconds = 2.2 / sweepSpeed;
    const activeFrac = Math.min(1, desiredCrossSeconds / slotSeconds);
    const sweepPhase = (slotPhase - (0.5 - activeFrac / 2)) / activeFrac;
    const inSweepWindow = sweepPhase > 0 && sweepPhase < 1;

    const sweepRad = this.sweepAngle() * DEG_TO_RAD;
    const sweepNx = Math.cos(sweepRad);
    const sweepNy = Math.sin(sweepRad);
    const widthScale = Math.max(0.25, this.sweepWidth() / 240);
    const coreSigma = 52 * widthScale;
    const haloSigma = 155 * widthScale;
    const bandHalfWidth = 340 * widthScale;
    const cullDist = 480 * widthScale;
    const cornerMax =
      halfViewW * Math.abs(sweepNx) + halfViewH * Math.abs(sweepNy);
    const sweepSpan = cornerMax + bandHalfWidth * 1.35;
    const clampedSweepPhase = Math.max(0, Math.min(1, sweepPhase));
    const beamCenter = -sweepSpan + clampedSweepPhase * (sweepSpan * 2);
    // 仅在单次扫光首尾各 6%（光束完全在画面外）平滑归零，画面内全程保持 1.0 满幅还原原图亮度
    const edgeWindow = inSweepWindow
      ? Math.min(1, Math.min(clampedSweepPhase, 1 - clampedSweepPhase) / 0.06)
      : 0;
    const sweepEdgeFade = edgeWindow * edgeWindow * (3 - 2 * edgeWindow);
    const effectiveSweep =
      sweepOn && inSweepWindow
        ? Math.max(0, this.sweepIntensity()) * sweepEdgeFade
        : 0;
    const beamFactor = Math.max(0, this.sweepBeam()) * 2;

    context.save();
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';

    for (let row = minRow; row <= maxRow; row++) {
      const v = row * rowGap + offsetY;
      for (let col = minCol; col <= maxCol; col++) {
        // Aligned columns (each cat directly below the previous, never staggered)
        const u = col * colGap + offsetX;

        const x2 = m00 * u + m01 * v;
        const y2 = m10 * u + m11 * v;
        const z2 = m20 * u + m21 * v;
        const w = 1 - z2 / d;

        if (w <= 0.18) continue;

        const screenX = x2 / w;
        const screenY = y2 / w;

        const approxRadius = (Math.max(catW, catH) / w) * 0.85 + 32;
        if (
          Math.abs(screenX) > halfViewW + approxRadius ||
          Math.abs(screenY) > halfViewH + approxRadius
        ) {
          continue;
        }

        // Exact analytical Jacobian of screen (X, Y) wrt local plane (u, v)
        const invW2 = 1 / (w * w);
        const a = (m00 * w - x2 * dwDu) * invW2;
        const b = (m10 * w - y2 * dwDu) * invW2;
        const c = (m01 * w - x2 * dwDv) * invW2;
        const dm = (m11 * w - y2 * dwDv) * invW2;

        // Subtle atmospheric depth falloff (closer rows slightly clearer, far rows softer)
        const depthFactor = Math.max(0.45, Math.min(1.15, 1 / w));
        const baseAlpha = Math.max(
          0,
          Math.min(1, baseOpacity * (1 - depthFade + depthFade * depthFactor)),
        );

        // 平时处于较暗状态 (baseAlpha)；当扫光经过时平滑还原至原图 100% 原本亮度 (1.0)
        let lightLevel = 0;
        if (effectiveSweep > 0.005) {
          const proj = screenX * sweepNx + screenY * sweepNy;
          const dist = proj - beamCenter;
          if (Math.abs(dist) < cullDist) {
            const halo = Math.exp(-(dist * dist) / (2 * haloSigma * haloSigma));
            const core = Math.exp(-(dist * dist) / (2 * coreSigma * coreSigma));
            // 中心点 (dist=0) 处 0.32 + 0.68 = 1.0，使 sweepIntensity=1.0 时精准恢复原图 100% 亮度
            const profile = 0.32 * halo + 0.68 * core;
            lightLevel = effectiveSweep * profile;
          }
        }

        const reveal = Math.min(1, lightLevel);
        const extraGlow = Math.max(0, lightLevel - 1);
        const finalAlpha = Math.min(1, baseAlpha + (1 - baseAlpha) * reveal);

        context.save();
        context.transform(a, b, c, dm, screenX, screenY);
        context.globalAlpha = finalAlpha;
        context.drawImage(drawable, -halfCatW, -halfCatH, catW, catH);
        // 仅当光强设为 > 1.0 时才叠加额外过曝高光；<= 1.0 时纯粹还原猫咪原本色彩与亮度
        if (extraGlow > 0.015) {
          context.globalCompositeOperation = 'lighter';
          context.globalAlpha = Math.min(0.75, extraGlow * 0.6);
          context.drawImage(shineDrawable, -halfCatW, -halfCatH, catW, catH);
        }
        context.restore();
      }
    }

    // 叠加柔和的对角体积扫光光束
    if (effectiveSweep > 0.005 && beamFactor > 0.01) {
      const gx0 = sweepNx * (beamCenter - bandHalfWidth);
      const gy0 = sweepNy * (beamCenter - bandHalfWidth);
      const gx1 = sweepNx * (beamCenter + bandHalfWidth);
      const gy1 = sweepNy * (beamCenter + bandHalfWidth);
      const grad = context.createLinearGradient(gx0, gy0, gx1, gy1);
      const outerA = Math.min(0.45, 0.045 * effectiveSweep * beamFactor).toFixed(4);
      const coreA = Math.min(0.65, 0.095 * effectiveSweep * beamFactor).toFixed(4);
      grad.addColorStop(0, 'rgba(130, 190, 255, 0)');
      grad.addColorStop(0.32, `rgba(130, 190, 255, ${outerA})`);
      grad.addColorStop(0.5, `rgba(235, 248, 255, ${coreA})`);
      grad.addColorStop(0.68, `rgba(130, 190, 255, ${outerA})`);
      grad.addColorStop(1, 'rgba(130, 190, 255, 0)');

      context.save();
      context.globalCompositeOperation = 'screen';
      context.fillStyle = grad;
      context.fillRect(-halfViewW, -halfViewH, viewSize.x, viewSize.y);
      context.restore();
    }

    context.restore();
  }
}
