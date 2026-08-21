import React from 'react';
import { Logo } from '../ui/Logo';

type Props = {
  size?: number;
};

/** Brand mark — white glossy metallic on auth screens. */
export function AuthBrandMark({ size = 72 }: Props) {
  return <Logo size={size} color="#ffffff" finish="glossy" />;
}
