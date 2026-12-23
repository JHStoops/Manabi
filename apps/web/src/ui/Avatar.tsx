import styled from '@emotion/styled';
import { useTheme } from '@emotion/react';
import { readableOn } from '../theme';

const Disc = styled.span<{ size: number }>`
  flex: none;
  display: inline-grid;
  place-items: center;
  width: ${({ size }) => size}px;
  height: ${({ size }) => size}px;
  border-radius: 50%;
  font-size: ${({ size }) => size * 0.42}px;
  font-weight: 600;
  line-height: 1;
`;

/** A learner's initial on their color; without one, a color picked by their name. */
export function Avatar({
  name,
  color,
  initial,
  size = 40,
}: {
  name: string;
  color?: string | null;
  initial?: string | null;
  size?: number;
}) {
  const { sectionColors } = useTheme();
  const sum = [...name].reduce((n, c) => n + c.codePointAt(0)!, 0);
  const fill = color ?? sectionColors[sum % sectionColors.length]!;
  return (
    <Disc
      size={size}
      aria-hidden="true"
      style={{ background: fill, color: readableOn(fill, '#ffffff', '#000000') }}
    >
      {initial || [...name][0]?.toUpperCase()}
    </Disc>
  );
}
