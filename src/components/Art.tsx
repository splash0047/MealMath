import Svg, { Circle, Path, Rect, G } from "react-native-svg";
import type { Theme } from "../theme";

// Original vector marks. Use the same character across the app icon and budget controls.
export function Mark({ t }: { t: Theme }) {
  return (
    <Svg width={36} height={36} viewBox="0 0 36 36" accessible={false}>
      <Rect width={36} height={36} rx={12} fill={t.hero} />
      <Path d="M6 17h24q-2 11-12 11T6 17Z" fill={t.bright} />
      <Path
        d="M12 13q-2-2 1-5m5 5q-2-2 1-5m5 5q-2-2 1-5"
        fill="none"
        stroke={t.bright}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
      <Path
        d="M16 20l2 2 4-4"
        stroke={t.hero}
        fill="none"
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
export function Bowl({ t, width }: { t: Theme; width: number }) {
  const k = "#162F2B",
    cream = "#FFF4D6";
  return (
    <Svg
      viewBox="0 0 202 150"
      width={width}
      height={(width * 150) / 202}
      accessible={false}
    >
      <Circle cx="108" cy="82" r="61" fill={t.bright} opacity={0.13} />
      <G fill={t.bright}>
        <Path d="M31 35q2 12 11 13-10 2-11 14-2-12-11-14 10-2 11-13M180 77q1 8 8 9-7 1-8 10-2-8-8-10 6-1 8-9M75 12q1 7 7 8-6 1-7 8-2-7-8-8 6-1 8-8" />
        <Circle cx="154" cy="122" r="3" />
        <Circle cx="29" cy="104" r="2" />
        <Circle cx="167" cy="56" r="3" />
      </G>
      <G
        stroke={k}
        strokeWidth="2.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <Path d="M83 48L175 6q6-1 4 5L85 51Z" fill={t.accent} />
        <Path d="M85 51l100-27q6 1 2 6L86 55Z" fill={t.accent} />
        <Path d="M60 84Q36 67 49 51q22 5 24 29" fill="#64B484" />
        <Path d="M60 80Q48 46 73 45L80 82Z" fill="#A7D864" />
        <Path
          d="M85 80Q95 64 89 55T95 42Q103 39 104 49T114 76"
          fill="none"
          stroke="#FFD375"
          strokeWidth="5"
        />
        <Path
          d="M100 80Q110 64 100 55T105 38Q114 36 115 49T124 77"
          fill="none"
          stroke="#FFF0B7"
          strokeWidth="5"
        />
        <Path
          d="M113 77Q117 68 111 56T115 41Q122 40 123 54T133 76"
          fill="none"
          stroke="#F7B959"
          strokeWidth="4"
        />
        <Circle cx="133" cy="70" r="18" fill={cream} />
        <Circle cx="133" cy="70" r="9" fill="#FFAE3D" strokeWidth="0" />
        <Path
          d="M59 83Q59 59 79 64Q91 57 103 67Q119 65 126 83Z"
          fill="#FFCC60"
        />
        <Path
          d="M68 77q9-15 22-4l9 7M82 76q18-16 35 2"
          fill="none"
          strokeWidth="2"
        />
        <Path d="M78 120H130L126 132H83Z" fill={t.accent} />
        <Path d="M43 81Q50 127 103 127Q151 125 159 81Z" fill={t.bright} />
        <Path
          d="M129 119Q148 104 147 84L156 83Q153 109 129 119"
          fill={k}
          opacity={0.13}
          strokeWidth="0"
        />
        <Rect x={39} y={76} width={125} height={10} rx={5} fill={cream} />
        <Path d="M95 108q6 8 13 0" fill="none" strokeWidth="3" />
        <Path d="M81 97v4m40-4v4" strokeWidth="4" />
        <Path d="M70 106h6m51 0h6" stroke="#F18F5F" strokeWidth="4" />
      </G>
    </Svg>
  );
}
