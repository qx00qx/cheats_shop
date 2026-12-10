import type { CSSProperties } from "react";
import "./LayoutSnow.css";

type SnowflakeStyle = CSSProperties & {
  "--snow-drift": string;
  "--snow-duration": string;
  "--snow-opacity": string;
};

const snowflakeStyles: SnowflakeStyle[] = Array.from({ length: 16 }, (_, index) => ({
  left: `${(index * 37 + 8) % 100}%`,
  width: `${2 + (index % 3)}px`,
  height: `${2 + (index % 3)}px`,
  animationDelay: `-${(index * 1.7) % 18}s`,
  "--snow-drift": `${((index * 19) % 81) - 40}px`,
  "--snow-duration": `${16 + (index % 5) * 2}s`,
  "--snow-opacity": `${0.2 + (index % 4) * 0.06}`,
}));

export default function LayoutSnow() {
  return (
    <div className="layout-snow" aria-hidden="true">
      {snowflakeStyles.map((style, index) => (
        <i className="layout-snow__flake" key={index} style={style} />
      ))}
    </div>
  );
}
