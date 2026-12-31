import { useLayoutEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useMediaQuery, useTheme } from '@mui/material';

export function focusClinicalHeading(heading: HTMLHeadingElement | null) {
  heading?.focus({ preventScroll: true });
  heading?.scrollIntoView?.({ block: 'start' });
}

export function useClinicalTitle(cardId?: string) {
  const title = useRef<HTMLHeadingElement>(null);
  const { key, hash, state } = useLocation();
  const mobile = useMediaQuery(useTheme().breakpoints.down('sm'));
  useLayoutEffect(() => {
    if (cardId && mobile && !hash && !state?.clinicalSource) focusClinicalHeading(title.current);
  }, [cardId, key, hash, mobile, state]);
  return title;
}
