import * as THREE from 'three';

export const FONT = '"Pretendard","Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';

export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// 글자 간판. 줄바꿈은 \n, 폭에 맞춰 글자 크기를 줄인다.
export function signTex(text, { w = 512, h = 160, bg = '#f5c518', fg = '#1b1b1b', border = null } = {}) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24); }
    const lines = text.split('\n');
    let size = (h * 0.62) / lines.length;
    g.font = `900 ${size}px ${FONT}`;
    const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    if (widest > w * 0.84) { size *= (w * 0.84) / widest; g.font = `900 ${size}px ${FONT}`; }
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.22));
  });
}

// 기분별 얼굴 (0 평온 → 3 폭발 직전)
export function faceTex(mood) {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = g.fillStyle = '#20160f';
    g.lineCap = 'round'; g.lineWidth = 13;
    const line = (...pts) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
    const dot = (x, y, rr) => { g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill(); };
    if (mood === 0) {
      line(58, 118, 98, 118); line(158, 118, 198, 118);
      g.beginPath(); g.arc(128, 160, 24, 0.2, Math.PI - 0.2); g.stroke();
    } else if (mood === 1) {
      dot(80, 120, 13); dot(176, 120, 13); line(56, 88, 100, 92); line(156, 92, 200, 88); line(102, 186, 154, 186);
    } else if (mood === 2) {
      dot(82, 126, 13); dot(174, 126, 13); line(50, 80, 106, 106); line(206, 80, 150, 106);
      g.beginPath(); g.arc(128, 208, 28, Math.PI + 0.25, -0.25); g.stroke();
    } else {
      line(54, 112, 100, 132, 54, 152); line(202, 112, 156, 132, 202, 152);
      line(44, 72, 108, 102); line(212, 72, 148, 102);
      g.fillRect(84, 174, 88, 42); g.fillStyle = '#fff';
      for (let i = 0; i < 4; i++) { g.fillRect(90 + i * 20, 179, 15, 14); g.fillRect(90 + i * 20, 197, 15, 14); }
    }
  });
}
