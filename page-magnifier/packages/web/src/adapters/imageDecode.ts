import type { PixelImage } from "@pocket-tools/page-magnifier-core";

export const PREVIEW_MAX_EDGE = 1200;

export function canvasToPixelImage(canvas: HTMLCanvasElement): PixelImage {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("无法获取 Canvas 2D 上下文");
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return {
    width: imgData.width,
    height: imgData.height,
    data: imgData.data,
  };
}

export function drawScaledToCanvas(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  maxEdge?: number,
): HTMLCanvasElement {
  let w = srcWidth;
  let h = srcHeight;
  if (maxEdge && Math.max(w, h) > maxEdge) {
    const scale = maxEdge / Math.max(w, h);
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
  }
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("无法创建绘图画布");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, w, h);
  return canvas;
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("图片解码失败，请确认文件未损坏"));
    img.src = url;
  });
}

export interface DecodedSourcePage {
  name: string;
  sourceKind: "image" | "pdf";
  sourcePageNumber?: number;
  originalWidth: number;
  originalHeight: number;
  previewImage: PixelImage;
  previewUrl: string;
  loadFullImage: () => Promise<PixelImage>;
}

export async function decodeImageFile(file: File): Promise<DecodedSourcePage> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objectUrl);
    const originalWidth = img.naturalWidth || img.width;
    const originalHeight = img.naturalHeight || img.height;

    const previewCanvas = drawScaledToCanvas(
      img,
      originalWidth,
      originalHeight,
      PREVIEW_MAX_EDGE,
    );
    const previewImage = canvasToPixelImage(previewCanvas);
    const previewUrl = previewCanvas.toDataURL("image/jpeg", 0.9);

    // Keep lightweight File reference; decode full resolution on demand during export
    const loadFullImage = async (): Promise<PixelImage> => {
      const fullUrl = URL.createObjectURL(file);
      try {
        const fullImg = await loadImageElement(fullUrl);
        const fullCanvas = drawScaledToCanvas(
          fullImg,
          fullImg.naturalWidth || fullImg.width,
          fullImg.naturalHeight || fullImg.height,
        );
        return canvasToPixelImage(fullCanvas);
      } finally {
        URL.revokeObjectURL(fullUrl);
      }
    };

    return {
      name: file.name.replace(/\.[^.]+$/, "") || "未命名图片",
      sourceKind: "image",
      originalWidth,
      originalHeight,
      previewImage,
      previewUrl,
      loadFullImage,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Generate a realistic synthetic sample (exam paper or music score) so users can test
 * the entire workflow immediately with one click.
 */
export async function createDemoSourcePage(
  kind: "exam" | "score",
): Promise<DecodedSourcePage> {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("无法创建示例画布");

  if (kind === "exam") {
    canvas.width = 1240;
    canvas.height = 1754; // A4 portrait at 150 DPI
    ctx.fillStyle = "#ecebe6"; // Slightly grayish scan background
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Dark scanner top/left edge to demonstrate automatic border stripping
    ctx.fillStyle = "#222";
    ctx.fillRect(0, 0, canvas.width, 18);
    ctx.fillRect(0, 0, 14, canvas.height);

    // Binding line on far left
    ctx.strokeStyle = "#888";
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(46, 80);
    ctx.lineTo(46, 1680);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "#1e293b";
    ctx.textAlign = "center";
    ctx.font = "bold 36px 'Microsoft YaHei', sans-serif";
    ctx.fillText("2026 学年第一学期 数学期末模拟试卷（A4 扫描示例）", 630, 120);
    ctx.font = "22px 'Microsoft YaHei', sans-serif";
    ctx.fillStyle = "#475569";
    ctx.fillText("姓名：____________   班级：________   考试时间：90 分钟   满分：100 分", 630, 168);

    ctx.textAlign = "left";
    const questions = [
      "一、选择题（每题 4 分，共 24 分）",
      "1. 已知函数 f(x) = x² - 4x + 3，则该函数在区间 [0, 3] 上的最小值为（   ）",
      "   A. -1        B. 0        C. 1        D. 3",
      "2. 将一张标准 A4 试卷沿水平中缝拆分为两页横向 A4 打印，字号约可等比放大（   ）",
      "   A. 1.00 倍   B. 1.20 倍   C. 1.41 倍   D. 2.00 倍",
      "3. 在平面直角坐标系中，点 P(3, -4) 关于原点的对称点坐标为（   ）",
      "   A. (-3, 4)   B. (3, 4)    C. (-3, -4)  D. (4, -3)",
      "二、填空与计算题（每题 8 分，共 32 分）",
      "4. 计算：√18 + (1/2)⁻¹ - | -2√2 | = ____________ 。",
      "5. 解方程组：2x + y = 7，x - y = 2，解得 x = ____ ，y = ____ 。",
      "6. 某梯形上底为 6 cm，下底为 10 cm，高为 5 cm，其面积为 ______ cm²。",
      "三、综合解答题（共 44 分）",
      "7. 如图所示，已知 △ABC 中 ∠C = 90°，AC = 6，BC = 8，点 D 为斜边 AB 中点。",
      "   （1）求斜边 AB 与中线 CD 的长度；",
      "   （2）若点 E 在 BC 上且 DE ⊥ BC，求 △BDE 的面积。",
      "8. 某商店购进一批文具，每套进价 24 元，按 36 元出售时每天可售出 40 套。",
      "   若每降价 1 元，日销量增加 5 套，问定价为多少元时日利润最大？",
    ];

    let y = 240;
    for (let i = 0; i < questions.length; i++) {
      const line = questions[i]!;
      const isHeading = /^[一二三]、/.test(line);
      if (isHeading && i > 0) y += 28;
      ctx.font = isHeading
        ? "bold 27px 'Microsoft YaHei', sans-serif"
        : "23px 'Microsoft YaHei', sans-serif";
      ctx.fillStyle = isHeading ? "#0f172a" : "#1f2937";
      ctx.fillText(line, 92, y);
      y += isHeading ? 52 : 76;
    }

    // Add a red teacher annotation to test color preservation
    ctx.fillStyle = "#dc2626";
    ctx.font = "bold 28px 'Microsoft YaHei', sans-serif";
    ctx.fillText("★ 重点题型：注意解题步骤！", 760, 1180);
  } else {
    // Tall sheet-music proportion (like 544 x 1024)
    canvas.width = 560;
    canvas.height = 1040;
    ctx.fillStyle = "#f2f1ec";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#18181b";
    ctx.textAlign = "center";
    ctx.font = "bold 28px 'Microsoft YaHei', sans-serif";
    ctx.fillText("牧 歌（葫芦丝简谱示例）", 265, 58);
    ctx.font = "14px 'Microsoft YaHei', sans-serif";
    ctx.fillStyle = "#52525b";
    ctx.fillText("1 = bB  4/4   中速深情", 265, 86);

    ctx.textAlign = "left";
    ctx.fillStyle = "#18181b";
    ctx.font = "bold 17px monospace";
    const bars = [
      "5  6  1· 2 | 3  -  2  1 | 6  5  3  5 | 6  -  -  0 |",
      "1  2  3  5 | 6  5  3  2 | 1  6  5  3 | 5  -  -  0 |",
      "6  1  2  3 | 5  3  2  1 | 2  3  5  6 | 5  -  -  0 |",
      "3  5  6  1 | 2  1  6  5 | 3  5  6  5 | 1  -  -  0 |",
    ];
    for (let row = 0; row < 16; row++) {
      const y = 138 + row * 52;
      ctx.fillText(bars[row % bars.length]!, 34, y);
      // Small underline rhythms
      ctx.fillRect(34, y + 6, 44, 1.5);
      ctx.fillRect(210, y + 6, 44, 1.5);
    }

    // Bottom website watermark (demonstrating manual bottom-crop exclusion)
    ctx.fillStyle = "#94a3b8";
    ctx.font = "12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("www.example-sheetmusic.cn  仅供演示预览", 265, 1022);
  }

  const fullImage = canvasToPixelImage(canvas);
  const previewCanvas = drawScaledToCanvas(
    canvas,
    canvas.width,
    canvas.height,
    PREVIEW_MAX_EDGE,
  );
  const previewImage = canvasToPixelImage(previewCanvas);
  const previewUrl = previewCanvas.toDataURL("image/png");

  return {
    name: kind === "exam" ? "示例：A4 数学试卷" : "示例：葫芦丝曲谱",
    sourceKind: "image",
    originalWidth: canvas.width,
    originalHeight: canvas.height,
    previewImage,
    previewUrl,
    loadFullImage: async () => fullImage,
  };
}
