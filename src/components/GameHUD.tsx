import React from 'react';
import { shouldUseMobileHud } from '../game/cameraMath';
import { GameHUDProps } from '../hooks/useHudController';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { DesktopHUD } from './DesktopHUD';
import { MobileHUD } from './MobileHUD';

const GameHUDInner: React.FC<GameHUDProps> = (props) => {
  const isMaxWidth768 = useMediaQuery('(max-width: 768px)');
  const isCoarsePointer = useMediaQuery('(pointer: coarse)');
  const isHoverNone = useMediaQuery('(hover: none)');

  const isMobile =
    isMaxWidth768 ||
    shouldUseMobileHud({
      touchControlsMode: props.settings.touchControlsMode,
      inputMode: props.inputMode,
      isCompactUi: props.isCompactUi,
      isLandscapePhone: props.isLandscapePhone,
      isMobileDevice: Boolean(props.isMobileDevice),
      isNarrowViewport: isMaxWidth768,
      isCoarsePointer,
      isHoverNone,
    });

  return isMobile ? <MobileHUD {...props} /> : <DesktopHUD {...props} />;
};

export const GameHUD = React.memo(GameHUDInner);


