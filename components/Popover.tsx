import React, { useMemo } from 'react';
import { Dimensions, Modal, Pressable, StyleSheet, View } from 'react-native';

type AnchorRect = { x: number; y: number; width: number; height: number };

type Props = {
  visible: boolean;
  anchor: AnchorRect | null;        // set by measureInWindow on the pressed cell
  onRequestClose: () => void;
  // optional sizing
  width?: number;                    // default 260
  maxHeight?: number;                // default 360
  inset?: number;                    // screen margin, default 8
  placement?: 'beside' | 'below';    // default beside
  children?: React.ReactNode;        // content of the popover
};

export default function Popover({
  visible,
  anchor,
  onRequestClose,
  width = 260,
  maxHeight = 360,
  inset = 8,
  placement = 'beside',
  children
}: Props) {
  const { left, top, side } = useMemo(() => {
    const W = Dimensions.get('window').width;
    const H = Dimensions.get('window').height;

    if (!anchor) {
      return { left: inset, top: inset, side: 'right' as 'right' | 'left' };
    }

    if (placement === 'below') {
      const idealTop = anchor.y + anchor.height + inset / 2;
      const maxTop = H - inset - maxHeight;
      const top = Math.max(inset, Math.min(idealTop, maxTop));
      const left = Math.max(inset, Math.min(anchor.x, W - inset - width));
      return { left, top, side: 'right' as 'right' | 'left' };
    }

    const rightSpace = W - (anchor.x + anchor.width);
    const leftSpace  = anchor.x;

    // choose side to avoid overflow
    const side: 'right' | 'left' =
      rightSpace >= width + inset
        ? 'right'
        : (leftSpace >= width + inset ? 'left' : (rightSpace >= leftSpace ? 'right' : 'left'));

    // vertical clamping
    const idealTop = anchor.y; // align with top of cell; adjust if you want center alignment
    const maxTop = H - inset - maxHeight;
    const top = Math.max(inset, Math.min(idealTop, maxTop));

    // horizontal position on chosen side
    const left = side === 'right'
      ? Math.min(anchor.x + anchor.width + inset, W - inset - width)
      : Math.max(inset, anchor.x - inset - width);

    return { left, top, side };
  }, [anchor, width, maxHeight, inset, placement]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onRequestClose}>
      {/* Backdrop */}
      <Pressable style={StyleSheet.absoluteFill} onPress={onRequestClose} />

      {/* Popover panel */}
      <View style={[styles.panel, { width, maxHeight, left, top, overflow: 'hidden' }]}>
        {children}
      </View>

      {/* (Optional) little arrow – simple rectangle you can rotate / position per `side` */}
      {/* You can add a small triangle here if desired */}
    </Modal>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 12,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
});




