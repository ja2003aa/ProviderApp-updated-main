import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Popover from '../Popover';
import { styles } from './calendar-styles';

interface EmptyCellPopoverProps {
  popVisible: boolean;
  popAnchor: { x: number; y: number; width: number; height: number } | null;
  selectedEmptyCell: { date: Date; employeeId?: string } | null;
  getTimeString: (date: Date) => string;
  handleCloseEmptyCellPopup: () => void;
  handleAddAppointmentFromPopup: () => void;
  handleHighlightFromPopup: () => void;
}

export function EmptyCellPopover({
  popVisible,
  popAnchor,
  selectedEmptyCell,
  getTimeString,
  handleCloseEmptyCellPopup,
  handleAddAppointmentFromPopup,
  handleHighlightFromPopup,
}: EmptyCellPopoverProps) {
  return (
    <Popover
      visible={popVisible}
      anchor={popAnchor}
      onRequestClose={handleCloseEmptyCellPopup}
      width={280}
      maxHeight={200}
    >
      {/* Header with time and X button */}
      <View style={styles.emptyCellPopupHeader}>
        <Text style={styles.emptyCellPopupTime}>
          {selectedEmptyCell?.date ? getTimeString(selectedEmptyCell.date) : ''}
        </Text>
        <TouchableOpacity onPress={handleCloseEmptyCellPopup} style={styles.emptyCellPopupCloseButton}>
          <Ionicons name="close" size={20} color="#666" />
        </TouchableOpacity>
      </View>
      
      {/* Action buttons */}
      <View style={styles.emptyCellPopupActions}>
        <TouchableOpacity 
          style={[styles.emptyCellPopupButton, styles.addAppointmentButton]}
          onPress={handleAddAppointmentFromPopup}
        >
          <Ionicons name="add-circle" size={20} color="#fff" />
          <Text style={styles.emptyCellPopupButtonText}>إضافة موعد</Text>
        </TouchableOpacity>
        
        <TouchableOpacity 
          style={[styles.emptyCellPopupButton, styles.highlightButton]}
          onPress={handleHighlightFromPopup}
        >
          <Ionicons name="color-palette" size={20} color="#666" />
          <Text style={[styles.emptyCellPopupButtonText, styles.highlightButtonText]}>تظليل</Text>
        </TouchableOpacity>
      </View>
    </Popover>
  );
}
