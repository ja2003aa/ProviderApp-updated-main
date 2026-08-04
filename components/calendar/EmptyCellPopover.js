"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.EmptyCellPopover = EmptyCellPopover;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const vector_icons_1 = require("@expo/vector-icons");
const Popover_1 = __importDefault(require("../Popover"));
const calendar_styles_1 = require("./calendar-styles");
function EmptyCellPopover({ popVisible, popAnchor, selectedEmptyCell, getTimeString, handleCloseEmptyCellPopup, handleAddAppointmentFromPopup, handleHighlightFromPopup, }) {
    return (<Popover_1.default visible={popVisible} anchor={popAnchor} onRequestClose={handleCloseEmptyCellPopup} width={280} maxHeight={200}>
      {/* Header with time and X button */}
      <react_native_1.View style={calendar_styles_1.styles.emptyCellPopupHeader}>
        <react_native_1.Text style={calendar_styles_1.styles.emptyCellPopupTime}>
          {selectedEmptyCell?.date ? getTimeString(selectedEmptyCell.date) : ''}
        </react_native_1.Text>
        <react_native_1.TouchableOpacity onPress={handleCloseEmptyCellPopup} style={calendar_styles_1.styles.emptyCellPopupCloseButton}>
          <vector_icons_1.Ionicons name="close" size={20} color="#666"/>
        </react_native_1.TouchableOpacity>
      </react_native_1.View>
      
      {/* Action buttons */}
      <react_native_1.View style={calendar_styles_1.styles.emptyCellPopupActions}>
        <react_native_1.TouchableOpacity style={[calendar_styles_1.styles.emptyCellPopupButton, calendar_styles_1.styles.addAppointmentButton]} onPress={handleAddAppointmentFromPopup}>
          <vector_icons_1.Ionicons name="add-circle" size={20} color="#fff"/>
          <react_native_1.Text style={calendar_styles_1.styles.emptyCellPopupButtonText}>إضافة موعد</react_native_1.Text>
        </react_native_1.TouchableOpacity>
        
        <react_native_1.TouchableOpacity style={[calendar_styles_1.styles.emptyCellPopupButton, calendar_styles_1.styles.highlightButton]} onPress={handleHighlightFromPopup}>
          <vector_icons_1.Ionicons name="color-palette" size={20} color="#666"/>
          <react_native_1.Text style={[calendar_styles_1.styles.emptyCellPopupButtonText, calendar_styles_1.styles.highlightButtonText]}>تظليل</react_native_1.Text>
        </react_native_1.TouchableOpacity>
      </react_native_1.View>
    </Popover_1.default>);
}
