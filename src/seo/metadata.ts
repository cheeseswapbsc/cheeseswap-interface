import routes from '../../seo/routes.json'

export interface SEOSection {
  heading: string
  text: string
}

export interface SEOPage {
  path: string
  title: string
  description: string
  indexable: boolean
  schemaType?: string
  heading?: string
  intro?: string
  sections?: SEOSection[]
}

const SITE_URL = 'https://cheeseswap.app'
const staticPages: SEOPage[] = routes.staticPages

function normalizePath(pathname: string): string {
  const segments = pathname.split('/').filter(Boolean)
  return segments.length ? `/${segments.join('/')}` : '/'
}

function canonicalPath(path: string): string {
  return path === '/' ? '/' : `${path}/`
}

export function getSEOPage(pathname: string): SEOPage {
  const path = normalizePath(pathname)
  const page = staticPages.find(candidate => candidate.path === path)
  if (page) return page

  const tokenMatch = path.match(/^\/analytics\/token\/(0x[a-f\d]{40})$/i)
  if (tokenMatch) {
    const address = tokenMatch[1]
    return {
      path,
      title: `Token Analytics ${address} | CheeseSwap`,
      description: `Explore the indexed market data for token ${address} on BNB Smart Chain, including available liquidity, trading volume, price history, and recent activity.`,
      indexable: true,
      schemaType: 'WebPage',
      heading: 'Token market analytics',
      intro: `Market data and on-chain activity for token ${address}. Values are estimates based on indexed data and may be delayed or incomplete.`,
      sections: [
        {
          heading: 'Token market data',
          text: 'Review available token price, liquidity, trading volume, linked pairs, and transaction history. The data is informational and is not an executable quote.'
        }
      ]
    }
  }

  const pairMatch = path.match(/^\/analytics\/pair\/(0x[a-f\d]{40})$/i)
  if (pairMatch) {
    const address = pairMatch[1]
    return {
      path,
      title: `Trading Pair Analytics ${address} | CheeseSwap`,
      description: `Explore indexed liquidity, trading volume, fees, price history, and activity for BNB Smart Chain pair ${address} on CheeseSwap Analytics.`,
      indexable: true,
      schemaType: 'WebPage',
      heading: 'Trading pair analytics',
      intro: `Market data and on-chain activity for pair ${address}. Values are estimates based on indexed data and may be delayed or incomplete.`,
      sections: [
        {
          heading: 'Pair market data',
          text: 'Review the pair composition, liquidity, trading volume, estimated fees, and price history when those measurements are available.'
        }
      ]
    }
  }

  if (/^\/analytics\/account\/0x[a-f\d]{40}$/i.test(path)) {
    return {
      path,
      title: 'Account Analytics | CheeseSwap',
      description: 'Review available account activity in CheeseSwap Analytics.',
      indexable: false
    }
  }

  if (/^\/(swap|add|remove)\/[^/]+(?:\/[^/]+)?$/i.test(path)) {
    return {
      path,
      title: 'Token and Liquidity Tools | CheeseSwap',
      description: 'Use CheeseSwap token swap and liquidity tools.',
      indexable: false
    }
  }

  return {
    path,
    title: 'CheeseSwap | BNB Smart Chain',
    description: 'Explore token markets and decentralized finance tools on CheeseSwap.',
    indexable: false
  }
}

function setMeta(attribute: 'name' | 'property', key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.appendChild(element)
  }
  element.content = content
}

export function applySEO(page: SEOPage): void {
  const url = `${SITE_URL}${canonicalPath(page.path)}`
  const image = `${SITE_URL}/twitter-card.jpg`
  const robots = page.indexable ? 'index,follow' : 'noindex,follow'

  document.title = page.title
  setMeta('name', 'description', page.description)
  setMeta('name', 'robots', robots)
  setMeta('property', 'og:site_name', 'CheeseSwap')
  setMeta('property', 'og:type', 'website')
  setMeta('property', 'og:title', page.title)
  setMeta('property', 'og:description', page.description)
  setMeta('property', 'og:url', url)
  setMeta('property', 'og:image', image)
  setMeta('name', 'twitter:card', 'summary_large_image')
  setMeta('name', 'twitter:title', page.title)
  setMeta('name', 'twitter:description', page.description)
  setMeta('name', 'twitter:image', image)

  let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!canonical) {
    canonical = document.createElement('link')
    canonical.rel = 'canonical'
    document.head.appendChild(canonical)
  }
  canonical.href = url

  const structuredData =
    page.path === '/'
      ? {
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'Organization', name: 'CheeseSwap', url: SITE_URL, logo: image },
            { '@type': 'WebSite', name: 'CheeseSwap', url: SITE_URL },
            {
              '@type': 'WebApplication',
              name: 'CheeseSwap',
              url: SITE_URL,
              applicationCategory: 'FinanceApplication',
              operatingSystem: 'Web'
            }
          ]
        }
      : {
          '@context': 'https://schema.org',
          '@type': page.schemaType || 'WebPage',
          name: page.title,
          description: page.description,
          url
        }

  let jsonLd = document.getElementById('seo-json-ld')
  if (!jsonLd) {
    jsonLd = document.createElement('script')
    jsonLd.id = 'seo-json-ld'
    jsonLd.setAttribute('type', 'application/ld+json')
    document.head.appendChild(jsonLd)
  }
  jsonLd.textContent = JSON.stringify(structuredData)
}

export { SITE_URL, canonicalPath }
