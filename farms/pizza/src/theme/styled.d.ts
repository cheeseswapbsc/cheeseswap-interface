import 'styled-components'
import { FlattenSimpleInterpolation, ThemedCssFunction, DefaultTheme } from 'styled-components'

declare module 'styled-components' {
  export interface DefaultTheme {
    mediaWidth: {
      upToSmall: ThemedCssFunction<DefaultTheme>
      upToMedium: ThemedCssFunction<DefaultTheme>
      upToLarge: ThemedCssFunction<DefaultTheme>
      upToExtraSmall: ThemedCssFunction<DefaultTheme>
    }
    // ...other theme properties
  }
}
