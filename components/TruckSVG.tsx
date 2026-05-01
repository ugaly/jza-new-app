import { G, Path, Svg } from "react-native-svg";

interface TruckSVGProps {
  size?: number;
  color?: string;
  /**
   * Static heading in degrees for non-animated use (e.g. boss fleet markers).
   * For the driver live marker, rotate the PARENT View with an Animated.Value instead.
   * 0 = front pointing up (north), 90 = east, 180 = south, 270 = west.
   */
  heading?: number;
}

/**
 * Top-down truck SVG. Front of vehicle faces the TOP (y=0 direction).
 */
export function TruckSVG({ size = 24, color = "#FFFFFF", heading = 0 }: TruckSVGProps) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 47.032 47.032"
      style={heading !== 0 ? { transform: [{ rotate: `${heading}deg` }] } : undefined}
    >
      <G fill={color}>
        <Path d="M29.395,0H17.636c-3.117,0-5.643,3.467-5.643,6.584v34.804c0,3.116,2.526,5.644,5.643,5.644h11.759c3.116,0,5.644-2.527,5.644-5.644V6.584C35.037,3.467,32.511,0,29.395,0z M34.05,14.188v11.665l-2.729,0.351v-4.806L34.05,14.188z M32.618,10.773c-1.016,3.9-2.219,8.51-2.219,8.51H16.631l-2.222-8.51C14.41,10.773,23.293,7.755,32.618,10.773z M15.741,21.713v4.492l-2.73-0.349V14.502L15.741,21.713z M13.011,37.938V27.579l2.73,0.343v8.196L13.011,37.938z M14.568,40.882l2.218-3.336h13.771l2.219,3.336H14.568z M31.321,35.805v-7.872l2.729-0.355v10.048L31.321,35.805z" />
      </G>
    </Svg>
  );
}
