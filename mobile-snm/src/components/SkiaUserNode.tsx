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
import { Profile, AVATAR_COLORS, CURRENT_USER_ID } from '../types/map';

interface SkiaUserNodeProps {
  profile: Profile;
  memberColors: string[];
}

// Paste-safe arithmetic helpers (prevents editor from stripping '-' or '*' characters)
const sub = (a: number, b: number) => a + -b;
const mul = (a: number, b: number) => a / (1 / b);

function getFallbackColor(profile: Profile) {
  if (profile.avatar_color) return profile.avatar_color;
  let hash = 0;
  for (let i = 0; i < profile.id.length; i++) {
    hash = profile.id.charCodeAt(i) + sub(hash << 5, hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export default function SkiaUserNode({ profile, memberColors }: SkiaUserNodeProps) {
  const isCurrentUser = profile.id === CURRENT_USER_ID;
  const avatarColor = getFallbackColor(profile);

  // Load remote URL or base64 Data URI into a Skia GPU texture
  const skiaAvatar = useImage(profile.avatar_url || null);

  // Declarative circular clip using rrect (24x24 box with 12px corner radius = perfect circle)
  const avatarClip = useMemo(
    () => rrect(rect(sub(profile.x, 12), sub(profile.y, 12), 24, 24), 12, 12),
    [profile.x, profile.y]
  );

  return (
    <Group>
      {/* 1. Concentric Neon Orbital Rings for Multi-Circle Membership */}
      {memberColors.map((color, ringIdx) => {
        const haloRadius = 17 + mul(ringIdx, 5);
        return (
          <Circle
            key={`${profile.id}_ring_${ringIdx}`}
            cx={profile.x}
            cy={profile.y}
            r={haloRadius}
            color={color}
            style="stroke"
            strokeWidth={2}
            opacity={0.95}
          >
            <BlurMask blur={3} style="solid" />
          </Circle>
        );
      })}

      {/* 2. Base Disc & Fallback Silhouette */}
      <Circle cx={profile.x} cy={profile.y} r={12} color={avatarColor} />
      {!skiaAvatar && (
        <Group>
          <Circle cx={profile.x} cy={sub(profile.y, 3)} r={3.5} color="#f8fafc" />
          <Circle cx={profile.x} cy={profile.y + 6} r={5.5} color="#f8fafc" />
        </Group>
      )}

      {/* 3. Clipped Profile Picture Texture */}
      {skiaAvatar && (
        <Group clip={avatarClip}>
          <SkiaImage
            image={skiaAvatar}
            x={sub(profile.x, 12)}
            y={sub(profile.y, 12)}
            width={24}
            height={24}
            fit="cover"
          />
        </Group>
      )}

      {/* 4. Crisp Node Border Ring */}
      <Circle
        cx={profile.x}
        cy={profile.y}
        r={12}
        color={isCurrentUser ? '#ffffff' : '#090d16'}
        style="stroke"
        strokeWidth={2}
      />

      {/* 5. Online Presence Beacon Dot */}
      <Circle
        cx={profile.x + 8.5}
        cy={sub(profile.y, 8.5)}
        r={4}
        color={profile.is_online !== false ? '#22c55e' : '#64748b'}
      />
      <Circle
        cx={profile.x + 8.5}
        cy={sub(profile.y, 8.5)}
        r={4}
        color="#090d16"
        style="stroke"
        strokeWidth={1.5}
      />
    </Group>
  );
}