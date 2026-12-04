import { css } from 'styled-components'

export const MEDIA_WIDTHS = {
  upToExtraSmall: 500,
  upToSmall: 720,
  upToMedium: 960,
  upToLarge: 1280,
}

export const mediaWidth = {
  upToExtraSmall: (...args: any[]) => {
    if (args.length === 0) return ''
    return css`
      @media (max-width: ${MEDIA_WIDTHS.upToExtraSmall}px) {
        ${args.join('')}
      }
    `
  },
  upToSmall: (...args: any[]) => {
    if (args.length === 0) return ''
    return css`
      @media (max-width: ${MEDIA_WIDTHS.upToSmall}px) {
        ${args.join('')}
      }
    `
  },
  upToMedium: (...args: any[]) => {
    if (args.length === 0) return ''
    return css`
      @media (max-width: ${MEDIA_WIDTHS.upToMedium}px) {
        ${args.join('')}
      }
    `
  },
  upToLarge: (...args: any[]) => {
    if (args.length === 0) return ''
    return css`
      @media (max-width: ${MEDIA_WIDTHS.upToLarge}px) {
        ${args.join('')}
      }
    `
  },
}
