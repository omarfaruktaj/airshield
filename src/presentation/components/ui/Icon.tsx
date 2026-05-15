import React from 'react';
import Svg, { Path, G } from 'react-native-svg';
import { useTheme } from '@/presentation/theme/useTheme';

type IconName = 'shield' | 'shield-check' | 'shield-alert' | 'shield-off' | 'lock' | 'unlock' | 'settings' | 'menu' | 'chevron-down' | 'chevron-up' | 'rocket' | 'clock' | 'battery' | 'refresh' | 'bell' | 'alert-triangle' | 'palette' | 'sparkles' | 'upload' | 'download' | 'trash' | 'info' | 'file-text' | 'star' | 'check';

interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
}

export function Icon({ name, size = 24, color, strokeWidth = 2 }: IconProps) {
  const { theme } = useTheme();
  const iconColor = color || theme.colors.text;

  const paths: Record<IconName, React.ReactNode> = {
    shield: <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    lock: <Path d="M21 11H3a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zM7 11V7a5 5 0 0 1 10 0v4" />,
    unlock: <Path d="M21 11H3a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h18a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2zM7 11V7a5 5 0 0 1 9.9-1" />,
    'shield-check': <G><Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><Path d="m9 12 2 2 4-4" /></G>,
    'shield-alert': <G><Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><Path d="M12 8v4M12 16h.01" /></G>,
    'shield-off': <G><Path d="M19.69 14c.2-.62.31-1.28.31-2V5l-8-3-3.16 1.18"/><Path d="M4.73 4.73 4 5v7c0 6 8 10 8 10a20.29 20.29 0 0 0 5.62-4.38"/><Path d="m2 2 20 20"/></G>,
    settings: <Path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.56a2 2 0 0 1-1 1.72l-.15.1a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z" />,
    menu: <Path d="M4 12h16M4 6h16M4 18h16" />,
    'chevron-down': <Path d="m6 9 6 6 6-6" />,
    'chevron-up': <Path d="m18 15-6-6-6 6" />,
    rocket: <Path d="M4.5 16.5c-1.5 1.5-2 5-2 5s3.5-.5 5-2l6-6-3-3-6 6zM15 9l5-5-2-2-5 5-3-3-2 2 3 3 5 5z" />,
    clock: <Path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4m12 0h4M16.24 7.76l2.83-2.83M4.93 19.07l2.83-2.83M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" />,
    battery: <Path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-6 2-6 3-6 9-6 9 3 2 6 2 6 2s1.87 0 3-1" />,
    refresh: <Path d="M21 2v6h-6M3 12a9 9 0 0 1 15-6.7L21 8M3 22v-6h6M21 12a9 9 0 0 1-15 6.7L3 16" />,
    bell: <Path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />,
    'alert-triangle': <Path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />,
    palette: <Path d="m13.5 6.5 4 4M10 10l5 5M2 17.5a1 1 0 0 0 1 1h7.5" />,
    sparkles: <Path d="m12 3-1.9 5.8-5.8 1.9 5.8 1.9 1.9 5.8 1.9-5.8 5.8-1.9-5.8-1.9z" />,
    upload: <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />,
    download: <Path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />,
    trash: <Path d="M3 6h18m-2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />,
    info: <Path d="M12 16v-4M12 8h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" />,
    'file-text': <Path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />,
    star: <Path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />,
    check: <Path d="M20 6 9 17l-5-5" />,
  };

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={iconColor} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </Svg>
  );
}
