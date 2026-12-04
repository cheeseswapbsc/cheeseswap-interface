import lightTheme from '../../../src/theme/light'
import darkTheme from '../../../src/theme/dark'

function adaptTheme(theme) {
  return {
    ...theme,
    ...theme.colors,
    bg6: theme.colors.bg0,
    onlyLight: theme.colors.bg1,
    link: theme.colors.primary1,
    primary: theme.colors.primary1
  }
}

export default function getTheme(darkMode) {
  return adaptTheme(darkMode ? darkTheme : lightTheme)
}

