import { brush, random, surface } from "./pixels";
export function workshop(showroom = false) {
  const ctx = surface(440, 240),
    { rect, line, glow, oval, gradient } = brush(ctx),
    rnd = random(27);
  gradient(0, 145, "#0b1226", "#314469", "#172849");
  for (let x = 0; x < 440; x += 44) {
    rect("#0e1831", x, 0, 2, 143);
    rect("#334668", x + 2, 3, 1, 133);
  }
  rect("#0d1933", 0, 118, 440, 25);
  rect("#ff405c", 0, 114, 440, 3);
  for (let i = 0; i < 20; i++) {
    rect("#16223b", 112, 37 + i * 5, 216, 4);
    rect("#2d405e", 112, 36 + i * 5, 216);
  }
  for (const x of [99, 329]) {
    rect("#091426", x, 0, 12, 146);
    rect("#225293", x + 2, 0, 7, 145);
    rect("#397bca", x + 3, 0, 2, 145);
    rect("#101833", x - 3, 138, 19, 9);
    for (let i = 0; i < 5; i++) line("#efbc43", x + 2, 90 + i * 6, x + 7, 86 + i * 6, 2);
  }
  // Fluorescent rail with a checker band and paired pennants.
  rect("#091330", 0, 22, 440, 7);
  for (let i = 0; i < 27; i++)
    for (let j = 0; j < 2; j++) if ((i + j) % 2) rect("#92b3db", 112 + i * 8, 43 + j * 8, 8, 8);
  for (const x of [56, 220, 384]) {
    rect("#0b1026", x - 55, 16, 110, 7);
    rect("#99def7", x - 48, 20, 96, 3);
    rect("#f6ffff", x - 45, 21, 90);
    glow(x, 23, 95, "#a3e5ff69", 65);
  }
  if (!showroom) {
    for (const x of [8, 348]) {
      rect("#0b1023", x, 44, 82, 46);
      for (let i = 0; i < 9; i++) {
        const y = 50 + rnd(12);
        rect("#8b9db4", x + 6 + i * 8, y, 2, 14);
        rect(i % 2 ? "#dd2247" : "#3266ae", x + 5 + i * 8, y + 13, 4, 8);
        rect("#7187a9", x + 4 + i * 8, y - 2, 6, 4);
      }
    }
    rect("#08142a", 10, 94, 53, 49);
    rect("#de2b56", 13, 96, 47, 45);
    for (let i = 0; i < 6; i++) {
      rect("#85183c", 14, 99 + i * 7, 45, 5);
      rect("#e47578", 19, 99 + i * 7, 33);
    }
    rect("#112038", 70, 106, 96, 5);
    rect("#7186a5", 70, 105, 96, 2);
    for (const x of [72, 158]) rect("#101629", x, 110, 4, 33);
    for (let x = 90; x < 120; x += 6) {
      rect("#8ba3bb", x, 95 - rnd(4), 5, 10);
      rect("#3d506a", x, 100, 5, 5);
    }
    for (let i = 0; i < 4; i++) {
      rect("#070e20", 366, 100 + i * 11, 43, 10);
      for (let x = 369; x < 408; x += 4) line("#20283a", x, 101 + i * 11, x + 2, 108 + i * 11);
    }
    oval("#081122", 347, 126, 17);
    oval("#8baaba", 347, 126, 13);
    oval("#111e36", 347, 126, 11);
    for (let a = 0; a < 6.2; a += 1.05)
      line("#a1b9d5", 347, 126, 347 + Math.sin(a) * 11, 126 + Math.cos(a) * 11, 2);
    rect("#861833", 418, 113, 13, 30);
    rect("#e1314f", 420, 114, 5, 27);
    rect("#111728", 421, 108, 8, 6);
  }
  gradient(144, 96, showroom ? "#436aa1" : "#395073", "#182843", "#07132e");
  for (let y = 144; y < 240; y += 16) rect("#0d193264", 0, y, 440);
  for (let x = -40; x < 500; x += 44) line("#0a102662", x, 144, 220 + (x - 220) * 1.7, 240);
  for (let i = 0; i < 430; i++) rect("#b0ddee14", rnd(440), 144 + rnd(96), rnd(26));
  glow(220, 167, 200, "#94dbff40", 47);
  for (const x of [100, 340]) glow(x, 164, 41, "#8dd6ff47", 105);
  return ctx.canvas;
}
