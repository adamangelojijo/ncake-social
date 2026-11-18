import React, { useMemo } from 'react';
import {
  Circle,
  Group,
  Image as SkiaImage,
  rrect,
  rect,
  useImage,
} from '@shopify/react-native-skia';
import { Profile, AVATAR_COLORS, DEFAULT_DEMO_USER_ID } from '../types/map';

interface SkiaUserNodeProps {
  profile: Profile;
  currentUserId?: string;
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
}: SkiaUserNodeProps) {
  const isCurrentUser = profile.id === currentUserId;
  const avatarColor = getFallbackColor(profile);

  const skiaAvatar = useImage(profile.avatar_url || null);

  const avatarClip = useMemo(
    () => rrect(rect(sub(profile.x, 13), sub(profile.y, 13), 26, 26), 13, 13),
    [profile.x, profile.y]
  );

  return (
    <Group>
      {/* 1. Base Disc & Fallback Silhouette */}
      <Circle cx={profile.x} cy={profile.y} r={13} color={avatarColor} />
      {!skiaAvatar && (
        <Group>
          <Circle cx={profile.x} cy={sub(profile.y, 3)} r={3.5} color="#f8fafc" />
          <Circle cx={profile.x} cy={profile.y + 6} r={5.5} color="#f8fafc" />
        </Group>
      )}

      {/* 2. Clipped Profile Picture Texture */}
      {skiaAvatar && (
        <Group clip={avatarClip}>
          <SkiaImage
            image={skiaAvatar}
            x={sub(profile.x, 13)}
            y={sub(profile.y, 13)}
            width={26}
            height={26}
            fit="cover"
          />
        </Group>
      )}

      {/* 3. Crisp Node Border Ring */}
      <Circle
        cx={profile.x}
        cy={profile.y}
        r={13}
        color={isCurrentUser ? '#ffffff' : '#090d16'}
        style="stroke"
        strokeWidth={2.5}
      />

      {/* 4. Online Presence Beacon Dot */}
      <Circle
        cx={profile.x + 9}
        cy={sub(profile.y, 9)}
        r={4}
        color={profile.is_online !== false ? '#22c55e' : '#64748b'}
      />
      <Circle
        cx={profile.x + 9}
        cy={sub(profile.y, 9)}
        r={4}
        color="#090d16"
        style="stroke"
        strokeWidth={1.5}
      />
    </Group>
  );
}