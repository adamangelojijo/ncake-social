import React, { useMemo } from 'react';
import {
  Circle,
  Group,
  Image as SkiaImage,
  BlurMask,
  rrect,
  rect,
  useImage,
} from '@shopify/react-native-skia';
import { SharedValue, useDerivedValue } from 'react-native-reanimated';
import { Profile, AVATAR_COLORS, DEFAULT_DEMO_USER_ID } from '../types/map';

interface SkiaUserNodeProps {
  profile: Profile;
  currentUserId?: string;
  isDimmed?: boolean;
  isFarDisconnected?: boolean;
  isDirectConnection?: boolean;
  pulseValue: SharedValue<number>;
}

const sub = (a: number, b: number) => a + -b;

function getFallbackColor(profile: Profile) {
  if (profile.avatar_color) return profile.avatar_color;
  let hash = 0;
  for (let i = 0; i < profile.id.length; i++) {
    hash = profile.id.charCodeAt(i) + sub(hash << 5, hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export default function SkiaUserNode({
  profile,
  currentUserId = DEFAULT_DEMO_USER_ID,
  isDimmed = false,
  isFarDisconnected = false,
  isDirectConnection = false,
  pulseValue,
}: SkiaUserNodeProps) {
  const isCurrentUser = profile.id === currentUserId;
  const isMaskedAnon = Boolean((profile.is_anonymous || profile.is_clone) && !isCurrentUser);
  const isOnline = profile.is_online !== false;

  // Disconnected network nodes are visibly smaller (8.5px)
  const radius = isCurrentUser ? 15 : isFarDisconnected ? 8.5 : 13;

  const avatarColor =
    isDimmed || isFarDisconnected
      ? '#334155'
      : isMaskedAnon
      ? '#475569'
      : getFallbackColor(profile);

  const skiaAvatar = useImage(
    !isMaskedAnon && !isFarDisconnected && profile.avatar_url ? profile.avatar_url : null
  );

  const avatarClip = useMemo(
    () =>
      rrect(
        rect(sub(profile.x, radius), sub(profile.y, radius), radius * 2, radius * 2),
        radius,
        radius
      ),
    [profile.x, profile.y, radius]
  );

  const pulseRadius = useDerivedValue(() => radius + 3 + pulseValue.value * 4);
  const pulseOpacity = useDerivedValue(() => 0.35 - pulseValue.value * 0.28);

  const nodeOpacity = isDimmed ? 0.14 : isFarDisconnected ? 0.28 : 1.0;

  return (
    <Group opacity={nodeOpacity}>
      {/* Lively Online Breathing Aura (Hidden for far disconnected nodes) */}
      {isOnline && !isDimmed && !isFarDisconnected && (
        <Circle
          cx={profile.x}
          cy={profile.y}
          r={pulseRadius}
          color={isCurrentUser ? '#38bdf8' : isDirectConnection ? '#818cf8' : '#22c55e'}
          style="stroke"
          strokeWidth={1.5}
          opacity={pulseOpacity}
        >
          <BlurMask blur={4} style="normal" />
        </Circle>
      )}

      {/* Base Disc */}
      <Circle cx={profile.x} cy={profile.y} r={radius} color={avatarColor} />
      {!skiaAvatar && !isFarDisconnected && (
        <Group>
          <Circle
            cx={profile.x}
            cy={sub(profile.y, 3)}
            r={3.5}
            color={isMaskedAnon ? '#94a3b8' : '#f8fafc'}
          />
          <Circle
            cx={profile.x}
            cy={profile.y + 6}
            r={5.5}
            color={isMaskedAnon ? '#94a3b8' : '#f8fafc'}
          />
        </Group>
      )}

      {/* Clipped Profile Photo */}
      {skiaAvatar && (
        <Group clip={avatarClip}>
          <SkiaImage
            image={skiaAvatar}
            x={sub(profile.x, radius)}
            y={sub(profile.y, radius)}
            width={radius * 2}
            height={radius * 2}
            fit="cover"
          />
        </Group>
      )}

      {/* Border Ring */}
      <Circle
        cx={profile.x}
        cy={profile.y}
        r={radius}
        color={isCurrentUser ? '#ffffff' : isDirectConnection ? '#38bdf8' : '#090d16'}
        style="stroke"
        strokeWidth={isCurrentUser ? 3 : isFarDisconnected ? 1.5 : 2}
      />

      {/* Online Presence Dot */}
      {!isMaskedAnon && !isFarDisconnected && (
        <Group>
          <Circle
            cx={profile.x + radius - 3}
            cy={sub(profile.y, radius - 3)}
            r={4}
            color={isOnline ? '#22c55e' : '#64748b'}
          />
          <Circle
            cx={profile.x + radius - 3}
            cy={sub(profile.y, radius - 3)}
            r={4}
            color="#090d16"
            style="stroke"
            strokeWidth={1.5}
          />
        </Group>
      )}

      {/* Thinking-Bubble Dot Indicator */}
      {!isMaskedAnon && !isFarDisconnected && Boolean(profile.status_text) && (
        <Group>
          <Circle
            cx={sub(profile.x, radius - 2)}
            cy={sub(profile.y, radius + 3)}
            r={3.5}
            color="#f8fafc"
          />
          <Circle
            cx={sub(profile.x, radius - 5)}
            cy={sub(profile.y, radius - 1)}
            r={2}
            color="#f8fafc"
          />
        </Group>
      )}
    </Group>
  );
}