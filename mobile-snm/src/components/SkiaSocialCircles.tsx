import React from 'react';
import {
  Circle,
  Group,
  Line,
  BlurMask,
  DashPathEffect,
  vec,
} from '@shopify/react-native-skia';
import { ComputedCircle, LaserTether } from '../services/circleEngine';

interface SkiaSocialCirclesProps {
  computedCircles: ComputedCircle[];
  laserTethers: LaserTether[];
  isMacroView: boolean;
  hasSpotlight: boolean;
  highlightedCircleIds: Set<string>;
  highlightedUserIds: Set<string>;
}

export default function SkiaSocialCircles({
  computedCircles,
  laserTethers,
  isMacroView,
  hasSpotlight,
  highlightedCircleIds,
  highlightedUserIds,
}: SkiaSocialCirclesProps) {
  return (
    <Group>
      {/* 1. Laser Tether Beams connecting Bridge Nodes to Circle Perimeters */}
      {!isMacroView &&
        laserTethers.map((tether) => {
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
                <DashPathEffect intervals={[6, 4]} />
              </Line>

              <Circle cx={tether.toX} cy={tether.toY} r={4} color={tether.color} />
            </Group>
          );
        })}

      {/* 2. Compact Social Circle Territory Rings (with Spotlight Dimming) */}
      {computedCircles.map((circle) => {
        const dashPhase = Math.imul(circle.overlapIndex, 6);
        const isHighlighted = !hasSpotlight || highlightedCircleIds.has(circle.id);
        const groupOpacity = hasSpotlight ? (isHighlighted ? 1.0 : 0.14) : 1.0;

        return (
          <Group key={circle.id} opacity={groupOpacity}>
            <Circle
              cx={circle.center_x}
              cy={circle.center_y}
              r={circle.radius}
              color={circle.color}
              style="stroke"
              strokeWidth={isHighlighted && hasSpotlight ? 8 : 6}
              opacity={isHighlighted && hasSpotlight ? 0.55 : 0.32}
            >
              <BlurMask blur={12} style="normal" />
            </Circle>

            <Circle
              cx={circle.center_x}
              cy={circle.center_y}
              r={circle.radius}
              color={circle.color}
              style="stroke"
              strokeWidth={isHighlighted && hasSpotlight ? 3 : 2.5}
              opacity={0.95}
            >
              {!circle.isStrong && (
                <DashPathEffect intervals={[10, 8]} phase={dashPhase} />
              )}
            </Circle>

            {isMacroView && (
              <Group>
                <Circle
                  cx={circle.center_x}
                  cy={circle.center_y}
                  r={22}
                  color={circle.color}
                  opacity={0.85}
                />
                <Circle
                  cx={circle.center_x}
                  cy={circle.center_y}
                  r={22}
                  color="#ffffff"
                  style="stroke"
                  strokeWidth={2}
                />
              </Group>
            )}
          </Group>
        );
      })}
    </Group>
  );
}