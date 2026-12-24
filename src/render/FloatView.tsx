import { memo } from "react";
import { stack } from "../design/fonts";
import type { Design, Float } from "../model/types";
import { decorate } from "./body";
import { ellipse, line, polygon, random, rect, seedOf, smooth } from "./rough";

const star = (w: number, h: number): [number, number][] => Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, k = i % 2 ? 0.42 : 1; return [w / 2 + (Math.cos(a) * w * k) / 2, h / 2 + (Math.sin(a) * h * k) / 2]; });
export function FloatBody({ f, d, url }: { f: Float; d: Design; url?: string }) {
  const { w, h } = f, r = random(seedOf(f.id)), stroke = f.stroke ?? d.colors.second, sw = f.strokeWidth ?? 2, dash = f.dashed ? `${sw * 3} ${sw * 2.4}` : undefined, fill = f.fill ?? "none", flat = f.sketch === false, box = (kids: React.ReactNode) => <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} overflow="visible" fill="none" stroke={stroke} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash}>{kids}</svg>;
  switch (f.kind) {
    case "rect": return box(<><rect width={w} height={h} fill={fill} stroke={flat ? stroke : "none"} rx={flat ? 4 : 0} />{!flat && <path d={rect(0, 0, w, h, r)} />}</>);
    case "ellipse": return box(<><ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill={fill} stroke={flat ? stroke : "none"} />{!flat && <path d={ellipse(w / 2, h / 2, w / 2, h / 2, r)} />}</>);
    case "star": return box(<><polygon points={star(w, h).join(" ")} fill={fill} stroke={flat ? stroke : "none"} />{!flat && <path d={polygon(star(w, h), r)} />}</>);
    case "bracket": return box(<path d={f.flip ? `M0 0C${w} 0 0 ${h / 2} ${w} ${h / 2}C0 ${h / 2} ${w} ${h} 0 ${h}` : `M${w} 0C0 0 ${w} ${h / 2} 0 ${h / 2}C${w} ${h / 2} 0 ${h} ${w} ${h}`} />);
    case "line": case "arrow": { const [x1, y1, x2, y2] = f.flip ? [0, h, w, 0] : [0, 0, w, h], a = Math.atan2(y2 - y1, x2 - x1), s = 7 + sw * 2.4; return box(<><path d={flat ? `M${x1} ${y1}L${x2} ${y2}` : line(x1, y1, x2, y2, r, 2.2)} />{f.kind === "arrow" && <path strokeDasharray="none" d={`M${x2 - s * Math.cos(a - 0.45)} ${y2 - s * Math.sin(a - 0.45)}L${x2} ${y2}L${x2 - s * Math.cos(a + 0.45)} ${y2 - s * Math.sin(a + 0.45)}`} />}</>); }
    case "highlight": return <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ mixBlendMode: "multiply" }}><path d={`M2 ${h * 0.12}C${w * 0.3} ${h * 0.02} ${w * 0.7} ${h * 0.18} ${w - 1} ${h * 0.08}L${w - 3} ${h * 0.9}C${w * 0.6} ${h} ${w * 0.3} ${h * 0.85} 0 ${h * 0.95}z`} fill={f.fill ?? "#ffe45c"} fillOpacity={0.75} /></svg>;
    case "pen": return box(<path strokeDasharray="none" d={smooth((f.points ?? []).map((v, i) => v * (i % 2 ? h : w)))} />);
    case "image": return url ? <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} draggable={false} /> : <div className="nc-missing">Picture missing</div>;
    default: {
      const text = { fontFamily: stack(f.font ?? d.type.body.font), fontSize: f.size ?? d.type.body.size, color: f.color ?? (f.kind === "marker" ? "#fff" : f.kind === "sticky" ? "#3b3413" : d.colors.ink), lineHeight: 1.35 }, inner = <div className="nc-ftext" data-ftext={f.id} style={text} dangerouslySetInnerHTML={{ __html: decorate(f.html ?? "", d.hand.on ? d.hand : null, f.id) }} />;
      if (f.kind === "sticky") return <div className="nc-sticky" style={{ background: f.fill ?? "#fff08a" }}>{inner}</div>;
      if (f.kind === "marker") return <div className="nc-marker" style={{ background: f.fill ?? d.colors.second, borderRadius: "50%" }}>{inner}</div>;
      if (f.kind === "bubble") return <><svg className="nc-under" width={w} height={h} viewBox={`0 0 ${w} ${h}`} overflow="visible"><path d={`M12 0H${w - 12}Q${w} 0 ${w} 12V${h - 26}Q${w} ${h - 14} ${w - 12} ${h - 14}H${w * 0.36}L${w * 0.18} ${h}L${w * 0.2} ${h - 14}H12Q0 ${h - 14} 0 ${h - 26}V12Q0 0 12 0z`} fill={f.fill ?? "#ffffff"} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} /></svg><div className="nc-bubble">{inner}</div></>;
      return inner;
    }
  }
}
export default memo(function FloatView({ f, d, url, children, ...rest }: { f: Float; d: Design; url?: string } & React.HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={`nc-float ${rest.className ?? ""}`} data-float={f.id} style={{ left: f.x, top: f.y, width: f.w, height: f.h, opacity: f.opacity ?? 1, transform: f.rotation ? `rotate(${f.rotation}deg)` : undefined }}><FloatBody f={f} d={d} url={url} />{children}</div>;
});
