"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CalendarCurrentTimeLine = void 0;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const calendar_styles_1 = require("./calendar-styles");
const TIME_COLUMN_WIDTH = 60;
const CalendarCurrentTimeLine = ({ top, left = 0, width }) => (<react_native_1.View pointerEvents="none" style={[
        calendar_styles_1.styles.currentTimeLine,
        {
            top,
            left,
            ...(width != null
                ? { width, right: undefined }
                : { right: TIME_COLUMN_WIDTH }),
        },
    ]}>
    <react_native_1.View style={calendar_styles_1.styles.currentTimeLineBar}/>
    <react_native_1.View style={calendar_styles_1.styles.currentTimeLineDot}/>
  </react_native_1.View>);
exports.CalendarCurrentTimeLine = CalendarCurrentTimeLine;
