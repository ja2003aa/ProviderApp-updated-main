import { StyleSheet } from 'react-native';

const PURPLE = '#9884b4';
const CHAT_CHROME_BG = '#fafafa';

export function bubbleAlignStyle(mine: boolean) {
  return { alignSelf: mine ? ('flex-start' as const) : ('flex-end' as const) };
}

export const bookingChatScreenStyles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    backgroundColor: CHAT_CHROME_BG,
  },
  headerRow: {
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 12,
    width: '100%',
    minHeight: 40,
  },
  headerBackBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  headerSpacer: {
    width: 40,
  },
  headerIdentity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row-reverse',
    alignItems: 'center',
    gap: 10,
  },
  headerTextCol: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EDE8F3',
    flexShrink: 0,
  },
  headerTitle: {
    width: '100%',
    fontSize: 17,
    fontWeight: '700',
    color: '#333',
    textAlign: 'left',
    writingDirection: 'rtl',
  },
  headerSub: {
    width: '100%',
    fontSize: 12,
    color: '#888',
    marginTop: 2,
    lineHeight: 18,
    textAlign: 'left',
    writingDirection: 'rtl',
  },
  typing: {
    paddingVertical: 6,
    color: PURPLE,
    fontSize: 12,
    textAlign: 'left',
    writingDirection: 'rtl',
  },
  listWrap: {
    flex: 1,
    backgroundColor: '#fff',
  },
  chatRoot: {
    flex: 1,
    backgroundColor: '#fff',
  },
  chatList: {
    backgroundColor: '#fff',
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
  },
  bubbleAudio: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 248,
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
    textAlign: 'left',
    writingDirection: 'rtl',
  },
  msgMine: {
    color: '#fff',
  },
  audioRow: {
    alignSelf: 'stretch',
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
    backgroundColor: CHAT_CHROME_BG,
  },
  composerRow: {
    flexDirection: 'row-reverse',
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
    textAlign: 'right',
    writingDirection: 'rtl',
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
    textAlign: 'left',
    writingDirection: 'rtl',
  },
  closed: {
    color: '#666',
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  expiredBanner: {
    borderTopWidth: 1,
    borderTopColor: '#eee',
    backgroundColor: CHAT_CHROME_BG,
    paddingVertical: 14,
  },
});
