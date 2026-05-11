import React from 'react';
import { Dimensions, TouchableOpacity, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import type { CalendarEvent, Employee } from '../../types/calendar';

type DraggableEventProps = {
  event: CalendarEvent;
  onMoveEvent: (id: string, start: Date, end: Date, employeeId: string) => void;
  onPressEvent: (event: CalendarEvent) => void;
  onDragStateChange: (isDragging: boolean) => void;
  children: React.ReactNode;
  draggingEventId: string | null;
  setDraggingEventId: (id: string | null) => void;
  employees: Employee[];
};

// Simple drag system with layout animation on drop
export const DraggableEvent: React.FC<DraggableEventProps> = ({
  event,
  onMoveEvent,
  onPressEvent,
  onDragStateChange,
  children,
  draggingEventId,
  setDraggingEventId,
  employees,
}) => {
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const isDragging = useSharedValue(false);
  const isDraggingThis = draggingEventId === event.id;

  // Handle drag end - moved to JS thread to avoid worklet issues
  const handleDragEnd = (translationX: number, translationY: number) => {
    const HOUR_HEIGHT = 60;
    const MINUTE_SNAP = 15;
    const minutesPerPx = 60 / HOUR_HEIGHT;

    // Calculate time change (vertical drag) - snap to 15-minute intervals
    const totalMinutesMoved = translationY * minutesPerPx;

    // More precise snapping: round to nearest 15-minute interval
    const minutesMoved = Math.round(totalMinutesMoved / MINUTE_SNAP) * MINUTE_SNAP;

    console.log('Drag calculation:', {
      translationY,
      minutesPerPx,
      totalMinutesMoved: totalMinutesMoved.toFixed(2),
      MINUTE_SNAP,
      minutesMoved,
      originalTime: event.start.toLocaleTimeString(),
      newTime: new Date(event.start.getTime() + minutesMoved * 60000).toLocaleTimeString(),
    });
    const originalStart = new Date(event.start);
    const newStart = new Date(originalStart.getTime() + minutesMoved * 60000);
    const duration = event.end.getTime() - event.start.getTime();
    const newEnd = new Date(newStart.getTime() + duration);

    // Calculate employee change (horizontal drag)
    // Get screen width and calculate column width
    const screenWidth = Dimensions.get('window').width;
    // CRITICAL FIX: Use ALL employees - no limit
    const columnWidth = employees.length > 0 ? (screenWidth - 60) / employees.length : screenWidth - 60;

    const currentEmployeeIndex = employees.findIndex(emp => emp.id === event.employeeId);

    // Calculate how many columns to move (horizontal drag; RTL layout handled by RN)
    const employeeIndex = Math.round(translationX / columnWidth);
    const newEmployeeIndex = Math.max(0, Math.min(employees.length - 1, currentEmployeeIndex + employeeIndex));
    const newEmployeeId = employees[newEmployeeIndex].id;

    // Validate against working hours (8 AM - 11 PM)
    const dayStart = new Date(originalStart);
    dayStart.setHours(8, 0, 0, 0);
    const dayEnd = new Date(originalStart);
    dayEnd.setHours(23, 0, 0, 0);

    const isWithinWorkingHours = newStart >= dayStart && newEnd <= dayEnd;
    const isSameDay = newStart.toDateString() === originalStart.toDateString();

    // Only move if there's significant movement (either time or employee)
    // For time: at least 7.5 pixels (7.5 minutes) to register a 15-minute change
    const hasSignificantMovement = Math.abs(translationY) >= 7.5 || Math.abs(translationX) >= columnWidth / 2;

    if (isWithinWorkingHours && isSameDay && hasSignificantMovement) {
      onMoveEvent(event.id, newStart, newEnd, newEmployeeId);
    } else {
      // Clear dragging state if invalid drop
      setDraggingEventId(null);
    }

    // Reset values - these will be handled by the gesture system
    onDragStateChange(false);
  };

  const gesture = Gesture.Pan()
    .activeOffsetX([-10, 10]) // Allow horizontal movement
    .activeOffsetY([-5, 5]) // Allow vertical movement - reduced for better 15-minute sensitivity
    .onStart(() => {
      isDragging.value = true;
      runOnJS(setDraggingEventId)(event.id);
      runOnJS(onDragStateChange)(true);
    })
    .onUpdate(event => {
      translateX.value = event.translationX;
      translateY.value = event.translationY;
    })
    .onEnd(gestureEvent => {
      runOnJS(handleDragEnd)(gestureEvent.translationX, gestureEvent.translationY);

      // Reset shared values
      translateX.value = 0;
      translateY.value = 0;
      isDragging.value = false;
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
    ] as any,
    // Keep full opacity while dragging so the event doesn't appear to disappear
    opacity: 1,
    zIndex: 1000,
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={animatedStyle}>
        <TouchableOpacity
          onPress={() => onPressEvent(event)}
          activeOpacity={0.7}
          style={{ flex: 1 }}
        >
          <View style={{ flex: 1 }}>{children}</View>
        </TouchableOpacity>
      </Animated.View>
    </GestureDetector>
  );
};

