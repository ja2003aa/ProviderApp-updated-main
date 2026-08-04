import React from 'react';
import { View } from 'react-native';
import { styles } from './calendar-styles';
const TIME_COLUMN_WIDTH = 60;

export const CalendarCurrentTimeLine: React.FC<{
  top: number;
  left?: number;
  width?: number;
}> = ({ top, left = 0, width }) => (
  <View
    pointerEvents="none"
    style={[
      styles.currentTimeLine,
      {
        top,
        left,
        ...(width != null
          ? { width, right: undefined }
          : { right: TIME_COLUMN_WIDTH }),
      },
    ]}
  >
    <View style={styles.currentTimeLineBar} />
    <View style={styles.currentTimeLineDot} />
  </View>
);
