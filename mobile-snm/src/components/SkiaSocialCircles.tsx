import React from 'react';
import {
  Circle,
  Group,
  Line,
  BlurMask,
  DashPathEffect,
  vec,
} from '@shopify/react-native-skia';
import { SharedValue } from 'react-native-reanimated';
import { ComputedCircle, LaserTether } from '../services/circleEngine';

interface SkiaSocialCirclesProps {
  computedCircles: ComputedCircle[];
  laserTethers: LaserTether[];
  currentUserId: string;
  spinPhase: SharedValue<number>;
  hasSpotlight: boolean;
  highlightedCircleIds: Set<string>;
  highlightedUserIds: Set<string>;
}

export default function SkiaSocialCircles({
  computedCircles,
  laserTethers,
  currentUserId,
  spinPhase,
  hasSpotlight,
  highlightedCircleIds,
  highlightedUserIds,
}: SkiaSocialCirclesProps) {
  return (
    <Group>
      {/* 1. Laser Tether Beams */}
      {laserTethers.map((tether) => {
        const isHighlighted =
          !hasSpotlight ||
          (highlightedCircleIds.has(tether.circleId) &&
            highlightedUserIds.has(tether.userId));
        const beamOpacity = hasSpotlight ? (isHighlighted ? 0.95 : 0.08) : 0.78;

        return (
          <Group key={tether.id} opacity={beamOpacity}>
            <Line
              p1={vec(tether.fromX, tether.fromY)}
              p2={vec(tether.toX, tether.toY)}
              color={tether.color}
              strokeWidth={5}
              opacity={0.4}
            >
              <BlurMask blur={6} style="normal" />
            </Line>
            <Line
              p1={vec(tether.fromX, tether.fromY)}
              p2={vec(tether.toX, tether.toY)}
              color={tether.color}
              strokeWidth={2}
            >
              <DashPathEffect intervals={[6, 4]} phase={spinPhase} />
            </Line>
            <Circle cx={tether.toX} cy={tether.toY} r={4} color={tether.color} />
          </Group>
        );
      })}

      {/* 2. Social Circle Rings */}
      {computedCircles.map((circle) => {
        const isMyCircle = circle.memberIds.includes(currentUserId);
        const isHighlighted = !hasSpotlight || highlightedCircleIds.has(circle.id);
        const groupOpacity = hasSpotlight
          ? isHighlighted
            ? 1.0
            : 0.14
          : isMyCircle
          ? 1.0
          : 0.58;

        return (
          <Group key={circle.id} opacity={groupOpacity}>
            <Circle
              cx={circle.center_x}
              cy={circle.center_y}
              r={circle.radius}
              color={circle.color}
              style="stroke"
              strokeWidth={isMyCircle ? 8 : 5}
              opacity={isMyCircle ? 0.45 : 0.22}
            >
              <BlurMask blur={isMyCircle ? 14 : 10} style="normal" />
            </Circle>

            <Circle
              cx={circle.center_x}
              cy={circle.center_y}
              r={circle.radius}
              color={circle.color}
              style="stroke"
              strokeWidth={isMyCircle ? 3 : 2}
              opacity={0.95}
            >
              {!circle.isStrong && (
                <DashPathEffect intervals={[10, 8]} phase={spinPhase} />
              )}
            </Circle>
          </Group>
        );
      })}
    </Group>
  );
}