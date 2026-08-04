import { Platform, StyleSheet } from 'react-native';
import { DesignSystem } from '../../utils/designSystem';

const PURPLE = DesignSystem.colors.primary;
const BUBBLE_MINE = DesignSystem.colors.primaryLighter;

/** خلفية المحادثة — بيج فاتح جداً */
export const CHAT_WALLPAPER = '#F7F4F0';

/** طبقة شفافة فوق الـ blur — تُضبط مع ChatGlassBar */
export const CHAT_BAR_BG = 'rgba(255, 255, 255, 0.20)';

const HEADER_TEXT = {
  textAlign: 'right' as const,
  writingDirection: 'rtl' as const,
};

const BODY_TEXT = {
  textAlign: 'left' as const,
};

export function bubbleAlignStyle(mine: boolean) {
  return { alignSelf: mine ? ('flex-start' as const) : ('flex-end' as const) };
}

export const bookingChatScreenStyles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: CHAT_WALLPAPER,
  },
  header: {
    backgroundColor: 'transparent',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    width: '100%',
    minHeight: 34,
  },
  headerBackBtn: {
    marginRight: -2,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
  },
  headerAvatar: {
    marginHorizontal: 2,
  },
  headerTitle: {
    width: '100%',
    fontSize: 16,
    lineHeight: 20,
    fontWeight: '700',
    color: '#333333',
    includeFontPadding: false,
    ...HEADER_TEXT,
  },
  headerSub: {
    width: '100%',
    fontSize: 12,
    color: '#667781',
    marginTop: 2,
    lineHeight: 16,
    includeFontPadding: false,
    ...HEADER_TEXT,
  },
  typing: {
    paddingVertical: 5,
    color: '#667781',
    fontSize: 12,
    backgroundColor: 'transparent',
    ...HEADER_TEXT,
  },
  listWrap: {
    flex: 1,
    backgroundColor: CHAT_WALLPAPER,
  },
  chatRoot: {
    flex: 1,
    backgroundColor: CHAT_WALLPAPER,
  },
  chatList: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
  },
  chatOverlayTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  chatOverlayBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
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
    backgroundColor: BUBBLE_MINE,
    borderBottomEndRadius: 6,
  },
  bubbleTheirs: {
    backgroundColor: '#FFFFFF',
    borderBottomStartRadius: 6,
  },
  msg: {
    fontSize: 15,
    lineHeight: 22,
    color: '#333333',
    ...BODY_TEXT,
  },
  msgMine: {
    color: '#333333',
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
    color: '#667781',
  },
  metaTimeTheirs: {
    color: '#667781',
  },
  image: {
    width: 200,
    height: 200,
    borderRadius: 12,
    marginBottom: 4,
  },
  composer: {
    backgroundColor: 'transparent',
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderWidth: 0,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 8 : 7,
    fontSize: 15,
    lineHeight: 20,
    backgroundColor: '#FFFFFF',
    color: '#333333',
    textAlign: 'right',
    writingDirection: 'rtl',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 2,
      },
      android: {
        elevation: 1,
      },
    }),
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  iconBtnPressed: {
    opacity: 0.65,
  },
  iconBtnRecording: {
    backgroundColor: 'rgba(198, 40, 40, 0.12)',
  },
  sendBtn: {
    backgroundColor: PURPLE,
  },
  sendBtnPressed: {
    opacity: 0.9,
  },
  sendBtnDisabled: {
    opacity: 0.4,
    backgroundColor: '#A0A0A0',
  },
  recordingBanner: {
    backgroundColor: 'rgba(253, 236, 234, 0.92)',
    paddingVertical: 7,
    alignItems: 'center',
  },
  recordingText: {
    color: '#c62828',
    fontSize: 13,
    textAlign: 'center',
  },
  closed: {
    color: '#667781',
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  expiredBanner: {
    backgroundColor: 'transparent',
    paddingVertical: 12,
  },
});
