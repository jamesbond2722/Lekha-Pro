/**
 * Exports an inline SVG element to a PNG image via an offscreen canvas.
 * Resolves CSS custom properties (var(--...)) so the PNG matches the active theme.
 */

export async function downloadSvgAsPng(
  svgEl: SVGSVGElement | null,
  fileName: string = 'LekhaPro_Chart.png'
): Promise<boolean> {
  if (!svgEl || typeof document === 'undefined') return false;
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  const rect = svgEl.getBoundingClientRect();
  const width = Math.max(640, Math.round(rect.width || 720));
  const height = Math.max(260, Math.round(rect.height || 300));
  clone.setAttribute('width', String(width));
  clone.setAttribute('height', String(height));

  const styles = getComputedStyle(document.documentElement);
  let serialized = new XMLSerializer().serializeToString(clone);
  serialized = serialized.replace(/var\((--[a-zA-Z0-9-]+)\)/g, (_m, varName: string) => {
    const resolved = styles.getPropertyValue(varName).trim();
    return resolved || 'rgb(51, 65, 85)';
  });

  const bg = styles.getPropertyValue('--surface').trim() || 'rgb(255, 255, 255)';
  const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = (err) => reject(err);
      img.src = url;
    });
    const canvas = document.createElement('canvas');
    canvas.width = width * 2;
    canvas.height = height * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;
    ctx.scale(2, 2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const pngUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = pngUrl;
    a.download = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  } catch {
    return false;
  } finally {
    URL.revokeObjectURL(url);
  }
}
