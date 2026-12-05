export function createSelectStyles(theme, { mobile = false, time = false } = {}) {
  return {
    control: (styles, state) => ({
      ...styles,
      borderRadius: mobile ? 12 : 20,
      backgroundColor: theme.bg1,
      color: theme.text1,
      minHeight: 36,
      margin: 0,
      padding: 0,
      border: `1px solid ${state.isFocused ? theme.primary1 : theme.bg3}`,
      boxShadow: 'none',
      ':hover': {
        borderColor: theme.primary1,
        cursor: 'pointer'
      }
    }),
    placeholder: styles => ({
      ...styles,
      color: theme.text3
    }),
    input: styles => ({
      ...styles,
      color: time ? 'transparent' : theme.text1,
      overflow: 'hidden'
    }),
    singleValue: styles => ({
      ...styles,
      color: theme.text1,
      width: '100%',
      paddingRight: '8px'
    }),
    indicatorSeparator: () => ({
      display: 'none'
    }),
    dropdownIndicator: styles => ({
      ...styles,
      color: theme.text3,
      paddingRight: 0
    }),
    valueContainer: styles => ({
      ...styles,
      paddingLeft: 16,
      textAlign: 'right',
      overflow: time ? 'visible' : 'hidden'
    }),
    menuPlacer: styles => ({
      ...styles
    }),
    option: (styles, state) => ({
      ...styles,
      margin: 0,
      padding: mobile ? '12px 16px' : '12px',
      lineHeight: 1.2,
      color: theme.text1,
      border: state.isSelected ? `1px solid ${theme.primary1}` : '1px solid transparent',
      borderRadius: state.isSelected ? 10 : 0,
      backgroundColor: state.isSelected ? theme.primary6 : 'transparent',
      ':hover': {
        backgroundColor: theme.bg2,
        cursor: 'pointer'
      }
    }),
    menu: styles => ({
      ...styles,
      backgroundColor: theme.bg1,
      border: `1px solid ${theme.bg3}`,
      borderRadius: mobile ? 20 : 16,
      boxShadow: `0 8px 24px ${theme.shadow1}`,
      overflow: 'hidden',
      padding: 0
    }),
    menuList: styles => ({
      ...styles,
      color: theme.text1,
      padding: mobile ? 8 : 0
    })
  }
}
