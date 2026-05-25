import { StyleSheet } from 'react-native';
import { DesignSystem } from '../../utils/designSystem';
import { Rtl } from '../../lib/setupRTL';

const PURPLE = DesignSystem.colors.primary;

export function bubbleAlignStyle(mine: boolean) {
  return { alignSelf: mine ? ('flex-start' as const) : ('flex-end' as const) };
}

export const bookingChatScreenStyles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    ...Rtl.row,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    gap: 12,
  },
  headerBackBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  headerTitle: {
    width: '100%',
    fontSize: 17,
    fontWeight: '700',
    color: '#333',
    ...Rtl.headerText,
  },
  headerSub: {
    width: '100%',
    fontSize: 12,
    color: '#888',
    marginTop: 2,
    lineHeight: 18,
    ...Rtl.headerText,
  },
  typing: {
    paddingVertical: 6,
    color: PURPLE,
    fontSize: 12,
    ...Rtl.text,
  },
  listWrap: {
    flex: 1,
  },
  bubbleRow: {
    width: '100%',
    marginVertical: 6,
  },
  bubble: {
    maxWidth: '78%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    overflow: 'hidden',
  },
  bubbleMine: {
    backgroundColor: PURPLE,
    borderBottomEndRadius: 6,
  },
  bubbleTheirs: {
    backgroundColor: '#f0edf5',
    borderBottomStartRadius: 6,
  },
  msg: {
    fontSize: 15,
    lineHeight: 22,
    color: '#333',
    ...Rtl.text,
  },
  msgMine: {
    color: '#fff',
  },
  audioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 140,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    gap: 4,
    alignSelf: 'flex-end',
  },
  metaRowTheirs: {
    alignSelf: 'flex-start',
  },
  metaTime: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.75)',
  },
  metaTimeTheirs: {
    color: '#999',
  },
  image: {
    width: 200,
    height: 200,
    borderRadius: 12,
    marginBottom: 4,
  },
  composer: {
    borderTopWidth: 1,
    borderTopColor: '#eee',
    backgroundColor: '#fafafa',
  },
  composerRow: {
    ...Rtl.row,
    alignItems: 'flex-end',
    gap: 10,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    backgroundColor: '#fff',
    ...Rtl.textInput,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#eee',
  },
  iconBtnPressed: {
    opacity: 0.85,
  },
  iconBtnRecording: {
    backgroundColor: '#fdecea',
  },
  sendBtn: {
    backgroundColor: PURPLE,
  },
  sendBtnPressed: {
    opacity: 0.9,
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
  recordingBanner: {
    backgroundColor: '#fdecea',
    paddingVertical: 8,
    alignItems: 'center',
  },
  recordingText: {
    color: '#c62828',
    fontSize: 13,
    ...Rtl.textCenter,
  },
  closed: {
    color: '#888',
    ...Rtl.textCenter,
  },
  expiredBanner: {
    borderTopWidth: 1,
    borderTopColor: '#eee',
    backgroundColor: '#fafafa',
    paddingVertical: 14,
  },
});
