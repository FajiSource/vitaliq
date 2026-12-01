// The single source of color for the app. Vela CSS has no stroke/fill,
// so every color is read from here and bound into templates.
//
// These values mirror the `watch*` tokens in the phone app
// (vitaliqapp/src/constants/theme.ts). The wrist and the phone are the same
// instrument, so the signal colour is the same iris on both; it is lifted
// slightly here because it sits on true OLED black rather than on #0A0A0F.
// Change a colour in one place and change it in the other.
export default {
  bg: '#000000',
  ink: '#FFFFFF',
  muted: '#9A9AAA',
  accent: '#7A6BFF',
  track: '#2B2B36',
  chip: '#16161F',
  sleepLight: '#5E5E6C',
  sleepRem: '#CFC7FF'
}
