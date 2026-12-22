import Svg, { Circle, Path } from 'react-native-svg';

import type { Species } from '../../types';

type SpeciesIconProps = {
  species: Species;
  size: number;
  color: string;
};

/** Line drawing of a sheep or goat head, tinted with `color`. */
export function SpeciesIcon({ species, size, color }: SpeciesIconProps) {
  if (species === 'ovino') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M7 10c-1.8 0-3 1.2-3 2.5 0 .9.6 1.7 1.5 2-.1 2.7 2.5 5.5 6.5 5.5s6.6-2.8 6.5-5.5c.9-.3 1.5-1.1 1.5-2 0-1.3-1.2-2.5-3-2.5-.6-2.4-2.6-4-5-4s-4.4 1.6-5 4Z"
          stroke={color}
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
        <Circle cx={9.5} cy={13} r={1} fill={color} />
        <Circle cx={14.5} cy={13} r={1} fill={color} />
      </Svg>
    );
  }

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M8.5 8C7.8 5.5 6.5 4.2 5 4m10.5 4C16.2 5.5 17.5 4.2 19 4M7 10.5c-1.5.2-2.8 1-3 2.2.8.5 1.8.6 2.8.3.4 3.4 2.5 6 5.2 6s4.8-2.6 5.2-6c1 .3 2 .2 2.8-.3-.2-1.2-1.5-2-3-2.2-.8-1.6-2.7-2.5-5-2.5s-4.2.9-5 2.5Z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle cx={9.8} cy={13.5} r={1} fill={color} />
      <Circle cx={14.2} cy={13.5} r={1} fill={color} />
    </Svg>
  );
}
