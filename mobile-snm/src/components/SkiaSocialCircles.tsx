import React from 'react';
import {
  Circle,
  Group,
  Line,
  BlurMask,
  DashPathEffect,
  vec,
} from '@shopify/react-native-skia';
import { Profile } from '../types/map';
import { ComputedCircle } from '../services/circleEngine';

interface SkiaSocialCirclesProps {
  computedCircles: ComputedCircle[];
  profileMap: Record<string, Profile>;
  userCircleColors: Record<string, string[]>;
  isMacroView: boolean;
}

export default function SkiaSocialCircles({
  computedCircles,
  profileMap,
  userCircleColors,
  isMacroView,
}: SkiaSocialCirclesProps) {
  return (
    <Group>
      {/* 1. Multi-Circle Member Gravity Tethers */}
      {!isMacroView &&
        computedCircles.map((circle) =>
          circle.memberIds.map((uid) => {
            const user = profileMap[uid];
            const userColors = userCircleColors[uid] || [];
            if (!user || userColors.length < 2) return null;
            return (
              <Line
                key={`grav_${circle.id}_${uid}`}
                p1={vec(user.x, user.y)}
                p2={vec(circle.center_x, circle.center_y)}
                color={circle.color}
                strokeWidth={1}
                opacity={0.28}
              />
            );
          })
        )}

      {/* 2. Dynamic Social Circle Rings (Solid = Strong, Dotted = Weak, Concentric = Overlapping) */}
      {computedCircles.map((circle) => {
        const dashPhase = Math.imul(circle.overlapIndex, 6);

        return (
          <Group key={circle.id}>
            {/* Outer Ambient Neon Glow */}
            <Circle
              cx={circle.center_x}
              cy={circle.center_y}
              r={circle.radius}
              color={circle.color}
              style="stroke"
              strokeWidth={6}
              opacity={0.32}
            >
              <BlurMask blur={12} style="normal" />
            </Circle>

            {/* Primary Ring Stroke */}
            <Circle
              cx={circle.center_x}
              cy={circle.center_y}
              r={circle.radius}
              color={circle.color}
              style="stroke"
              strokeWidth={2.5}
              opacity={0.95}
            >
              {!circle.isStrong && (
                <DashPathEffect intervals={[10, 8]} phase={dashPhase} />
              )}
            </Circle>

            {/* Macro View Cluster Core */}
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