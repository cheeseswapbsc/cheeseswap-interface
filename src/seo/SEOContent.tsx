import styled from 'styled-components'
import { useLocation } from 'react-router-dom'
import { getSEOPage } from './metadata'

const Article = styled.article`
  width: min(100%, 1120px);
  margin: 22px auto 28px;
  padding: 22px 24px;
  color: ${({ theme }) => theme.colors.text2};
  background: ${({ theme }) => theme.colors.bg1};
  border: 1px solid ${({ theme }) => theme.colors.bg3};
  border-radius: 18px;

  h2,
  h3 {
    color: ${({ theme }) => theme.colors.text1};
  }

  h2 {
    margin: 0 0 10px;
    font-size: 20px;
  }

  h3 {
    margin: 0 0 8px;
    font-size: 15px;
  }

  p {
    margin: 0;
    line-height: 1.65;
  }

  > p {
    margin-bottom: 18px;
  }

  section + section {
    margin-top: 16px;
  }

  ${({ theme }) => theme.mediaWidth.upToSmall`
    padding: 18px;
    margin-top: 16px;
  `};
`

export default function SEOContent() {
  const { pathname } = useLocation()
  const page = getSEOPage(pathname)

  if (!page.heading || !page.intro || !page.sections?.length) return null

  return (
    <Article>
      <h2>{page.heading}</h2>
      <p>{page.intro}</p>
      {page.sections.map(section => (
        <section key={section.heading}>
          <h3>{section.heading}</h3>
          <p>{section.text}</p>
        </section>
      ))}
    </Article>
  )
}
