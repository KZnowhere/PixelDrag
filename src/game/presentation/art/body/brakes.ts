import type { Look } from "../visualLayout";
const colors = {
  red: { fill:"#ff3329", hi:"#ff9670", palette:[0x991022,0xff3329,0xff9670] },
  yellow: { fill:"#ffcf24", hi:"#fffba8", palette:[0xa55e14,0xffcf24,0xfffba8] },
  blue: { fill:"#338fff", hi:"#87e8ff", palette:[0x162888,0x338fff,0x87e8ff] },
};
export function brakePaint(look:Look) {
  const key=look.body?.calipers;
  return key && key!=="stock" ? colors[key] : undefined;
}
